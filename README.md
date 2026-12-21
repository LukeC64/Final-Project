# Game Backlog Tracker API

A REST API for keeping track of the video games you own, are playing, or want to play. Users register, log in,
and manage their own backlog and reviews; admins manage the game catalogue and all accounts.

Built with Node.js, Express 5, Sequelize, JWT authentication (bcrypt-hashed passwords), SQLite for local
development and PostgreSQL in production.

**Deployed API:** `https://YOUR-SERVICE.onrender.com` (replace with your Render URL)

## Features

- JWT authentication: register, login, logout (token revocation), and "who am I"
- Role-based authorization with two roles, `user` and `admin`, plus ownership checks on personal data
- Four resources with full CRUD: users, games, entries, reviews
- Search, filtering, sorting and pagination on every list endpoint
- Extra endpoints: per-game stats and reviews, a user's backlog, and a personal backlog summary
- Validation and consistent JSON error responses with the right HTTP status codes
- Jest and Supertest test suite (136 tests)

## Data model

| Resource | Fields | Relationships |
|---|---|---|
| User | username (unique), email (unique), passwordHash (never returned), role | has many entries and reviews |
| Game | title, genre, platform, releaseYear, developer | has many entries and reviews |
| Entry | userId, gameId, status, hoursPlayed, rating | belongs to a user and a game |
| Review | userId, gameId, score, comment | belongs to a user and a game |
| RevokedToken | jti, expiresAt | internal: tokens that have been logged out |

A user can have only one entry and one review per game, and a game title is unique per platform.
Deleting a user or game also deletes its entries and reviews.

## Setup

Requires Node.js 20 or newer.

```bash
npm install
cp .env.example .env     # Windows: copy .env.example .env
npm run setup            # create the tables
npm run seed             # reset the database and load sample data
npm start                # http://localhost:3000
```

| Command | Purpose |
|---|---|
| `npm start` | Start the server |
| `npm run dev` | Start with auto-reload |
| `npm run setup` | Create any missing tables (keeps existing data) |
| `npm run seed` | **Delete everything** and load sample data |
| `npm test` | Run the tests against an in-memory database |

### Environment variables

| Variable | Default | Purpose |
|---|---|---|
| `PORT` | `3000` | Server port |
| `JWT_SECRET` | dev-only value | Secret that signs tokens. **Required when `NODE_ENV=production`** |
| `JWT_EXPIRES_IN` | `1h` | Token lifetime (for example `30m`, `7d`) |
| `DB_STORAGE` | `database/backlog.sqlite` | SQLite file (used when `DATABASE_URL` is not set) |
| `DATABASE_URL` | none | PostgreSQL connection string. When set, PostgreSQL is used instead of SQLite |
| `DB_SSL` | `false` | Set `true` for an external PostgreSQL URL that needs SSL |
| `SEED_IF_EMPTY` | `false` | `true` loads the sample data on startup if the database has no users |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_USERNAME` | none | If email and password are set, an admin account is created on startup when it does not exist |

### Sample accounts

`npm run seed` (or `SEED_IF_EMPTY=true`) creates three accounts, all with the password `Password123!`:

| Email | Role |
|---|---|
| `alex@example.com` | user |
| `sam@example.com` | user |
| `admin@example.com` | admin |

These passwords are public. For a real deployment, do not seed; set `ADMIN_EMAIL` and `ADMIN_PASSWORD` instead.

## Authentication

1. **Register** with `POST /api/auth/register`. Everyone who registers is a `user`.
2. **Log in** with `POST /api/auth/login` to receive a JWT.
3. Send the token on every other request: `Authorization: Bearer <token>`.
4. **Log out** with `POST /api/auth/logout`. That token stops working immediately.

Passwords are 8-72 characters and stored as bcrypt hashes (`bcryptjs`, cost 10). Tokens are signed with HS256,
expire after `JWT_EXPIRES_IN`, and carry a unique id so logout can revoke them. The user's role is always read
from the database, not from the token, so a deleted user or a changed role takes effect right away.

```bash
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"alex@example.com","password":"Password123!"}'

curl http://localhost:3000/api/entries -H "Authorization: Bearer <token>"
```

## Roles and permissions

| Action | Not logged in | `user` | `admin` |
|---|---|---|---|
| Register, log in, health check | yes | yes | yes |
| Browse games, game stats, all reviews | 401 | yes | yes |
| Create, update, delete games | 401 | 403 | yes |
| List all users, create users | 401 | 403 | yes |
| View, update, delete a user account | 401 | own account only | any account |
| Change a user's role | 401 | 403 | yes |
| Entries (list, read, create, update, delete) | 401 | own entries only | any entry |
| Reviews: read | 401 | all | all |
| Reviews: create, update, delete | 401 | own reviews only | any review |

`401` means no valid token. `403` means a valid token without permission. When a regular user lists entries,
the response only ever contains their own, even if they pass `?userId=`.

## Endpoints

Every endpoint below `/api/auth` needs a token. **Auth** shows who may call it.

### Auth

| Method | URL | Auth | Body | Success |
|---|---|---|---|---|
| POST | `/api/auth/register` | public | `username`, `email`, `password` | 201, the new user |
| POST | `/api/auth/login` | public | `email`, `password` | 200, `{ token, tokenType, expiresIn, user }` |
| POST | `/api/auth/logout` | any user | none | 200, `{ message }` |
| GET | `/api/auth/me` | any user | none | 200, the current user |
| GET | `/health` | public | none | 200, `{ status: "ok" }` |

### Users

| Method | URL | Auth | Parameters | Success |
|---|---|---|---|---|
| GET | `/api/users` | admin | query: `role`, `q` (username or email contains), `sort`, `page`, `limit` | 200, paginated list |
| POST | `/api/users` | admin | body: `username`, `email`, `password`, optional `role` | 201 |
| GET | `/api/users/:id` | owner or admin | | 200 |
| GET | `/api/users/:id/entries` | owner or admin | query: `status`, `sort`, `page`, `limit` | 200, paginated entries with the game |
| PUT | `/api/users/:id` | owner or admin | body: `username`, `email`, optional `password`, optional `role` (admin only) | 200 |
| DELETE | `/api/users/:id` | owner or admin | | 204 |

On `PUT`, leaving out `password` or `role` keeps the current value.

### Games

| Method | URL | Auth | Parameters | Success |
|---|---|---|---|---|
| GET | `/api/games` | any user | query: `q` (title contains), `genre`, `platform`, `developer`, `releaseYear`, `sort`, `page`, `limit` | 200, paginated list |
| GET | `/api/games/:id` | any user | | 200 |
| GET | `/api/games/:id/reviews` | any user | query: `minScore`, `sort`, `page`, `limit` | 200, paginated reviews with the author |
| GET | `/api/games/:id/stats` | any user | | 200, entry counts by status, hours, review count and average score |
| POST | `/api/games` | admin | body: `title`, `genre`, `platform`, optional `releaseYear`, `developer` | 201 |
| PUT | `/api/games/:id` | admin | same body as POST | 200 |
| DELETE | `/api/games/:id` | admin | | 204 |

### Entries

| Method | URL | Auth | Parameters | Success |
|---|---|---|---|---|
| GET | `/api/entries` | any user (own entries; admin sees all) | query: `status`, `gameId`, `minRating`, `userId` (admin only), `sort`, `page`, `limit` | 200, paginated, each with its game |
| GET | `/api/entries/summary` | any user | | 200, your totals by status, hours, average rating |
| GET | `/api/entries/:id` | owner or admin | | 200 |
| POST | `/api/entries` | any user | body: `gameId`, optional `status`, `hoursPlayed`, `rating`, `userId` (admin only) | 201 |
| PUT | `/api/entries/:id` | owner or admin | same body as POST | 200 |
| DELETE | `/api/entries/:id` | owner or admin | | 204 |

`status` is `backlog` (default), `playing` or `completed`. `hoursPlayed` is a number of 0 or more (default 0).
`rating` is an integer from 1 to 10. The owner is taken from your token.

### Reviews

| Method | URL | Auth | Parameters | Success |
|---|---|---|---|---|
| GET | `/api/reviews` | any user | query: `gameId`, `userId`, `minScore`, `sort`, `page`, `limit` | 200, paginated, with author and game |
| GET | `/api/reviews/:id` | any user | | 200 |
| POST | `/api/reviews` | any user | body: `gameId`, `score` (1-10), `comment` (1-1000 characters), `userId` (admin only) | 201 |
| PUT | `/api/reviews/:id` | author or admin | same body as POST | 200 |
| DELETE | `/api/reviews/:id` | author or admin | | 204 |

`PUT` replaces the whole record: send all required fields. Omitted optional fields return to their default.
`POST` responses include a `Location` header for the new record.

### Pagination, sorting, filtering

List endpoints return an object instead of a bare array:

```json
{
  "data": [ { "id": 3, "title": "The Legend of Zelda: Breath of the Wild", "...": "..." } ],
  "pagination": { "page": 1, "limit": 10, "total": 4, "totalPages": 1 }
}
```

- `page` (default 1) and `limit` (default 10, maximum 100)
- `sort=field` ascending or `sort=-field` descending. Allowed fields are listed in the error message when one is wrong.
- Text filters (`q`, `genre`, `platform`, `developer`) ignore letter case. Unknown or malformed query values return 400.

Example: `GET /api/games?platform=pc&sort=-releaseYear&page=1&limit=2`

### Example requests and responses

`POST /api/auth/login`

```json
{ "email": "alex@example.com", "password": "Password123!" }
```

`200 OK`

```json
{
  "token": "<JWT>",
  "tokenType": "Bearer",
  "expiresIn": "1h",
  "user": { "id": 1, "username": "alex", "email": "alex@example.com", "role": "user" }
}
```

`POST /api/entries` (as alex)

```json
{ "gameId": 3 }
```

`201 Created`

```json
{
  "id": 6,
  "userId": 1,
  "gameId": 3,
  "status": "backlog",
  "hoursPlayed": 0,
  "rating": null,
  "createdAt": "2026-12-20T21:00:00.000Z",
  "updatedAt": "2026-12-20T21:00:00.000Z"
}
```

`GET /api/games/1/stats`

```json
{
  "gameId": 1,
  "title": "Hades",
  "entryCount": 2,
  "statusCounts": { "backlog": 1, "playing": 0, "completed": 1 },
  "totalHoursPlayed": 62.5,
  "reviewCount": 1,
  "averageScore": 10
}
```

### Errors

Every error has the same shape:

```json
{ "error": { "status": 400, "message": "Validation failed", "details": ["genre is required"] } }
```

| Status | Meaning |
|---|---|
| 400 | Invalid JSON, id, field, data type, query parameter, or a `gameId`/`userId` that does not exist |
| 401 | Missing, invalid, expired or logged-out token; wrong email or password |
| 403 | Logged in, but not allowed to do this (wrong role, or someone else's data) |
| 404 | Resource or route not found |
| 409 | Duplicate record (username, email, game and platform, one entry or review per game) |
| 500 | Unexpected server error |
| 503 | Database unavailable |

## Testing

```bash
npm test
```

136 tests run against an in-memory SQLite database that is reset before every test. They cover registration and
login, token validation (missing, malformed, forged, expired, logged-out, deleted user), role and ownership rules
for every resource, validation, duplicates, pagination, sorting, filtering, the extra endpoints, and error handling.

## Postman

Import `postman/game-backlog.postman_collection.json`. It has 49 requests in five folders (Auth, Users, Games,
Entries, Reviews) with saved example responses, including the 400, 401, 403, 404 and 409 cases.

1. Start the API with `npm run seed` then `npm start` (or set the `baseUrl` collection variable to your Render URL
   and make sure the sample data is loaded).
2. Run the collection top to bottom. The **Auth** folder logs in as the seeded users and stores `userToken`,
   `adminToken` and `tempToken` as collection variables. Every other request sends one of them as a Bearer token,
   so you can see which endpoints accept a regular user and which need an admin.
3. Requests that create data delete it later in the run, so the collection can be run again.

## Deployment (Render)

The repository includes `render.yaml`, which creates the web service and a PostgreSQL database together.

1. Push the repository to GitHub.
2. In Render choose **New > Blueprint**, select the repository, and apply. Render sets `DATABASE_URL`, generates
   `JWT_SECRET`, runs `npm install`, and starts the service with `npm start` (health check: `/health`).
3. On first start the server creates the tables (`sequelize.sync()`) and, because `SEED_IF_EMPTY=true`, loads the
   sample data into the empty database. PostgreSQL keeps the data between deploys, unlike SQLite on Render.
4. Open `https://<your-service>.onrender.com/health`, then log in as `admin@example.com` to confirm authentication
   and authorization work in production.

To deploy without the Blueprint, create a PostgreSQL database and a Node web service by hand with build command
`npm install`, start command `npm start`, and the environment variables `NODE_ENV=production`, `DATABASE_URL`
(the database's Internal URL), `JWT_SECRET` (a long random string) and optionally `SEED_IF_EMPTY=true`.
For a real service, remove `SEED_IF_EMPTY` and set `ADMIN_EMAIL` and `ADMIN_PASSWORD` to create your own admin.

## Project structure

```
app.js            Express app: public routes, then authenticated routes
server.js         Starts the server, creates tables, optional bootstrap
config.js         JWT and bcrypt settings
database/         connection, models, setup and seed scripts
routes/           auth, users, games, entries, reviews
middleware/       authenticate/authorize, validation, logging, error handling
utils/            password hashing, pagination/filter helpers, record lookup
tests/            Jest and Supertest tests
postman/          Postman collection
render.yaml       Render Blueprint
```

## Security notes

- Passwords are hashed with bcrypt and the hash is excluded from every query and JSON response.
- Registration cannot set a role, and request bodies are reduced to the fields each endpoint allows.
- Login returns the same error for an unknown email and a wrong password.
- Logout revokes the token; deleted users and role changes apply on the next request.
- There is no rate limiting. Put one in front of the API (for example `express-rate-limit` on `/api/auth/login`)
  before using it for anything beyond a course project.
