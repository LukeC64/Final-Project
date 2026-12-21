const express = require('express');
const HttpError = require('../middleware/HttpError');
const validateBody = require('../middleware/validateBody');
const validateId = require('../middleware/validateId');
const { assertOwnerOrAdmin } = require('../middleware/auth');
const { Review, User, Game } = require('../database/models');
const { findOr404 } = require('../utils/records');
const { integerParam, paginate } = require('../utils/query');
const { Op } = require('sequelize');

const router = express.Router();
router.param('id', validateId);

const reviewSchema = {
  gameId: { type: 'integer', required: true },
  userId: { type: 'integer' }, // defaults to you; only admins can use it to act for someone else
  score: { type: 'integer', required: true },
  comment: { type: 'string', required: true },
};

const withAuthorAndGame = [
  { model: User, attributes: ['id', 'username'] },
  { model: Game, attributes: ['id', 'title'] },
];

// Reviews are public to every logged-in user. Filters: ?gameId=, ?userId=, ?minScore=
router.get('/', async (req, res) => {
  const where = {};
  const gameId = integerParam(req.query, 'gameId');
  const userId = integerParam(req.query, 'userId');
  const minScore = integerParam(req.query, 'minScore', { min: 1, max: 10 });
  if (gameId !== undefined) where.gameId = gameId;
  if (userId !== undefined) where.userId = userId;
  if (minScore !== undefined) where.score = { [Op.gte]: minScore };

  res.json(await paginate(Review, req, {
    where,
    include: withAuthorAndGame,
    sortFields: ['id', 'score', 'createdAt', 'updatedAt'],
  }));
});

router.get('/:id', async (req, res) => {
  res.json(await findOr404(Review, req.params.id, { include: withAuthorAndGame }));
});

router.post('/', validateBody(reviewSchema), async (req, res) => {
  const userId = req.body.userId ?? req.user.id;
  assertOwnerOrAdmin(req, userId);
  const review = await Review.create({ ...req.body, userId });
  await review.reload();
  res.status(201).location(`${req.baseUrl}/${review.id}`).json(review);
});

router.put('/:id', validateBody(reviewSchema), async (req, res) => {
  const review = await findOr404(Review, req.params.id);
  assertOwnerOrAdmin(req, review.userId);
  const userId = req.body.userId ?? review.userId;
  if (userId !== review.userId && req.user.role !== 'admin') {
    throw new HttpError(403, 'Only an admin can move a review to another user');
  }
  await review.update({ ...req.body, userId });
  res.json(review);
});

router.delete('/:id', async (req, res) => {
  const review = await findOr404(Review, req.params.id);
  assertOwnerOrAdmin(req, review.userId);
  await review.destroy();
  res.status(204).end();
});

module.exports = router;
