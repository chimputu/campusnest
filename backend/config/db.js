const { Pool, types } = require('pg');
types.setTypeParser(20, (v) => (v === null ? null : parseInt(v, 10)));   // BIGINT -> number
types.setTypeParser(1700, (v) => (v === null ? null : parseFloat(v)));   // NUMERIC -> float

require('dotenv').config({ path: require('path').join(__dirname, '..', '..', '.env') });

const isServerless = Boolean(
  process.env.AWS_LAMBDA_FUNCTION_NAME || process.env.NETLIFY || process.env.VERCEL
);
const maxFromEnv = parseInt(process.env.DB_POOL_MAX, 10);
const max = Number.isFinite(maxFromEnv) && maxFromEnv > 0 ? maxFromEnv : (isServerless ? 1 : 10);
const useSsl = String(process.env.DB_SSL || '').toLowerCase() === 'true';
const databaseUrl = String(process.env.DATABASE_URL || '').trim();

const poolConfig = databaseUrl
  ? { connectionString: databaseUrl }
  : {
      host: process.env.DB_HOST,
      port: process.env.DB_PORT,
      database: process.env.DB_NAME,
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD
    };

poolConfig.max = max;
poolConfig.connectionTimeoutMillis = 10000;

if (isServerless) {
  // Let the serverless runtime freeze the process between requests.
  poolConfig.idleTimeoutMillis = 10000;
  poolConfig.allowExitOnIdle = true;
}

if (useSsl) {
  // Most hosted PostgreSQL providers require TLS.
  poolConfig.ssl = { rejectUnauthorized: false };
}

const pool = new Pool(poolConfig);

// Test database connection
pool.on('connect', () => {
  console.log('Connected to PostgreSQL database.');
});

pool.on('error', (err) => {
  console.error('Unexpected PostgreSQL error:', err);
});

module.exports = pool;
