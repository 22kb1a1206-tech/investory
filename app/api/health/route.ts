import { cacheDriverName } from "@/server/redis";
import { dbPing } from "@/server/db";

export async function GET() {
  let database: "up" | "down" = "down";
  let databaseError: string | undefined;

  try {
    await dbPing();
    database = "up";
  } catch (error) {
    database = "down";
    databaseError = error instanceof Error ? error.message : "Database unavailable";
  }

  const cache = cacheDriverName();
  const ok = database === "up";
  return Response.json(
    {
      ok,
      service: "smartstock",
      database,
      ...(databaseError ? { databaseError } : {}),
      cache,
      cacheShared: cache !== "memory" || process.env.NODE_ENV !== "production",
      time: new Date().toISOString(),
    },
    { status: ok ? 200 : 503 },
  );
}
