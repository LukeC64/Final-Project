const { DataTypes } = require('sequelize');
const sequelize = require('../db');

module.exports = sequelize.define('Review', {
  userId: { type: DataTypes.INTEGER, allowNull: false },
  gameId: { type: DataTypes.INTEGER, allowNull: false },
  score: {
    type: DataTypes.INTEGER,
    allowNull: false,
    validate: {
      min: { args: [1], msg: 'score must be between 1 and 10' },
      max: { args: [10], msg: 'score must be between 1 and 10' },
    },
  },
  comment: {
    type: DataTypes.TEXT,
    allowNull: false,
    validate: { len: { args: [1, 1000], msg: 'comment must be 1-1000 characters' } },
  },
}, {
  indexes: [{ unique: true, fields: ['userId', 'gameId'] }],
});
