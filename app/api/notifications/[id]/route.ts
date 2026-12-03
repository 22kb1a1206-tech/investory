import { Notification } from "@/server/models";
import { actorFromSession, isActor, jsonError } from "@/server/http";

type Context = { params: Promise<{ id: string }> };

export async function PATCH(_request: Request, context: Context) {
  try {
    const actor = await actorFromSession("notifications:read");
    if (!isActor(actor)) return actor;
    const item = await Notification.findOneAndUpdate(
      { _id: (await context.params).id, organizationId: actor.organizationId, userId: actor.userId },
      { readAt: new Date() },
      { new: true },
    );
    if (!item) return Response.json({ error: "Notification not found" }, { status: 404 });
    return Response.json(item);
  } catch (error) {
    return jsonError(error);
  }
}
