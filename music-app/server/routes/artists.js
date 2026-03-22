const router = require('express').Router();
const { getPool } = require('../db');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { adminMiddleware } = require('../middleware/auth');

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = path.join(__dirname, '../uploads/avatars');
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

router.get('/', async (req, res) => {
  const pool = await getPool();
  const [rows] = await pool.query('SELECT * FROM artists ORDER BY name');
  res.json(rows);
});

router.get('/popular', async (req, res) => {
  const pool = await getPool();
  const [rows] = await pool.query(`
    SELECT a.*, COALESCE(SUM(t.plays), 0) as total_plays
    FROM artists a
    LEFT JOIN track_artists ta ON ta.artist_id = a.id
    LEFT JOIN tracks t ON t.id = ta.track_id
    GROUP BY a.id ORDER BY total_plays DESC LIMIT 10
  `);
  res.json(rows);
});

router.get('/:id', async (req, res) => {
  const pool = await getPool();
  const [[artist]] = await pool.query('SELECT * FROM artists WHERE id = ?', [req.params.id]);
  if (!artist) return res.status(404).json({ error: 'Not found' });

  const [[stats]] = await pool.query(`
    SELECT
      COALESCE(SUM(t.plays), 0) as total_plays,
      COALESCE(SUM(CASE WHEN tp.played_at >= DATE_SUB(NOW(), INTERVAL 30 DAY) THEN 1 ELSE 0 END), 0) as monthly_plays
    FROM tracks t
    JOIN track_artists ta ON ta.track_id = t.id AND ta.artist_id = ?
    LEFT JOIN track_plays tp ON tp.track_id = t.id
  `, [req.params.id]);

  res.json({ ...artist, total_plays: stats.total_plays, monthly_plays: stats.monthly_plays });
});

router.get('/:id/tracks', async (req, res) => {
  const { sort = 'plays', limit } = req.query;
  const sortCol = sort === 'plays' ? 't.plays' : 't.created_at';
  const pool = await getPool();
  let sql = `
    SELECT t.*, COALESCE(t.cover, al.cover) as cover, al.title as album_title,
      GROUP_CONCAT(CONCAT(a2.id, ':', a2.name, ':', COALESCE(a2.avatar,'')) SEPARATOR '|') as artists_raw
    FROM tracks t
    JOIN track_artists ta ON ta.track_id = t.id AND ta.artist_id = ?
    LEFT JOIN albums al ON al.id = t.album_id
    LEFT JOIN track_artists ta2 ON ta2.track_id = t.id
    LEFT JOIN artists a2 ON a2.id = ta2.artist_id
    GROUP BY t.id ORDER BY ${sortCol} DESC
  `;
  const params = [req.params.id];
  if (limit) { sql += ' LIMIT ?'; params.push(parseInt(limit)); }
  const [rows] = await pool.query(sql, params);
  res.json(rows.map(parseArtists));
});

router.get('/:id/albums', async (req, res) => {
  const pool = await getPool();
  const artistId = req.params.id;

  // Альбомы где артист является автором (в album_artists)
  const [ownAlbums] = await pool.query(`
    SELECT DISTINCT al.*
    FROM albums al
    JOIN album_artists aa ON aa.album_id = al.id AND aa.artist_id = ?
    WHERE al.type IN ('album', 'ep')
    ORDER BY al.created_at DESC
  `, [artistId]);

  // Альбомы где артист участвует в треках, но НЕ является автором
  const [featAlbums] = await pool.query(`
    SELECT DISTINCT al.*
    FROM albums al
    WHERE al.type IN ('album', 'ep')
      AND al.id IN (
        SELECT t.album_id FROM tracks t
        JOIN track_artists ta ON ta.track_id = t.id AND ta.artist_id = ?
        WHERE t.album_id IS NOT NULL
      )
      AND al.id NOT IN (
        SELECT album_id FROM album_artists WHERE artist_id = ?
      )
    ORDER BY al.created_at DESC
  `, [artistId, artistId]);

  // Добавляем авторов к каждому альбому
  for (const al of [...ownAlbums, ...featAlbums]) {
    al.album_artists = await pool.query(`
      SELECT a.id, a.name FROM artists a
      JOIN album_artists aa ON aa.artist_id = a.id
      WHERE aa.album_id = ?
    `, [al.id]).then(([rows]) => rows);
  }

  // Синглы — треки артиста с release_type = 'single'
  const [singles] = await pool.query(`
    SELECT t.id, t.title, COALESCE(t.cover, al.cover) as cover, t.release_type, t.created_at
    FROM tracks t
    JOIN track_artists ta ON ta.track_id = t.id AND ta.artist_id = ?
    LEFT JOIN albums al ON al.id = t.album_id
    WHERE t.release_type = 'single'
    ORDER BY t.created_at DESC
  `, [artistId]);

  res.json({
    albums: ownAlbums.filter(a => a.type === 'album'),
    eps: ownAlbums.filter(a => a.type === 'ep'),
    singles,
    feat_albums: featAlbums.filter(a => a.type === 'album'),
    feat_eps: featAlbums.filter(a => a.type === 'ep'),
  });
});

router.patch('/:id/verified', adminMiddleware, async (req, res) => {
  const pool = await getPool();
  const [[artist]] = await pool.query('SELECT * FROM artists WHERE id = ?', [req.params.id]);
  if (!artist) return res.status(404).json({ error: 'Not found' });
  // Если передан явный value — используем его, иначе toggle
  const newVal = req.body.value !== undefined ? (req.body.value ? 1 : 0) : (artist.verified ? 0 : 1);
  await pool.query('UPDATE artists SET verified = ? WHERE id = ?', [newVal, req.params.id]);
  res.json({ verified: newVal });
});

router.post('/', adminMiddleware, upload.single('avatar'), async (req, res) => {
  const { name } = req.body;
  const avatar = req.file ? `/uploads/avatars/${req.file.filename}` : null;
  const pool = await getPool();
  const [result] = await pool.query('INSERT INTO artists (name, avatar) VALUES (?, ?)', [name, avatar]);
  res.json({ id: result.insertId, name, avatar });
});

router.put('/:id', adminMiddleware, upload.single('avatar'), async (req, res) => {
  const pool = await getPool();
  const [[artist]] = await pool.query('SELECT * FROM artists WHERE id = ?', [req.params.id]);
  if (!artist) return res.status(404).json({ error: 'Not found' });
  const name = req.body.name || artist.name;
  const avatar = req.file ? `/uploads/avatars/${req.file.filename}` : artist.avatar;
  const verified = req.body.verified !== undefined ? parseInt(req.body.verified) : artist.verified;
  await pool.query('UPDATE artists SET name = ?, avatar = ?, verified = ? WHERE id = ?', [name, avatar, verified, req.params.id]);
  res.json({ id: parseInt(req.params.id), name, avatar, verified });
});

module.exports = router;
