const HttpError = require('./HttpError');

module.exports = (req, res, next, id) => {
  if (!/^[1-9]\d*$/.test(id)) return next(new HttpError(400, 'id must be a positive integer'));
  next();
};
