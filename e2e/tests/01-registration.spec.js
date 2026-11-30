import { test, expect, PASSWORD } from '../support/fixtures.js';
import { toast, toastText, userMenu, fillRegister, storedUser, jwtCookie, countRequests } from '../support/ui.js';

test.describe('REG: Registration', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/register');
  });

  test('REG-01 Register with a valid name, email and password', async ({ page, context, db, tag }) => {
    const user = { name: `New ${tag}`, email: `new.${tag}@example.com`, password: PASSWORD };
    await fillRegister(page, user);

    await expect(userMenu(page)).toContainText(user.name);
    await expect(page).toHaveURL('/');
    expect(await jwtCookie(context)).toBeTruthy();

    const saved = await db.findByEmail(user.email);
    expect(saved).toMatchObject({ name: user.name, isAdmin: false });
    expect(saved.password, 'password must be stored hashed').not.toBe(PASSWORD);
    expect(await db.passwordMatches(user.email, PASSWORD)).toBe(true);
  });

  test('REG-02 Register with an email that already exists', async ({ page, db, makeUser, tag }) => {
    const existing = await makeUser();
    await fillRegister(page, { name: `Dup ${tag}`, email: existing.email, password: PASSWORD });

    await expect(toast(page, 'User already exists')).toBeVisible();
    await expect(page).toHaveURL(/\/register/);
    expect(await db.users.countDocuments({ email: existing.email })).toBe(1);
  });

  test('REG-03 Register an existing email in capital letters (API)', async ({ newApi, db, makeUser, tag }) => {
    const existing = await makeUser();
    const api = await newApi();
    const res = await api.post('/api/users', {
      data: { name: `Dup ${tag}`, email: existing.email.toUpperCase(), password: PASSWORD },
    });

    expect.soft(res.status(), await res.text()).toBe(400);
    const matches = await db.users.countDocuments({
      email: { $regex: `^${existing.email.replaceAll('.', '\\.')}$`, $options: 'i' },
    });
    expect(matches, 'accounts for the same mailbox').toBe(1);
  });

  test('REG-04 Submit the register form empty', async ({ page, context }) => {
    const response = page.waitForResponse((r) => r.url().endsWith('/api/users') && r.request().method() === 'POST');
    await page.getByRole('button', { name: 'Register' }).click();
    const res = await response;

    const message = await toastText(page);
    await expect(page).toHaveURL(/\/register/);
    expect(await jwtCookie(context)).toBeUndefined();
    expect.soft(res.status(), 'HTTP status for missing input').toBe(400);
    expect.soft(message, 'message should not expose database internals').not.toContain('validation failed');
  });

  test('REG-05 Register with email "bad-…" (no @)', async ({ page, db, tag }) => {
    const posts = countRequests(page, 'POST', '/api/users');
    await fillRegister(page, { name: `Bad ${tag}`, email: `bad-${tag}`, password: PASSWORD });

    const valid = await page.getByLabel('Email Address').evaluate((el) => el.validity.valid);
    expect(valid).toBe(false);
    await expect(page).toHaveURL(/\/register/);
    expect(posts).toHaveLength(0);
    expect(await db.findByEmail(`bad-${tag}`)).toBeNull();
  });

  test('REG-06 Confirm password differs from password', async ({ page, db, tag }) => {
    const posts = countRequests(page, 'POST', '/api/users');
    const email = `mismatch.${tag}@example.com`;
    await fillRegister(page, { name: `Mis ${tag}`, email, password: PASSWORD, confirm: `${PASSWORD}x` });

    await expect(toast(page, 'Passwords do not match')).toBeVisible();
    expect(posts).toHaveLength(0);
    expect(await db.findByEmail(email)).toBeNull();
    expect(await storedUser(page)).toBeNull();
  });
});
