const env = require('./env');

function toOrigin(value) {
  if (!value) return null;
  try { return new URL(value).origin; } catch (_) { return null; }
}

// The configured client origin, plus the URLs Netlify assigns to this deploy
// (production URL, deploy preview and branch URLs) so previews also work.
const allowedOrigins = [...new Set(
  [env.CLIENT_ORIGIN, process.env.URL, process.env.DEPLOY_PRIME_URL, process.env.DEPLOY_URL]
    .map(toOrigin)
    .filter(Boolean)
)];

module.exports = { allowedOrigins };
