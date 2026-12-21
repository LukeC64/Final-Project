const { Op, where, fn, col } = require('sequelize');
const sequelize = require('../database/db');
const HttpError = require('../middleware/HttpError');

// PostgreSQL's LIKE is case-sensitive, SQLite's is not, so pick the case-insensitive one
const likeOp = sequelize.getDialect() === 'postgres' ? Op.iLike : Op.like;

const bad = (errors) => new HttpError(400, 'Invalid query parameters', errors);

// Reads ?name=value as a non-empty string, or undefined when it is absent
function stringParam(query, name) {
  const value = query[name];
  if (value === undefined) return undefined;
  if (typeof value !== 'string' || value.trim() === '') throw bad([`${name} must be a non-empty string`]);
  return value.trim();
}

function integerParam(query, name, { min = -Infinity, max = Infinity } = {}) {
  const value = query[name];
  if (value === undefined) return undefined;
  const number = typeof value === 'string' && value.trim() !== '' ? Number(value) : NaN;
  if (!Number.isInteger(number) || number < min || number > max) throw bad([`${name} must be an integer`]);
  return number;
}

// Case-insensitive exact match on one column
const equalsIgnoreCase = (column, value) => where(fn('lower', col(column)), value.toLowerCase());

// Case-insensitive "contains" match, with % and _ escaped so they are matched literally
const contains = (value) => ({ [likeOp]: `%${value.replace(/[\\%_]/g, '\\$&')}%` });

function parsePagination(query) {
  const page = integerParam(query, 'page', { min: 1 }) ?? 1;
  const limit = integerParam(query, 'limit', { min: 1, max: 100 }) ?? 10;
  return { page, limit, offset: (page - 1) * limit };
}

// ?sort=title or ?sort=-title (descending). Only whitelisted fields are allowed.
function parseSort(query, allowed) {
  const sort = stringParam(query, 'sort');
  if (!sort) return [['id', 'ASC']];
  const field = sort.replace(/^-/, '');
  if (!allowed.includes(field)) throw bad([`sort must be one of: ${allowed.join(', ')} (prefix with - for descending)`]);
  return [[field, sort.startsWith('-') ? 'DESC' : 'ASC'], ['id', 'ASC']];
}

// Runs a paginated, sorted query and wraps the rows with paging details
async function paginate(Model, req, { where: filter = {}, include, sortFields }) {
  const { page, limit, offset } = parsePagination(req.query);
  const order = parseSort(req.query, sortFields);
  const { rows, count } = await Model.findAndCountAll({
    where: filter, include, order, limit, offset, distinct: true,
  });
  return {
    data: rows,
    pagination: { page, limit, total: count, totalPages: Math.ceil(count / limit) },
  };
}

module.exports = { stringParam, integerParam, equalsIgnoreCase, contains, paginate };
