const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../db');
const auth = require('../middleware/auth');
require('dotenv').config();

// Логін
router.post('/login', async (req, res) => {
  const { username, password } = req.body;
  try {
    const [rows] = await db.query('SELECT * FROM users WHERE username = ?', [username]);
    if (!rows.length) return res.status(401).json({ error: 'Невірний логін або пароль' });

    const user = rows[0];
    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) return res.status(401).json({ error: 'Невірний логін або пароль' });

    const token = jwt.sign(
      { id: user.id, username: user.username, role: user.role, full_name: user.full_name },
      process.env.JWT_SECRET,
      { expiresIn: '24h' }
    );
    res.json({ token, role: user.role, full_name: user.full_name, id: user.id });
  } catch (e) {
    res.status(500).json({ error: 'Помилка сервера' });
  }
});

// Самостійна реєстрація (публічна, без токену) — завжди створює роль "student"
router.post('/register-self', async (req, res) => {
  const { username, password, full_name } = req.body;
  if (!username || !password || !full_name) {
    return res.status(400).json({ error: 'Заповніть всі поля' });
  }
  try {
    const hash = await bcrypt.hash(password, 10);
    await db.query(
      'INSERT INTO users (username, password_hash, full_name, role) VALUES (?, ?, ?, ?)',
      [username, hash, full_name, 'student']
    );
    res.json({ success: true });
  } catch (e) {
    res.status(400).json({ error: 'Такий логін вже зайнятий' });
  }
});

// Реєстрація через адміна (з будь-якою роллю)
router.post('/register', auth(['admin']), async (req, res) => {
  const { username, password, full_name, role } = req.body;
  try {
    const hash = await bcrypt.hash(password, 10);
    await db.query(
      'INSERT INTO users (username, password_hash, full_name, role) VALUES (?, ?, ?, ?)',
      [username, hash, full_name, role || 'student']
    );
    res.json({ success: true });
  } catch (e) {
    res.status(500).json({ error: 'Користувач вже існує або помилка сервера' });
  }
});

// Підвищення/зміна ролі користувача (тільки адмін)
router.put('/promote/:id', auth(['admin']), async (req, res) => {
  const { role } = req.body;
  if (!['admin', 'teacher', 'student'].includes(role)) {
    return res.status(400).json({ error: 'Невірна роль' });
  }
  try {
    await db.query('UPDATE users SET role=? WHERE id=?', [role, req.params.id]);
    res.json({ success: true });
  } catch (e) {
    res.status(500).json({ error: 'Помилка сервера' });
  }
});

// Список користувачів-учнів (для пошуку при підвищенні) — тільки адмін
router.get('/users-list', auth(['admin']), async (req, res) => {
  const [rows] = await db.query('SELECT id, username, full_name, role, created_at FROM users ORDER BY id');
  res.json(rows);
});

module.exports = router;