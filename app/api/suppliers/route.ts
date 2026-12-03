import { supplierSchema } from "@/lib/validators";
import { listSuppliers, saveSupplier } from "@/server/catalog";
import { actorFromSession, isActor, jsonError, parseBody, withActorIp } from "@/server/http";

export async function GET(request: Request) {
  try {
    const actor = await actorFromSession("suppliers:read");
    if (!isActor(actor)) return actor;
    return Response.json(await listSuppliers(actor, new URL(request.url).searchParams.get("q") ?? ""));
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: Request) {
  try {
    const actor = await actorFromSession("suppliers:write");
    if (!isActor(actor)) return actor;
    return Response.json(await saveSupplier(withActorIp(actor, request), await parseBody(request, supplierSchema)), { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
