# Game Backlog Tracker API

A REST API for keeping track of the video games you own, are playing, or want to play.
Built with Node.js, Express, Sequelize, and SQLite.

## Data model

| Resource | Fields | Relationships |
|---|---|---|
| User | username (unique), email (unique), role | has many entries and reviews |
| Game | title, genre, platform, releaseYear, developer | has many entries and reviews |
| Entry | userId, gameId, status, hoursPlayed, rating | belongs to a user and a game |
| Review | userId, gameId, score, comment | belongs to a user and a game |

A user can have only one entry and one review per game, and a game title is unique per platform.
Deleting a user or game also deletes its entries and reviews.

## Setup

Requires Node.js 20 or newer.

```bash
npm install
cp .env.example .env     # Windows: copy .env.example .env
npm run setup            # create the tables
npm run seed             # reset and load sample data
npm start                # http://localhost:3000
```

| Command | Purpose |
|---|---|
| `npm run dev` | Start with auto-reload |
| `npm test` | Run tests against an in-memory database |

| Variable | Default | Purpose |
|---|---|---|
| `PORT` | `3000` | Server port |
| `DB_STORAGE` | `database/backlog.sqlite` | SQLite file location |

## Endpoints

Each resource (`users`, `games`, `entries`, `reviews`) has the same five routes:

| Method | URL | Parameters | Success response |
|---|---|---|---|
| GET | `/api/{resource}` | none | 200, JSON array |
| GET | `/api/{resource}/:id` | `id` (path) | 200, JSON object |
| POST | `/api/{resource}` | JSON body | 201, created object and `Location` header |
| PUT | `/api/{resource}/:id` | `id` (path), JSON body | 200, updated object |
| DELETE | `/api/{resource}/:id` | `id` (path) | 204, empty |

`PUT` replaces the whole record: send all required fields. Omitted optional fields return to their default.

### Request body fields

| Resource | Required | Optional (default) |
|---|---|---|
| users | `username` (string, 3-30), `email` (string) | `role`: `user` or `admin` (`user`) |
| games | `title`, `genre`, `platform` (strings) | `releaseYear` (integer, 1950-2100), `developer` (string) |
| entries | `userId`, `gameId` (integers) | `status`: `backlog`, `playing`, `completed` (`backlog`); `hoursPlayed` (number, 0 or more; 0); `rating` (integer, 1-10) |
| reviews | `userId`, `gameId` (integers), `score` (integer, 1-10), `comment` (string, 1-1000) | none |

### Response format

`POST /api/entries`

```json
{ "userId": 2, "gameId": 1 }
```

`201 Created`

```json
{
  "id": 6,
  "userId": 2,
  "gameId": 1,
  "status": "backlog",
  "hoursPlayed": 0,
  "rating": null,
  "createdAt": "2026-12-14T21:00:00.000Z",
  "updatedAt": "2026-12-14T21:00:00.000Z"
}
```

### Errors

```json
{ "error": { "status": 400, "message": "Validation failed", "details": ["genre is required"] } }
```

| Status | Meaning |
|---|---|
| 400 | Invalid JSON, id, field, data type, or `userId`/`gameId` that does not exist |
| 404 | Resource or route not found |
| 409 | Duplicate record |
| 500 | Unexpected server error |
| 503 | Database unavailable |

## Postman

Import `postman/game-backlog.postman_collection.json`. It has requests and example responses for every
CRUD endpoint. Run `npm run seed` and `npm start`, then run the collection from top to bottom.

## Project structure

```
database/     connection, models, setup and seed scripts
routes/       one file per resource, sharing crudRouter.js
middleware/   logging, validation, error handling
tests/        Jest and Supertest tests
postman/      Postman collection
```

## Planned

Authentication (bcrypt and JWT), role and ownership authorization, filtering, stats, and deployment.
