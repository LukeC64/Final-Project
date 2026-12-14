const {
  ValidationError,
  UniqueConstraintError,
  ForeignKeyConstraintError,
  ConnectionError,
} = require('sequelize');

function describe(err) {
  if (err.type === 'entity.parse.failed') return [400, 'Request body is not valid JSON'];
  // UniqueConstraintError is a kind of ValidationError, so it must be checked first
  if (err instanceof UniqueConstraintError) return [409, 'That resource already exists'];
  if (err instanceof ValidationError) return [400, 'Validation failed', err.errors.map((e) => e.message)];
  if (err instanceof ForeignKeyConstraintError) return [400, 'userId or gameId does not match an existing record'];
  if (err instanceof ConnectionError) return [503, 'Database is unavailable'];
  if (err.status && err.status < 500) return [err.status, err.message, err.details];
  return [500, 'Something went wrong on the server'];
}

// Express knows this is an error handler because it takes four arguments
module.exports = (err, req, res, next) => {
  const [status, message, details] = describe(err);
  if (status >= 500) console.error(err);
  res.status(status).json({ error: { status, message, ...(details && { details }) } });
};
