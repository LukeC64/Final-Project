const express = require('express');
const logger = require('./middleware/logger');
const errorHandler = require('./middleware/errorHandler');
const HttpError = require('./middleware/HttpError');

const app = express();

app.use(logger);
app.use(express.json());

app.use('/api/users', require('./routes/users'));
app.use('/api/games', require('./routes/games'));
app.use('/api/entries', require('./routes/entries'));
app.use('/api/reviews', require('./routes/reviews'));

app.use((req, res, next) => next(new HttpError(404, 'Route not found')));
app.use(errorHandler);

module.exports = app;
