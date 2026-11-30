import { test, expect } from '../support/fixtures.js';
import { toast, userMenu, fillLogin, login, logout, storedUser, jwtCookie } from '../support/ui.js';

test.describe('LOG: Login & logout', () => {
  test('LOG-01 Log in with valid credentials', async ({ page, context, makeUser }) => {
    const user = await makeUser();
    await login(page, user);

    await expect(page).toHaveURL('/');
    expect(await jwtCookie(context)).toBeTruthy();
    expect(await storedUser(page)).toMatchObject({ email: user.email, isAdmin: false });
  });

  test('LOG-02 Log in with a wrong password', async ({ page, context, makeUser }) => {
    const user = await makeUser();
    await page.goto('/login');
    await fillLogin(page, user.email, 'wrong-password');

    await expect(toast(page, 'Invalid email or password')).toBeVisible();
    await expect(page).toHaveURL(/\/login/);
    expect(await jwtCookie(context)).toBeUndefined();
    expect(await storedUser(page)).toBeNull();
  });

  test('LOG-05 Log out from the user menu', async ({ page, context, makeUser }) => {
    const user = await makeUser();
    await login(page, user);
    await logout(page);

    expect(await jwtCookie(context)).toBeUndefined();
    expect(await storedUser(page)).toBeNull();
    await expect(userMenu(page)).toHaveCount(0);

    await page.goto('/profile');
    await expect(page).toHaveURL(/\/login/);
  });

  test('LOG-06 Press Back after logging out from /profile', async ({ page, makeUser }) => {
    const user = await makeUser();
    await login(page, user);
    await page.goto('/profile');
    await expect(page.getByLabel('Email Address')).toHaveValue(user.email);
    await logout(page);

    await page.goBack();
    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByRole('heading', { name: 'User Profile' })).toHaveCount(0);
  });

  test('LOG-07 Log in from /login?redirect=/cart', async ({ page, makeUser }) => {
    const user = await makeUser();
    await page.goto('/login?redirect=/cart');
    await fillLogin(page, user.email, user.password);

    await expect(userMenu(page)).toContainText(user.name);
    await expect(page).toHaveURL(/\/cart$/);
  });
});
