const { request, app, login, useSeededApp } = require('./helpers');
const { Entry } = require('../database/models');

const ctx = useSeededApp();

describe('GET /api/users (admin only)', () => {
  test('a regular user gets 403', async () => {
    const res = await ctx.alex.get('/api/users');
    expect(res.status).toBe(403);
  });

  test('an admin gets a paginated list without password hashes', async () => {
    const res = await ctx.admin.get('/api/users');
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(3);
    expect(res.body.pagination).toEqual({ page: 1, limit: 10, total: 3, totalPages: 1 });
    expect(JSON.stringify(res.body)).not.toMatch(/passwordHash/);
  });

  test('filters by role and by search text', async () => {
    const admins = await ctx.admin.get('/api/users?role=admin');
    expect(admins.body.data.map((u) => u.username)).toEqual(['admin']);
    const search = await ctx.admin.get('/api/users?q=SAM');
    expect(search.body.data.map((u) => u.username)).toEqual(['sam']);
  });
});

describe('GET /api/users/:id', () => {
  test('a user can read their own profile', async () => {
    const res = await ctx.alex.get('/api/users/1');
    expect(res.status).toBe(200);
    expect(res.body.username).toBe('alex');
  });

  test('a user cannot read someone else', async () => {
    const res = await ctx.alex.get('/api/users/2');
    expect(res.status).toBe(403);
  });

  test('an admin can read anyone', async () => {
    await ctx.admin.get('/api/users/2').expect(200);
  });

  test('returns 404 for a missing user (as admin) and 400 for a bad id', async () => {
    await ctx.admin.get('/api/users/999').expect(404);
    await ctx.admin.get('/api/users/abc').expect(400);
  });
});

describe('POST /api/users (admin only)', () => {
  const body = { username: 'jordan', email: 'jordan@example.com', password: 'a-good-password' };

  test('a regular user gets 403', async () => {
    await ctx.alex.post('/api/users', body).expect(403);
  });

  test('an admin can create an admin, who can then log in', async () => {
    const res = await ctx.admin.post('/api/users', { ...body, role: 'admin' });
    expect(res.status).toBe(201);
    expect(res.body.role).toBe('admin');
    expect(await login(body.email, body.password)).toEqual(expect.any(String));
  });

  test('requires a password', async () => {
    const res = await ctx.admin.post('/api/users', { username: 'jordan', email: 'jordan@example.com' });
    expect(res.status).toBe(400);
    expect(res.body.error.details).toEqual(['password is required']);
  });

  test('rejects an invalid role', async () => {
    const res = await ctx.admin.post('/api/users', { ...body, role: 'superuser' });
    expect(res.status).toBe(400);
  });
});

describe('PUT /api/users/:id', () => {
  test('a user can update their own profile', async () => {
    const res = await ctx.alex.put('/api/users/1', { username: 'alex2', email: 'alex2@example.com' });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ username: 'alex2', role: 'user' });
  });

  test('leaving out role and password keeps them unchanged', async () => {
    await ctx.admin.put('/api/users/3', { username: 'admin', email: 'admin@example.com' }).expect(200);
    const res = await ctx.admin.get('/api/users/3');
    expect(res.body.role).toBe('admin');
    expect(await login('admin@example.com')).toEqual(expect.any(String));
  });

  test('a user cannot make themselves an admin', async () => {
    const res = await ctx.alex.put('/api/users/1', { username: 'alex', email: 'alex@example.com', role: 'admin' });
    expect(res.status).toBe(403);
    expect((await ctx.admin.get('/api/users/1')).body.role).toBe('user');
  });

  test('an admin can change a role', async () => {
    const res = await ctx.admin.put('/api/users/2', { username: 'sam', email: 'sam@example.com', role: 'admin' });
    expect(res.status).toBe(200);
    expect(res.body.role).toBe('admin');
  });

  test('changing the password replaces the old one', async () => {
    await ctx.alex.put('/api/users/1', { username: 'alex', email: 'alex@example.com', password: 'brand-new-pass' }).expect(200);
    expect(await login('alex@example.com', 'brand-new-pass')).toEqual(expect.any(String));
    const oldLogin = await request(app).post('/api/auth/login').send({ email: 'alex@example.com', password: 'Password123!' });
    expect(oldLogin.status).toBe(401);
  });

  test('a user cannot update someone else', async () => {
    const res = await ctx.alex.put('/api/users/2', { username: 'hacked', email: 'hacked@example.com' });
    expect(res.status).toBe(403);
  });

  test('rejects a duplicate username with 409', async () => {
    const res = await ctx.alex.put('/api/users/1', { username: 'sam', email: 'alex@example.com' });
    expect(res.status).toBe(409);
  });
});

describe('DELETE /api/users/:id', () => {
  test('a user can delete their own account, which also invalidates their token', async () => {
    await ctx.alex.delete('/api/users/1').expect(204);
    await ctx.alex.get('/api/games').expect(401);
  });

  test('a user cannot delete someone else', async () => {
    await ctx.alex.delete('/api/users/2').expect(403);
  });

  test('an admin can delete anyone, and their entries go with them', async () => {
    await ctx.admin.delete('/api/users/2').expect(204);
    await ctx.admin.get('/api/users/2').expect(404);
    expect(await Entry.count({ where: { userId: 2 } })).toBe(0);
  });
});

describe('GET /api/users/:id/entries', () => {
  test('returns the user\'s backlog with game details', async () => {
    const res = await ctx.alex.get('/api/users/1/entries');
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(2);
    expect(res.body.data[0].Game).toMatchObject({ title: 'Hades' });
  });

  test('filters by status', async () => {
    const res = await ctx.alex.get('/api/users/1/entries?status=playing');
    expect(res.body.data.map((e) => e.gameId)).toEqual([2]);
  });

  test('another user gets 403', async () => {
    await ctx.sam.get('/api/users/1/entries').expect(403);
  });
});
