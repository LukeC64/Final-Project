const { DataTypes } = require('sequelize');
const sequelize = require('../db');

// One user's personal record for one game
module.exports = sequelize.define('Entry', {
  userId: { type: DataTypes.INTEGER, allowNull: false },
  gameId: { type: DataTypes.INTEGER, allowNull: false },
  status: {
    type: DataTypes.STRING,
    allowNull: false,
    defaultValue: 'backlog',
    validate: {
      isIn: { args: [['backlog', 'playing', 'completed']], msg: 'status must be backlog, playing, or completed' },
    },
  },
  hoursPlayed: {
    type: DataTypes.FLOAT,
    allowNull: false,
    defaultValue: 0,
    validate: { min: { args: [0], msg: 'hoursPlayed cannot be negative' } },
  },
  rating: {
    type: DataTypes.INTEGER,
    validate: {
      min: { args: [1], msg: 'rating must be between 1 and 10' },
      max: { args: [10], msg: 'rating must be between 1 and 10' },
    },
  },
}, {
  indexes: [{ unique: true, fields: ['userId', 'gameId'] }],
});
