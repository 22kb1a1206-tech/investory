import type { Actor } from "@/server/actor";
import { writeAudit } from "@/server/audit";
import { notifyOrg } from "@/server/notifications";
import { Product, PurchaseOrder, SaleOrder, Supplier } from "@/server/models";
import { applyStock } from "@/server/stock";
import { publishEvent } from "@/server/webhooks";
import { invalidateOrg } from "@/server/redis";

function numberFor(prefix: string) {
  const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  return `${prefix}-${stamp}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
}

export async function createPurchase(
  actor: Actor,
  input: { supplierId: string; notes?: string; expectedDate?: string; items: { productId: string; quantity: number; purchasePrice: number }[] },
) {
  const supplier = await Supplier.findOne({ _id: input.supplierId, organizationId: actor.organizationId, deletedAt: null });
  if (!supplier) throw new Error("Supplier not found");
  const items = [];
  for (const item of input.items) {
    const product = await Product.findOne({ _id: item.productId, organizationId: actor.organizationId, deletedAt: null });
    if (!product) throw new Error("Product not found");
    items.push({
      productId: product._id,
      sku: product.sku,
      name: product.name,
      quantity: item.quantity,
      receivedQuantity: 0,
      purchasePrice: item.purchasePrice,
    });
  }
  const order = await PurchaseOrder.create({
    organizationId: actor.organizationId,
    number: numberFor("PO"),
    supplierId: supplier._id,
    status: "ordered",
    items,
    notes: input.notes ?? "",
    expectedDate: input.expectedDate ? new Date(input.expectedDate) : null,
    createdBy: actor.userId,
  });
  await invalidateOrg(actor.organizationId, ["reports", "dashboard"]);
  await writeAudit({
    organizationId: actor.organizationId,
    userId: actor.userId,
    userEmail: actor.email,
    action: "purchase.created",
    entity: "purchase_order",
    entityId: String(order._id),
    changes: { number: order.number },
    ip: actor.ip,
  });
  await publishEvent(actor.organizationId, "purchase.created", { purchaseId: String(order._id), number: order.number });
  await notifyOrg({
    organizationId: actor.organizationId,
    type: "purchase.created",
    title: "Purchase order created",
    body: `${order.number} was created for ${supplier.name}.`,
    href: `/purchases/${order._id}`,
    emailFlag: "emailPurchase",
  });
  return order;
}

export async function receivePurchase(
  actor: Actor,
  id: string,
  input: { idempotencyKey?: string; items: { productId: string; quantity: number; batchNumber: string; expiryDate?: string; location?: string }[] },
) {
  const order = await PurchaseOrder.findOne({ _id: id, organizationId: actor.organizationId });
  if (!order) throw new Error("Purchase order not found");
  if (order.status === "cancelled" || order.status === "received") throw new Error("This purchase order cannot receive more stock");
  for (const line of input.items) {
    const item = order.items.find((entry: { productId: unknown }) => String(entry.productId) === line.productId);
    if (!item) throw new Error("Product is not on this purchase order");
    const remaining = item.quantity - item.receivedQuantity;
    if (line.quantity > remaining) throw new Error(`Cannot receive more than ${remaining} for ${item.sku}`);
    await applyStock(actor, {
      type: "stock_in",
      productId: line.productId,
      quantity: line.quantity,
      batchNumber: line.batchNumber,
      expiryDate: line.expiryDate,
      location: line.location,
      unitCost: item.purchasePrice,
      reason: `Received on ${order.number}`,
      referenceType: "purchase_order",
      referenceId: String(order._id),
      idempotencyKey: input.idempotencyKey ? `${input.idempotencyKey}:${line.productId}:${line.batchNumber}` : undefined,
    });
    item.receivedQuantity += line.quantity;
  }
  const complete = order.items.every((item: { quantity: number; receivedQuantity: number }) => item.receivedQuantity >= item.quantity);
  order.status = complete ? "received" : "partial";
  await order.save();
  await publishEvent(actor.organizationId, "purchase.received", { purchaseId: String(order._id), status: order.status });
  await notifyOrg({
    organizationId: actor.organizationId,
    type: "purchase.received",
    title: "Stock received",
    body: `${order.number} is now ${order.status}.`,
    href: `/purchases/${order._id}`,
    emailFlag: "emailStockReceived",
  });
  await writeAudit({
    organizationId: actor.organizationId,
    userId: actor.userId,
    userEmail: actor.email,
    action: "purchase.received",
    entity: "purchase_order",
    entityId: String(order._id),
    changes: { status: order.status },
    ip: actor.ip,
  });
  return order;
}

export async function issueSale(
  actor: Actor,
  input: {
    customerName?: string;
    notes?: string;
    allowExpired?: boolean;
    idempotencyKey?: string;
    items: { productId: string; quantity: number; batchId?: string; sellingPrice?: number }[];
  },
) {
  const lines = [];
  let total = 0;
  for (const item of input.items) {
    const product = await Product.findOne({ _id: item.productId, organizationId: actor.organizationId, deletedAt: null });
    if (!product) throw new Error("Product not found");
    const price = item.sellingPrice ?? product.sellingPrice;
    total += price * item.quantity;
    lines.push({ product, item, price });
  }
  const order = await SaleOrder.create({
    organizationId: actor.organizationId,
    number: numberFor("SI"),
    customerName: input.customerName ?? "",
    notes: input.notes ?? "",
    total,
    createdBy: actor.userId,
    items: lines.map(({ product, item, price }) => ({
      productId: product._id,
      batchId: item.batchId || null,
      sku: product.sku,
      name: product.name,
      quantity: item.quantity,
      sellingPrice: price,
    })),
  });
  const applied: { productId: string; quantity: number }[] = [];
  try {
    for (const { item } of lines) {
      await applyStock(actor, {
        type: "stock_out",
        productId: item.productId,
        quantity: item.quantity,
        batchId: item.batchId,
        allowExpired: input.allowExpired,
        reason: `Stock issue ${order.number}`,
        referenceType: "sale_order",
        referenceId: String(order._id),
        idempotencyKey: input.idempotencyKey ? `${input.idempotencyKey}:${item.productId}` : undefined,
      });
      applied.push({ productId: item.productId, quantity: item.quantity });
    }
  } catch (error) {
    for (const item of applied) {
      await applyStock(actor, {
        type: "return",
        productId: item.productId,
        quantity: item.quantity,
        reason: `Reversal of failed stock issue ${order.number}`,
        referenceType: "sale_order",
        referenceId: String(order._id),
      });
    }
    order.status = "cancelled";
    await order.save();
    throw error;
  }
  await invalidateOrg(actor.organizationId, ["reports", "dashboard"]);
  await writeAudit({
    organizationId: actor.organizationId,
    userId: actor.userId,
    userEmail: actor.email,
    action: "sale.issued",
    entity: "sale_order",
    entityId: String(order._id),
    changes: { number: order.number, total },
    ip: actor.ip,
  });
  return order;
}
