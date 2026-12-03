import { cacheDriverName } from "@/server/redis";
import { dbConnect } from "@/server/db";

export async function GET() {
  let database = "down";
  try {
    if (process.env.MONGODB_URI) {
      await dbConnect();
      database = "up";
    }
  } catch {
    database = "down";
  }
  const cache = cacheDriverName();
  return Response.json({
    ok: database === "up",
    service: "smartstock",
    database,
    cache,
    cacheShared: cache !== "memory" || process.env.NODE_ENV !== "production",
    time: new Date().toISOString(),
  });
}
