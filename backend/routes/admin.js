const express = require('express');
const router = express.Router();
const db = require('../db');
const auth = require('../middleware/auth');

router.get('/stats', auth(['admin']), async (req, res) => {
  const [visits] = await db.query(
    'SELECT DATE(visited_at) as date, COUNT(*) as count FROM visits WHERE visited_at >= DATE_SUB(NOW(), INTERVAL 7 DAY) GROUP BY DATE(visited_at) ORDER BY date'
  );
  const [users] = await db.query(
    'SELECT role, COUNT(*) as count FROM users GROUP BY role'
  );
  const [total_visits] = await db.query('SELECT COUNT(*) as count FROM visits');
  res.json({ visits, users, total_visits: total_visits[0].count });
});

router.post('/query', auth(['admin']), async (req, res) => {
  const { sql } = req.body;
  try {
    const [rows] = await db.query(sql);
    res.json({ rows });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

module.exports = router;