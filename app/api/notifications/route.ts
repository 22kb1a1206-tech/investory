import { Notification } from "@/server/models";
import { actorFromSession, isActor, jsonError } from "@/server/http";
import { unreadCount } from "@/server/notifications";

export async function GET() {
  try {
    const actor = await actorFromSession("notifications:read");
    if (!isActor(actor)) return actor;
    const [items, unread] = await Promise.all([
      Notification.find({ organizationId: actor.organizationId, userId: actor.userId }).sort({ createdAt: -1 }).limit(50).lean(),
      unreadCount(actor.organizationId, actor.userId),
    ]);
    return Response.json({ items, unread });
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST() {
  try {
    const actor = await actorFromSession("notifications:read");
    if (!isActor(actor)) return actor;
    await Notification.updateMany({ organizationId: actor.organizationId, userId: actor.userId, readAt: null }, { readAt: new Date() });
    return Response.json({ ok: true });
  } catch (error) {
    return jsonError(error);
  }
}
