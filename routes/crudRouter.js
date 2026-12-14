const express = require('express');
const HttpError = require('../middleware/HttpError');
const validateBody = require('../middleware/validateBody');
const validateId = require('../middleware/validateId');

// Builds the five CRUD routes for one model.
// Express 5 passes errors from async handlers to the error handler automatically.
module.exports = (Model, schema) => {
  const router = express.Router();
  router.param('id', validateId);

  const findOr404 = async (id) => {
    const record = await Model.findByPk(id);
    if (!record) throw new HttpError(404, `${Model.name} not found`);
    return record;
  };

  router.get('/', async (req, res) => {
    res.json(await Model.findAll({ order: [['id', 'ASC']] }));
  });

  router.get('/:id', async (req, res) => {
    res.json(await findOr404(req.params.id));
  });

  router.post('/', validateBody(schema), async (req, res) => {
    const record = await Model.create(req.body);
    await record.reload(); // return the same shape as GET
    res.status(201).location(`${req.baseUrl}/${record.id}`).json(record);
  });

  router.put('/:id', validateBody(schema), async (req, res) => {
    const record = await findOr404(req.params.id);
    await record.update(req.body);
    res.json(record);
  });

  router.delete('/:id', async (req, res) => {
    const record = await findOr404(req.params.id);
    await record.destroy();
    res.status(204).end();
  });

  return router;
};
