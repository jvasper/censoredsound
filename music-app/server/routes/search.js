const router = require('express').Router();
const { getPool } = require('../db');

router.get('/', async (req, res) => {
  const { q } = req.query;
  if (!q || q.trim().length < 1) return res.json({ tracks: [], albums: [], artists: [] });
  const pool = await getPool();
  const like = `%${q.trim()}%`;

  const [tracks] = await pool.query(`
    SELECT t.*, COALESCE(t.cover, al.cover) as cover,
      GROUP_CONCAT(CONCAT(a.id, ':', a.name, ':', COALESCE(a.avatar,'')) SEPARATOR '|') as artists_raw
    FROM tracks t
    LEFT JOIN albums al ON al.id = t.album_id
    LEFT JOIN track_artists ta ON ta.track_id = t.id
    LEFT JOIN artists a ON a.id = ta.artist_id
    WHERE t.title LIKE ?
    GROUP BY t.id
    ORDER BY t.plays DESC
    LIMIT 20
  `, [like]);

  const [albums] = await pool.query(`
    SELECT al.*, ar.name as artist_name, ar.id as artist_id_ref,
      COALESCE(SUM(t.plays), 0) as total_plays
    FROM albums al
    LEFT JOIN artists ar ON ar.id = al.artist_id
    LEFT JOIN tracks t ON t.album_id = al.id
    WHERE al.title LIKE ?
    GROUP BY al.id
    ORDER BY total_plays DESC
    LIMIT 10
  `, [like]);

  const [artists] = await pool.query(`
    SELECT a.*, COALESCE(SUM(t.plays), 0) as total_plays
    FROM artists a
    LEFT JOIN track_artists ta ON ta.artist_id = a.id
    LEFT JOIN tracks t ON t.id = ta.track_id
    WHERE a.name LIKE ?
    GROUP BY a.id
    ORDER BY total_plays DESC
    LIMIT 5
  `, [like]);

  res.json({
    tracks: tracks.map(parseArtists),
    albums,
    artists
  });
});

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

module.exports = router;
