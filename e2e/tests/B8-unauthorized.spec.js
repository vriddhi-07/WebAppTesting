// B8 - UNAUTHORIZED ACCESS to products & orders (UI routes + API)
const { test, expect } = require('@playwright/test');
const { USERS, loginUI } = require('./helpers/auth');
const { PRODUCTS } = require('./helpers/shop');
const { apiAs, getProductByName } = require('./helpers/api');

const ADDRESS = { address: 'a', city: 'b', postalCode: '1', country: 'c' };

test.describe('B8 Unauthorized access', () => {
  // --- UI routes ----------------------------------------------------------
  test('B8-01 logged-out user opening /shipping is sent to login', async ({ page }) => {
    await page.goto('/shipping');
    await expect(page).toHaveURL(/\/login/);
  });

  test('B8-02 normal user opening /admin/productlist is redirected away', async ({ page }) => {
    await loginUI(page, USERS.john);
    await page.goto('/admin/productlist');
    // AdminRoute sends non-admins to /login, which (already logged in) bounces to "/".
    await expect(page).not.toHaveURL(/\/admin\//);
    await expect(page.getByRole('button', { name: 'Create Product' })).toHaveCount(0);
  });

  test('B8-03 session-data bypass: fake isAdmin=true in localStorage', async ({ page }) => {
    // The frontend decides "is admin?" from localStorage.userInfo.
    // Flip it to true and see whether the SERVER still refuses.
    await loginUI(page, USERS.john);
    await page.evaluate(() => {
      const u = JSON.parse(localStorage.getItem('userInfo'));
      u.isAdmin = true;
      localStorage.setItem('userInfo', JSON.stringify(u));
    });
    const apiCall = page.waitForResponse((r) => r.url().includes('/api/products') && r.request().method() === 'POST');
    page.on('dialog', (d) => d.accept());
    await page.goto('/admin/productlist'); // UI is fooled and shows the admin page...
    await page.getByRole('button', { name: 'Create Product' }).click();
    expect((await apiCall).status()).toBe(401); // ...but the server must reject it.
  });

  // --- API ----------------------------------------------------------------
  test('B8-04 create product with no login -> 401', async () => {
    const res = await (await apiAs(null)).post('/api/products');
    expect(res.status()).toBe(401);
  });

  test('B8-05 normal user cannot update or delete a product -> 401', async () => {
    const api = await apiAs(USERS.john);
    const p = await getProductByName(api, PRODUCTS.airpods);
    expect((await api.put(`/api/products/${p._id}`, { data: { price: 1 } })).status()).toBe(401);
    expect((await api.delete(`/api/products/${p._id}`)).status()).toBe(401);
  });

  test('B8-06 normal user cannot list all orders -> 401', async () => {
    const res = await (await apiAs(USERS.john)).get('/api/orders');
    expect(res.status()).toBe(401);
  });

  test('B8-07 normal user cannot mark an order as delivered -> 401', async () => {
    const john = await apiAs(USERS.john);
    const p = await getProductByName(john, PRODUCTS.airpods);
    const order = await (await john.post('/api/orders', {
      data: { orderItems: [{ _id: p._id, name: p.name, image: p.image, price: p.price, qty: 1 }], shippingAddress: ADDRESS, paymentMethod: 'PayPal' },
    })).json();
    expect((await john.put(`/api/orders/${order._id}/deliver`)).status()).toBe(401);
  });

  // IDOR check: one user reading another user's order by guessing/sharing its id.
  test("B8-08 user cannot view another user's order", async () => {
    const john = await apiAs(USERS.john);
    const p = await getProductByName(john, PRODUCTS.airpods);
    const order = await (await john.post('/api/orders', {
      data: { orderItems: [{ _id: p._id, name: p.name, image: p.image, price: p.price, qty: 1 }], shippingAddress: ADDRESS, paymentMethod: 'PayPal' },
    })).json();

    const jane = await apiAs(USERS.jane);
    const res = await jane.get(`/api/orders/${order._id}`);
    expect([401, 403, 404], "jane must not read john's order").toContain(res.status());
  });

  test('B8-09 tampered JWT cookie is rejected when placing an order', async ({ context, page }) => {
    await loginUI(page, USERS.john);
    // Session-data attack: replace the jwt cookie with a forged value.
    await context.addCookies([{ name: 'jwt', value: 'eyJhbGciOiJIUzI1NiJ9.eyJ1c2VySWQiOiJoYWNrIn0.forged', domain: 'localhost', path: '/' }]);
    const res = await page.request.get('http://localhost:3000/api/orders/mine');
    expect(res.status()).toBe(401);
  });
});
