const express = require('express');
const validateBody = require('../middleware/validateBody');
const validateId = require('../middleware/validateId');
const { authorize } = require('../middleware/auth');
const { Game, Entry, Review, User } = require('../database/models');
const { findOr404 } = require('../utils/records');
const { stringParam, integerParam, equalsIgnoreCase, contains, paginate } = require('../utils/query');
const { Op } = require('sequelize');

const router = express.Router();
router.param('id', validateId);

const gameSchema = {
  title: { type: 'string', required: true },
  genre: { type: 'string', required: true },
  platform: { type: 'string', required: true },
  releaseYear: { type: 'integer' },
  developer: { type: 'string' },
};

// Any logged-in user can browse games.
// Filters: ?q= (title contains), ?genre=, ?platform=, ?developer=, ?releaseYear=
// Paging and sorting: ?page=, ?limit=, ?sort=title or ?sort=-releaseYear
router.get('/', async (req, res) => {
  const conditions = [];
  const q = stringParam(req.query, 'q');
  const genre = stringParam(req.query, 'genre');
  const platform = stringParam(req.query, 'platform');
  const developer = stringParam(req.query, 'developer');
  const releaseYear = integerParam(req.query, 'releaseYear');
  if (q) conditions.push({ title: contains(q) });
  if (genre) conditions.push(equalsIgnoreCase('genre', genre));
  if (platform) conditions.push(equalsIgnoreCase('platform', platform));
  if (developer) conditions.push(equalsIgnoreCase('developer', developer));
  if (releaseYear !== undefined) conditions.push({ releaseYear });

  res.json(await paginate(Game, req, {
    where: { [Op.and]: conditions },
    sortFields: ['id', 'title', 'genre', 'platform', 'releaseYear', 'createdAt'],
  }));
});

router.get('/:id', async (req, res) => {
  res.json(await findOr404(Game, req.params.id));
});

// Reviews for one game, with the reviewer's username. Filter: ?minScore=
router.get('/:id/reviews', async (req, res) => {
  const game = await findOr404(Game, req.params.id);
  const where = { gameId: game.id };
  const minScore = integerParam(req.query, 'minScore', { min: 1, max: 10 });
  if (minScore !== undefined) where.score = { [Op.gte]: minScore };
  res.json(await paginate(Review, req, {
    where,
    include: [{ model: User, attributes: ['id', 'username'] }],
    sortFields: ['id', 'score', 'createdAt'],
  }));
});

// Combines entries and reviews into one summary for a game
router.get('/:id/stats', async (req, res) => {
  const game = await findOr404(Game, req.params.id);
  const [entries, reviews] = await Promise.all([
    Entry.findAll({ where: { gameId: game.id }, attributes: ['status', 'hoursPlayed'] }),
    Review.findAll({ where: { gameId: game.id }, attributes: ['score'] }),
  ]);

  const statusCounts = { backlog: 0, playing: 0, completed: 0 };
  let totalHoursPlayed = 0;
  for (const entry of entries) {
    statusCounts[entry.status] += 1;
    totalHoursPlayed += entry.hoursPlayed;
  }
  const averageScore = reviews.length
    ? Math.round((reviews.reduce((sum, r) => sum + r.score, 0) / reviews.length) * 10) / 10
    : null;

  res.json({
    gameId: game.id,
    title: game.title,
    entryCount: entries.length,
    statusCounts,
    totalHoursPlayed,
    reviewCount: reviews.length,
    averageScore,
  });
});

// Only admins manage the game catalogue
router.post('/', authorize('admin'), validateBody(gameSchema), async (req, res) => {
  const game = await Game.create(req.body);
  await game.reload(); // return the same shape as GET
  res.status(201).location(`${req.baseUrl}/${game.id}`).json(game);
});

router.put('/:id', authorize('admin'), validateBody(gameSchema), async (req, res) => {
  const game = await findOr404(Game, req.params.id);
  await game.update(req.body);
  res.json(game);
});

router.delete('/:id', authorize('admin'), async (req, res) => {
  const game = await findOr404(Game, req.params.id);
  await game.destroy();
  res.status(204).end();
});

module.exports = router;
