const sequelize = require('../db');
const User = require('./User');
const Game = require('./Game');
const Entry = require('./Entry');
const Review = require('./Review');
const RevokedToken = require('./RevokedToken');

// Deleting a user or game also deletes the entries and reviews that point to it
const cascade = (foreignKey) => ({ foreignKey, onDelete: 'CASCADE' });

User.hasMany(Entry, cascade('userId'));
Entry.belongsTo(User, cascade('userId'));
Game.hasMany(Entry, cascade('gameId'));
Entry.belongsTo(Game, cascade('gameId'));

User.hasMany(Review, cascade('userId'));
Review.belongsTo(User, cascade('userId'));
Game.hasMany(Review, cascade('gameId'));
Review.belongsTo(Game, cascade('gameId'));

module.exports = { sequelize, User, Game, Entry, Review, RevokedToken };
