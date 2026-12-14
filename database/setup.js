const { sequelize } = require('./models');

// Creates any missing tables. Does not delete existing data.
async function setup() {
  try {
    await sequelize.sync();
    console.log('Database tables are ready.');
  } catch (error) {
    console.error('Database setup failed:', error.message);
    process.exitCode = 1;
  } finally {
    await sequelize.close();
  }
}

setup();
