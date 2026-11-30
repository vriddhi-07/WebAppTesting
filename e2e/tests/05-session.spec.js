// Session data-based testing: the tests change the JWT cookie and browser storage.
import jwt from 'jsonwebtoken';
import { test, expect, PASSWORD } from '../support/fixtures.js';
import { login, logout, storedUser, jwtCookie, userMenu } from '../support/ui.js';
import { JWT_SECRET } from '../support/env.js';

const withToken = (newApi, token) => newApi({ extraHTTPHeaders: { Cookie: `jwt=${token}` } });
const profileStatus = async (api) => (await api.get('/api/users/profile')).status();

async function signIn(newApi, user, password = PASSWORD) {
  const api = await newApi();
  const res = await api.post('/api/users/auth', { data: { email: user.email, password } });
  expect(res.status()).toBe(200);
  const token = res.headers()['set-cookie'].match(/jwt=([^;]+)/)[1];
  return { api, token };
}

const b64 = (obj) => Buffer.from(JSON.stringify(obj)).toString('base64url');

const expectLoggedOut = async (page) => {
  await expect(page).toHaveURL(/\/login/);
  await expect(userMenu(page)).toHaveCount(0);
  expect(await storedUser(page)).toBeNull();
};

test.describe('SES: Session data', () => {
  test('SES-01 Inspect the jwt cookie after login', async ({ page, context, makeUser }) => {
    await login(page, await makeUser());
    const cookie = await jwtCookie(context);

    expect(cookie).toMatchObject({ httpOnly: true, sameSite: 'Strict', path: '/' });
    expect(await page.evaluate(() => document.cookie)).not.toContain('jwt=');
    // The Secure flag is off only because NODE_ENV=development (plain HTTP).
  });

  test('SES-03 Delete the jwt cookie, open /profile', async ({ page, context, makeUser }) => {
    await login(page, await makeUser());
    await context.clearCookies();
    await page.goto('/profile');

    await expectLoggedOut(page);
  });

  test('SES-04 Change one character of the cookie signature', async ({ page, context, makeUser }) => {
    await login(page, await makeUser());
    const cookie = await jwtCookie(context);
    const [header, payload, signature] = cookie.value.split('.');
    const changed = (signature[0] === 'A' ? 'B' : 'A') + signature.slice(1);
    await context.addCookies([{ ...cookie, value: `${header}.${payload}.${changed}` }]);
    await page.goto('/profile');

    await expectLoggedOut(page);
  });

  test('SES-05 Set isAdmin=true in localStorage userInfo, open /admin/userlist', async ({ page, makeUser }) => {
    await login(page, await makeUser());
    const other = await makeUser();
    await page.evaluate(() => {
      const info = JSON.parse(localStorage.getItem('userInfo'));
      localStorage.setItem('userInfo', JSON.stringify({ ...info, isAdmin: true }));
    });
    const response = page.waitForResponse((r) => r.url().endsWith('/api/users'));
    await page.goto('/admin/userlist');

    expect((await response).status()).toBe(401);
    await expectLoggedOut(page);
    await expect(page.getByText(other.email)).toHaveCount(0);
  });

  test('SES-07 Replace the user ID in the token with an admin\'s ID', async ({ newApi, makeUser }) => {
    const user = await makeUser();
    const admin = await makeUser({ isAdmin: true });
    const { token } = await signIn(newApi, user);
    const [header, payload, signature] = token.split('.');
    const claims = JSON.parse(Buffer.from(payload, 'base64url').toString());
    const forged = `${header}.${b64({ ...claims, userId: admin._id })}.${signature}`;

    expect((await (await withToken(newApi, forged)).get('/api/users')).status()).toBe(401);
  });

  test('SES-10 Send an expired token', async ({ newApi, makeUser }) => {
    const user = await makeUser();
    const expired = jwt.sign({ userId: user._id }, JWT_SECRET, { expiresIn: -60 });

    expect(await profileStatus(await withToken(newApi, expired))).toBe(401);
  });

  test('SES-12 Copy the cookie, log out, reuse the copy', async ({ page, context, newApi, makeUser }) => {
    await login(page, await makeUser());
    const { value } = await jwtCookie(context);
    const copy = await withToken(newApi, value);
    expect(await profileStatus(copy)).toBe(200);
    await logout(page);

    expect(await profileStatus(copy), 'old token after logout').toBe(401);
  });

  test('SES-13 Change the password in one session, use another', async ({ newApi, makeUser }) => {
    const user = await makeUser();
    const first = await signIn(newApi, user);
    const second = await signIn(newApi, user);
    const res = await first.api.put('/api/users/profile', { data: { password: 'Changed-passw0rd' } });
    expect(res.status()).toBe(200);

    expect(await profileStatus(second.api), 'other session after password change').toBe(401);
  });

  test('SES-14 Delete the user, reuse their token', async ({ newApi, db, makeUser }) => {
    const user = await makeUser();
    const { api } = await signIn(newApi, user);
    await db.users.deleteOne({ email: user.email });
    const res = await api.get('/api/users/profile');

    expect(res.status(), await res.text()).toBe(401);
  });
});
