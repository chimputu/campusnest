const serverless = require('serverless-http');
const app = require('../../backend/app');
const { NETLIFY_FUNCTION_REQUEST } = require('../../backend/lib/clientIp');

module.exports.handler = serverless(app, {
  request: { [NETLIFY_FUNCTION_REQUEST]: true }
});
