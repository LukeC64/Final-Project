const { useSeededApp } = require('./helpers');
const { Entry } = require('../database/models');

const ctx = useSeededApp();

describe('GET /api/games', () => {
  test('returns the games with paging details', async () => {
    const res = await ctx.alex.get('/api/games');
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(4);
    expect(res.body.pagination).toEqual({ page: 1, limit: 10, total: 4, totalPages: 1 });
  });

  test('pages through results', async () => {
    const res = await ctx.alex.get('/api/games?limit=3&page=2');
    expect(res.body.data).toHaveLength(1);
    expect(res.body.pagination).toEqual({ page: 2, limit: 3, total: 4, totalPages: 2 });
  });

  test('searches titles with q, ignoring case', async () => {
    const res = await ctx.alex.get('/api/games?q=STARDEW');
    expect(res.body.data.map((g) => g.title)).toEqual(['Stardew Valley']);
  });

  test('filters by genre and platform ignoring case, and by year', async () => {
    const genre = await ctx.alex.get('/api/games?genre=platformer');
    expect(genre.body.data.map((g) => g.title)).toEqual(['Celeste']);
    const platform = await ctx.alex.get('/api/games?platform=pc');
    expect(platform.body.pagination.total).toBe(3);
    const year = await ctx.alex.get('/api/games?releaseYear=2020');
    expect(year.body.data.map((g) => g.title)).toEqual(['Hades']);
  });

  test('combines filters', async () => {
    const res = await ctx.alex.get('/api/games?platform=PC&q=e&sort=-releaseYear');
    expect(res.body.data.map((g) => g.title)).toEqual(['Hades', 'Celeste', 'Stardew Valley']);
  });

  test('treats % in a search as a normal character', async () => {
    const res = await ctx.alex.get('/api/games?q=%25');
    expect(res.body.data).toHaveLength(0);
  });

  test('sorts ascending and descending', async () => {
    const asc = await ctx.alex.get('/api/games?sort=title');
    expect(asc.body.data[0].title).toBe('Celeste');
    const desc = await ctx.alex.get('/api/games?sort=-title');
    expect(desc.body.data[0].title).toBe('The Legend of Zelda: Breath of the Wild');
  });

  test.each([
    ['sort=password'], ['page=0'], ['page=abc'], ['limit=0'], ['limit=101'], ['releaseYear=soon'], ['q='],
  ])('rejects invalid query ?%s with 400', async (query) => {
    const res = await ctx.alex.get(`/api/games?${query}`);
    expect(res.status).toBe(400);
    expect(res.body.error.message).toBe('Invalid query parameters');
  });
});

describe('GET /api/games/:id', () => {
  test('returns one game', async () => {
    const res = await ctx.alex.get('/api/games/1');
    expect(res.status).toBe(200);
    expect(res.body.title).toBe('Hades');
  });

  test('returns 404 for a missing game', async () => {
    const res = await ctx.alex.get('/api/games/999');
    expect(res.status).toBe(404);
    expect(res.body.error.message).toBe('Game not found');
  });

  test('returns 400 for a non-numeric id', async () => {
    await ctx.alex.get('/api/games/abc').expect(400);
  });
});

describe('admin-only game management', () => {
  const portal = { title: 'Portal', genre: 'Puzzle', platform: 'PC', releaseYear: 2007 };

  test('regular users get 403 on POST, PUT and DELETE', async () => {
    await ctx.alex.post('/api/games', portal).expect(403);
    await ctx.alex.put('/api/games/1', portal).expect(403);
    await ctx.alex.delete('/api/games/1').expect(403);
  });

  test('an admin can create a game and gets a Location header', async () => {
    const res = await ctx.admin.post('/api/games', portal);
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject(portal);
    expect(res.headers.location).toBe(`/api/games/${res.body.id}`);
  });

  test('lists every missing required field', async () => {
    const res = await ctx.admin.post('/api/games', { title: 'Portal' });
    expect(res.status).toBe(400);
    expect(res.body.error.details).toEqual(['genre is required', 'platform is required']);
  });

  test('rejects a wrong data type and an out-of-range year', async () => {
    await ctx.admin.post('/api/games', { ...portal, releaseYear: '2007' }).expect(400);
    await ctx.admin.post('/api/games', { ...portal, releaseYear: 1800 }).expect(400);
  });

  test('rejects the same title on the same platform with 409', async () => {
    const res = await ctx.admin.post('/api/games', { title: 'Hades', genre: 'Roguelike', platform: 'PC' });
    expect(res.status).toBe(409);
  });

  test('an admin can update a game', async () => {
    const res = await ctx.admin.put('/api/games/1', { ...portal, title: 'Hades II' });
    expect(res.status).toBe(200);
    expect(res.body.title).toBe('Hades II');
  });

  test('PUT on a missing game returns 404', async () => {
    await ctx.admin.put('/api/games/999', portal).expect(404);
  });

  test('deleting a game also deletes its entries', async () => {
    await ctx.admin.delete('/api/games/1').expect(204);
    await ctx.admin.get('/api/games/1').expect(404);
    expect(await Entry.count({ where: { gameId: 1 } })).toBe(0);
  });
});

describe('GET /api/games/:id/stats', () => {
  test('summarises entries and reviews', async () => {
    const res = await ctx.alex.get('/api/games/1/stats');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      gameId: 1,
      title: 'Hades',
      entryCount: 2,
      statusCounts: { backlog: 1, playing: 0, completed: 1 },
      totalHoursPlayed: 62.5,
      reviewCount: 1,
      averageScore: 10,
    });
  });

  test('averageScore is null when a game has no reviews', async () => {
    const res = await ctx.alex.get('/api/games/2/stats');
    expect(res.body).toMatchObject({ reviewCount: 0, averageScore: null });
  });

  test('returns 404 for a missing game', async () => {
    await ctx.alex.get('/api/games/999/stats').expect(404);
  });
});

describe('GET /api/games/:id/reviews', () => {
  test('lists the reviews for one game with the reviewer', async () => {
    const res = await ctx.sam.get('/api/games/1/reviews');
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].User).toEqual({ id: 1, username: 'alex' });
  });

  test('filters by minScore', async () => {
    const res = await ctx.sam.get('/api/games/4/reviews?minScore=10');
    expect(res.body.data).toHaveLength(0);
  });

  test('returns 404 for a missing game', async () => {
    await ctx.sam.get('/api/games/999/reviews').expect(404);
  });
});
