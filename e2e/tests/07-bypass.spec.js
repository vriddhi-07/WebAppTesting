// Bypass testing: skip the browser's checks and send invalid data to the server.
import { test, expect, PASSWORD } from '../support/fixtures.js';
import { toast, login, openProfile, fillLogin, fillRegister, jwtCookie } from '../support/ui.js';

const disableEmailCheck = async (page) => {
  const email = page.getByLabel('Email Address');
  await email.evaluate((el) => el.setAttribute('type', 'text'));
  await expect(email).toHaveAttribute('type', 'text');
};

/**
 * Removes every check the browser could do on the form that holds the email field:
 * required, pattern, min/max length and type=email. (ProShop's forms have no
 * `required` attributes at all, so blank fields reach the server anyway.)
 */
const stripBrowserChecks = async (page) => {
  const form = page.locator('form').filter({ has: page.getByLabel('Email Address') });
  await form.evaluate((el) => {
    el.noValidate = true;
    for (const input of el.querySelectorAll('input')) {
      ['required', 'pattern', 'minlength', 'maxlength'].forEach((a) => input.removeAttribute(a));
      if (input.type === 'email') input.setAttribute('type', 'text');
    }
  });
  await expect(form.locator('[required], input[type=email]')).toHaveCount(0);
};

const valid = (tag) => ({ name: `Api ${tag}`, email: `api.${tag}@example.com`, password: PASSWORD });

test.describe('BYP: Bypass testing', () => {
  test('BYP-01 Remove type=email on register, submit "bad-…"', async ({ page, db, tag }) => {
    await page.goto('/register');
    await disableEmailCheck(page);
    const email = `bad-${tag}`;
    const response = page.waitForResponse((r) => r.url().endsWith('/api/users'));
    await fillRegister(page, { name: `Byp ${tag}`, email, password: PASSWORD });

    expect.soft((await response).status()).toBe(400);
    expect(await db.findByEmail(email), 'account with an invalid email').toBeNull();
  });

  test('BYP-04 Remove type=email on login, submit "bad-…"', async ({ page, context, tag }) => {
    await page.goto('/login');
    await disableEmailCheck(page);
    await fillLogin(page, `bad-${tag}`, PASSWORD);

    await expect(toast(page, 'Invalid email or password')).toBeVisible();
    expect(await jwtCookie(context)).toBeUndefined();
  });

  test('BYP-09 POST /api/users with a one-character password', async ({ newApi, db, tag }) => {
    const data = { ...valid(tag), password: 'a' };
    const res = await (await newApi()).post('/api/users', { data });

    expect.soft(res.status(), (await res.text()).slice(0, 300)).toBe(400);
    const created = await db.users.countDocuments({
      $or: [{ email: { $regex: tag } }, { name: { $regex: tag } }],
    });
    expect(created, 'accounts created').toBe(0);
  });

  test('BYP-12 POST /api/users with isAdmin true', async ({ newApi, db, tag }) => {
    const data = { ...valid(tag), isAdmin: true };
    const res = await (await newApi()).post('/api/users', { data });

    expect(res.status()).toBe(201);
    expect((await db.findByEmail(data.email)).isAdmin).toBe(false);
  });

  test('BYP-14 PUT /api/users/profile with isAdmin true', async ({ newApi, db, makeUser }) => {
    const user = await makeUser();
    const api = await newApi();
    expect((await api.post('/api/users/auth', { data: { email: user.email, password: PASSWORD } })).status()).toBe(200);
    const res = await api.put('/api/users/profile', { data: { isAdmin: true } });

    expect(res.status()).toBe(200);
    expect((await db.findById(user._id)).isAdmin).toBe(false);
  });

  test('BYP-15 POST /api/users/auth with {"$regex": …} as the email', async ({ newApi, makeUser, tag }) => {
    // The caller knows only a password and part of an address, not the full email.
    await makeUser();
    const res = await (await newApi()).post('/api/users/auth', {
      data: { email: { $regex: tag }, password: PASSWORD },
    });

    expect([400, 401], (await res.text()).slice(0, 300)).toContain(res.status());
    expect(res.headers()['set-cookie']).toBeUndefined();
  });

  test('BYP-17 Register with the name <img src=x onerror=alert(1)>', async ({ page, db, tag }) => {
    let dialogs = 0;
    page.on('dialog', (d) => { dialogs += 1; d.dismiss(); });
    const name = `<img src=x onerror=alert(1)> ${tag}`;
    const email = `xss.${tag}@example.com`;
    await page.goto('/register');
    await fillRegister(page, { name, email, password: PASSWORD });

    await expect(page.locator('#username')).toContainText(name);
    await expect(page.locator('#username img')).toHaveCount(0);
    expect(dialogs).toBe(0);
    expect((await db.findByEmail(email)).name).toBe(name);
  });

  test('BYP-19 Strip browser checks on profile, blank name and email', async ({ page, db, makeUser }) => {
    const user = await makeUser();
    await login(page, user);
    await openProfile(page, user);
    await stripBrowserChecks(page);
    await page.getByLabel('Name').fill('');
    await page.getByLabel('Email Address').fill('');
    const response = page.waitForResponse((r) => r.request().method() === 'PUT');
    await page.getByRole('button', { name: 'Update' }).click();
    await response;

    expect(await db.findById(user._id)).toMatchObject({ name: user.name, email: user.email });
    await expect(page.locator('#username')).toContainText(user.name);
  });
});
