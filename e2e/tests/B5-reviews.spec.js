// B5 - Product reviews
const { test, expect } = require('@playwright/test');
const { USERS, loginUI } = require('./helpers/auth');
const { PRODUCTS, openProduct } = require('./helpers/shop');
const { apiAs, getProductByName } = require('./helpers/api');

test.describe('B5 Reviews', () => {
  test('B5-01 logged-out user is asked to sign in to review', async ({ page }) => {
    await openProduct(page, PRODUCTS.mouse);
    await expect(page.getByText('Please sign in to write a review')).toBeVisible();
  });

  test('B5-02 user writes a review; it is saved and rating updates', async ({ page }) => {
    await loginUI(page, USERS.jane);
    await openProduct(page, PRODUCTS.mouse);

    await page.getByLabel('Rating').selectOption('4');
    await page.getByLabel('Comment').fill('Great mouse - written by Playwright');
    await page.getByRole('button', { name: 'Submit' }).click();

    await expect(page.getByText('Review created successfully')).toBeVisible();
    await expect(page.getByRole('paragraph').filter({ hasText: 'Great mouse - written by Playwright' })).toBeVisible();

    const product = await getProductByName(await apiAs(null), PRODUCTS.mouse);
    expect(product.reviews.some((r) => r.name === 'Jane Doe' && r.rating === 4)).toBe(true);
  });

  test('B5-03 same user cannot review the same product twice', async ({ page }) => {
    await loginUI(page, USERS.jane); // jane already reviewed the mouse in B5-02
    await openProduct(page, PRODUCTS.mouse);
    await page.getByLabel('Rating').selectOption('1');
    await page.getByLabel('Comment').fill('second review');
    await page.getByRole('button', { name: 'Submit' }).click();
    await expect(page.getByText('Product already reviewed')).toBeVisible();
  });

  test('B5-04 review form requires a rating and comment (form validation)', async ({ page }) => {
    await loginUI(page, USERS.john);
    await openProduct(page, PRODUCTS.iphone);
    await page.getByRole('button', { name: 'Submit' }).click();
    const msg = await page.getByLabel('Rating').evaluate((el) => el.validationMessage);
    expect(msg).not.toBe(''); // browser blocked the submit
  });
});
