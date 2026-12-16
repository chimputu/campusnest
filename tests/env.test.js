const { test } = require('node:test');
const assert = require('node:assert/strict');
const { validateEnv } = require('../backend/config/envSchema');

const base = {
  JWT_SECRET: 'test-secret-with-at-least-thirty-two-chars',
  ADMIN_EMAIL: 'admin@example.com',
  ADMIN_PASSWORD: 'admin-password-123'
};

test('accepts DATABASE_URL only', () => {
  const result = validateEnv({
    ...base,
    DATABASE_URL: 'postgresql://user:pass@db.example.com:5432/campusnest?sslmode=require'
  });
  assert.equal(result.success, true);
  assert.equal(result.data.DB_HOST, undefined);
  assert.equal(result.data.DB_POOL_MAX, undefined);
});

test('accepts DB_* only', () => {
  const result = validateEnv({
    ...base,
    DB_HOST: 'localhost',
    DB_PORT: '5432',
    DB_NAME: 'campusnest',
    DB_USER: 'postgres',
    DB_PASSWORD: 'secret'
  });
  assert.equal(result.success, true);
  assert.equal(result.data.DATABASE_URL, undefined);
  assert.equal(result.data.DB_HOST, 'localhost');
  assert.equal(result.data.DB_SSL, false);
});

test('rejects missing connection values', () => {
  const result = validateEnv(base);
  assert.equal(result.success, false);
  const names = new Set(result.error.issues.map((issue) => issue.path[0]));
  for (const key of ['DB_HOST', 'DB_PORT', 'DB_NAME', 'DB_USER', 'DB_PASSWORD']) {
    assert.ok(names.has(key), key);
  }
});

test('treats empty optional values as unset', () => {
  const withUrl = validateEnv({
    ...base,
    DATABASE_URL: 'postgresql://user:pass@db.example.com:5432/campusnest',
    DB_HOST: '',
    DB_PORT: '',
    DB_NAME: '',
    DB_USER: '',
    DB_PASSWORD: '',
    DB_SSL: '',
    DB_POOL_MAX: ''
  });
  assert.equal(withUrl.success, true);
  assert.equal(withUrl.data.DB_HOST, undefined);
  assert.equal(withUrl.data.DB_SSL, false);
  assert.equal(withUrl.data.DB_POOL_MAX, undefined);

  const withDb = validateEnv({
    ...base,
    DB_HOST: 'localhost',
    DB_PORT: '5432',
    DB_NAME: 'campusnest',
    DB_USER: 'postgres',
    DB_PASSWORD: 'secret',
    DB_POOL_MAX: '  '
  });
  assert.equal(withDb.success, true);
  assert.equal(withDb.data.DB_POOL_MAX, undefined);
});
