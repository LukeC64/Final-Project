const express = require('express');
const HttpError = require('../middleware/HttpError');
const validateBody = require('../middleware/validateBody');
const validateId = require('../middleware/validateId');
const { authorize, assertOwnerOrAdmin } = require('../middleware/auth');
const { User, Entry, Game } = require('../database/models');
const { hashPassword, assertValidPassword } = require('../utils/password');
const { findOr404 } = require('../utils/records');
const { stringParam, contains, paginate } = require('../utils/query');
const { Op } = require('sequelize');

const router = express.Router();
router.param('id', validateId);

const userSchema = {
  username: { type: 'string', required: true },
  email: { type: 'string', required: true },
  password: { type: 'string' }, // required when an admin creates a user, optional on update
  role: { type: 'string' },
};

// Admin: list users. Filters: ?role= and ?q= (matches username or email)
router.get('/', authorize('admin'), async (req, res) => {
  const where = {};
  const role = stringParam(req.query, 'role');
  const q = stringParam(req.query, 'q');
  if (role) where.role = role;
  if (q) where[Op.or] = [{ username: contains(q) }, { email: contains(q) }];
  res.json(await paginate(User, req, { where, sortFields: ['id', 'username', 'email', 'createdAt'] }));
});

// Admin: create a user (with any role)
router.post('/', authorize('admin'), validateBody(userSchema), async (req, res) => {
  const { username, email, password, role } = req.body;
  if (password === null) throw new HttpError(400, 'Validation failed', ['password is required']);
  assertValidPassword(password);
  const user = await User.create({ username, email, passwordHash: await hashPassword(password), role: role ?? 'user' });
  res.status(201).location(`${req.baseUrl}/${user.id}`).json(user);
});

router.get('/:id', async (req, res) => {
  const user = await findOr404(User, req.params.id);
  assertOwnerOrAdmin(req, user.id);
  res.json(user);
});

// A user's entries (their backlog), with the game attached
router.get('/:id/entries', async (req, res) => {
  const user = await findOr404(User, req.params.id);
  assertOwnerOrAdmin(req, user.id);
  const where = { userId: user.id };
  const status = stringParam(req.query, 'status');
  if (status) where.status = status;
  res.json(await paginate(Entry, req, {
    where,
    include: [{ model: Game, attributes: ['id', 'title', 'platform'] }],
    sortFields: ['id', 'status', 'hoursPlayed', 'rating', 'createdAt'],
  }));
});

// Users can update themselves; admins can update anyone. Only admins can change a role.
router.put('/:id', validateBody(userSchema), async (req, res) => {
  const user = await findOr404(User, req.params.id);
  assertOwnerOrAdmin(req, user.id);

  const { username, email, password, role } = req.body;
  const updates = { username, email };

  if (role !== null) {
    if (req.user.role !== 'admin' && role !== user.role) throw new HttpError(403, 'Only an admin can change a role');
    updates.role = role;
  }
  if (password !== null) {
    assertValidPassword(password);
    updates.passwordHash = await hashPassword(password);
  }

  await user.update(updates);
  res.json(user);
});

router.delete('/:id', async (req, res) => {
  const user = await findOr404(User, req.params.id);
  assertOwnerOrAdmin(req, user.id);
  await user.destroy();
  res.status(204).end();
});

module.exports = router;
