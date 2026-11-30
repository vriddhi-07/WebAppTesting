const { execSync } = require('child_process');
const path = require('path');

// Wipes and re-imports the seed data (users, products) before the test run.
module.exports = async () => {
  execSync('node backend/seeder', {
    cwd: path.resolve(__dirname, '..'),
    stdio: 'inherit',
  });
};
