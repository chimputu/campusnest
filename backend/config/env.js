const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '..', '.env') });
const { validateEnv } = require('./envSchema');

const parsed = validateEnv(process.env);
if (!parsed.success) {
  const names = [...new Set(parsed.error.issues.map((i) => i.path[0]))];
  console.error('Invalid or missing environment variables: ' + names.join(', '));
  process.exit(1);
}

module.exports = parsed.data;
