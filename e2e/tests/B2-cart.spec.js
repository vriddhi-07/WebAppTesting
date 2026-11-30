// B2 - Shopping cart (stored in the browser's localStorage, key "cart")
const { test, expect } = require('@playwright/test');
const { PRODUCTS, addToCart } = require('./helpers/shop');

test.describe('B2 Cart', () => {
  test('B2-01 add item with quantity, subtotal is correct', async ({ page }) => {
    await addToCart(page, PRODUCTS.airpods, 2);
    await expect(page.getByRole('heading', { name: /Subtotal \(2\) items/ })).toBeVisible();
    await expect(page.getByText('$179.98')).toBeVisible(); // 2 x 89.99
  });

  test('B2-02 change quantity in cart updates subtotal', async ({ page }) => {
    await addToCart(page, PRODUCTS.mouse, 1);
    await page.locator('.list-group-item', { hasText: PRODUCTS.mouse }).locator('select').selectOption('3');
    await expect(page.getByRole('heading', { name: /Subtotal \(3\) items/ })).toBeVisible();
    await expect(page.getByText('$149.97')).toBeVisible(); // 3 x 49.99
  });

  test('B2-03 remove item empties the cart', async ({ page }) => {
    await addToCart(page, PRODUCTS.mouse);
    await page.locator('.list-group-item', { hasText: PRODUCTS.mouse }).getByRole('button').click();
    await expect(page.getByText('Your cart is empty')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Proceed To Checkout' })).toBeDisabled();
  });

  test('B2-04 cart survives a page reload (persisted in localStorage)', async ({ page }) => {
    await addToCart(page, PRODUCTS.airpods);
    await page.reload();
    await expect(page.getByRole('link', { name: PRODUCTS.airpods })).toBeVisible();

    // Session-data check: peek at what the app stored in the browser.
    const cart = await page.evaluate(() => JSON.parse(localStorage.getItem('cart')));
    expect(cart.cartItems).toHaveLength(1);
    expect(cart.cartItems[0].qty).toBe(1);
  });

  test('B2-05 adding the same product twice does not duplicate the line', async ({ page }) => {
    await addToCart(page, PRODUCTS.airpods, 1);
    await addToCart(page, PRODUCTS.airpods, 3);
    await expect(page.getByRole('link', { name: PRODUCTS.airpods })).toHaveCount(1);
    await expect(page.getByRole('heading', { name: /Subtotal \(3\) items/ })).toBeVisible();
  });

  test('B2-06 checkout while logged out redirects to login', async ({ page }) => {
    await addToCart(page, PRODUCTS.airpods);
    await page.getByRole('button', { name: 'Proceed To Checkout' }).click();
    await expect(page).toHaveURL(/\/login\?redirect=\/shipping/);
  });
});
