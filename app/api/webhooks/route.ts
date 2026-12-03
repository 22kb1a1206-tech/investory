import { isWebhookEvent, WEBHOOK_EVENTS } from "@/lib/events";
import { webhookSchema } from "@/lib/validators";
import { actorFromSession, isActor, jsonError, parseBody, withActorIp } from "@/server/http";
import { WebhookEndpoint } from "@/server/models";
import { createWebhookSecret } from "@/server/webhooks";
import { writeAudit } from "@/server/audit";

export async function GET() {
  try {
    const actor = await actorFromSession("webhooks:manage");
    if (!isActor(actor)) return actor;
    const endpoints = await WebhookEndpoint.find({ organizationId: actor.organizationId }).sort({ createdAt: -1 }).lean();
    return Response.json({
      events: WEBHOOK_EVENTS,
      endpoints: endpoints.map((endpoint) => ({
        id: endpoint._id,
        url: endpoint.url,
        description: endpoint.description,
        events: endpoint.events,
        enabled: endpoint.enabled,
        secretHint: endpoint.secretHint,
        createdAt: endpoint.createdAt,
      })),
    });
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: Request) {
  try {
    const actor = await actorFromSession("webhooks:manage");
    if (!isActor(actor)) return actor;
    const input = await parseBody(request, webhookSchema);
    if (input.events.some((event) => !isWebhookEvent(event))) throw new Error("Unknown webhook event");
    const secret = createWebhookSecret();
    const endpoint = await WebhookEndpoint.create({
      organizationId: actor.organizationId,
      url: input.url,
      description: input.description,
      events: input.events,
      enabled: input.enabled,
      secretEncrypted: secret.secretEncrypted,
      secretHint: secret.secretHint,
      createdBy: actor.userId,
    });
    await writeAudit({
      organizationId: actor.organizationId,
      userId: actor.userId,
      userEmail: actor.email,
      action: "webhook.created",
      entity: "webhook",
      entityId: String(endpoint._id),
      ip: withActorIp(actor, request).ip,
    });
    return Response.json({ id: endpoint._id, secret: secret.secret }, { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
