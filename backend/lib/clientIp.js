const { isIP } = require('node:net');
const { ipKeyGenerator } = require('express-rate-limit');

// Netlify overwrites this header at the edge with the connecting client IP.
// x-forwarded-for is not used because a client can set it.
const NETLIFY_IP_HEADER = 'x-nf-client-connection-ip';
// Set only by the Netlify function wrapper so direct Express runs ignore the header.
const NETLIFY_FUNCTION_REQUEST = Symbol('netlifyFunctionRequest');

function normalizeIp(value) {
  if (typeof value !== 'string') return null;
  for (const part of value.split(',')) {
    let ip = part.trim();
    if (!ip) continue;
    const bracketed = ip.match(/^\[([^\]]+)\](?::\d+)?$/);
    if (bracketed) {
      ip = bracketed[1];
    } else {
      const withPort = ip.match(/^(\d{1,3}(?:\.\d{1,3}){3}):\d+$/);
      if (withPort) ip = withPort[1];
    }
    const family = isIP(ip);
    if (!family) continue;
    if (family === 6) {
      const mapped = ip.match(/^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/i);
      if (mapped && isIP(mapped[1]) === 4) ip = mapped[1];
    }
    return ip;
  }
  return null;
}

function headerIp(req) {
  const rawHeader = req.headers && req.headers[NETLIFY_IP_HEADER];
  const headerValue = Array.isArray(rawHeader) ? rawHeader.join(',') : rawHeader;
  return normalizeIp(headerValue);
}

function clientKey(req) {
  const ip = (req[NETLIFY_FUNCTION_REQUEST] ? headerIp(req) : null) || normalizeIp(req.ip);
  return ip ? ipKeyGenerator(ip) : 'unknown';
}

module.exports = { NETLIFY_FUNCTION_REQUEST, clientKey, normalizeIp };
