const { sequelize, User, Game, Entry, Review } = require('./models');

// Resets every table, then inserts sample data
async function seed() {
  await sequelize.sync({ force: true });

  const [alex, sam, admin] = await User.bulkCreate([
    { username: 'alex', email: 'alex@example.com' },
    { username: 'sam', email: 'sam@example.com' },
    { username: 'admin', email: 'admin@example.com', role: 'admin' },
  ], { validate: true });

  const [hades, celeste, zelda, stardew] = await Game.bulkCreate([
    { title: 'Hades', genre: 'Roguelike', platform: 'PC', releaseYear: 2020, developer: 'Supergiant Games' },
    { title: 'Celeste', genre: 'Platformer', platform: 'PC', releaseYear: 2018, developer: 'Maddy Makes Games' },
    { title: 'The Legend of Zelda: Breath of the Wild', genre: 'Action-Adventure', platform: 'Switch', releaseYear: 2017, developer: 'Nintendo' },
    { title: 'Stardew Valley', genre: 'Simulation', platform: 'PC', releaseYear: 2016, developer: 'ConcernedApe' },
  ], { validate: true });

  await Entry.bulkCreate([
    { userId: alex.id, gameId: hades.id, status: 'completed', hoursPlayed: 62.5, rating: 10 },
    { userId: alex.id, gameId: celeste.id, status: 'playing', hoursPlayed: 8 },
    { userId: sam.id, gameId: zelda.id, status: 'backlog' },
    { userId: sam.id, gameId: stardew.id, status: 'playing', hoursPlayed: 140, rating: 9 },
    { userId: admin.id, gameId: hades.id, status: 'backlog' },
  ], { validate: true });

  await Review.bulkCreate([
    { userId: alex.id, gameId: hades.id, score: 10, comment: 'Every run feels different.' },
    { userId: sam.id, gameId: stardew.id, score: 9, comment: 'Relaxing and easy to lose a weekend in.' },
  ], { validate: true });
}

module.exports = seed;

// Runs only with "npm run seed", not when imported
if (require.main === module) {
  seed()
    .then(() => console.log('Database seeded with sample data.'))
    .catch((error) => {
      console.error('Seeding failed:', error.message);
      process.exitCode = 1;
    })
    .finally(() => sequelize.close());
}
