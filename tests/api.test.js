const request = require('supertest');
const app = require('../app');
const seed = require('../database/seed');
const { sequelize } = require('../database/models');

// A fresh database before every test keeps tests independent
beforeEach(() => seed());
afterAll(() => sequelize.close());

describe('Users', () => {
  test('POST creates a user', async () => {
    const res = await request(app).post('/api/users').send({ username: 'jordan', email: 'jordan@example.com' });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ username: 'jordan', role: 'user' });
  });

  test('POST rejects a duplicate username with 409', async () => {
    const res = await request(app).post('/api/users').send({ username: 'alex', email: 'new@example.com' });
    expect(res.status).toBe(409);
  });

  test('POST rejects a bad email with 400', async () => {
    const res = await request(app).post('/api/users').send({ username: 'jordan', email: 'nope' });
    expect(res.status).toBe(400);
  });
});

describe('Games', () => {
  test('GET returns all games', async () => {
    const res = await request(app).get('/api/games');
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(4);
  });

  test('GET returns 404 for a missing game', async () => {
    const res = await request(app).get('/api/games/999');
    expect(res.status).toBe(404);
    expect(res.body.error.message).toBe('Game not found');
  });

  test('GET returns 400 for a non-numeric id', async () => {
    const res = await request(app).get('/api/games/abc');
    expect(res.status).toBe(400);
  });

  test('POST lists missing required fields', async () => {
    const res = await request(app).post('/api/games').send({ title: 'Portal' });
    expect(res.status).toBe(400);
    expect(res.body.error.details).toEqual(['genre is required', 'platform is required']);
  });
});

describe('Entries', () => {
  test('PUT updates an entry', async () => {
    const res = await request(app).put('/api/entries/2')
      .send({ userId: 1, gameId: 2, status: 'completed', hoursPlayed: 14 });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ status: 'completed', hoursPlayed: 14 });
  });

  test('PUT rejects a wrong data type with 400', async () => {
    const res = await request(app).put('/api/entries/2').send({ userId: 1, gameId: 2, hoursPlayed: 'lots' });
    expect(res.status).toBe(400);
  });

  test('POST rejects a gameId that does not exist', async () => {
    const res = await request(app).post('/api/entries').send({ userId: 1, gameId: 999 });
    expect(res.status).toBe(400);
  });

  test('deleting a game also deletes its entries', async () => {
    await request(app).delete('/api/games/1').expect(204);
    await request(app).get('/api/entries/1').expect(404);
  });
});

describe('Reviews', () => {
  test('DELETE removes a review', async () => {
    await request(app).delete('/api/reviews/1').expect(204);
    await request(app).get('/api/reviews/1').expect(404);
  });

  test('POST rejects a score above 10', async () => {
    const res = await request(app).post('/api/reviews')
      .send({ userId: 2, gameId: 1, score: 11, comment: 'Too good' });
    expect(res.status).toBe(400);
  });
});

describe('General errors', () => {
  test('malformed JSON returns 400', async () => {
    const res = await request(app).post('/api/games').set('Content-Type', 'application/json').send('{bad');
    expect(res.status).toBe(400);
  });

  test('unknown route returns a JSON 404', async () => {
    const res = await request(app).get('/api/nope');
    expect(res.status).toBe(404);
    expect(res.body.error).toBeDefined();
  });
});
