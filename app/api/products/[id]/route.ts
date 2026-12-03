import { productSchema } from "@/lib/validators";
import { deleteProduct, getProduct, updateProduct } from "@/server/catalog";
import { actorFromSession, isActor, jsonError, parseBody, withActorIp } from "@/server/http";

type Context = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: Context) {
  try {
    const actor = await actorFromSession("products:read");
    if (!isActor(actor)) return actor;
    return Response.json(await getProduct(actor, (await context.params).id));
  } catch (error) {
    return jsonError(error);
  }
}

export async function PATCH(request: Request, context: Context) {
  try {
    const actor = await actorFromSession("products:write");
    if (!isActor(actor)) return actor;
    const input = await parseBody(request, productSchema.partial());
    return Response.json(await updateProduct(withActorIp(actor, request), (await context.params).id, input));
  } catch (error) {
    return jsonError(error);
  }
}

export async function DELETE(request: Request, context: Context) {
  try {
    const actor = await actorFromSession("products:delete");
    if (!isActor(actor)) return actor;
    const confirm = new URL(request.url).searchParams.get("confirm") === "true";
    await deleteProduct(withActorIp(actor, request), (await context.params).id, confirm);
    return Response.json({ ok: true });
  } catch (error) {
    return jsonError(error);
  }
}
