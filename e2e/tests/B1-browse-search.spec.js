// B1 - Browse & search products (happy path + edge cases)
const { test, expect } = require('@playwright/test');
const { PRODUCTS, openProduct } = require('./helpers/shop');

test.describe('B1 Browse & search', () => {
  test('B1-01 search by keyword shows only matching products', async ({ page }) => {
    await page.goto('/');
    await page.getByPlaceholder('Search Products...').fill('iphone');
    await page.getByRole('button', { name: 'Search' }).click();

    await expect(page).toHaveURL(/\/search\/iphone/);
    await expect(page.getByRole('link', { name: PRODUCTS.iphone }).first()).toBeVisible();
    await expect(page.getByRole('link', { name: PRODUCTS.airpods })).toHaveCount(0);
  });

  test('B1-02 search with no matches shows an empty list', async ({ page }) => {
    await page.goto('/search/zzzz-no-such-product');
    await expect(page.getByRole('heading', { name: 'Latest Products' })).toBeVisible();
    await expect(page.locator('.card')).toHaveCount(0);
  });

  test('B1-03 product details page shows price and stock status', async ({ page }) => {
    await openProduct(page, PRODUCTS.airpods);
    await expect(page.getByText('$89.99').first()).toBeVisible();
    await expect(page.getByText('In Stock')).toBeVisible();
  });

  test('B1-04 out-of-stock product cannot be added to cart', async ({ page }) => {
    await openProduct(page, PRODUCTS.echo);
    await expect(page.getByText('Out Of Stock')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Add To Cart' })).toBeDisabled();
  });

  // EDGE CASE: regex special characters. The backend puts the keyword straight
  // into a MongoDB $regex, so "(" is an invalid regex.
  // Expected: friendly "no products" page. Fails if the server returns 500.
  test('B1-05 search with special characters does not break the page', async ({ page }) => {
    await page.goto('/search/' + encodeURIComponent('('));
    await expect(page.locator('.alert-danger')).toHaveCount(0);
    await expect(page.getByRole('heading', { name: 'Latest Products' })).toBeVisible();
  });

  test('B1-06 invalid product id shows an error message', async ({ page }) => {
    await page.goto('/product/not-a-real-id');
    await expect(page.locator('.alert-danger')).toContainText(/invalid/i);
  });
});
