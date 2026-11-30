// Helpers for talking to the backend API directly (no browser).
// Used to (a) set up / verify data in the database and (b) BYPASS the UI.
const { request } = require('@playwright/test');

const API_URL = 'http://localhost:5000';

// Returns an API client that is logged in as `user` (the server sets the
// httpOnly `jwt` cookie on login and the client keeps sending it).
// Pass `null` to get a client with NO login at all.
async function apiAs(user) {
  const ctx = await request.newContext({ baseURL: API_URL });
  if (user) {
    const res = await ctx.post('/api/users/auth', {
      data: { email: user.email, password: user.password },
    });
    if (!res.ok()) throw new Error(`API login failed for ${user.email}`);
  }
  return ctx;
}

// Reads a product straight from the backend (i.e. from MongoDB).
async function getProductByName(api, name) {
  const res = await api.get(`/api/products?keyword=${encodeURIComponent(name)}`);
  const { products } = await res.json();
  return products.find((p) => p.name === name);
}

async function getProductById(api, id) {
  const res = await api.get(`/api/products/${id}`);
  return res.json();
}

module.exports = { API_URL, apiAs, getProductByName, getProductById };
