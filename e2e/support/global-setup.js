import { MONGO_URI, JWT_SECRET } from './env.js';
import { openDb } from './db.js';

export default async function globalSetup() {
  if (!MONGO_URI || !JWT_SECRET) {
    throw new Error('MONGO_URI and JWT_SECRET must be set in the root .env file');
  }
  // Safety guard: the tests write to the database, so never point them at real data.
  const dbName = new URL(MONGO_URI).pathname.slice(1);
  if (!/(e2e|test)/i.test(dbName)) {
    throw new Error(`Refusing to run: database name "${dbName}" must contain "e2e" or "test"`);
  }
  const db = await openDb();
  await db.deleteTagged('e2etag'); // leftovers from an interrupted run
  await db.close();
}
