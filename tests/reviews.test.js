const { useSeededApp } = require('./helpers');

const ctx = useSeededApp();

describe('GET /api/reviews', () => {
  test('every logged-in user can read all reviews, with author and game', async () => {
    const res = await ctx.alex.get('/api/reviews');
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(2);
    expect(res.body.data[1].User).toEqual({ id: 2, username: 'sam' });
    expect(res.body.data[1].Game).toEqual({ id: 4, title: 'Stardew Valley' });
  });

  test('filters by gameId, userId and minScore', async () => {
    expect((await ctx.alex.get('/api/reviews?gameId=4')).body.data.map((r) => r.id)).toEqual([2]);
    expect((await ctx.alex.get('/api/reviews?userId=1')).body.data.map((r) => r.id)).toEqual([1]);
    expect((await ctx.alex.get('/api/reviews?minScore=10')).body.data.map((r) => r.id)).toEqual([1]);
  });

  test('sorts by score, highest first', async () => {
    const res = await ctx.alex.get('/api/reviews?sort=-score');
    expect(res.body.data.map((r) => r.score)).toEqual([10, 9]);
  });

  test('returns 404 for a missing review and 400 for a bad id', async () => {
    await ctx.alex.get('/api/reviews/999').expect(404);
    await ctx.alex.get('/api/reviews/abc').expect(400);
  });
});

describe('POST /api/reviews', () => {
  const review = { gameId: 2, score: 9, comment: 'Tight controls.' };

  test('the author comes from the token', async () => {
    const res = await ctx.alex.post('/api/reviews', review);
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ userId: 1, gameId: 2, score: 9 });
  });

  test('a user cannot post a review as someone else', async () => {
    await ctx.alex.post('/api/reviews', { ...review, userId: 2 }).expect(403);
  });

  test('an admin can post on behalf of a user', async () => {
    const res = await ctx.admin.post('/api/reviews', { ...review, userId: 2 });
    expect(res.status).toBe(201);
    expect(res.body.userId).toBe(2);
  });

  test('rejects a score above 10 or below 1', async () => {
    await ctx.alex.post('/api/reviews', { ...review, score: 11 }).expect(400);
    await ctx.alex.post('/api/reviews', { ...review, score: 0 }).expect(400);
  });

  test('rejects an empty or missing comment', async () => {
    await ctx.alex.post('/api/reviews', { ...review, comment: '' }).expect(400);
    const res = await ctx.alex.post('/api/reviews', { gameId: 2, score: 9 });
    expect(res.body.error.details).toEqual(['comment is required']);
  });

  test('allows only one review per user per game', async () => {
    await ctx.alex.post('/api/reviews', { ...review, gameId: 1 }).expect(409);
  });

  test('rejects a game that does not exist', async () => {
    await ctx.alex.post('/api/reviews', { ...review, gameId: 999 }).expect(400);
  });
});

describe('PUT and DELETE /api/reviews/:id', () => {
  test('the author can edit their review', async () => {
    const res = await ctx.alex.put('/api/reviews/1', { gameId: 1, score: 8, comment: 'Still great.' });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ score: 8, comment: 'Still great.', userId: 1 });
  });

  test('another user cannot edit it', async () => {
    await ctx.sam.put('/api/reviews/1', { gameId: 1, score: 1, comment: 'Hijacked.' }).expect(403);
    expect((await ctx.sam.get('/api/reviews/1')).body.score).toBe(10);
  });

  test('a user cannot reassign their review to another user', async () => {
    await ctx.alex.put('/api/reviews/1', { gameId: 1, userId: 2, score: 8, comment: 'Moved.' }).expect(403);
  });

  test('an admin can edit any review', async () => {
    await ctx.admin.put('/api/reviews/1', { gameId: 1, score: 7, comment: 'Edited by admin.' }).expect(200);
  });

  test('the author can delete their review', async () => {
    await ctx.alex.delete('/api/reviews/1').expect(204);
    await ctx.alex.get('/api/reviews/1').expect(404);
  });

  test('another user cannot delete it', async () => {
    await ctx.sam.delete('/api/reviews/1').expect(403);
    await ctx.sam.get('/api/reviews/1').expect(200);
  });

  test('an admin can delete any review', async () => {
    await ctx.admin.delete('/api/reviews/1').expect(204);
  });
});
