const app = require('./app');
const { sequelize } = require('./database/models');

const PORT = process.env.PORT || 3000;

async function start() {
  try {
    await sequelize.authenticate();
  } catch (error) {
    console.error('Could not connect to the database:', error.message);
    process.exit(1);
  }
  app.listen(PORT, () => console.log(`Server running at http://localhost:${PORT}`));
}

start();
