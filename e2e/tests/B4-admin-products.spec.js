// B4 - Admin product management: create -> edit -> delete, verified in the DB.
const { test, expect } = require('@playwright/test');
const { USERS, loginUI } = require('./helpers/auth');
const { apiAs, getProductByName, getProductById } = require('./helpers/api');

test.describe('B4 Admin products', () => {
  test('B4-01 admin creates, edits and deletes a product', async ({ page }) => {
    await loginUI(page, USERS.admin);
    await page.goto('/admin/productlist');

    // The app asks "Are you sure...?" with window.confirm -> auto-accept it.
    page.on('dialog', (d) => d.accept());

    // CREATE: app inserts a "Sample name" product.
    const created = page.waitForResponse((r) => r.url().endsWith('/api/products') && r.request().method() === 'POST');
    await page.getByRole('button', { name: 'Create Product' }).click();
    const newId = (await (await created).json())._id;

    // EDIT: open the edit page for that product and change fields.
    await page.goto(`/admin/product/${newId}/edit`);
    await page.getByPlaceholder('Enter name').fill('E2E Test Keyboard');
    await page.getByPlaceholder('Enter price').fill('59.5');
    await page.getByPlaceholder('Enter brand').fill('TestBrand');
    await page.getByPlaceholder('Enter countInStock').fill('4');
    await page.getByPlaceholder('Enter category').fill('Electronics');
    await page.getByPlaceholder('Enter description').fill('Created by Playwright');
    await page.getByRole('button', { name: 'Update' }).click();

    await expect(page).toHaveURL(/\/admin\/productlist/);
    await expect(page.getByRole('cell', { name: 'E2E Test Keyboard' })).toBeVisible();

    // DB check
    const api = await apiAs(null);
    const fromDb = await getProductById(api, newId);
    expect(fromDb.name).toBe('E2E Test Keyboard');
    expect(fromDb.price).toBe(59.5);
    expect(fromDb.countInStock).toBe(4);

    // DELETE
    await page.locator('tr', { hasText: 'E2E Test Keyboard' }).locator('.btn-danger').click();
    await expect(page.getByRole('cell', { name: 'E2E Test Keyboard' })).toHaveCount(0);
    const gone = await api.get(`/api/products/${newId}`);
    expect(gone.status()).toBe(404);
  });

  test('B4-02 edited product is visible to shoppers', async ({ page }) => {
    const admin = await apiAs(USERS.admin);
    const { _id } = await (await admin.post('/api/products')).json();
    await admin.put(`/api/products/${_id}`, {
      data: { name: 'E2E Visible Lamp', price: 12, description: 'x', image: '/images/sample.jpg', brand: 'b', category: 'c', countInStock: 3 },
    });

    await page.goto('/search/E2E Visible Lamp');
    await expect(page.getByRole('link', { name: 'E2E Visible Lamp' }).first()).toBeVisible();

    await admin.delete(`/api/products/${_id}`); // clean up
  });

  // FORM VALIDATION: price/stock inputs are type=number with no min.
  // Expected: negative price is rejected. Fails if the app saves it (bug).
  test('B4-03 admin edit form rejects a negative price', async ({ page }) => {
    const admin = await apiAs(USERS.admin);
    const { _id } = await (await admin.post('/api/products')).json();

    await loginUI(page, USERS.admin);
    await page.goto(`/admin/product/${_id}/edit`);
    await page.getByPlaceholder('Enter name').fill('E2E Negative Price');
    await page.getByPlaceholder('Enter price').fill('-50');
    await page.getByRole('button', { name: 'Update' }).click();
    await page.waitForTimeout(1000);

    const fromDb = await getProductById(admin, _id);
    await admin.delete(`/api/products/${_id}`); // clean up before asserting
    expect(fromDb.price).toBeGreaterThanOrEqual(0);
  });
});
