import { test, expect, PASSWORD } from '../support/fixtures.js';
import { toastText, login, openUserEdit } from '../support/ui.js';

const row = (page, email) => page.getByRole('row').filter({ hasText: email });

test.describe('ADM: Admin users', () => {
  let admin;
  let target;
  test.beforeEach(async ({ makeUser }) => {
    admin = await makeUser({ isAdmin: true });
    target = await makeUser();
  });

  const asAdmin = async (newApi) => {
    const api = await newApi();
    const res = await api.post('/api/users/auth', { data: { email: admin.email, password: PASSWORD } });
    expect(res.status()).toBe(200);
    return api;
  };

  test('ADM-02 Admin edits a user\'s name and email', async ({ page, db, tag }) => {
    await login(page, admin);
    await openUserEdit(page, target);
    const name = `Edited ${tag}`;
    const email = `edited.${tag}@example.com`;
    await page.getByLabel('Name').fill(name);
    await page.getByLabel('Email Address').fill(email);
    await page.getByRole('button', { name: 'Update' }).click();

    await expect(page).toHaveURL(/\/admin\/userlist/);
    await expect(row(page, email)).toContainText(name);
    expect(await db.findById(target._id)).toMatchObject({ name, email, isAdmin: false });
  });

  test('ADM-03 Admin ticks Is Admin for a user', async ({ page, db }) => {
    await login(page, admin);
    await openUserEdit(page, target);
    await page.getByLabel('Is Admin').check();
    await page.getByRole('button', { name: 'Update' }).click();

    await expect(page).toHaveURL(/\/admin\/userlist/);
    await expect.poll(async () => (await db.findById(target._id)).isAdmin).toBe(true);
  });

  test('ADM-04 Admin changes a user\'s email to one already in use', async ({ page, db, makeUser }) => {
    const other = await makeUser();
    await login(page, admin);
    await openUserEdit(page, target);
    await page.getByLabel('Email Address').fill(other.email);
    const response = page.waitForResponse((r) => r.request().method() === 'PUT');
    await page.getByRole('button', { name: 'Update' }).click();
    expect((await response).ok()).toBe(false);

    expect((await db.findById(target._id)).email).toBe(target.email);
    expect(await toastText(page), 'message after a failed save').not.toContain('updated successfully');
  });

  test('ADM-05 Admin deletes a user and confirms', async ({ page, db }) => {
    await login(page, admin);
    await page.goto('/admin/userlist');
    page.once('dialog', (d) => d.accept());
    await row(page, target.email).locator('button.btn-danger').click();

    await expect(row(page, target.email)).toHaveCount(0);
    expect(await db.findById(target._id)).toBeNull();
  });

  test('ADM-07 Admin tries to delete another admin (UI and API)', async ({ page, newApi, db, makeUser }) => {
    const otherAdmin = await makeUser({ isAdmin: true });
    await login(page, admin);
    await page.goto('/admin/userlist');
    await expect(row(page, otherAdmin.email)).toBeVisible();
    await expect(row(page, otherAdmin.email).locator('button.btn-danger')).toHaveCount(0);

    const res = await (await asAdmin(newApi)).delete(`/api/users/${otherAdmin._id}`);
    expect(res.status()).toBe(400);
    expect(await db.findById(otherAdmin._id)).not.toBeNull();
  });

  test('ADM-08 PUT /api/users/:id on an admin with only a name', async ({ newApi, db, makeUser, tag }) => {
    const otherAdmin = await makeUser({ isAdmin: true });
    const res = await (await asAdmin(newApi)).put(`/api/users/${otherAdmin._id}`, {
      data: { name: `Partial ${tag}` },
    });

    expect(res.status()).toBe(200);
    expect((await db.findById(otherAdmin._id)).isAdmin).toBe(true);
  });

  test('ADM-09 PUT /api/users/:id with isAdmin "false" (text)', async ({ newApi, db }) => {
    await (await asAdmin(newApi)).put(`/api/users/${target._id}`, { data: { isAdmin: 'false' } });

    expect((await db.findById(target._id)).isAdmin).toBe(false);
  });

  test('ADM-10 GET /api/users as admin', async ({ newApi }) => {
    const res = await (await asAdmin(newApi)).get('/api/users');
    expect(res.status()).toBe(200);
    const listed = (await res.json()).find((u) => u._id === target._id);

    expect(listed).toBeTruthy();
    expect(Object.keys(listed)).not.toContain('password');
  });
});
