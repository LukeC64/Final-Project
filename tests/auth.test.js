const jwt = require('jsonwebtoken');
const { request, app, login, api, useSeededApp, PASSWORD } = require('./helpers');
const { User } = require('../database/models');

const ctx = useSeededApp();

const register = (body) => request(app).post('/api/auth/register').send(body);
const newUser = { username: 'jordan', email: 'jordan@example.com', password: 'a-good-password' };

describe('POST /api/auth/register', () => {
  test('creates a user and never returns the password or its hash', async () => {
    const res = await register(newUser);
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ username: 'jordan', email: 'jordan@example.com', role: 'user' });
    expect(res.body).not.toHaveProperty('password');
    expect(res.body).not.toHaveProperty('passwordHash');
    expect(res.headers.location).toBe(`/api/users/${res.body.id}`);
  });

  test('stores a bcrypt hash, not the password', async () => {
    await register(newUser);
    const user = await User.scope('withPassword').findOne({ where: { username: 'jordan' } });
    expect(user.passwordHash).not.toBe(newUser.password);
    expect(user.passwordHash).toMatch(/^\$2[aby]\$/);
  });

  test('ignores a role sent in the body, so nobody can make themselves admin', async () => {
    const res = await register({ ...newUser, role: 'admin' });
    expect(res.status).toBe(201);
    expect(res.body.role).toBe('user');
  });

  test('rejects a password that is too short', async () => {
    const res = await register({ ...newUser, password: 'short' });
    expect(res.status).toBe(400);
    expect(res.body.error.details).toEqual(['password must be 8-72 characters']);
  });

  test('lists every missing field', async () => {
    const res = await register({});
    expect(res.status).toBe(400);
    expect(res.body.error.details).toEqual(['username is required', 'email is required', 'password is required']);
  });

  test('rejects an invalid email', async () => {
    const res = await register({ ...newUser, email: 'not-an-email' });
    expect(res.status).toBe(400);
  });

  test('rejects a duplicate username with 409', async () => {
    const res = await register({ ...newUser, username: 'alex' });
    expect(res.status).toBe(409);
  });

  test('treats emails as case-insensitive, so a duplicate in other letters is 409', async () => {
    const res = await register({ ...newUser, email: 'ALEX@Example.com' });
    expect(res.status).toBe(409);
  });
});

describe('POST /api/auth/login', () => {
  test('returns a JWT and the user', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: 'alex@example.com', password: PASSWORD });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ tokenType: 'Bearer', user: { id: 1, username: 'alex', role: 'user' } });
    const payload = jwt.verify(res.body.token, 'test-secret');
    expect(payload).toMatchObject({ sub: '1', role: 'user' });
    expect(res.body.user).not.toHaveProperty('passwordHash');
  });

  test('accepts the email in any letter case', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: 'Alex@Example.COM', password: PASSWORD });
    expect(res.status).toBe(200);
  });

  test('a newly registered user can log in', async () => {
    await register(newUser);
    expect(await login(newUser.email, newUser.password)).toEqual(expect.any(String));
  });

  test('rejects a wrong password with 401', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: 'alex@example.com', password: 'wrong-password' });
    expect(res.status).toBe(401);
  });

  test('gives the same 401 message for an unknown email, so accounts cannot be probed', async () => {
    const wrongPassword = await request(app).post('/api/auth/login').send({ email: 'alex@example.com', password: 'nope-nope' });
    const unknownEmail = await request(app).post('/api/auth/login').send({ email: 'ghost@example.com', password: 'nope-nope' });
    expect(unknownEmail.status).toBe(401);
    expect(unknownEmail.body.error.message).toBe(wrongPassword.body.error.message);
  });

  test('rejects missing fields with 400', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: 'alex@example.com' });
    expect(res.status).toBe(400);
    expect(res.body.error.details).toEqual(['password is required']);
  });
});

describe('token validation', () => {
  test('GET /api/auth/me returns the logged-in user', async () => {
    const res = await ctx.alex.get('/api/auth/me');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ id: 1, username: 'alex' });
  });

  test.each(['/api/users', '/api/games', '/api/entries', '/api/reviews', '/api/auth/me'])(
    'GET %s without a token returns 401', async (url) => {
      const res = await ctx.anon.get(url);
      expect(res.status).toBe(401);
      expect(res.body.error.message).toMatch(/Authentication required/);
    },
  );

  test('the health check and auth routes stay public', async () => {
    await request(app).get('/health').expect(200, { status: 'ok' });
  });

  test('a header that is not "Bearer <token>" returns 401', async () => {
    const res = await request(app).get('/api/games').set('Authorization', 'Basic abc123');
    expect(res.status).toBe(401);
  });

  test('a garbage token returns 401', async () => {
    const res = await api('not.a.jwt').get('/api/games');
    expect(res.status).toBe(401);
    expect(res.body.error.message).toBe('Invalid token');
  });

  test('a token signed with the wrong secret returns 401', async () => {
    const forged = jwt.sign({ role: 'admin' }, 'another-secret', { subject: '3', jwtid: 'x' });
    const res = await api(forged).get('/api/users');
    expect(res.status).toBe(401);
  });

  test('an expired token returns 401', async () => {
    const expired = jwt.sign({ role: 'user' }, 'test-secret', { subject: '1', jwtid: 'old', expiresIn: -10 });
    const res = await api(expired).get('/api/games');
    expect(res.status).toBe(401);
    expect(res.body.error.message).toBe('Token has expired');
  });

  test('a token for a deleted user returns 401', async () => {
    await ctx.admin.delete('/api/users/1').expect(204);
    const res = await ctx.alex.get('/api/games');
    expect(res.status).toBe(401);
  });

  test('a role in the token is not trusted: the role comes from the database', async () => {
    // Alex's real id, but a token that claims admin
    const claimed = jwt.sign({ role: 'admin' }, 'test-secret', { subject: '1', jwtid: 'claim', expiresIn: '1h' });
    const res = await api(claimed).get('/api/users');
    expect(res.status).toBe(403);
  });
});

describe('POST /api/auth/logout', () => {
  test('revokes the token that was used', async () => {
    const token = await login('alex@example.com');
    await api(token).post('/api/auth/logout').expect(200, { message: 'Logged out' });

    const res = await api(token).get('/api/games');
    expect(res.status).toBe(401);
    expect(res.body.error.message).toBe('Token has been logged out');
  });

  test('does not affect other tokens for the same user', async () => {
    const first = await login('alex@example.com');
    const second = await login('alex@example.com');
    await api(first).post('/api/auth/logout').expect(200);
    await api(second).get('/api/games').expect(200);
  });

  test('requires a token', async () => {
    const res = await ctx.anon.post('/api/auth/logout');
    expect(res.status).toBe(401);
  });
});
