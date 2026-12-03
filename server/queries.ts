import { expiryStatus, expiryWindowMatch, type ExpiryWindow } from "@/lib/expiry";
import type { Actor } from "@/server/actor";
import { Batch, InventoryTransaction, Organization, Product, PurchaseOrder, SaleOrder, Supplier } from "@/server/models";

export async function organizationOf(actor: Actor) {
  const organization = await Organization.findById(actor.organizationId);
  if (!organization) throw new Error("Organization not found");
  return organization;
}

export async function listBatches(actor: Actor, window?: string) {
  const organization = await organizationOf(actor);
  const [batches, products] = await Promise.all([
    Batch.find({ organizationId: actor.organizationId }).sort({ expiryDate: 1 }).lean(),
    Product.find({ organizationId: actor.organizationId, deletedAt: null }).lean(),
  ]);
  const names = new Map(products.map((product) => [String(product._id), product]));
  const now = new Date();
  const rows = batches.map((batch) => {
    const product = names.get(String(batch.productId));
    return {
      ...batch,
      productName: product?.name ?? "Archived product",
      sku: product?.sku ?? "",
      status: expiryStatus(batch.expiryDate, now, organization.timezone),
    };
  });
  if (!window) return rows;
  return rows.filter((row) => expiryWindowMatch((row as { expiryDate?: Date | null }).expiryDate, window as ExpiryWindow, now, organization.timezone));
}

export async function listTransactions(actor: Actor, limit = 50) {
  return InventoryTransaction.find({ organizationId: actor.organizationId }).sort({ createdAt: -1 }).limit(limit).lean();
}

export async function listPurchases(actor: Actor) {
  const [orders, suppliers] = await Promise.all([
    PurchaseOrder.find({ organizationId: actor.organizationId }).sort({ createdAt: -1 }).lean(),
    Supplier.find({ organizationId: actor.organizationId }).lean(),
  ]);
  const names = new Map(suppliers.map((supplier) => [String(supplier._id), supplier.name]));
  return orders.map((order) => ({ ...order, supplierName: names.get(String(order.supplierId)) ?? "" }));
}

export async function listSales(actor: Actor) {
  return SaleOrder.find({ organizationId: actor.organizationId }).sort({ createdAt: -1 }).lean();
}
