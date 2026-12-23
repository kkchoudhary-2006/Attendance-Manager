'use strict';

const { handleApi, sendError } = require('../lib/api');

module.exports = async function handler(req, res) {
  try {
    const proto = req.headers['x-forwarded-proto'] || 'https';
    const host = req.headers['x-forwarded-host'] || req.headers.host || 'localhost';
    const url = new URL(req.url, `${proto}://${host}`);
    await handleApi(req, res, url);
  } catch (err) {
    console.error('Vercel API error:', err);
    if (!res.headersSent) {
      const status = err.status || 500;
      sendError(
        res,
        status,
        status < 500 ? err.message : 'Internal server error.',
        err.code || 'INTERNAL_ERROR'
      );
    } else {
      res.end();
    }
  }
};
