import { test, expect, PASSWORD } from '../support/fixtures.js';
import { toast, toastText, userMenu, login, logout, openProfile, countRequests } from '../support/ui.js';

const submit = (page) => page.getByRole('button', { name: 'Update' }).click();

test.describe('PRO: Profile', () => {
  let user;
  test.beforeEach(async ({ page, makeUser }) => {
    user = await makeUser();
    await login(page, user);
    await openProfile(page, user);
  });

  test('PRO-01 Change the name', async ({ page, db, tag }) => {
    const name = `Renamed ${tag}`;
    await page.getByLabel('Name').fill(name);
    await submit(page);

    await expect(toast(page, 'Profile updated successfully')).toBeVisible();
    await expect(userMenu(page)).toContainText(name);
    expect((await db.findById(user._id)).name).toBe(name);
    await page.reload();
    await expect(page.getByLabel('Name')).toHaveValue(name);
  });

  test('PRO-05 Password and confirm password differ', async ({ page, db }) => {
    const puts = countRequests(page, 'PUT', '/api/users/profile');
    await page.getByLabel('Password', { exact: true }).fill('Another-passw0rd');
    await page.getByLabel('Confirm Password').fill('Different-passw0rd');
    await submit(page);

    await expect(toast(page, 'Passwords do not match')).toBeVisible();
    expect(puts).toHaveLength(0);
    expect(await db.passwordMatches(user.email, PASSWORD)).toBe(true);
  });

  test('PRO-06 Change the email to another user\'s email', async ({ page, db, makeUser }) => {
    const other = await makeUser();
    await page.getByLabel('Email Address').fill(other.email);
    const response = page.waitForResponse((r) => r.url().endsWith('/api/users/profile') && r.request().method() === 'PUT');
    await submit(page);
    const res = await response;

    const message = await toastText(page);
    expect((await db.findById(user._id)).email).toBe(user.email);
    expect.soft(res.status(), 'HTTP status for a duplicate email').toBe(400);
    expect.soft(message, 'message should not expose database internals').not.toContain('E11000');
  });

  test('PRO-07 Change name, email and password together, log in again', async ({ page, db, tag }) => {
    const changed = { name: `All ${tag}`, email: `all.${tag}@example.com`, password: 'All-new-passw0rd' };
    await page.getByLabel('Name').fill(changed.name);
    await page.getByLabel('Email Address').fill(changed.email);
    await page.getByLabel('Password', { exact: true }).fill(changed.password);
    await page.getByLabel('Confirm Password').fill(changed.password);
    await submit(page);
    await expect(toast(page, 'Profile updated successfully')).toBeVisible();
    await logout(page);

    await login(page, changed);
    await openProfile(page, changed);
    await expect(page.getByLabel('Email Address')).toHaveValue(changed.email);
    expect(await db.findById(user._id)).toMatchObject({ name: changed.name, email: changed.email });
  });
});
