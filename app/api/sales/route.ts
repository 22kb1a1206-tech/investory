import { saleSchema } from "@/lib/validators";
import { issueSale } from "@/server/commerce";
import { actorFromSession, isActor, jsonError, parseBody, withActorIp } from "@/server/http";
import { listSales } from "@/server/queries";

export async function GET() {
  try {
    const actor = await actorFromSession("sales:read");
    if (!isActor(actor)) return actor;
    return Response.json(await listSales(actor));
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: Request) {
  try {
    const actor = await actorFromSession("sales:write");
    if (!isActor(actor)) return actor;
    const input = await parseBody(request, saleSchema);
    const headerKey = request.headers.get("idempotency-key") ?? undefined;
    return Response.json(await issueSale(withActorIp(actor, request), { ...input, idempotencyKey: input.idempotencyKey ?? headerKey }), { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
