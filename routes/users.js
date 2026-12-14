const crudRouter = require('./crudRouter');
const { User } = require('../database/models');

module.exports = crudRouter(User, {
  username: { type: 'string', required: true },
  email: { type: 'string', required: true },
  role: { type: 'string', default: 'user' },
});
