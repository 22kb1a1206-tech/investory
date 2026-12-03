import { stockSchema } from "@/lib/validators";
import { actorFromSession, isActor, jsonError, parseBody, withActorIp } from "@/server/http";
import { applyStock } from "@/server/stock";
import { listTransactions } from "@/server/queries";

export async function GET(request: Request) {
  try {
    const actor = await actorFromSession("stock:read");
    if (!isActor(actor)) return actor;
    const limit = Number(new URL(request.url).searchParams.get("limit") ?? 50);
    return Response.json(await listTransactions(actor, limit));
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: Request) {
  try {
    const actor = await actorFromSession("stock:operate");
    if (!isActor(actor)) return actor;
    const headerKey = request.headers.get("idempotency-key") ?? undefined;
    const input = await parseBody(request, stockSchema);
    const result = await applyStock(withActorIp(actor, request), { ...input, idempotencyKey: input.idempotencyKey ?? headerKey });
    return Response.json(result, { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
