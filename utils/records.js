const HttpError = require('../middleware/HttpError');

async function findOr404(Model, id, options) {
  const record = await Model.findByPk(id, options);
  if (!record) throw new HttpError(404, `${Model.name} not found`);
  return record;
}

module.exports = { findOr404 };
