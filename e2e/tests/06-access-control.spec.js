// Unauthorised access: pages and admin endpoints.
import { test, expect, PASSWORD } from '../support/fixtures.js';
import { login, userMenu } from '../support/ui.js';

test.describe('ACC: Unauthorized access', () => {
  test('ACC-01 Visitor opens /profile', async ({ page }) => {
    await page.goto('/profile');

    await expect(page).toHaveURL(/\/login/);
  });

  test('ACC-03 Normal user opens /admin/userlist', async ({ page, makeUser }) => {
    const user = await makeUser();
    await login(page, user);
    await expect(page.locator('#adminmenu')).toHaveCount(0);
    await page.goto('/admin/userlist');

    // The app sends them to /login, which forwards a logged-in user to home.
    await expect(page).toHaveURL('/');
    await expect(userMenu(page)).toContainText(user.name);
    await expect(page.getByRole('heading', { name: 'Users' })).toHaveCount(0);
  });

  test('ACC-07 Normal user\'s token on PUT /api/users/:id (isAdmin true)', async ({ newApi, db, makeUser }) => {
    const user = await makeUser();
    const victim = await makeUser();
    const api = await newApi();
    const auth = await api.post('/api/users/auth', { data: { email: user.email, password: PASSWORD } });
    // Make sure the request really carries a valid user token; otherwise a 401 proves nothing.
    expect(auth.status()).toBe(200);
    expect((await api.get('/api/users/profile')).status(), 'token works on a user endpoint').toBe(200);
    const res = await api.put(`/api/users/${victim._id}`, { data: { isAdmin: true } });

    expect([401, 403]).toContain(res.status());
    expect(await db.findById(victim._id)).toMatchObject({ email: victim.email, isAdmin: false });
  });

  test('ACC-11 No token on PUT /api/users/:id (isAdmin true)', async ({ newApi, db, makeUser }) => {
    const victim = await makeUser();
    const res = await (await newApi()).put(`/api/users/${victim._id}`, { data: { isAdmin: true } });

    expect(res.status()).toBe(401);
    expect(await db.findById(victim._id)).toMatchObject({ isAdmin: false });
  });

  test('ACC-13 Visitor uploads an image to POST /api/upload', async ({ newApi }) => {
    // 1x1 PNG
    const png = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
      'base64'
    );
    const res = await (await newApi()).post('/api/upload', {
      multipart: { image: { name: 'e2e.png', mimeType: 'image/png', buffer: png } },
    });
    if (res.ok()) {
      // Remove the file the server should not have accepted.
      const { image } = await res.json();
      const { unlink } = await import('fs/promises');
      await unlink(new URL(`../../${image.replace(/^\//, '')}`, import.meta.url)).catch(() => {});
    }

    expect(res.status()).toBe(401);
  });
});
