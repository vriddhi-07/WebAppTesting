// Network failures are simulated with page.route(); the real server is not touched.
import { test, expect } from '../support/fixtures.js';
import { toast, toastText, userMenu, login, openProfile, fillLogin, storedUser, countRequests } from '../support/ui.js';

const LOGIN = '**/api/users/auth';

const fail = (message) => (route) =>
  route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ message }) });

/** Holds a request until release() is called. */
async function hold(page, pattern) {
  let release;
  const gate = new Promise((resolve) => { release = resolve; });
  await page.route(pattern, async (route) => {
    await gate;
    await route.continue();
  });
  return () => release();
}

const submit = async (page, makeUser) => {
  const user = await makeUser();
  await fillLogin(page, user.email, user.password);
  return user;
};

const expectStillLoggedOut = async (page) => {
  await expect(page).toHaveURL(/\/login/);
  expect(await storedUser(page)).toBeNull();
  await expect(page.getByRole('button', { name: 'Sign In' })).toBeEnabled();
};

test.describe('NET: Network failures', () => {
  test('NET-01 Login returns HTTP 500 with a message', async ({ page, makeUser }) => {
    await page.goto('/login');
    await page.route(LOGIN, fail('Simulated server error'));
    await submit(page, makeUser);

    await expect(toast(page, 'Simulated server error')).toBeVisible();
    await expectStillLoggedOut(page);
  });

  test('NET-02 Login returns HTTP 500 with an empty body', async ({ page, makeUser }) => {
    await page.goto('/login');
    await page.route(LOGIN, (route) => route.fulfill({ status: 500, body: '' }));
    const response = page.waitForResponse((r) => r.status() === 500);
    await submit(page, makeUser);
    await response;

    await expect(toast(page).filter({ hasText: /\w/ }), 'visible error text').toBeVisible({ timeout: 4000 });
    await expectStillLoggedOut(page);
  });

  test('NET-03 Login request aborted', async ({ page, makeUser }) => {
    await page.goto('/login');
    await page.route(LOGIN, (route) => route.abort('failed'));
    await submit(page, makeUser);

    await expect(toast(page).filter({ hasText: /\w/ })).toBeVisible();
    await expectStillLoggedOut(page);
  });

  test('NET-04 Login request fails (internet disconnected)', async ({ page, makeUser }) => {
    await page.goto('/login');
    await page.route(LOGIN, (route) => route.abort('internetdisconnected'));
    await submit(page, makeUser);

    expect(await toastText(page)).not.toMatch(/TypeError|NetworkError when|SyntaxError/);
  });

  test('NET-05 Login reply held back', async ({ page, makeUser }) => {
    await page.goto('/login');
    const requests = countRequests(page, 'POST', '/api/users/auth');
    const release = await hold(page, LOGIN);
    const user = await submit(page, makeUser);

    const button = page.getByRole('button', { name: 'Sign In' });
    await expect(button).toBeDisabled();
    await expect(page.locator('.spinner-border')).toBeVisible();
    await button.click({ force: true });
    await page.getByLabel('Password', { exact: true }).press('Enter');
    release();

    await expect(userMenu(page)).toContainText(user.name);
    expect(requests).toHaveLength(1);
  });

  test('NET-11 Login fails once, then is retried', async ({ page, makeUser }) => {
    const user = await makeUser();
    await page.route(LOGIN, fail('Temporary failure'), { times: 1 });
    await page.goto('/login');
    await fillLogin(page, user.email, user.password);
    await expect(toast(page, 'Temporary failure')).toBeVisible();
    await page.getByRole('button', { name: 'Sign In' }).click();

    await expect(userMenu(page)).toContainText(user.name);
  });

  test('NET-13 Logout request returns HTTP 500', async ({ page, makeUser }) => {
    const user = await makeUser();
    await login(page, user);
    await page.route('**/api/users/logout', fail('Logout failed'));
    const response = page.waitForResponse('**/api/users/logout');
    await userMenu(page).click();
    await page.getByRole('button', { name: 'Logout' }).click();
    await response;

    await expect(userMenu(page)).toContainText(user.name);
    await expect(toast(page), 'error message after failed logout').toBeVisible({ timeout: 4000 });
  });

  test('NET-14 Profile update returns HTTP 500', async ({ page, db, makeUser, tag }) => {
    const user = await makeUser();
    await login(page, user);
    await openProfile(page, user);
    await page.route('**/api/users/profile', fail('Profile service down'));
    await page.getByLabel('Name').fill(`Lost ${tag}`);
    await page.getByRole('button', { name: 'Update' }).click();

    await expect(toast(page, 'Profile service down')).toBeVisible();
    await expect(userMenu(page)).toContainText(user.name);
    expect((await db.findById(user._id)).name).toBe(user.name);
  });

  test('NET-15 User list returns HTTP 500', async ({ page, makeUser }) => {
    await login(page, await makeUser({ isAdmin: true }));
    await page.route('**/api/users', fail('Cannot load users'));
    await page.goto('/admin/userlist');

    await expect(page.locator('.alert-danger')).toContainText('Cannot load users');
  });

  test('NET-16 User delete returns HTTP 500', async ({ page, db, makeUser }) => {
    const admin = await makeUser({ isAdmin: true });
    const target = await makeUser();
    await login(page, admin);
    await page.goto('/admin/userlist');
    await page.route(`**/api/users/${target._id}`, fail('Delete failed'));
    page.once('dialog', (d) => d.accept());
    const response = page.waitForResponse((r) => r.request().method() === 'DELETE');
    await page.getByRole('row').filter({ hasText: target.email }).locator('button.btn-danger').click();
    await response;

    expect(await db.findById(target._id)).not.toBeNull();
    await expect(toast(page, 'Delete failed')).toBeVisible({ timeout: 4000 });
  });
});
