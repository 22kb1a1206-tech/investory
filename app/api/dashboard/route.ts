import { actorFromSession, isActor, jsonError } from "@/server/http";
import { organizationOf } from "@/server/queries";
import { dashboardData } from "@/server/reports";
import { AuditLog } from "@/server/models";

export async function GET() {
  try {
    const actor = await actorFromSession("products:read");
    if (!isActor(actor)) return actor;
    const organization = await organizationOf(actor);
    const data = await dashboardData(actor.organizationId, organization.timezone);
    const activity = await AuditLog.find({ organizationId: actor.organizationId }).sort({ createdAt: -1 }).limit(8).lean();
    return Response.json({ ...data, activity, currency: organization.currency });
  } catch (error) {
    return jsonError(error);
  }
}
