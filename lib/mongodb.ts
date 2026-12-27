import { MongoClient } from "mongodb";

declare global {
  // Keep the connection alive across Next.js development reloads.
  // eslint-disable-next-line no-var
  var mongoClientPromise: Promise<MongoClient> | undefined;
}

export function getMongoClientPromise() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("Please add MONGODB_URI to your environment variables.");
  if (!global.mongoClientPromise) {
    global.mongoClientPromise = new MongoClient(uri).connect();
  }
  return global.mongoClientPromise;
}
