const HttpError = require('./HttpError');

const typeChecks = {
  string: (value) => typeof value === 'string',
  integer: (value) => Number.isInteger(value),
  number: (value) => Number.isFinite(value),
};

// Checks required fields and data types before anything reaches the database.
// Only fields listed in the schema are kept, so clients cannot set id or timestamps.
module.exports = (schema) => (req, res, next) => {
  const body = req.body;
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return next(new HttpError(400, 'Request body must be a JSON object'));
  }

  const errors = [];
  const data = {};

  for (const [field, rule] of Object.entries(schema)) {
    const value = body[field];

    if (value === undefined || value === null) {
      if (rule.required) errors.push(`${field} is required`);
      // Optional fields fall back to their default (PUT replaces the whole resource)
      else data[field] = rule.default ?? null;
    } else if (!typeChecks[rule.type](value)) {
      errors.push(`${field} must be of type ${rule.type}`);
    } else {
      data[field] = value;
    }
  }

  if (errors.length) return next(new HttpError(400, 'Validation failed', errors));

  req.body = data;
  next();
};
