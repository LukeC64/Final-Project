const crudRouter = require('./crudRouter');
const { Review } = require('../database/models');

module.exports = crudRouter(Review, {
  userId: { type: 'integer', required: true },
  gameId: { type: 'integer', required: true },
  score: { type: 'integer', required: true },
  comment: { type: 'string', required: true },
});
