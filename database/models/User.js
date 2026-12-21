const { DataTypes } = require('sequelize');
const sequelize = require('../db');

const User = sequelize.define('User', {
  username: {
    type: DataTypes.STRING,
    allowNull: false,
    unique: true,
    validate: { len: { args: [3, 30], msg: 'username must be 3-30 characters' } },
  },
  email: {
    type: DataTypes.STRING,
    allowNull: false,
    unique: true,
    validate: { isEmail: { msg: 'email must be a valid email address' } },
    // Emails are stored lowercase so "Alex@Example.com" and "alex@example.com" are one account
    set(value) {
      this.setDataValue('email', typeof value === 'string' ? value.trim().toLowerCase() : value);
    },
  },
  passwordHash: { type: DataTypes.STRING, allowNull: false },
  role: {
    type: DataTypes.STRING,
    allowNull: false,
    defaultValue: 'user',
    validate: { isIn: { args: [['user', 'admin']], msg: 'role must be user or admin' } },
  },
}, {
  // The hash is left out of every normal query; login asks for it with User.scope('withPassword')
  defaultScope: { attributes: { exclude: ['passwordHash'] } },
  scopes: { withPassword: { attributes: { include: ['passwordHash'] } } },
});

// Last line of defence: the hash can never end up in a JSON response
User.prototype.toJSON = function toJSON() {
  const values = { ...this.get() };
  delete values.passwordHash;
  return values;
};

module.exports = User;
