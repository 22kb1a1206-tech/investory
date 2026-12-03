import { preferenceSchema } from "@/lib/validators";
import { actorFromSession, isActor, jsonError, parseBody, withActorIp } from "@/server/http";
import { preferencesFor, savePreferences } from "@/server/team";

export async function GET() {
  try {
    const actor = await actorFromSession("notifications:read");
    if (!isActor(actor)) return actor;
    return Response.json(await preferencesFor(actor));
  } catch (error) {
    return jsonError(error);
  }
}

export async function PUT(request: Request) {
  try {
    const actor = await actorFromSession("notifications:read");
    if (!isActor(actor)) return actor;
    return Response.json(await savePreferences(withActorIp(actor, request), await parseBody(request, preferenceSchema)));
  } catch (error) {
    return jsonError(error);
  }
}
