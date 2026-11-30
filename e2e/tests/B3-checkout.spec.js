// B3 - Full checkout workflow: login -> cart -> shipping -> payment -> place order
// Verifies the order really was written to the DATABASE (via the API).
const { test, expect } = require('@playwright/test');
const { USERS, loginUI } = require('./helpers/auth');
const { PRODUCTS, addToCart, fillShippingAndPayment } = require('./helpers/shop');
const { apiAs } = require('./helpers/api');

test.describe('B3 Checkout', () => {
  test('B3-01 logged-in user places an order and it is saved in the DB', async ({ page }) => {
    await loginUI(page, USERS.john);
    await addToCart(page, PRODUCTS.airpods, 2);
    await page.getByRole('button', { name: 'Proceed To Checkout' }).click();
    await fillShippingAndPayment(page);

    // Totals on Place Order page: items 179.98, shipping 0 (>100), tax 27.00
    await expect(page.getByText('$179.98', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Place Order' }).click();

    // Lands on /order/<id>
    await expect(page).toHaveURL(/\/order\/[a-f0-9]{24}$/);
    const orderId = page.url().split('/').pop();
    await expect(page.getByText('Not Paid')).toBeVisible();
    await expect(page.getByText('Not Delivered')).toBeVisible();

    // DB check: john's orders (from the backend) contain this order.
    const api = await apiAs(USERS.john);
    const orders = await (await api.get('/api/orders/mine')).json();
    const saved = orders.find((o) => o._id === orderId);
    expect(saved).toBeTruthy();
    expect(saved.totalPrice).toBeCloseTo(206.98, 2); // 179.98 + 27.00 tax
    expect(saved.shippingAddress.city).toBe('Bangalore');
  });

  test('B3-02 cart is emptied after the order is placed', async ({ page }) => {
    await loginUI(page, USERS.john);
    await addToCart(page, PRODUCTS.mouse);
    await page.getByRole('button', { name: 'Proceed To Checkout' }).click();
    await fillShippingAndPayment(page);
    await page.getByRole('button', { name: 'Place Order' }).click();
    await expect(page).toHaveURL(/\/order\//);

    await page.goto('/cart');
    await expect(page.getByText('Your cart is empty')).toBeVisible();
  });

  test('B3-03 shipping form requires all fields (form validation)', async ({ page }) => {
    await loginUI(page, USERS.john);
    await page.goto('/shipping');
    await page.getByRole('button', { name: 'Continue' }).click();
    // Browser's built-in "required" validation blocks submit -> still on /shipping
    await expect(page).toHaveURL(/\/shipping$/);
    const msg = await page.getByPlaceholder('Enter address').evaluate((el) => el.validationMessage);
    expect(msg).not.toBe('');
  });

  test('B3-04 order appears in the user profile order history', async ({ page }) => {
    await loginUI(page, USERS.john);
    await page.goto('/profile');
    await expect(page.getByRole('heading', { name: 'My Orders' })).toBeVisible();
    await expect(page.locator('table tbody tr').first()).toBeVisible();
  });
});
