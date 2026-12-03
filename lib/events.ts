export const WEBHOOK_EVENTS = [
  "product.created",
  "product.updated",
  "product.deleted",
  "stock.added",
  "stock.removed",
  "stock.adjusted",
  "stock.low",
  "stock.out_of_stock",
  "product.expiring",
  "product.expired",
  "purchase.created",
  "purchase.received",
  "user.created",
] as const;

export type WebhookEvent = (typeof WEBHOOK_EVENTS)[number];

export function isWebhookEvent(value: string): value is WebhookEvent {
  return (WEBHOOK_EVENTS as readonly string[]).includes(value);
}

const STOCK_EVENT: Record<string, WebhookEvent> = {
  stock_in: "stock.added",
  return: "stock.added",
  stock_out: "stock.removed",
  damaged: "stock.removed",
  adjustment: "stock.adjusted",
  transfer: "stock.adjusted",
  reserve: "stock.adjusted",
  release: "stock.adjusted",
};

export function stockEventName(type: string): WebhookEvent {
  return STOCK_EVENT[type] ?? "stock.adjusted";
}
