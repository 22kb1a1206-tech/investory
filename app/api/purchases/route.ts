import { purchaseSchema } from "@/lib/validators";
import { createPurchase } from "@/server/commerce";
import { actorFromSession, isActor, jsonError, parseBody, withActorIp } from "@/server/http";
import { listPurchases } from "@/server/queries";

export async function GET() {
  try {
    const actor = await actorFromSession("purchases:read");
    if (!isActor(actor)) return actor;
    return Response.json(await listPurchases(actor));
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: Request) {
  try {
    const actor = await actorFromSession("purchases:write");
    if (!isActor(actor)) return actor;
    return Response.json(await createPurchase(withActorIp(actor, request), await parseBody(request, purchaseSchema)), { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
