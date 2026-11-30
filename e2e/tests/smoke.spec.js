// Smoke test: only checks that the app, DB and Playwright are wired up.
const { test, expect } = require('@playwright/test');
const { USERS, loginUI } = require('./helpers/auth');

test('home page lists seeded products', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('Latest Products')).toBeVisible();
  await expect(page.getByText('Airpods Wireless Bluetooth Headphones').first()).toBeVisible();
});

test('seeded user can log in', async ({ page }) => {
  await loginUI(page, USERS.john);
  await expect(page.getByText('John Doe')).toBeVisible();
});
