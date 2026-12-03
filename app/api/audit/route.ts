import { AuditLog } from "@/server/models";
import { actorFromSession, isActor, jsonError } from "@/server/http";

export async function GET(request: Request) {
  try {
    const actor = await actorFromSession("audit:read");
    if (!isActor(actor)) return actor;
    const url = new URL(request.url);
    const page = Number(url.searchParams.get("page") ?? 1);
    const limit = 30;
    const filter = { organizationId: actor.organizationId };
    const [items, total] = await Promise.all([
      AuditLog.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      AuditLog.countDocuments(filter),
    ]);
    return Response.json({ items, total, page });
  } catch (error) {
    return jsonError(error);
  }
}
