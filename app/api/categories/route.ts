import { categorySchema } from "@/lib/validators";
import { listCategories, saveCategory } from "@/server/catalog";
import { actorFromSession, isActor, jsonError, parseBody, withActorIp } from "@/server/http";

export async function GET() {
  try {
    const actor = await actorFromSession("products:read");
    if (!isActor(actor)) return actor;
    return Response.json(await listCategories(actor));
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: Request) {
  try {
    const actor = await actorFromSession("categories:write");
    if (!isActor(actor)) return actor;
    const input = await parseBody(request, categorySchema);
    return Response.json(await saveCategory(withActorIp(actor, request), input), { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
