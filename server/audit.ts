import { AuditLog } from "@/server/models";

export async function writeAudit(entry: {
  organizationId?: string | null;
  userId?: string | null;
  userEmail?: string;
  action: string;
  entity: string;
  entityId?: string;
  changes?: unknown;
  ip?: string;
}) {
  await AuditLog.create({
    organizationId: entry.organizationId || null,
    userId: entry.userId || null,
    userEmail: entry.userEmail ?? "",
    action: entry.action,
    entity: entry.entity,
    entityId: entry.entityId ?? "",
    changes: entry.changes ?? null,
    ip: entry.ip ?? "",
  });
}

export function requestIp(request: Request) {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim().slice(0, 64) ?? "";
  return request.headers.get("x-real-ip")?.slice(0, 64) ?? "";
}

export function assertSameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return;
  const host = request.headers.get("host");
  let originHost = "";
  try {
    originHost = new URL(origin).host;
  } catch {
    throw new Error("Invalid origin");
  }
  if (!host || originHost !== host) {
    throw new Error("Cross-site request blocked");
  }
}
