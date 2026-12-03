import { memberSchema } from "@/lib/validators";
import { actorFromSession, isActor, jsonError, parseBody, withActorIp } from "@/server/http";
import { addMember, listMembers } from "@/server/team";

export async function GET() {
  try {
    const actor = await actorFromSession("users:read");
    if (!isActor(actor)) return actor;
    return Response.json(await listMembers(actor));
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: Request) {
  try {
    const actor = await actorFromSession("users:write");
    if (!isActor(actor)) return actor;
    return Response.json(await addMember(withActorIp(actor, request), await parseBody(request, memberSchema)), { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
