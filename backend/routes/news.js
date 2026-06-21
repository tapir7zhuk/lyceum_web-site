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

// Завантаження фото через системний провідник -> повертає відносний шлях
router.post('/upload-image', auth(['admin', 'teacher']), upload.single('file'), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'Файл не передано' });
  res.json({ image_url: `uploads/${req.file.filename}` });
});

router.get('/', async (req, res) => {
  const [rows] = await db.query(
    'SELECT n.*, u.full_name as author_name FROM news n LEFT JOIN users u ON n.author_id = u.id ORDER BY n.created_at DESC'
  );
  res.json(rows);
});

router.get('/:id', async (req, res) => {
  const [rows] = await db.query(
    'SELECT n.*, u.full_name as author_name FROM news n LEFT JOIN users u ON n.author_id = u.id WHERE n.id = ?',
    [req.params.id]
  );
  if (!rows.length) return res.status(404).json({ error: 'Не знайдено' });
  res.json(rows[0]);
});

router.post('/', auth(['admin', 'teacher']), async (req, res) => {
  const { title, content, image_url } = req.body;
  const [result] = await db.query(
    'INSERT INTO news (title, content, image_url, author_id) VALUES (?, ?, ?, ?)',
    [title, content, image_url, req.user.id]
  );
  res.json({ id: result.insertId });
});

router.put('/:id', auth(['admin', 'teacher']), async (req, res) => {
  const { title, content, image_url } = req.body;
  await db.query(
    'UPDATE news SET title=?, content=?, image_url=? WHERE id=?',
    [title, content, image_url, req.params.id]
  );
  res.json({ success: true });
});

router.delete('/:id', auth(['admin']), async (req, res) => {
  await db.query('DELETE FROM news WHERE id=?', [req.params.id]);
  res.json({ success: true });
});

module.exports = router;