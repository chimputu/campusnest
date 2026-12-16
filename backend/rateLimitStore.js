const { Pool } = require('pg');
const pool = require('./config/db');

class RateLimitStore {
  async increment(key) {
    await pool.query(
      `INSERT INTO rate_limits (key, count, window_reset) VALUES ($1, 1, NOW() + INTERVAL '15 minutes')
       ON CONFLICT (key) DO UPDATE SET count = rate_limits.count + 1, window_reset = GREATEST(rate_limits.window_reset, NOW() + INTERVAL '15 minutes')`,
      [key]
    );
    const { rows } = await pool.query(
      'SELECT count FROM rate_limits WHERE key = $1 AND window_reset > NOW()',
      [key]
    );
    const count = rows.length ? parseInt(rows[0].count, 10) : 0;
    return { totalHits: count, resetTime: new Date(Date.now() + 15 * 60 * 1000) };
  }

  get(key, cb) {
    pool.query(
      'SELECT count FROM rate_limits WHERE key = $1 AND window_reset > NOW()',
      [key],
      (err, res) => {
        if (err) return cb(err);
        const count = res.rows.length ? parseInt(res.rows[0].count, 10) : 0;
        cb(null, count, new Date(Date.now() + 15 * 60 * 1000));
      }
    );
  }

  set(key, value, cb) {
    pool.query(
      `INSERT INTO rate_limits (key, count, window_reset) VALUES ($1, $2, NOW() + INTERVAL '15 minutes')
       ON CONFLICT (key) DO UPDATE SET count = $2, window_reset = GREATEST(rate_limits.window_reset, NOW() + INTERVAL '15 minutes')`,
      [key, value],
      (err, res) => {
        if (err) return cb(err);
        cb(null, value);
      }
    );
  }

  decrement(key, cb) {
    pool.query(
      `UPDATE rate_limits SET count = GREATEST(count - 1, 0) WHERE key = $1 AND window_reset > NOW()`,
      [key],
      (err, res) => {
        if (err) return cb(err);
        pool.query(
          'SELECT count FROM rate_limits WHERE key = $1 AND window_reset > NOW()',
          [key],
          (err2, res2) => {
            if (err2) return cb(err2);
            const count = res2.rows.length ? parseInt(res2.rows[0].count, 10) : 0;
            cb(null, count);
          }
        );
      }
    );
  }

  resetKey(key, cb) {
    pool.query('DELETE FROM rate_limits WHERE key = $1', [key], (err, res) => {
      if (err) return cb(err);
      cb(null, 0);
    });
  }

  resetAll(cb) {
    pool.query('DELETE FROM rate_limits', (err, res) => {
      if (err) return cb(err);
      cb(null, true);
    });
  }
}

function storeKey(req) {
  const { clientKey } = require('../lib/clientIp');
  return clientKey(req);
}

module.exports = RateLimitStore;