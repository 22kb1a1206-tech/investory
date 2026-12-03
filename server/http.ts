import { NextResponse } from "next/server";
import { ZodError, type ZodType } from "zod";
import { hasPermission, type Permission } from "@/lib/rbac";
import { auth } from "@/auth";
import type { Actor } from "@/server/actor";
import { assertSameOrigin, requestIp } from "@/server/audit";
import { dbConnect } from "@/server/db";
import { rateLimit } from "@/server/redis";

export async function actorFromSession(permission?: Permission) {
  const session = await auth();
  const user = session?.user;
  if (!user?.id || !user.organizationId || !user.email) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (permission && !hasPermission(user.role, permission, user.platformRole)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  try {
    await dbConnect();
  } catch (error) {
    const message = error instanceof Error ? error.message : "Database unavailable";
    return NextResponse.json({ error: message }, { status: 503 });
  }
  const actor: Actor = {
    userId: user.id,
    email: user.email,
    name: user.name ?? "",
    organizationId: user.organizationId,
    role: user.role,
    platformRole: user.platformRole,
  };
  return actor;
}

export function isActor(value: Actor | NextResponse): value is Actor {
  return !(value instanceof NextResponse);
}

export async function parseBody<T>(request: Request, schema: ZodType<T>) {
  assertSameOrigin(request);
  let json: unknown;
  try {
    json = await request.json();
  } catch {
    throw Object.assign(new Error("Invalid JSON"), { status: 400 });
  }
  return schema.parse(json);
}

export function jsonError(error: unknown) {
  if (error instanceof ZodError) {
    return NextResponse.json({ error: "Validation failed", issues: error.issues.map((issue) => ({ path: issue.path.join("."), message: issue.message })) }, { status: 400 });
  }
  const message = error instanceof Error ? error.message : "Unexpected error";
  const explicit = (error as { status?: number }).status;
  const isDbError =
    error instanceof Error &&
    (error.name.includes("Mongo") || /MONGODB_URI|Database connection|ECONNREFUSED|ENOTFOUND|ServerSelectionError/i.test(message));
  const status =
    explicit ??
    (isDbError
      ? 503
      : message === "Forbidden"
        ? 403
        : /not found/i.test(message)
          ? 404
          : /already|insufficient|cannot|duplicate|confirm/i.test(message)
            ? 409
            : 400);
  if (status >= 500) console.error(error);
  return NextResponse.json(
    { error: status === 503 ? message : status >= 500 ? "Internal error" : message },
    { status },
  );
}

export async function limitRequest(request: Request, bucket: string, limit = 60, windowSeconds = 60) {
  const ip = requestIp(request) || "unknown";
  const result = await rateLimit(`${bucket}:${ip}`, limit, windowSeconds);
  if (!result.ok) {
    return NextResponse.json({ error: result.degraded ? "Rate limiting is not configured" : "Too many requests" }, { status: result.degraded ? 503 : 429 });
  }
  return null;
}

export function withActorIp(actor: Actor, request: Request) {
  actor.ip = requestIp(request);
  return actor;
}
