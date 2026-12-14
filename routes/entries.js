const crudRouter = require('./crudRouter');
const { Entry } = require('../database/models');

module.exports = crudRouter(Entry, {
  userId: { type: 'integer', required: true },
  gameId: { type: 'integer', required: true },
  status: { type: 'string', default: 'backlog' },
  hoursPlayed: { type: 'number', default: 0 },
  rating: { type: 'integer' },
});
