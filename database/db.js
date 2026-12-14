require('dotenv').config({ quiet: true });
const path = require('path');
const { Sequelize } = require('sequelize');

const storage = process.env.DB_STORAGE || 'database/backlog.sqlite';

const sequelize = new Sequelize({
  dialect: 'sqlite',
  // ':memory:' is a throwaway database used by the tests
  storage: storage === ':memory:' ? storage : path.resolve(__dirname, '..', storage),
  logging: false,
});

module.exports = sequelize;
