const app = require('./app');
const { sequelize, User } = require('./database/models');
const seed = require('./database/seed');
const { hashPassword } = require('./utils/password');

const PORT = process.env.PORT || 3000;

// Optional production bootstrap, driven by environment variables:
//   SEED_IF_EMPTY=true                 load the sample data when the database has no users
//   ADMIN_EMAIL + ADMIN_PASSWORD       make sure this admin account exists (ADMIN_USERNAME optional, defaults to the part of the email before the @)
async function bootstrap() {
  if (process.env.SEED_IF_EMPTY === 'true' && (await User.count()) === 0) {
    await seed();
    console.log('Empty database: loaded sample data.');
  }

  const { ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_USERNAME } = process.env;
  if (ADMIN_EMAIL && ADMIN_PASSWORD) {
    const email = ADMIN_EMAIL.trim().toLowerCase();
    const [, created] = await User.findOrCreate({
      where: { email },
      defaults: {
        username: ADMIN_USERNAME || email.split('@')[0],
        passwordHash: await hashPassword(ADMIN_PASSWORD),
        role: 'admin',
      },
    });
    if (created) console.log('Created the admin account from ADMIN_EMAIL.');
  }
}

async function start() {
  try {
    await sequelize.authenticate();
    await sequelize.sync(); // creates missing tables, never deletes data
    await bootstrap();
  } catch (error) {
    console.error('Could not start:', error.message);
    process.exit(1);
  }
  app.listen(PORT, () => console.log(`Server running at http://localhost:${PORT}`));
}

start();
