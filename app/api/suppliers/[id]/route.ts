import { supplierSchema } from "@/lib/validators";
import { removeSupplier, saveSupplier } from "@/server/catalog";
import { PurchaseOrder } from "@/server/models";
import { actorFromSession, isActor, jsonError, parseBody, withActorIp } from "@/server/http";

type Context = { params: Promise<{ id: string }> };

export async function GET(request: Request, context: Context) {
  try {
    const actor = await actorFromSession("suppliers:read");
    if (!isActor(actor)) return actor;
    const id = (await context.params).id;
    const orders = await PurchaseOrder.find({ organizationId: actor.organizationId, supplierId: id }).sort({ createdAt: -1 }).lean();
    return Response.json({ orders, orderCount: orders.length });
  } catch (error) {
    return jsonError(error);
  }
}

export async function PATCH(request: Request, context: Context) {
  try {
    const actor = await actorFromSession("suppliers:write");
    if (!isActor(actor)) return actor;
    return Response.json(await saveSupplier(withActorIp(actor, request), await parseBody(request, supplierSchema), (await context.params).id));
  } catch (error) {
    return jsonError(error);
  }
}

export async function DELETE(request: Request, context: Context) {
  try {
    const actor = await actorFromSession("suppliers:write");
    if (!isActor(actor)) return actor;
    await removeSupplier(withActorIp(actor, request), (await context.params).id);
    return Response.json({ ok: true });
  } catch (error) {
    return jsonError(error);
  }
}
