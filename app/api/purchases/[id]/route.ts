import { PurchaseOrder } from "@/server/models";
import { actorFromSession, isActor, jsonError } from "@/server/http";

type Context = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: Context) {
  try {
    const actor = await actorFromSession("purchases:read");
    if (!isActor(actor)) return actor;
    const order = await PurchaseOrder.findOne({ _id: (await context.params).id, organizationId: actor.organizationId }).lean();
    if (!order) return Response.json({ error: "Purchase order not found" }, { status: 404 });
    return Response.json(order);
  } catch (error) {
    return jsonError(error);
  }
}
