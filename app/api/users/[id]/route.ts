import { roleChangeSchema } from "@/lib/validators";
import { actorFromSession, isActor, jsonError, parseBody, withActorIp } from "@/server/http";
import { changeRole } from "@/server/team";

type Context = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, context: Context) {
  try {
    const actor = await actorFromSession("users:write");
    if (!isActor(actor)) return actor;
    const input = await parseBody(request, roleChangeSchema);
    return Response.json(await changeRole(withActorIp(actor, request), (await context.params).id, input.role));
  } catch (error) {
    return jsonError(error);
  }
}
