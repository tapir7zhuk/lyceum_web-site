const express = require('express');
const cors = require('cors');
const path = require('path');
require('dotenv').config();

const app = express();

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '../frontend')));

// Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/news', require('./routes/news'));
app.use('/api/schedule', require('./routes/schedule'));
app.use('/api/materials', require('./routes/materials'));
app.use('/api/admin', require('./routes/admin'));

// Лічильник відвідувань
const db = require('./db');
app.use(async (req, res, next) => {
  if (!req.path.startsWith('/api')) {
    try {
      await db.query('INSERT INTO visits (page, ip_address) VALUES (?, ?)',
        [req.path, req.ip]);
    } catch (e) {}
  }
  next();
});

app.get('/{*path}', (req, res) => {
  res.sendFile(path.join(__dirname, '../frontend/index.html'));
});

const PORT = process.env.PORT || 3000;
if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Сервер запущено на http://localhost:${PORT}`);
  });
}

module.exports = app;