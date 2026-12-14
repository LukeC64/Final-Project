const { DataTypes } = require('sequelize');
const sequelize = require('../db');

module.exports = sequelize.define('Game', {
  title: {
    type: DataTypes.STRING,
    allowNull: false,
    validate: { notEmpty: { msg: 'title cannot be empty' } },
  },
  genre: {
    type: DataTypes.STRING,
    allowNull: false,
    validate: { notEmpty: { msg: 'genre cannot be empty' } },
  },
  platform: {
    type: DataTypes.STRING,
    allowNull: false,
    validate: { notEmpty: { msg: 'platform cannot be empty' } },
  },
  releaseYear: {
    type: DataTypes.INTEGER,
    validate: {
      min: { args: [1950], msg: 'releaseYear must be 1950 or later' },
      max: { args: [2100], msg: 'releaseYear must be 2100 or earlier' },
    },
  },
  developer: { type: DataTypes.STRING },
}, {
  indexes: [{ unique: true, fields: ['title', 'platform'] }],
});
