const express = require('express');
const HttpError = require('../middleware/HttpError');
const validateBody = require('../middleware/validateBody');
const validateId = require('../middleware/validateId');
const { assertOwnerOrAdmin } = require('../middleware/auth');
const { Entry, Game } = require('../database/models');
const { findOr404 } = require('../utils/records');
const { stringParam, integerParam, paginate } = require('../utils/query');
const { Op } = require('sequelize');

const router = express.Router();
router.param('id', validateId);

const entrySchema = {
  gameId: { type: 'integer', required: true },
  userId: { type: 'integer' }, // defaults to you; only admins can use it to act for someone else
  status: { type: 'string', default: 'backlog' },
  hoursPlayed: { type: 'number', default: 0 },
  rating: { type: 'integer' },
};

const withGame = [{ model: Game, attributes: ['id', 'title', 'platform'] }];

// Regular users see only their own entries. Admins see everyone's (optionally ?userId=).
// Filters: ?status=, ?gameId=, ?minRating=
router.get('/', async (req, res) => {
  const where = {};
  if (req.user.role === 'admin') {
    const userId = integerParam(req.query, 'userId');
    if (userId !== undefined) where.userId = userId;
  } else {
    where.userId = req.user.id;
  }
  const status = stringParam(req.query, 'status');
  const gameId = integerParam(req.query, 'gameId');
  const minRating = integerParam(req.query, 'minRating', { min: 1, max: 10 });
  if (status) where.status = status;
  if (gameId !== undefined) where.gameId = gameId;
  if (minRating !== undefined) where.rating = { [Op.gte]: minRating };

  res.json(await paginate(Entry, req, {
    where,
    include: withGame,
    sortFields: ['id', 'status', 'hoursPlayed', 'rating', 'createdAt', 'updatedAt'],
  }));
});

// Counts and totals for the logged-in user's backlog
router.get('/summary', async (req, res) => {
  const entries = await Entry.findAll({ where: { userId: req.user.id } });
  const byStatus = { backlog: 0, playing: 0, completed: 0 };
  let totalHoursPlayed = 0;
  const ratings = [];
  for (const entry of entries) {
    byStatus[entry.status] += 1;
    totalHoursPlayed += entry.hoursPlayed;
    if (entry.rating !== null) ratings.push(entry.rating);
  }
  res.json({
    userId: req.user.id,
    total: entries.length,
    byStatus,
    totalHoursPlayed,
    averageRating: ratings.length
      ? Math.round((ratings.reduce((a, b) => a + b, 0) / ratings.length) * 10) / 10
      : null,
  });
});

router.get('/:id', async (req, res) => {
  const entry = await findOr404(Entry, req.params.id, { include: withGame });
  assertOwnerOrAdmin(req, entry.userId);
  res.json(entry);
});

router.post('/', validateBody(entrySchema), async (req, res) => {
  const userId = req.body.userId ?? req.user.id;
  assertOwnerOrAdmin(req, userId);
  const entry = await Entry.create({ ...req.body, userId });
  await entry.reload();
  res.status(201).location(`${req.baseUrl}/${entry.id}`).json(entry);
});

router.put('/:id', validateBody(entrySchema), async (req, res) => {
  const entry = await findOr404(Entry, req.params.id);
  assertOwnerOrAdmin(req, entry.userId);
  const userId = req.body.userId ?? entry.userId;
  if (userId !== entry.userId && req.user.role !== 'admin') {
    throw new HttpError(403, 'Only an admin can move an entry to another user');
  }
  await entry.update({ ...req.body, userId });
  res.json(entry);
});

router.delete('/:id', async (req, res) => {
  const entry = await findOr404(Entry, req.params.id);
  assertOwnerOrAdmin(req, entry.userId);
  await entry.destroy();
  res.status(204).end();
});

module.exports = router;
