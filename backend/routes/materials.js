const express = require('express');
const router = express.Router();
const db = require('../db');
const auth = require('../middleware/auth');
const multer = require('multer');
const path = require('path');

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, path.join(__dirname, '../../frontend/uploads')),
  filename: (req, file, cb) => cb(null, Date.now() + '-' + file.originalname)
});
const upload = multer({ storage });

// Завантаження файлу через системний провідник -> повертає відносний шлях
router.post('/upload-file', auth(['admin', 'teacher']), upload.single('file'), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'Файл не передано' });
  res.json({ file_url: `uploads/${req.file.filename}` });
});

router.get('/', async (req, res) => {
  const { section, search } = req.query;
  let sql = 'SELECT m.*, u.full_name as uploader_name FROM materials m LEFT JOIN users u ON m.uploaded_by = u.id WHERE 1=1';
  const params = [];
  if (section) { sql += ' AND m.section=?'; params.push(section); }
  if (search) { sql += ' AND (m.title LIKE ? OR m.description LIKE ?)'; params.push(`%${search}%`, `%${search}%`); }
  sql += ' ORDER BY m.section, m.created_at DESC';
  const [rows] = await db.query(sql, params);
  res.json(rows);
});

router.get('/sections', async (req, res) => {
  const [rows] = await db.query('SELECT DISTINCT section FROM materials WHERE section IS NOT NULL ORDER BY section');
  res.json(rows.map(r => r.section));
});

router.post('/', auth(['admin', 'teacher']), async (req, res) => {
  const { title, description, section, file_url, file_type } = req.body;
  if (!title || !file_url) return res.status(400).json({ error: 'Назва і шлях до файлу обов\'язкові' });
  const [result] = await db.query(
    'INSERT INTO materials (title, description, file_url, file_type, section, uploaded_by) VALUES (?,?,?,?,?,?)',
    [title, description, file_url, file_type || 'other', section, req.user.id]
  );
  res.json({ id: result.insertId });
});

router.put('/:id', auth(['admin', 'teacher']), async (req, res) => {
  const { title, description, section, file_type, file_url } = req.body;
  await db.query(
    'UPDATE materials SET title=?, description=?, section=?, file_type=?, file_url=? WHERE id=?',
    [title, description, section, file_type, file_url, req.params.id]
  );
  res.json({ success: true });
});

router.delete('/:id', auth(['admin', 'teacher']), async (req, res) => {
  await db.query('DELETE FROM materials WHERE id=?', [req.params.id]);
  res.json({ success: true });
});

module.exports = router;