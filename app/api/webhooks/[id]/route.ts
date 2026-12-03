import { webhookSchema } from "@/lib/validators";
import { writeAudit } from "@/server/audit";
import { actorFromSession, isActor, jsonError, parseBody, withActorIp } from "@/server/http";
import { WebhookDelivery, WebhookEndpoint } from "@/server/models";

type Context = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, context: Context) {
  try {
    const actor = await actorFromSession("webhooks:manage");
    if (!isActor(actor)) return actor;
    const input = await parseBody(request, webhookSchema.partial());
    const endpoint = await WebhookEndpoint.findOneAndUpdate(
      { _id: (await context.params).id, organizationId: actor.organizationId },
      input,
      { new: true },
    );
    if (!endpoint) return Response.json({ error: "Webhook not found" }, { status: 404 });
    return Response.json({ id: endpoint._id, enabled: endpoint.enabled, url: endpoint.url, events: endpoint.events });
  } catch (error) {
    return jsonError(error);
  }
}

export async function DELETE(request: Request, context: Context) {
  try {
    const actor = await actorFromSession("webhooks:manage");
    if (!isActor(actor)) return actor;
    const id = (await context.params).id;
    const endpoint = await WebhookEndpoint.findOneAndDelete({ _id: id, organizationId: actor.organizationId });
    if (!endpoint) return Response.json({ error: "Webhook not found" }, { status: 404 });
    await WebhookDelivery.deleteMany({ endpointId: id, organizationId: actor.organizationId });
    await writeAudit({
      organizationId: actor.organizationId,
      userId: actor.userId,
      userEmail: actor.email,
      action: "webhook.deleted",
      entity: "webhook",
      entityId: id,
      ip: withActorIp(actor, request).ip,
    });
    return Response.json({ ok: true });
  } catch (error) {
    return jsonError(error);
  }
}
