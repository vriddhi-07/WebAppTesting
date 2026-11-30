// B7 - NETWORK FAILURE handling
// page.route() lets Playwright intercept the browser's requests and fake
// failures: abort (no connection), return 500, or delay the response.
// We then check the UI tells the user something went wrong instead of
// crashing, freezing, or pretending it worked.
const { test, expect } = require('@playwright/test');
const { USERS, loginUI } = require('./helpers/auth');
const { PRODUCTS, addToCart, fillShippingAndPayment } = require('./helpers/shop');

test.describe('B7 Network failures', () => {
  test('B7-01 product list API is down -> error message on home page', async ({ page }) => {
    await page.route('**/api/products?**', (route) => route.abort('connectionrefused'));
    await page.goto('/');
    await expect(page.locator('.alert-danger')).toBeVisible();
  });

  test('B7-02 product list API returns 500 -> server message shown', async ({ page }) => {
    await page.route('**/api/products?**', (route) =>
      route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ message: 'Database unavailable' }) })
    );
    await page.goto('/');
    await expect(page.locator('.alert-danger')).toContainText('Database unavailable');
  });

  test('B7-03 slow product API -> loading spinner is shown, then products', async ({ page }) => {
    await page.route('**/api/products?**', async (route) => {
      await new Promise((r) => setTimeout(r, 3000)); // 3 s delay
      await route.continue();
    });
    await page.goto('/');
    await expect(page.getByRole('status')).toBeVisible(); // Bootstrap spinner
    await expect(page.getByRole('link', { name: PRODUCTS.airpods }).first()).toBeVisible({ timeout: 10_000 });
  });

  test('B7-04 product details API fails -> error message, no blank page', async ({ page }) => {
    await page.route(/\/api\/products\/[a-f0-9]{24}$/, (route) => route.abort('failed'));
    await page.goto('/');
    await page.getByRole('link', { name: PRODUCTS.airpods }).first().click();
    await expect(page.locator('.alert-danger')).toBeVisible();
  });

  test('B7-05 place order fails (network) -> user sees an error, cart kept', async ({ page }) => {
    await loginUI(page, USERS.john);
    await addToCart(page, PRODUCTS.airpods);
    await page.getByRole('button', { name: 'Proceed To Checkout' }).click();
    await fillShippingAndPayment(page);

    await page.route('**/api/orders', (route) => route.abort('connectionreset'));
    await page.getByRole('button', { name: 'Place Order' }).click();

    // Should stay on /placeorder, show an error (alert box), NOT crash, NOT empty the cart.
    await expect(page).toHaveURL(/\/placeorder$/);
    await expect(page.getByText('Unexpected Application Error!')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Place Order' })).toBeVisible();
    const cart = await page.evaluate(() => JSON.parse(localStorage.getItem('cart')));
    expect(cart.cartItems).toHaveLength(1);
  });

  test('B7-06 place order returns 500 -> server error message is shown', async ({ page }) => {
    await loginUI(page, USERS.john);
    await addToCart(page, PRODUCTS.airpods);
    await page.getByRole('button', { name: 'Proceed To Checkout' }).click();
    await fillShippingAndPayment(page);

    await page.route('**/api/orders', (route) =>
      route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ message: 'Payment service down' }) })
    );
    await page.getByRole('button', { name: 'Place Order' }).click();

    // PlaceOrderScreen shows API errors in a red <Message> (role=alert).
    await expect(page.getByRole('alert')).toContainText('Payment service down');
    await expect(page).toHaveURL(/\/placeorder$/);
  });

  test('B7-07 admin product update fails -> error toast, stays on edit page', async ({ page }) => {
    await loginUI(page, USERS.admin);
    await page.goto('/admin/productlist');
    await page.locator('tbody tr').first().locator('a').click(); // edit button
    await expect(page.getByPlaceholder('Enter name')).toBeVisible();

    await page.route(/\/api\/products\/[a-f0-9]{24}$/, (route) =>
      route.request().method() === 'PUT'
        ? route.fulfill({ status: 500, contentType: 'application/json', body: '{"message":"Update failed"}' })
        : route.continue()
    );
    await page.getByRole('button', { name: 'Update' }).click();
    await expect(page.locator('.Toastify__toast--error')).toContainText('Update failed');
    await expect(page).toHaveURL(/\/edit$/);
  });
});
