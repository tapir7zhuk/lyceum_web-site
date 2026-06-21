const jwt = require('jsonwebtoken');
require('dotenv').config();

module.exports = (roles = []) => {
  return (req, res, next) => {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) return res.status(401).json({ error: 'Не авторизовано' });

    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      if (roles.length && !roles.includes(decoded.role)) {
        return res.status(403).json({ error: 'Немає доступу' });
      }
      req.user = decoded;
      next();
    } catch {
      res.status(401).json({ error: 'Невірний токен' });
    }
  };
};