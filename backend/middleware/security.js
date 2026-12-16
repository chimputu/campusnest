const { allowedOrigins } = require('../config/origins');

function checkOrigin(req, res, next) {
  if (!['POST', 'PATCH', 'PUT', 'DELETE'].includes(req.method)) return next();
  const origin = req.get('origin');
  if (!origin) return next();
  if (!allowedOrigins.includes(origin)) return res.status(403).json({ error: 'forbidden' });
  return next();
}

module.exports = { checkOrigin };
