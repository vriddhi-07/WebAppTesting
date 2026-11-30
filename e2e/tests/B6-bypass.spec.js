// B6 - BYPASS TESTING
// Idea: client-side checks (required, select options, disabled buttons, prices
// stored in localStorage) can be skipped by an attacker. We skip them on purpose
// and check that the SERVER still rejects bad input.
//
// Two ways to bypass used here:
//   1. Edit the page (remove `required`, add fake <option>s) then submit via the UI.
//   2. Skip the UI completely and call the API directly with crafted data.
//
// Tests that FAIL here are real bugs -> write them up as bug reports.
const { test, expect } = require('@playwright/test');
const { USERS, loginUI } = require('./helpers/auth');
const { PRODUCTS, openProduct, addToCart, fillShippingAndPayment } = require('./helpers/shop');
const { apiAs, getProductByName, getProductById } = require('./helpers/api');

const ADDRESS = { address: 'a', city: 'b', postalCode: '1', country: 'c' };

test.describe('B6 Bypass testing', () => {
  // --- 1. Bypass by modifying the page -----------------------------------

  test('B6-01 remove "required" from shipping form and submit empty', async ({ page }) => {
    await loginUI(page, USERS.john);
    await addToCart(page, PRODUCTS.airpods);
    await page.getByRole('button', { name: 'Proceed To Checkout' }).click();

    // Strip the HTML5 validation the browser would normally enforce.
    await page.locator('form input').evaluateAll((els) => els.forEach((e) => e.removeAttribute('required')));
    await page.getByRole('button', { name: 'Continue' }).click();

    // The empty form now submits, but the Place Order page has a second
    // client-side guard: no address -> redirect back to /shipping.
    await page.goto('/placeorder');
    await expect(page).toHaveURL(/\/shipping$/);
  });

  test('B6-01b empty shipping address sent straight to the API is rejected with 400', async () => {
    // The guard above is also client-side, so skip the UI entirely.
    const api = await apiAs(USERS.john);
    const p = await getProductByName(api, PRODUCTS.airpods);
    const res = await api.post('/api/orders', {
      data: {
        orderItems: [{ _id: p._id, name: p.name, image: p.image, price: p.price, qty: 1 }],
        shippingAddress: { address: '', city: '', postalCode: '', country: '' },
        paymentMethod: 'PayPal',
      },
    });
    expect(res.status(), 'server should reject an empty shipping address').toBe(400);
  });

  test('B6-02 inject a rating of 10 into the review <select>', async ({ page }) => {
    await loginUI(page, USERS.john);
    await openProduct(page, PRODUCTS.airpods);

    // Add an option the UI never offers (valid range is 1-5).
    await page.getByLabel('Rating').evaluate((sel) => sel.add(new Option('10 - hacked', '10')));
    await page.getByLabel('Rating').selectOption('10');
    await page.getByLabel('Comment').fill('bypass rating');
    await page.getByRole('button', { name: 'Submit' }).click();
    await page.waitForTimeout(1000);

    const product = await getProductByName(await apiAs(null), PRODUCTS.airpods);
    const mine = product.reviews.find((r) => r.name === 'John Doe');
    expect(mine === undefined || mine.rating <= 5, 'rating > 5 must not be stored').toBe(true);
  });

  test('B6-03 tamper with the price stored in localStorage before ordering', async ({ page }) => {
    await loginUI(page, USERS.john);
    await addToCart(page, PRODUCTS.iphone); // real price 599.99

    // Client-side session data: set the price to 1 in the browser.
    await page.evaluate(() => {
      const cart = JSON.parse(localStorage.getItem('cart'));
      cart.cartItems[0].price = 1;
      cart.itemsPrice = '1.00';
      cart.totalPrice = '1.00';
      localStorage.setItem('cart', JSON.stringify(cart));
    });
    await page.reload();
    await page.getByRole('button', { name: 'Proceed To Checkout' }).click();
    await fillShippingAndPayment(page);

    const placed = page.waitForResponse((r) => r.url().endsWith('/api/orders') && r.request().method() === 'POST');
    await page.getByRole('button', { name: 'Place Order' }).click();
    const order = await (await placed).json();

    // Server must use the DB price, not the tampered one.
    expect(order.orderItems[0].price).toBe(599.99);
  });

  // --- 2. Bypass by calling the API directly -----------------------------

  test('B6-04 order with negative quantity is rejected', async () => {
    const api = await apiAs(USERS.john);
    const p = await getProductByName(api, PRODUCTS.airpods);
    const res = await api.post('/api/orders', {
      data: {
        orderItems: [{ _id: p._id, name: p.name, image: p.image, price: p.price, qty: -5 }],
        shippingAddress: ADDRESS,
        paymentMethod: 'PayPal',
      },
    });
    expect(res.status(), `got total ${(await res.json()).totalPrice}`).toBe(400);
  });

  test('B6-05 order with quantity above stock is rejected', async () => {
    const api = await apiAs(USERS.john);
    const p = await getProductByName(api, PRODUCTS.mouse); // stock 7
    const res = await api.post('/api/orders', {
      data: {
        orderItems: [{ _id: p._id, name: p.name, image: p.image, price: p.price, qty: 999 }],
        shippingAddress: ADDRESS,
        paymentMethod: 'PayPal',
      },
    });
    expect(res.status()).toBe(400);
  });

  test('B6-06 order for an out-of-stock product is rejected', async () => {
    const api = await apiAs(USERS.john);
    const p = await getProductByName(api, PRODUCTS.echo); // stock 0, button disabled in UI
    const res = await api.post('/api/orders', {
      data: {
        orderItems: [{ _id: p._id, name: p.name, image: p.image, price: p.price, qty: 1 }],
        shippingAddress: ADDRESS,
        paymentMethod: 'PayPal',
      },
    });
    expect(res.status()).toBe(400);
  });

  test('B6-07 order with missing orderItems returns 400, not a server crash', async () => {
    const api = await apiAs(USERS.john);
    const res = await api.post('/api/orders', { data: { shippingAddress: ADDRESS, paymentMethod: 'PayPal' } });
    expect(res.status()).toBe(400);
  });

  test('B6-08 order with a non-existent product id returns 400/404, not 500', async () => {
    const api = await apiAs(USERS.john);
    const res = await api.post('/api/orders', {
      data: {
        orderItems: [{ _id: '000000000000000000000000', name: 'ghost', image: 'x', price: 1, qty: 1 }],
        shippingAddress: ADDRESS,
        paymentMethod: 'PayPal',
      },
    });
    expect([400, 404]).toContain(res.status());
  });

  test('B6-09 product update with negative stock via API is rejected', async () => {
    const admin = await apiAs(USERS.admin);
    const { _id } = await (await admin.post('/api/products')).json();
    const res = await admin.put(`/api/products/${_id}`, {
      data: { name: 'n', price: 10, description: 'd', image: '/images/sample.jpg', brand: 'b', category: 'c', countInStock: -3 },
    });
    const stored = await getProductById(admin, _id);
    await admin.delete(`/api/products/${_id}`);
    expect(res.status() === 400 || stored.countInStock >= 0).toBe(true);
  });
});
