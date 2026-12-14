process.env.NODE_ENV = 'test';
// In-memory database, so tests never touch the development file
process.env.DB_STORAGE = ':memory:';
