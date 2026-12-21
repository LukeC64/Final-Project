const crypto = require('crypto');
const express = require('express');
const jwt = require('jsonwebtoken');
const config = require('../config');
const HttpError = require('../middleware/HttpError');
const validateBody = require('../middleware/validateBody');
const { authenticate } = require('../middleware/auth');
const { User, RevokedToken } = require('../database/models');
const { hashPassword, verifyPassword, assertValidPassword } = require('../utils/password');
const { Op } = require('sequelize');

const router = express.Router();

// Compared against when the email is unknown, so a missing account takes as long to reject
// as a wrong password and cannot be detected by timing
const DUMMY_HASH = '$2b$10$ZMA9wFMceYA6M7EZN9f7TOOwuZxNoM51EBoV1ddGurxGU9P9u/a8e';

router.post('/register', validateBody({
  username: { type: 'string', required: true },
  email: { type: 'string', required: true },
  password: { type: 'string', required: true },
}), async (req, res) => {
  const { username, email, password } = req.body;
  assertValidPassword(password);
  // The role is never read from the request: everyone who registers is a regular user
  const user = await User.create({ username, email, passwordHash: await hashPassword(password) });
  res.status(201).location(`/api/users/${user.id}`).json(user);
});

router.post('/login', validateBody({
  email: { type: 'string', required: true },
  password: { type: 'string', required: true },
}), async (req, res) => {
  const email = req.body.email.trim().toLowerCase();
  const user = await User.scope('withPassword').findOne({ where: { email } });
  const valid = await verifyPassword(req.body.password, user ? user.passwordHash : DUMMY_HASH);
  if (!user || !valid) throw new HttpError(401, 'Invalid email or password');

  const token = jwt.sign({ role: user.role }, config.jwtSecret, {
    algorithm: 'HS256',
    subject: String(user.id),
    expiresIn: config.jwtExpiresIn,
    jwtid: crypto.randomUUID(),
  });
  res.json({ token, tokenType: 'Bearer', expiresIn: config.jwtExpiresIn, user });
});

// Revokes the token that made the request
router.post('/logout', authenticate, async (req, res) => {
  await RevokedToken.findOrCreate({
    where: { jti: req.token.jti },
    defaults: { expiresAt: new Date(req.token.exp * 1000) },
  });
  // Expired tokens are rejected anyway, so their blacklist rows can go
  await RevokedToken.destroy({ where: { expiresAt: { [Op.lt]: new Date() } } });
  res.json({ message: 'Logged out' });
});

router.get('/me', authenticate, (req, res) => {
  res.json(req.user);
});

module.exports = router;
