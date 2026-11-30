import { expect, test } from '@playwright/test';

export const toast = (page, text) =>
  page.locator('.Toastify__toast').filter(text ? { hasText: text } : {});

/** Reads the first toast once, so a toast that later closes cannot change the result. */
export async function toastText(page) {
  const first = page.locator('.Toastify__toast').first();
  await expect(first).toBeVisible();
  const text = await first.innerText();
  // Keep a picture of the message for the bug report.
  const body = await page.screenshot({ animations: 'disabled' });
  await test.info().attach('toast', { body, contentType: 'image/png' });
  return text;
}

export const userMenu = (page) => page.locator('#username');

export const storedUser = (page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem('userInfo')));

export const jwtCookie = async (context) =>
  (await context.cookies()).find((c) => c.name === 'jwt');

export async function fillLogin(page, email, password) {
  await page.getByLabel('Email Address').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign In' }).click();
}

export async function fillRegister(page, { name, email, password, confirm = password }) {
  await page.getByLabel('Name').fill(name);
  await page.getByLabel('Email Address').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByLabel('Confirm Password').fill(confirm);
  await page.getByRole('button', { name: 'Register' }).click();
}

/** Logs in through the real login page and waits until the session exists. */
export async function login(page, user) {
  await page.goto('/login');
  await fillLogin(page, user.email, user.password);
  // Login hashes the password, which can be slow while other tests run in parallel.
  await expect(userMenu(page)).toContainText(user.name, { timeout: 15_000 });
}

export async function logout(page) {
  await userMenu(page).click();
  await page.getByRole('button', { name: 'Logout' }).click();
  await expect(page).toHaveURL(/\/login/);
}

/** Opens the profile page and waits until the form is pre-filled. */
export async function openProfile(page, user) {
  await page.goto('/profile');
  await expect(page.getByLabel('Name')).toHaveValue(user.name);
}

export async function openUserEdit(page, target) {
  await page.goto(`/admin/user/${target._id}/edit`);
  await expect(page.getByLabel('Name')).toHaveValue(target.name);
}

/** Counts matching requests sent by the page. */
export function countRequests(page, method, path) {
  const seen = [];
  page.on('request', (r) => {
    if (r.method() === method && new URL(r.url()).pathname === path) seen.push(r);
  });
  return seen;
}
