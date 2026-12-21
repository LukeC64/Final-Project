require('dotenv').config({ quiet: true });

const env = process.env.NODE_ENV;

// A missing secret in production would make every token forgeable, so refuse to start
if (env === 'production' && !process.env.JWT_SECRET) {
  throw new Error('JWT_SECRET must be set in production');
}

module.exports = {
  jwtSecret: process.env.JWT_SECRET || 'dev-only-secret-change-me',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '1h',
  // Fewer rounds keep the test suite fast; production uses the usual cost of 10
  bcryptRounds: env === 'test' ? 4 : 10,
};
