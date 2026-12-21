const { request, app, useSeededApp } = require('./helpers');

const ctx = useSeededApp();

describe('General errors', () => {
  test('the root URL describes the API', async () => {
    const res = await request(app).get('/');
    expect(res.status).toBe(200);
    expect(res.body.name).toBe('Game Backlog Tracker API');
  });

  test('malformed JSON returns 400', async () => {
    const res = await request(app).post('/api/auth/login').set('Content-Type', 'application/json').send('{bad');
    expect(res.status).toBe(400);
    expect(res.body.error.message).toBe('Request body is not valid JSON');
  });

  test('a JSON array body is rejected', async () => {
    const res = await ctx.admin.post('/api/games', []);
    expect(res.status).toBe(400);
    expect(res.body.error.message).toBe('Request body must be a JSON object');
  });

  test('unknown routes return a JSON 404', async () => {
    const res = await ctx.alex.get('/api/nope');
    expect(res.status).toBe(404);
    expect(res.body.error).toMatchObject({ status: 404, message: 'Route not found' });
  });

  test('error responses share one shape', async () => {
    const res = await ctx.alex.get('/api/games/999');
    expect(res.body).toEqual({ error: { status: 404, message: 'Game not found' } });
  });

  test('clients cannot set fields that are not in the schema', async () => {
    const res = await ctx.admin.post('/api/games', {
      id: 500, title: 'Portal', genre: 'Puzzle', platform: 'PC', createdAt: '2000-01-01',
    });
    expect(res.status).toBe(201);
    expect(res.body.id).not.toBe(500);
    expect(res.body.createdAt).not.toMatch(/^2000/);
  });
});
