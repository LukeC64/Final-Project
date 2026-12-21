const bcrypt = require('bcryptjs');
const config = require('../config');
const HttpError = require('../middleware/HttpError');

// bcrypt only reads the first 72 bytes of a password
const MIN_LENGTH = 8;
const MAX_LENGTH = 72;

const hashPassword = (password) => bcrypt.hash(password, config.bcryptRounds);
const verifyPassword = (password, hash) => bcrypt.compare(password, hash);

function assertValidPassword(password) {
  if (password.length < MIN_LENGTH || password.length > MAX_LENGTH) {
    throw new HttpError(400, 'Validation failed', [`password must be ${MIN_LENGTH}-${MAX_LENGTH} characters`]);
  }
}

module.exports = { hashPassword, verifyPassword, assertValidPassword };
