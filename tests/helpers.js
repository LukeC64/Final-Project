const request = require('supertest');
const app = require('../app');
const seed = require('../database/seed');
const { sequelize } = require('../database/models');

// Seeded data: users alex(1) sam(2) admin(3); games 1-4; entries 1-5; reviews 1-2
//   entries: 1 alex/Hades, 2 alex/Celeste, 3 sam/Zelda, 4 sam/Stardew, 5 admin/Hades
//   reviews: 1 alex/Hades, 2 sam/Stardew
const PASSWORD = seed.SEED_PASSWORD;

async function login(email, password = PASSWORD) {
  const res = await request(app).post('/api/auth/login').send({ email, password });
  return res.body.token;
}

// Wraps supertest so a request can be written as api(token).get('/api/games')
const api = (token) => {
  const withAuth = (req) => (token ? req.set('Authorization', `Bearer ${token}`) : req);
  return {
    get: (url) => withAuth(request(app).get(url)),
    post: (url, body) => withAuth(request(app).post(url)).send(body),
    put: (url, body) => withAuth(request(app).put(url)).send(body),
    delete: (url) => withAuth(request(app).delete(url)),
  };
};

// Resets the database before every test and logs in the three seeded users.
// Call once at the top of a test file; read tokens as ctx.alex, ctx.sam, ctx.admin.
function useSeededApp() {
  const ctx = {};
  beforeEach(async () => {
    await seed();
    ctx.alex = api(await login('alex@example.com'));
    ctx.sam = api(await login('sam@example.com'));
    ctx.admin = api(await login('admin@example.com'));
    ctx.anon = api();
  });
  afterAll(() => sequelize.close());
  return ctx;
}

module.exports = { app, request, login, api, useSeededApp, PASSWORD };
