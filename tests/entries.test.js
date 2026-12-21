const { useSeededApp } = require('./helpers');
const { Entry } = require('../database/models');

const ctx = useSeededApp();

describe('GET /api/entries', () => {
  test('a user only sees their own entries, with the game attached', async () => {
    const res = await ctx.alex.get('/api/entries');
    expect(res.status).toBe(200);
    expect(res.body.data.map((e) => e.id)).toEqual([1, 2]);
    expect(res.body.data[0].Game).toEqual({ id: 1, title: 'Hades', platform: 'PC' });
  });

  test('a user cannot widen the list with ?userId=', async () => {
    const res = await ctx.alex.get('/api/entries?userId=2');
    expect(res.body.data.map((e) => e.userId)).toEqual([1, 1]);
  });

  test('an admin sees everyone\'s entries and can filter by user', async () => {
    const all = await ctx.admin.get('/api/entries');
    expect(all.body.pagination.total).toBe(5);
    const sams = await ctx.admin.get('/api/entries?userId=2');
    expect(sams.body.data.map((e) => e.id)).toEqual([3, 4]);
  });

  test('filters by status, gameId and minRating', async () => {
    const status = await ctx.sam.get('/api/entries?status=playing');
    expect(status.body.data.map((e) => e.id)).toEqual([4]);
    const game = await ctx.sam.get('/api/entries?gameId=3');
    expect(game.body.data.map((e) => e.id)).toEqual([3]);
    const rating = await ctx.alex.get('/api/entries?minRating=10');
    expect(rating.body.data.map((e) => e.id)).toEqual([1]);
  });

  test('sorts by hours played, highest first', async () => {
    const res = await ctx.sam.get('/api/entries?sort=-hoursPlayed');
    expect(res.body.data.map((e) => e.id)).toEqual([4, 3]);
  });

  test('rejects invalid filters with 400', async () => {
    await ctx.alex.get('/api/entries?minRating=11').expect(400);
    await ctx.alex.get('/api/entries?gameId=abc').expect(400);
  });
});

describe('GET /api/entries/summary', () => {
  test('counts the logged-in user\'s entries by status', async () => {
    const res = await ctx.alex.get('/api/entries/summary');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      userId: 1,
      total: 2,
      byStatus: { backlog: 0, playing: 1, completed: 1 },
      totalHoursPlayed: 70.5,
      averageRating: 10,
    });
  });

  test('averageRating is null when nothing is rated', async () => {
    const res = await ctx.admin.get('/api/entries/summary');
    expect(res.body).toMatchObject({ total: 1, averageRating: null });
  });
});

describe('GET /api/entries/:id', () => {
  test('the owner can read an entry', async () => {
    const res = await ctx.alex.get('/api/entries/1');
    expect(res.status).toBe(200);
    expect(res.body.Game.title).toBe('Hades');
  });

  test('another user gets 403', async () => {
    await ctx.alex.get('/api/entries/3').expect(403);
  });

  test('an admin can read any entry', async () => {
    await ctx.admin.get('/api/entries/3').expect(200);
  });

  test('returns 404 for a missing entry', async () => {
    await ctx.alex.get('/api/entries/999').expect(404);
  });
});

describe('POST /api/entries', () => {
  test('the owner comes from the token, with defaults applied', async () => {
    const res = await ctx.alex.post('/api/entries', { gameId: 3 });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ userId: 1, gameId: 3, status: 'backlog', hoursPlayed: 0, rating: null });
    expect(res.headers.location).toBe(`/api/entries/${res.body.id}`);
  });

  test('a user cannot create an entry for someone else', async () => {
    const res = await ctx.alex.post('/api/entries', { gameId: 3, userId: 2 });
    expect(res.status).toBe(403);
  });

  test('naming yourself in userId is fine', async () => {
    await ctx.alex.post('/api/entries', { gameId: 3, userId: 1 }).expect(201);
  });

  test('an admin can create an entry for another user', async () => {
    const res = await ctx.admin.post('/api/entries', { gameId: 2, userId: 2 });
    expect(res.status).toBe(201);
    expect(res.body.userId).toBe(2);
  });

  test('rejects a gameId that does not exist', async () => {
    await ctx.alex.post('/api/entries', { gameId: 999 }).expect(400);
  });

  test('rejects a second entry for the same game with 409', async () => {
    await ctx.alex.post('/api/entries', { gameId: 1 }).expect(409);
  });

  test('rejects bad values', async () => {
    await ctx.alex.post('/api/entries', { gameId: 3, status: 'abandoned' }).expect(400);
    await ctx.alex.post('/api/entries', { gameId: 3, rating: 11 }).expect(400);
    await ctx.alex.post('/api/entries', { gameId: 3, hoursPlayed: -1 }).expect(400);
    await ctx.alex.post('/api/entries', { gameId: 3, hoursPlayed: 'lots' }).expect(400);
    const missing = await ctx.alex.post('/api/entries', {});
    expect(missing.body.error.details).toEqual(['gameId is required']);
  });
});

describe('PUT /api/entries/:id', () => {
  test('the owner can update an entry', async () => {
    const res = await ctx.alex.put('/api/entries/2', { gameId: 2, status: 'completed', hoursPlayed: 14 });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ userId: 1, status: 'completed', hoursPlayed: 14 });
  });

  test('another user gets 403 and nothing changes', async () => {
    await ctx.sam.put('/api/entries/2', { gameId: 2, status: 'completed' }).expect(403);
    expect((await ctx.alex.get('/api/entries/2')).body.status).toBe('playing');
  });

  test('a user cannot hand their entry to someone else', async () => {
    await ctx.alex.put('/api/entries/2', { gameId: 2, userId: 2 }).expect(403);
  });

  test('an admin can update any entry and reassign it', async () => {
    const res = await ctx.admin.put('/api/entries/2', { gameId: 2, userId: 3, status: 'backlog' });
    expect(res.status).toBe(200);
    expect(res.body.userId).toBe(3);
  });

  test('rejects a wrong data type with 400', async () => {
    await ctx.alex.put('/api/entries/2', { gameId: 2, hoursPlayed: 'lots' }).expect(400);
  });

  test('returns 404 for a missing entry', async () => {
    await ctx.alex.put('/api/entries/999', { gameId: 2 }).expect(404);
  });
});

describe('DELETE /api/entries/:id', () => {
  test('the owner can delete an entry', async () => {
    await ctx.alex.delete('/api/entries/2').expect(204);
    expect(await Entry.findByPk(2)).toBeNull();
  });

  test('another user gets 403', async () => {
    await ctx.alex.delete('/api/entries/3').expect(403);
    expect(await Entry.findByPk(3)).not.toBeNull();
  });

  test('an admin can delete any entry', async () => {
    await ctx.admin.delete('/api/entries/3').expect(204);
  });
});
