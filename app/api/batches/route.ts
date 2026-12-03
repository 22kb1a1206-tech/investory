import { actorFromSession, isActor, jsonError } from "@/server/http";
import { listBatches } from "@/server/queries";

export async function GET(request: Request) {
  try {
    const actor = await actorFromSession("stock:read");
    if (!isActor(actor)) return actor;
    const window = new URL(request.url).searchParams.get("window") ?? undefined;
    return Response.json(await listBatches(actor, window));
  } catch (error) {
    return jsonError(error);
  }
}
