/**
 * CSRF Token endpoint
 * Provides CSRF token for authenticated users
 */

const express = require('express');
const router = express.Router();
const crypto = require('crypto');

router.get('/csrf-token', (req, res) => {
  if (!req.session) {
    req.session = {};
  }
  if (!req.session.csrfToken) {
    req.session.csrfToken = crypto.randomBytes(32).toString('hex');
  }

  res.setHeader('X-CSRF-Token', req.session.csrfToken);
  res.json({
    success: true,
    csrf_token: req.session.csrfToken
  });
});

module.exports = router;
