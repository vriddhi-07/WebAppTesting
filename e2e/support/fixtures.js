import { test as base, expect } from '@playwright/test';
import { randomBytes } from 'crypto';
import { openDb } from './db.js';
import { API_URL } from './env.js';

export const PASSWORD = 'Passw0rd!e2e';

export const test = base.extend({
  db: [
    async ({}, use) => {
      const db = await openDb();
      await use(db);
      await db.close();
    },
    { scope: 'worker' },
  ],

  /** A unique string per test. All test data contains it, so cleanup is safe. */
  tag: async ({ db }, use) => {
    const tag = `e2etag${randomBytes(5).toString('hex')}`;
    await use(tag);
    await db.deleteTagged(tag);
  },

  /** Creates throw-away users: await makeUser({ isAdmin: true }) */
  makeUser: async ({ db, tag }, use) => {
    let n = 0;
    await use((overrides = {}) => {
      n += 1;
      return db.insertUser({
        name: `User ${n} ${tag}`,
        email: `u${n}.${tag}@example.com`,
        password: PASSWORD,
        ...overrides,
      });
    });
  },

  /** Creates API clients (each with its own cookie jar) that skip the UI. */
  newApi: async ({ playwright }, use) => {
    const contexts = [];
    await use(async (options = {}) => {
      const ctx = await playwright.request.newContext({ baseURL: API_URL, ...options });
      contexts.push(ctx);
      return ctx;
    });
    await Promise.all(contexts.map((c) => c.dispose()));
  },
});

export { expect };
