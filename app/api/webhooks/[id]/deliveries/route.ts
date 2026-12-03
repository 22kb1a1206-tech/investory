import { actorFromSession, isActor, jsonError } from "@/server/http";
import { WebhookDelivery, WebhookEndpoint } from "@/server/models";
import { publishEvent } from "@/server/webhooks";

type Context = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: Context) {
  try {
    const actor = await actorFromSession("webhooks:manage");
    if (!isActor(actor)) return actor;
    const id = (await context.params).id;
    const endpoint = await WebhookEndpoint.findOne({ _id: id, organizationId: actor.organizationId });
    if (!endpoint) return Response.json({ error: "Webhook not found" }, { status: 404 });
    const deliveries = await WebhookDelivery.find({ endpointId: id, organizationId: actor.organizationId }).sort({ createdAt: -1 }).limit(50).lean();
    return Response.json(deliveries.map((delivery) => ({
      id: delivery._id,
      event: delivery.event,
      eventId: delivery.eventId,
      status: delivery.status,
      attempts: delivery.attempts,
      responseStatus: delivery.responseStatus,
      lastError: delivery.lastError,
      nextAttemptAt: delivery.nextAttemptAt,
      createdAt: delivery.createdAt,
    })));
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(_request: Request, context: Context) {
  try {
    const actor = await actorFromSession("webhooks:manage");
    if (!isActor(actor)) return actor;
    const endpoint = await WebhookEndpoint.findOne({ _id: (await context.params).id, organizationId: actor.organizationId });
    if (!endpoint) return Response.json({ error: "Webhook not found" }, { status: 404 });
    await publishEvent(actor.organizationId, "product.updated", { test: true, endpointId: String(endpoint._id) });
    return Response.json({ ok: true });
  } catch (error) {
    return jsonError(error);
  }
}
