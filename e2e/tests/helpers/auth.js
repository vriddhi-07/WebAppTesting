// Seeded users (backend/data/users.js). Password for all: 123456
const USERS = {
  admin: { email: 'admin@email.com', password: '123456' },
  john: { email: 'john@email.com', password: '123456' },
  jane: { email: 'jane@email.com', password: '123456' },
};

// Log in through the UI.
async function loginUI(page, user) {
  await page.goto('/login');
  await page.getByPlaceholder('Enter email').fill(user.email);
  await page.getByPlaceholder('Enter password').fill(user.password);
  await page.getByRole('button', { name: 'Sign In' }).click();
  await page.waitForURL((url) => !url.pathname.startsWith('/login'));
}

module.exports = { USERS, loginUI };
