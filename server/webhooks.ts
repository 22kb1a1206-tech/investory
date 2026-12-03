import { decryptSecret, randomToken, signWebhook, encryptSecret } from "@/lib/crypto";
import type { WebhookEvent } from "@/lib/events";
import { WebhookDelivery, WebhookEndpoint } from "@/server/models";

export async function publishEvent(organizationId: string, event: WebhookEvent, data: unknown) {
  const endpoints = await WebhookEndpoint.find({ organizationId, enabled: true, events: event });
  if (!endpoints.length) return;
  const eventId = randomToken(16);
  const payload = {
    id: eventId,
    type: event,
    createdAt: new Date().toISOString(),
    data,
  };
  await Promise.all(
    endpoints.map((endpoint) =>
      WebhookDelivery.create({
        organizationId,
        endpointId: endpoint._id,
        eventId,
        event,
        payload,
        status: "pending",
        nextAttemptAt: new Date(),
      }).catch((error: { code?: number }) => {
        if (error.code !== 11000) throw error;
      }),
    ),
  );
}

export async function deliverPending(limit = 25) {
  const due = await WebhookDelivery.find({
    status: "pending",
    nextAttemptAt: { $lte: new Date() },
  })
    .sort({ nextAttemptAt: 1 })
    .limit(limit);
  const results = [];
  for (const delivery of due) {
    results.push(await attemptDelivery(String(delivery._id)));
  }
  return results;
}

export async function attemptDelivery(deliveryId: string) {
  const delivery = await WebhookDelivery.findById(deliveryId);
  if (!delivery || delivery.status !== "pending") return { id: deliveryId, skipped: true };
  const endpoint = await WebhookEndpoint.findById(delivery.endpointId);
  delivery.attempts += 1;
  if (!endpoint || !endpoint.enabled) {
    delivery.status = "failed";
    delivery.lastError = "Endpoint disabled or missing";
    await delivery.save();
    return { id: deliveryId, ok: false };
  }
  const body = JSON.stringify(delivery.payload);
  const timestamp = Date.now().toString();
  const signature = signWebhook(decryptSecret(endpoint.secretEncrypted), timestamp, body);
  try {
    const response = await fetch(endpoint.url, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "user-agent": "SmartStock-Webhooks/1.0",
        "x-smartstock-timestamp": timestamp,
        "x-smartstock-signature": signature,
        "x-smartstock-event": delivery.event,
        "x-smartstock-id": delivery.eventId,
      },
      body,
      signal: AbortSignal.timeout(8000),
    });
    delivery.responseStatus = response.status;
    if (!response.ok) throw new Error(`Webhook endpoint returned HTTP ${response.status}`);
    delivery.status = "success";
    delivery.lastError = "";
    await delivery.save();
    return { id: deliveryId, ok: true };
  } catch (error) {
    delivery.lastError = error instanceof Error ? error.message : "Delivery failed";
    if (delivery.attempts >= 5) delivery.status = "failed";
    else delivery.nextAttemptAt = new Date(Date.now() + backoffSeconds(delivery.attempts) * 1000);
    await delivery.save();
    return { id: deliveryId, ok: false, error: delivery.lastError };
  }
}

function backoffSeconds(attempt: number) {
  return Math.min(60 * 60, 15 * 2 ** (attempt - 1));
}

export function createWebhookSecret() {
  const secret = `whsec_${randomToken(24)}`;
  return { secret, secretEncrypted: encryptSecret(secret), secretHint: secret.slice(-4) };
}
