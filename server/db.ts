import mongoose from "mongoose";

type Cache = {
  conn: typeof mongoose | null;
  promise: Promise<typeof mongoose> | null;
};

const globalForMongoose = globalThis as typeof globalThis & { __smartstockMongoose?: Cache };

export function isDatabaseConfigured(): boolean {
  const uri = process.env.MONGODB_URI?.trim() ?? "";
  return Boolean(uri) && !uri.includes("<username>") && !uri.includes("<password>") && !uri.includes("<cluster-url>");
}

export async function dbConnect() {
  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) {
    throw Object.assign(new Error("MONGODB_URI is not configured in environment variables."), { status: 503 });
  }
  if (uri.includes("<username>") || uri.includes("<password>") || uri.includes("<cluster-url>")) {
    throw Object.assign(new Error("MONGODB_URI still contains placeholder values. Set your MongoDB Atlas connection string in .env.local."), { status: 503 });
  }

  if (!globalForMongoose.__smartstockMongoose) {
    globalForMongoose.__smartstockMongoose = { conn: null, promise: null };
  }
  const cache = globalForMongoose.__smartstockMongoose;
  if (cache.conn && mongoose.connection.readyState === 1) {
    return cache.conn;
  }

  if (!cache.promise) {
    cache.promise = mongoose.connect(uri, {
      maxPoolSize: 10,
      minPoolSize: 1,
      serverSelectionTimeoutMS: 10000,
      socketTimeoutMS: 45000,
      family: 4,
      bufferCommands: false,
    });
  }

  try {
    cache.conn = await cache.promise;
    return cache.conn;
  } catch (error) {
    cache.promise = null;
    cache.conn = null;
    const reason = error instanceof Error ? error.message : "Unknown database error";
    console.error("[db] MongoDB connection failed:", reason);
    throw Object.assign(new Error("Database connection failed. Verify MONGODB_URI and MongoDB Atlas network access."), { status: 503 });
  }
}

export async function dbPing() {
  const conn = await dbConnect();
  const db = conn.connection.db;
  if (!db) {
    throw Object.assign(new Error("Database handle is not initialized."), { status: 503 });
  }
  await db.admin().ping();
  return true;
}

export function dbConnected() {
  return mongoose.connection.readyState === 1;
}
