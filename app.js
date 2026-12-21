const express = require('express');
const logger = require('./middleware/logger');
const errorHandler = require('./middleware/errorHandler');
const HttpError = require('./middleware/HttpError');
const { authenticate } = require('./middleware/auth');

const app = express();

app.use(logger);
app.use(express.json());

// Public: health check (used by Render) and the auth routes
app.get('/health', (req, res) => res.json({ status: 'ok' }));
app.use('/api/auth', require('./routes/auth'));

// Everything below requires a valid token
app.use('/api/users', authenticate, require('./routes/users'));
app.use('/api/games', authenticate, require('./routes/games'));
app.use('/api/entries', authenticate, require('./routes/entries'));
app.use('/api/reviews', authenticate, require('./routes/reviews'));

app.use((req, res, next) => next(new HttpError(404, 'Route not found')));
app.use(errorHandler);

module.exports = app;
