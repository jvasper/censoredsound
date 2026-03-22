const router = require('express').Router();
const { getPool } = require('../db');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const axios = require('axios');
const cheerio = require('cheerio');
const { adminMiddleware } = require('../middleware/auth');

// Извлекает embedded обложку из аудиофайла, сохраняет в uploads/covers
async function extractCoverFromAudio(audioFilePath) {
  try {
    const mm = await import('music-metadata');
    const metadata = await mm.parseFile(audioFilePath);
    const pic = metadata.common?.picture?.[0];
    if (!pic) return null;
    const ext = pic.format.includes('png') ? '.png' : '.jpg';
    const filename = Date.now() + ext;
    const outPath = path.join(__dirname, '../uploads/covers', filename);
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, pic.data);
    return `/uploads/covers/${filename}`;
  } catch (_) {
    return null;
  }
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const isAudio = file.mimetype.startsWith('audio');
    const dir = path.join(__dirname, '../uploads', isAudio ? 'tracks' : 'covers');
    fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => cb(null, Date.now() + path.extname(file.originalname))
});
const upload = multer({ storage });

function parseArtists(track) {
  const artists = track.artists_raw
    ? [...new Map(track.artists_raw.split('|').filter(Boolean).map(a => {
        const parts = a.split(':');
        return [parts[0], { id: parseInt(parts[0]), name: parts[1], avatar: parts[2] || null }];
      })).values()]
    : [];
  const { artists_raw, ...rest } = track;
  return { ...rest, artists };
}

async function getTrackWithArtists(id) {
  const pool = await getPool();
  const [[track]] = await pool.query(`
    SELECT t.*, COALESCE(t.cover, al.cover) as cover,
      GROUP_CONCAT(CONCAT(a.id, ':', a.name, ':', COALESCE(a.avatar,'')) SEPARATOR '|') as artists_raw
    FROM tracks t
    LEFT JOIN albums al ON al.id = t.album_id
    LEFT JOIN track_artists ta ON ta.track_id = t.id
    LEFT JOIN artists a ON a.id = ta.artist_id
    WHERE t.id = ? GROUP BY t.id
  `, [id]);
  return track ? parseArtists(track) : null;
}

router.get('/popular', async (req, res) => {
  const pool = await getPool();
  const [rows] = await pool.query(`
    SELECT t.*, COALESCE(t.cover, al.cover) as cover,
      GROUP_CONCAT(CONCAT(a.id, ':', a.name, ':', COALESCE(a.avatar,'')) SEPARATOR '|') as artists_raw
    FROM tracks t
    LEFT JOIN albums al ON al.id = t.album_id
    LEFT JOIN track_artists ta ON ta.track_id = t.id
    LEFT JOIN artists a ON a.id = ta.artist_id
    GROUP BY t.id ORDER BY t.plays DESC LIMIT 10
  `);
  res.json(rows.map(parseArtists));
});

router.get('/', async (req, res) => {
  const { sort = 'plays', artist_id } = req.query;
  const sortCol = sort === 'plays' ? 't.plays' : 't.created_at';
  const pool = await getPool();
  let sql = `
    SELECT t.*, COALESCE(t.cover, al.cover) as cover,
      GROUP_CONCAT(CONCAT(a.id, ':', a.name, ':', COALESCE(a.avatar,'')) SEPARATOR '|') as artists_raw
    FROM tracks t
    LEFT JOIN albums al ON al.id = t.album_id
    LEFT JOIN track_artists ta ON ta.track_id = t.id
    LEFT JOIN artists a ON a.id = ta.artist_id
  `;
  const params = [];
  if (artist_id) {
    sql += ' WHERE t.id IN (SELECT track_id FROM track_artists WHERE artist_id = ?)';
    params.push(artist_id);
  }
  sql += ` GROUP BY t.id ORDER BY ${sortCol} DESC`;
  const [rows] = await pool.query(sql, params);
  res.json(rows.map(parseArtists));
});

router.get('/:id', async (req, res) => {
  const track = await getTrackWithArtists(req.params.id);
  if (!track) return res.status(404).json({ error: 'Not found' });
  res.json(track);
});

router.post('/:id/play', async (req, res) => {
  const pool = await getPool();
  await pool.query('UPDATE tracks SET plays = plays + 1 WHERE id = ?', [req.params.id]);
  await pool.query('INSERT INTO track_plays (track_id) VALUES (?)', [req.params.id]);
  res.json({ ok: true });
});

router.post('/', adminMiddleware, upload.fields([{ name: 'file' }, { name: 'cover' }]), async (req, res) => {
  try {
    const { title, lyrics, album_id, release_type, artist_ids } = req.body;
    const file = req.files?.file?.[0];
    const cover = req.files?.cover?.[0];
    if (!file) return res.status(400).json({ error: 'Audio file required' });

    const filePath = `/uploads/tracks/${file.filename}`;
    const audioFullPath = path.join(__dirname, '../uploads/tracks', file.filename);

    // Обложка: явно загруженная → embedded в аудио → null
    let coverPath = cover ? `/uploads/covers/${cover.filename}` : null;
    if (!coverPath) coverPath = await extractCoverFromAudio(audioFullPath);
    const pool = await getPool();
    const [result] = await pool.query(
      'INSERT INTO tracks (title, cover, file_path, lyrics, album_id, release_type) VALUES (?, ?, ?, ?, ?, ?)',
      [title, coverPath, filePath, lyrics || null, album_id || null, release_type || 'single']
    );
    const trackId = result.insertId;
    const ids = Array.isArray(artist_ids) ? artist_ids : artist_ids ? [artist_ids] : [];
    for (let i = 0; i < ids.length; i++) {
      await pool.query('INSERT IGNORE INTO track_artists (track_id, artist_id, is_primary) VALUES (?, ?, ?)', [trackId, ids[i], i === 0 ? 1 : 0]);
    }
    res.json(await getTrackWithArtists(trackId));
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.put('/:id', adminMiddleware, upload.fields([{ name: 'file' }, { name: 'cover' }]), async (req, res) => {
  try {
    const pool = await getPool();
    const [[track]] = await pool.query('SELECT * FROM tracks WHERE id = ?', [req.params.id]);
    if (!track) return res.status(404).json({ error: 'Not found' });

    const { title, lyrics, album_id, release_type, artist_ids } = req.body;
    const file = req.files?.file?.[0];
    const cover = req.files?.cover?.[0];
    const filePath = file ? `/uploads/tracks/${file.filename}` : track.file_path;
    let coverPath = cover ? `/uploads/covers/${cover.filename}` : track.cover;
    // Если загружен новый аудиофайл без обложки — пробуем извлечь из него
    if (file && !cover) {
      const audioFullPath = path.join(__dirname, '../uploads/tracks', file.filename);
      const embedded = await extractCoverFromAudio(audioFullPath);
      if (embedded) coverPath = embedded;
    }

    await pool.query(
      'UPDATE tracks SET title=?, cover=?, file_path=?, lyrics=?, album_id=?, release_type=? WHERE id=?',
      [title || track.title, coverPath, filePath, lyrics !== undefined ? lyrics : track.lyrics,
        album_id !== undefined ? (album_id || null) : track.album_id, release_type || track.release_type, req.params.id]
    );

    if (artist_ids !== undefined) {
      await pool.query('DELETE FROM track_artists WHERE track_id = ?', [req.params.id]);
      const ids = Array.isArray(artist_ids) ? artist_ids : [artist_ids];
      for (let i = 0; i < ids.length; i++) {
        await pool.query('INSERT IGNORE INTO track_artists (track_id, artist_id, is_primary) VALUES (?, ?, ?)', [req.params.id, ids[i], i === 0 ? 1 : 0]);
      }
    }
    res.json(await getTrackWithArtists(req.params.id));
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.delete('/:id', adminMiddleware, async (req, res) => {
  const pool = await getPool();
  await pool.query('DELETE FROM tracks WHERE id = ?', [req.params.id]);
  res.json({ ok: true });
});

router.get('/:id/fetch-lyrics', adminMiddleware, async (req, res) => {
  try {
    const track = await getTrackWithArtists(req.params.id);
    if (!track) return res.status(404).json({ error: 'Not found' });

    const token = process.env.GENIUS_TOKEN;
    if (!token || token === 'your_genius_token_here') {
      return res.status(400).json({ error: 'GENIUS_TOKEN не настроен в .env' });
    }

    // Формируем поисковый запрос: "Артист Название"
    const artistName = track.artists?.map(a => a.name).join(', ') || '';
    const query = `${artistName} ${track.title}`.trim();

    // Ищем на Genius
    const searchRes = await axios.get('https://api.genius.com/search', {
      params: { q: query },
      headers: { Authorization: `Bearer ${token}` }
    });

    const hits = searchRes.data.response.hits;
    if (!hits.length) return res.status(404).json({ error: 'Текст не найден на Genius' });

    const hit = hits[0].result;
    const songUrl = hit.url;
    const songId = hit.id;

    // Пробуем получить текст через API (plain text endpoint)
    let lyrics = '';
    try {
      const lyricsApiRes = await axios.get(`https://api.genius.com/songs/${songId}`, {
        params: { text_format: 'plain' },
        headers: { Authorization: `Bearer ${token}` }
      });
      lyrics = lyricsApiRes.data?.response?.song?.lyrics?.plain || '';
    } catch (_) {}

    // Если API не дал текст — скрапим страницу
    if (!lyrics) {
      const pageRes = await axios.get(songUrl, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.5',
          'Accept-Encoding': 'gzip, deflate, br',
          'Connection': 'keep-alive',
        }
      });

      const $ = cheerio.load(pageRes.data);

      // Genius хранит текст в data-lyrics-container
      $('[data-lyrics-container="true"]').each((_, el) => {
        $(el).find('br').replaceWith('\n');
        lyrics += $(el).text() + '\n\n';
      });

      // Fallback: ищем в inline JSON (window.__PRELOADED_STATE__)
      if (!lyrics) {
        const html = pageRes.data;
        const match = html.match(/window\.__PRELOADED_STATE__\s*=\s*JSON\.parse\('(.+?)'\);/s);
        if (match) {
          try {
            const json = JSON.parse(match[1].replace(/\\'/g, "'").replace(/\\\\/g, '\\'));
            const lyricsData = json?.songPage?.lyricsData?.body?.html;
            if (lyricsData) {
              const $l = cheerio.load(lyricsData);
              $l('br').replaceWith('\n');
              lyrics = $l.text().trim();
            }
          } catch (_) {}
        }
      }

      // Fallback 2: ищем любой JSON с lyrics в скриптах
      if (!lyrics) {
        const html = pageRes.data;
        const match = html.match(/"lyrics":\{"body":\{"plain":"([\s\S]+?)"\}/);
        if (match) {
          lyrics = match[1].replace(/\\n/g, '\n').replace(/\\"/g, '"');
        }
      }
    }

    lyrics = lyrics.trim();
    if (!lyrics) return res.status(404).json({ error: 'Не удалось извлечь текст со страницы Genius' });

    // Сохраняем в БД
    const pool = await getPool();
    await pool.query('UPDATE tracks SET lyrics = ? WHERE id = ?', [lyrics, req.params.id]);

    res.json({ lyrics, url: songUrl });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

module.exports = router;
