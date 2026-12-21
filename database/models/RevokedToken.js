const { DataTypes } = require('sequelize');
const sequelize = require('../db');

// JWTs cannot be cancelled once issued, so logout stores the token's unique id (jti) here
// and the auth middleware rejects any token listed in this table.
module.exports = sequelize.define('RevokedToken', {
  jti: { type: DataTypes.STRING, primaryKey: true },
  expiresAt: { type: DataTypes.DATE, allowNull: false },
}, { timestamps: false });
