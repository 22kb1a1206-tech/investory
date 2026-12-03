import { categorySchema } from "@/lib/validators";
import { removeCategory, saveCategory } from "@/server/catalog";
import { actorFromSession, isActor, jsonError, parseBody, withActorIp } from "@/server/http";

type Context = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, context: Context) {
  try {
    const actor = await actorFromSession("categories:write");
    if (!isActor(actor)) return actor;
    const input = await parseBody(request, categorySchema);
    return Response.json(await saveCategory(withActorIp(actor, request), input, (await context.params).id));
  } catch (error) {
    return jsonError(error);
  }
}

export async function DELETE(request: Request, context: Context) {
  try {
    const actor = await actorFromSession("categories:write");
    if (!isActor(actor)) return actor;
    await removeCategory(withActorIp(actor, request), (await context.params).id);
    return Response.json({ ok: true });
  } catch (error) {
    return jsonError(error);
  }
}
