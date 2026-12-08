// Netlify Function: every /api/* request lands here (see netlify.toml). Set REDIS_URL in Netlify's environment variables.
const { dispatch } = require('../../server/core');

exports.handler = async (event) => {
  const body = event.body && event.isBase64Encoded ? Buffer.from(event.body, 'base64').toString('utf8') : event.body;
  const ip = (event.headers && (event.headers['x-nf-client-connection-ip'] || event.headers['x-forwarded-for'])) || '?';
  const r = await dispatch(event.httpMethod, event.path, event.queryStringParameters || {}, body, ip);
  return { statusCode: r.status, headers: r.headers, body: r.body };
};
