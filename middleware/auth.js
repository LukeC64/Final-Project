const jwt = require('jsonwebtoken');
const config = require('../config');
const HttpError = require('./HttpError');
const { User, RevokedToken } = require('../database/models');

// Requires "Authorization: Bearer <token>". On success, req.user is the current user record
// (loaded fresh, so a deleted user or a changed role takes effect immediately).
async function authenticate(req, res, next) {
  const [scheme, token] = (req.get('Authorization') || '').split(' ');
  if (scheme !== 'Bearer' || !token) {
    throw new HttpError(401, 'Authentication required. Send an "Authorization: Bearer <token>" header');
  }

  let payload;
  try {
    payload = jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'] });
  } catch (err) {
    throw new HttpError(401, err.name === 'TokenExpiredError' ? 'Token has expired' : 'Invalid token');
  }

  if (await RevokedToken.findByPk(payload.jti)) throw new HttpError(401, 'Token has been logged out');

  const user = await User.findByPk(payload.sub);
  if (!user) throw new HttpError(401, 'The user for this token no longer exists');

  req.user = user;
  req.token = payload;
  next();
}

// Role check, used after authenticate: authorize('admin')
const authorize = (...roles) => (req, res, next) => {
  if (!roles.includes(req.user.role)) {
    return next(new HttpError(403, 'You do not have permission to do that'));
  }
  next();
};

// Ownership check: admins can touch anything, everyone else only their own records
function assertOwnerOrAdmin(req, ownerId) {
  if (req.user.role !== 'admin' && req.user.id !== ownerId) {
    throw new HttpError(403, 'You can only access your own data');
  }
}

module.exports = { authenticate, authorize, assertOwnerOrAdmin };
