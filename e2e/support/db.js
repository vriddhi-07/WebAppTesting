import { MongoClient, ObjectId } from 'mongodb';
import bcrypt from 'bcryptjs';
import { MONGO_URI } from './env.js';

export async function openDb() {
  const client = await MongoClient.connect(MONGO_URI);
  const users = client.db().collection('users');

  return {
    users,
    findByEmail: (email) => users.findOne({ email }),
    findById: (id) => users.findOne({ _id: new ObjectId(id) }),

    /** Inserts a user straight into the database (works for admins too). */
    async insertUser({ name, email, password, isAdmin = false }) {
      const now = new Date();
      const { insertedId } = await users.insertOne({
        name,
        email,
        password: await bcrypt.hash(password, 10),
        isAdmin,
        createdAt: now,
        updatedAt: now,
      });
      return { _id: insertedId.toString(), name, email, password, isAdmin };
    },

    passwordMatches: async (email, password) => {
      const user = await users.findOne({ email });
      return Boolean(user) && bcrypt.compare(password, user.password);
    },

    /** Removes every account whose name or email contains this test's tag. */
    async deleteTagged(tag) {
      const pattern = { $regex: tag, $options: 'i' };
      await users.deleteMany({ $or: [{ email: pattern }, { name: pattern }] });
    },

    close: () => client.close(),
  };
}
