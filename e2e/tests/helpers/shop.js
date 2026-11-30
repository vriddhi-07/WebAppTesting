// UI helpers for the shopping flow, reused across spec files.
const { expect } = require('@playwright/test');

// Seeded product names (backend/data/products.js)
const PRODUCTS = {
  airpods: 'Airpods Wireless Bluetooth Headphones', // $89.99, stock 10
  iphone: 'iPhone 13 Pro 256GB Memory', //            $599.99, stock 7
  mouse: 'Logitech G-Series Gaming Mouse', //         $49.99, stock 7
  echo: 'Amazon Echo Dot 3rd Generation', //          $29.99, stock 0 (out of stock)
};

// Opens a product page by clicking it on the home page.
async function openProduct(page, name) {
  await page.goto('/');
  await page.getByRole('link', { name }).first().click();
  await expect(page.getByRole('heading', { name })).toBeVisible();
}

// Opens a product page, picks a quantity, clicks "Add To Cart".
async function addToCart(page, name, qty = 1) {
  await openProduct(page, name);
  if (qty > 1) {
    // The qty <select> is the only combobox on the product page
    // (the review rating select only appears when logged in, so scope it).
    await page.locator('.list-group-item', { hasText: 'Qty' }).locator('select').selectOption(String(qty));
  }
  await page.getByRole('button', { name: 'Add To Cart' }).click();
  await expect(page).toHaveURL(/\/cart$/);
}

// Fills shipping, payment, and lands on the Place Order page.
async function fillShippingAndPayment(page, address = {}) {
  const a = { address: '26/C Electronics City', city: 'Bangalore', postalCode: '560100', country: 'India', ...address };
  await expect(page).toHaveURL(/\/shipping$/);
  await page.getByPlaceholder('Enter address').fill(a.address);
  await page.getByPlaceholder('Enter city').fill(a.city);
  await page.getByPlaceholder('Enter postal code').fill(a.postalCode);
  await page.getByPlaceholder('Enter country').fill(a.country);
  await page.getByRole('button', { name: 'Continue' }).click();

  await expect(page).toHaveURL(/\/payment$/);
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page).toHaveURL(/\/placeorder$/);
}

module.exports = { PRODUCTS, openProduct, addToCart, fillShippingAndPayment };
