const router = require('express').Router();
const { getPool } = require('../db');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { adminMiddleware } = require('../middleware/auth');

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = path.join(__dirname, '../uploads/covers');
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

// Сохранить авторов альбома
async function saveAlbumArtists(pool, albumId, artistIds) {
  await pool.query('DELETE FROM album_artists WHERE album_id = ?', [albumId]);
  const ids = Array.isArray(artistIds) ? artistIds : artistIds ? [artistIds] : [];
  for (const id of ids) {
    await pool.query('INSERT IGNORE INTO album_artists (album_id, artist_id) VALUES (?, ?)', [albumId, id]);
  }
}

// Получить авторов альбома
async function getAlbumArtists(pool, albumId) {
  const [rows] = await pool.query(`
    SELECT a.id, a.name, a.avatar FROM artists a
    JOIN album_artists aa ON aa.artist_id = a.id
    WHERE aa.album_id = ?
  `, [albumId]);
  return rows;
}

router.get('/all', async (req, res) => {
  const pool = await getPool();
  const [rows] = await pool.query('SELECT * FROM albums ORDER BY created_at DESC');
  for (const row of rows) {
    row.album_artists = await getAlbumArtists(pool, row.id);
  }
  res.json(rows);
});

router.get('/popular', async (req, res) => {
  const pool = await getPool();
  const [rows] = await pool.query(`
    SELECT al.*, COALESCE(SUM(t.plays), 0) as total_plays
    FROM albums al
    LEFT JOIN tracks t ON t.album_id = al.id
    WHERE al.type = 'album'
    GROUP BY al.id
    ORDER BY total_plays DESC
    LIMIT 5
  `);
  // Добавляем авторов
  for (const row of rows) {
    row.album_artists = await getAlbumArtists(pool, row.id);
  }
  res.json(rows);
});

router.get('/new', async (req, res) => {
  const pool = await getPool();
  const [rows] = await pool.query(`
    SELECT al.id, al.title, al.cover, al.type, al.created_at,
      ar.name as artist_name, ar.id as artist_id_ref
    FROM albums al
    LEFT JOIN artists ar ON ar.id = al.artist_id
    UNION ALL
    SELECT t.id, t.title, t.cover, 'single' as type, t.created_at,
      ar.name as artist_name, ar.id as artist_id_ref
    FROM tracks t
    JOIN track_artists ta ON ta.track_id = t.id AND ta.is_primary = 1
    JOIN artists ar ON ar.id = ta.artist_id
    WHERE t.release_type = 'single'
    ORDER BY created_at DESC
    LIMIT 5
  `);
  res.json(rows);
});

router.get('/', async (req, res) => {
  const { artist_id, type } = req.query;
  const pool = await getPool();
  let sql = 'SELECT * FROM albums WHERE 1=1';
  const params = [];
  if (artist_id) { sql += ' AND artist_id = ?'; params.push(artist_id); }
  if (type) { sql += ' AND type = ?'; params.push(type); }
  sql += ' ORDER BY created_at DESC';
  const [rows] = await pool.query(sql, params);
  res.json(rows);
});

router.get('/:id', async (req, res) => {
  const pool = await getPool();
  const [[album]] = await pool.query('SELECT * FROM albums WHERE id = ?', [req.params.id]);
  if (!album) return res.status(404).json({ error: 'Not found' });
  const [tracks] = await pool.query(`
    SELECT t.*, COALESCE(t.cover, al.cover) as cover,
      GROUP_CONCAT(CONCAT(a.id, ':', a.name, ':', COALESCE(a.avatar,'')) SEPARATOR '|') as artists_raw
    FROM tracks t
    LEFT JOIN albums al ON al.id = t.album_id
    LEFT JOIN track_artists ta ON ta.track_id = t.id
    LEFT JOIN artists a ON a.id = ta.artist_id
    WHERE t.album_id = ? GROUP BY t.id ORDER BY t.id
  `, [req.params.id]);
  const [[{ total_plays }]] = await pool.query(
    'SELECT COALESCE(SUM(plays), 0) as total_plays FROM tracks WHERE album_id = ?',
    [req.params.id]
  );
  const album_artists = await getAlbumArtists(pool, req.params.id);
  res.json({ ...album, total_plays, album_artists, tracks: tracks.map(parseArtists) });
});

router.post('/', adminMiddleware, upload.single('cover'), async (req, res) => {
  const { title, type, artist_id, artist_ids } = req.body;
  const cover = req.file ? `/uploads/covers/${req.file.filename}` : null;
  const pool = await getPool();
  const [result] = await pool.query(
    'INSERT INTO albums (title, cover, type, artist_id) VALUES (?, ?, ?, ?)',
    [title, cover, type || 'album', artist_id || null]
  );
  const albumId = result.insertId;
  // Сохраняем авторов: artist_ids имеет приоритет, иначе fallback на artist_id
  const ids = artist_ids ? artist_ids : (artist_id ? [artist_id] : []);
  await saveAlbumArtists(pool, albumId, ids);
  const album_artists = await getAlbumArtists(pool, albumId);
  res.json({ id: albumId, title, cover, type: type || 'album', artist_id, album_artists });
});

router.put('/:id', adminMiddleware, upload.single('cover'), async (req, res) => {
  const pool = await getPool();
  const [[album]] = await pool.query('SELECT * FROM albums WHERE id = ?', [req.params.id]);
  if (!album) return res.status(404).json({ error: 'Not found' });
  const title = req.body.title || album.title;
  const type = req.body.type || album.type;
  const cover = req.file ? `/uploads/covers/${req.file.filename}` : album.cover;
  await pool.query('UPDATE albums SET title=?, cover=?, type=? WHERE id=?', [title, cover, type, req.params.id]);
  if (req.body.artist_ids !== undefined) {
    await saveAlbumArtists(pool, req.params.id, req.body.artist_ids);
  }
  const album_artists = await getAlbumArtists(pool, req.params.id);
  res.json({ ...album, title, cover, type, album_artists });
});

router.post('/:id/apply-cover', adminMiddleware, async (req, res) => {
  const pool = await getPool();
  const [[album]] = await pool.query('SELECT * FROM albums WHERE id = ?', [req.params.id]);
  if (!album) return res.status(404).json({ error: 'Not found' });
  if (!album.cover) return res.status(400).json({ error: 'У альбома нет обложки' });
  const [result] = await pool.query('UPDATE tracks SET cover = ? WHERE album_id = ?', [album.cover, req.params.id]);
  res.json({ ok: true, updated: result.affectedRows });
});

router.delete('/:id', adminMiddleware, async (req, res) => {
  const pool = await getPool();
  const [[album]] = await pool.query('SELECT * FROM albums WHERE id = ?', [req.params.id]);
  if (!album) return res.status(404).json({ error: 'Not found' });
  await pool.query('DELETE FROM tracks WHERE album_id = ?', [req.params.id]);
  await pool.query('DELETE FROM albums WHERE id = ?', [req.params.id]);
  res.json({ ok: true });
});

module.exports = router;
