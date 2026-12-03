import { receiveSchema } from "@/lib/validators";
import { receivePurchase } from "@/server/commerce";
import { actorFromSession, isActor, jsonError, parseBody, withActorIp } from "@/server/http";

type Context = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: Context) {
  try {
    const actor = await actorFromSession("purchases:write");
    if (!isActor(actor)) return actor;
    const input = await parseBody(request, receiveSchema);
    const headerKey = request.headers.get("idempotency-key") ?? undefined;
    return Response.json(await receivePurchase(withActorIp(actor, request), (await context.params).id, { ...input, idempotencyKey: input.idempotencyKey ?? headerKey }));
  } catch (error) {
    return jsonError(error);
  }
}
