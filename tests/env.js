process.env.NODE_ENV = 'test';
// In-memory database, so tests never touch the development file
process.env.DB_STORAGE = ':memory:';
process.env.JWT_SECRET = 'test-secret';
// Make sure a local .env file can never switch the tests to a real database
delete process.env.DATABASE_URL;
