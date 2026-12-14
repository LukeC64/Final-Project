const crudRouter = require('./crudRouter');
const { Game } = require('../database/models');

module.exports = crudRouter(Game, {
  title: { type: 'string', required: true },
  genre: { type: 'string', required: true },
  platform: { type: 'string', required: true },
  releaseYear: { type: 'integer' },
  developer: { type: 'string' },
});
