import mongoose from "mongoose";
import { calendarDay, daysUntilExpiry, expiryStatus } from "@/lib/expiry";
import { Batch, Category, InventoryTransaction, Product, PurchaseOrder, Supplier } from "@/server/models";
import { cacheGet, cacheSet, orgCachePrefix } from "@/server/redis";

function oid(id: string) {
  return new mongoose.Types.ObjectId(id);
}

export async function dashboardData(organizationId: string, timeZone: string) {
  const key = orgCachePrefix(organizationId, "dashboard:main");
  const cached = await cacheGet<Record<string, unknown>>(key);
  if (cached) return { ...cached, cached: true };
  const org = oid(organizationId);
  const products = await Product.find({ organizationId: org, deletedAt: null }).lean();
  const batches = await Batch.find({ organizationId: org, quantity: { $gt: 0 } }).lean();
  const now = new Date();
  let inventoryValue = 0;
  let stockQuantity = 0;
  let low = 0;
  let out = 0;
  for (const product of products) {
    stockQuantity += product.availableQuantity;
    inventoryValue += product.availableQuantity * product.purchasePrice;
    if (product.availableQuantity <= 0) out += 1;
    else if (product.availableQuantity <= product.minStock) low += 1;
  }
  const expiryCounts = { expired: 0, critical: 0, soon: 0, safe: 0, none: 0 };
  for (const batch of batches) {
    expiryCounts[expiryStatus(batch.expiryDate, now, timeZone)] += 1;
  }
  const since = new Date();
  since.setMonth(since.getMonth() - 5);
  since.setDate(1);
  const movements = await InventoryTransaction.aggregate([
    { $match: { organizationId: org, createdAt: { $gte: since } } },
    {
      $group: {
        _id: { month: { $dateToString: { format: "%Y-%m", date: "$createdAt" } }, type: "$type" },
        quantity: { $sum: "$quantity" },
      },
    },
  ]);
  const categories = await Category.find({ organizationId: org, deletedAt: null }).lean();
  const categoryName = new Map(categories.map((category) => [String(category._id), category.name]));
  const distribution = new Map<string, number>();
  for (const product of products) {
    const name = product.categoryId ? categoryName.get(String(product.categoryId)) ?? "Uncategorized" : "Uncategorized";
    distribution.set(name, (distribution.get(name) ?? 0) + 1);
  }
  const suppliers = await Supplier.countDocuments({ organizationId: org, deletedAt: null });
  const recentTransactions = await InventoryTransaction.find({ organizationId: org }).sort({ createdAt: -1 }).limit(8).lean();
  const payload = {
    cards: {
      products: products.length,
      stockQuantity,
      inventoryValue,
      lowStock: low,
      outOfStock: out,
      expiringSoon: expiryCounts.critical + expiryCounts.soon,
      expired: expiryCounts.expired,
      suppliers,
    },
    expiry: expiryCounts,
    movements,
    categories: [...distribution.entries()].map(([name, count]) => ({ name, count })),
    recentTransactions,
    lowStock: products.filter((product) => product.availableQuantity > 0 && product.availableQuantity <= product.minStock).slice(0, 6),
    expiryAlerts: batches
      .map((batch) => ({ ...batch, status: expiryStatus(batch.expiryDate, now, timeZone), days: batch.expiryDate ? daysUntilExpiry(batch.expiryDate, now, timeZone) : null }))
      .filter((batch) => batch.status === "expired" || batch.status === "critical" || batch.status === "soon")
      .slice(0, 6),
  };
  await cacheSet(key, payload, 60);
  return { ...payload, cached: false };
}

export async function reportData(
  organizationId: string,
  type: string,
  filters: { from?: string; to?: string; categoryId?: string },
) {
  const org = oid(organizationId);
  const createdAt: Record<string, Date> = {};
  if (filters.from) createdAt.$gte = new Date(filters.from);
  if (filters.to) createdAt.$lte = new Date(filters.to);
  const range = Object.keys(createdAt).length ? { createdAt } : {};
  const productFilter: Record<string, unknown> = { organizationId: org, deletedAt: null };
  if (filters.categoryId) productFilter.categoryId = oid(filters.categoryId);

  if (type === "inventory" || type === "valuation" || type === "low-stock") {
    const products = await Product.find(productFilter).lean();
    const rows = products
      .filter((product) => (type === "low-stock" ? product.availableQuantity <= product.minStock : true))
      .map((product) => ({
        sku: product.sku,
        name: product.name,
        quantity: product.availableQuantity,
        reserved: product.reservedQuantity,
        purchasePrice: product.purchasePrice,
        sellingPrice: product.sellingPrice,
        value: product.availableQuantity * product.purchasePrice,
        minStock: product.minStock,
      }));
    return { columns: Object.keys(rows[0] ?? { sku: "", name: "", quantity: 0 }), rows };
  }
  if (type === "stock-in" || type === "stock-out" || type === "movements") {
    const types = type === "stock-in" ? ["stock_in", "return"] : type === "stock-out" ? ["stock_out", "damaged"] : undefined;
    const rows = await InventoryTransaction.find({
      organizationId: org,
      ...range,
      ...(types ? { type: { $in: types } } : {}),
    })
      .sort({ createdAt: -1 })
      .limit(1000)
      .lean();
    return {
      columns: ["createdAt", "type", "quantity", "reason", "beforeQuantity", "afterQuantity"],
      rows: rows.map((row) => ({
        createdAt: row.createdAt,
        type: row.type,
        quantity: row.quantity,
        reason: row.reason,
        beforeQuantity: row.beforeQuantity,
        afterQuantity: row.afterQuantity,
      })),
    };
  }
  if (type === "expiry") {
    const batches = await Batch.find({ organizationId: org, quantity: { $gt: 0 } }).lean();
    const products = await Product.find({ organizationId: org, deletedAt: null }).lean();
    const names = new Map(products.map((product) => [String(product._id), product]));
    return {
      columns: ["sku", "name", "batchNumber", "quantity", "expiryDate", "location"],
      rows: batches.map((batch) => {
        const product = names.get(String(batch.productId));
        return {
          sku: product?.sku ?? "",
          name: product?.name ?? "",
          batchNumber: batch.batchNumber,
          quantity: batch.quantity,
          expiryDate: batch.expiryDate ? calendarDay(batch.expiryDate, "UTC") : "",
          location: batch.location,
        };
      }),
    };
  }
  if (type === "purchases") {
    const rows = await PurchaseOrder.find({ organizationId: org, ...range }).sort({ createdAt: -1 }).limit(500).lean();
    return {
      columns: ["number", "status", "createdAt"],
      rows: rows.map((row) => ({ number: row.number, status: row.status, createdAt: row.createdAt })),
    };
  }
  if (type === "suppliers") {
    const suppliers = await Supplier.find({ organizationId: org, deletedAt: null }).lean();
    const orders = await PurchaseOrder.find({ organizationId: org }).lean();
    return {
      columns: ["name", "company", "email", "orders"],
      rows: suppliers.map((supplier) => ({
        name: supplier.name,
        company: supplier.company,
        email: supplier.email,
        orders: orders.filter((order) => String(order.supplierId) === String(supplier._id)).length,
      })),
    };
  }
  throw new Error("Unknown report");
}
