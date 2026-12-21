require('dotenv').config({ quiet: true });
const path = require('path');
const { Sequelize } = require('sequelize');

let sequelize;

if (process.env.DATABASE_URL) {
  // Production (Render): PostgreSQL, which keeps its data between deploys.
  // Render's internal URL needs no SSL; set DB_SSL=true when using an external URL.
  sequelize = new Sequelize(process.env.DATABASE_URL, {
    dialect: 'postgres',
    logging: false,
    dialectOptions: process.env.DB_SSL === 'true' ? { ssl: { require: true, rejectUnauthorized: false } } : {},
  });
} else {
  // Development and tests: SQLite
  const storage = process.env.DB_STORAGE || 'database/backlog.sqlite';
  sequelize = new Sequelize({
    dialect: 'sqlite',
    // ':memory:' is a throwaway database used by the tests
    storage: storage === ':memory:' ? storage : path.resolve(__dirname, '..', storage),
    logging: false,
  });
}

module.exports = sequelize;
