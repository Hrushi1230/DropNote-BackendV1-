// tests/helpers/db.ts
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";

let mongod: MongoMemoryServer | null = null;

/**
 * Start an in-memory MongoDB instance and connect mongoose to it.
 * Returns the mongoUri for debugging if needed.
 */
export async function connectTestDb(): Promise<string> {
  if (mongod) {
    // already started
    const uri = mongod.getUri();
    await mongoose.connect(uri);
    return uri;
  }

  mongod = await MongoMemoryServer.create({
    instance: {
      // use small storageEngine to be safe in CI, optional settings
      dbName: "dropnote_test",
    },
    binary: {
      // optionally set downloadDir or other options
    },
  });

  const uri = mongod.getUri();
  await mongoose.connect(uri, {
    // use unified topology and new URL parser by default in modern mongoose
    // options deprecated in newer versions; keep minimal
  });

  // suppress Mongoose strictQuery warning in tests (optional)
  mongoose.set("strictQuery", false);

  return uri;
}

/** Clear all collections (use between tests) */
export async function clearTestDb(): Promise<void> {
  const collections = mongoose.connection.collections;
  for (const key of Object.keys(collections)) {
    const collection = collections[key];
    try {
      await collection.deleteMany({});
    } catch (err) {
      // ignore
    }
  }
}

/** Disconnect mongoose and stop the in-memory server */
export async function closeTestDb(): Promise<void> {
  try {
    await mongoose.disconnect();
  } catch (err) {
    // ignore
  }
  if (mongod) {
    await mongod.stop();
    mongod = null;
  }
}
