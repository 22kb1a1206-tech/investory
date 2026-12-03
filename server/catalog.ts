import { escapeRegex } from "@/lib/search";
import type { Actor } from "@/server/actor";
import { writeAudit } from "@/server/audit";
import { Category, Product, Supplier } from "@/server/models";
import { publishEvent } from "@/server/webhooks";
import { cacheGet, cacheSet, invalidateOrg, orgCachePrefix } from "@/server/redis";
import { applyStock } from "@/server/stock";

function orgId(actor: Actor) {
  return actor.organizationId;
}

export async function listCategories(actor: Actor) {
  const key = orgCachePrefix(orgId(actor), "categories:all");
  const cached = await cacheGet<unknown[]>(key);
  if (cached) return cached;
  const categories = await Category.find({ organizationId: orgId(actor), deletedAt: null }).sort({ name: 1 }).lean();
  const withCounts = await Promise.all(
    categories.map(async (category) => ({
      ...category,
      productCount: await Product.countDocuments({
        organizationId: orgId(actor),
        categoryId: category._id,
        deletedAt: null,
      }),
    })),
  );
  await cacheSet(key, withCounts, 120);
  return withCounts;
}

export async function saveCategory(actor: Actor, input: { name: string; description?: string; imageUrl?: string }, id?: string) {
  if (id) {
    const category = await Category.findOneAndUpdate(
      { _id: id, organizationId: orgId(actor), deletedAt: null },
      { name: input.name, description: input.description ?? "", imageUrl: input.imageUrl ?? "" },
      { new: true },
    );
    if (!category) throw new Error("Category not found");
    await invalidateOrg(orgId(actor), ["categories", "products", "dashboard"]);
    await writeAudit({ organizationId: orgId(actor), userId: actor.userId, userEmail: actor.email, action: "category.updated", entity: "category", entityId: id, ip: actor.ip });
    return category;
  }
  try {
    const category = await Category.create({ organizationId: orgId(actor), ...input });
    await invalidateOrg(orgId(actor), ["categories"]);
    await writeAudit({ organizationId: orgId(actor), userId: actor.userId, userEmail: actor.email, action: "category.created", entity: "category", entityId: String(category._id), ip: actor.ip });
    return category;
  } catch (error) {
    if ((error as { code?: number }).code === 11000) throw new Error("A category with this name already exists");
    throw error;
  }
}

export async function removeCategory(actor: Actor, id: string) {
  const count = await Product.countDocuments({ organizationId: orgId(actor), categoryId: id, deletedAt: null });
  if (count > 0) throw new Error("Move or delete products in this category first");
  const category = await Category.findOneAndUpdate(
    { _id: id, organizationId: orgId(actor), deletedAt: null },
    { deletedAt: new Date() },
  );
  if (!category) throw new Error("Category not found");
  await invalidateOrg(orgId(actor), ["categories"]);
  await writeAudit({ organizationId: orgId(actor), userId: actor.userId, userEmail: actor.email, action: "category.deleted", entity: "category", entityId: id, ip: actor.ip });
}

export async function listSuppliers(actor: Actor, q = "") {
  const filter: Record<string, unknown> = { organizationId: orgId(actor), deletedAt: null };
  if (q) filter.name = { $regex: escapeRegex(q), $options: "i" };
  return Supplier.find(filter).sort({ name: 1 }).lean();
}

export async function saveSupplier(
  actor: Actor,
  input: {
    name: string;
    company?: string;
    email?: string;
    phone?: string;
    address?: string;
    gstNumber?: string;
    contactPerson?: string;
  },
  id?: string,
) {
  if (id) {
    const supplier = await Supplier.findOneAndUpdate(
      { _id: id, organizationId: orgId(actor), deletedAt: null },
      input,
      { new: true },
    );
    if (!supplier) throw new Error("Supplier not found");
    await writeAudit({ organizationId: orgId(actor), userId: actor.userId, userEmail: actor.email, action: "supplier.updated", entity: "supplier", entityId: id, ip: actor.ip });
    return supplier;
  }
  const supplier = await Supplier.create({ organizationId: orgId(actor), ...input });
  await writeAudit({ organizationId: orgId(actor), userId: actor.userId, userEmail: actor.email, action: "supplier.created", entity: "supplier", entityId: String(supplier._id), ip: actor.ip });
  return supplier;
}

export async function removeSupplier(actor: Actor, id: string) {
  const supplier = await Supplier.findOneAndUpdate(
    { _id: id, organizationId: orgId(actor), deletedAt: null },
    { deletedAt: new Date() },
  );
  if (!supplier) throw new Error("Supplier not found");
  await writeAudit({ organizationId: orgId(actor), userId: actor.userId, userEmail: actor.email, action: "supplier.deleted", entity: "supplier", entityId: id, ip: actor.ip });
}

const SORTS = new Set(["name", "sku", "availableQuantity", "expiryDate", "createdAt", "sellingPrice", "purchasePrice"]);

export async function listProducts(
  actor: Actor,
  query: {
    page?: number;
    limit?: number;
    q?: string;
    sort?: string;
    dir?: "asc" | "desc";
    categoryId?: string;
    supplierId?: string;
    stock?: string;
  },
) {
  const page = query.page ?? 1;
  const limit = Math.min(query.limit ?? 20, 100);
  const cacheKey = orgCachePrefix(orgId(actor), `products:${JSON.stringify({ ...query, page, limit })}`);
  const cached = await cacheGet<{ items: unknown[]; total: number; page: number; pages: number }>(cacheKey);
  if (cached) return cached;
  const filter: Record<string, unknown> = { organizationId: orgId(actor), deletedAt: null };
  if (query.q) {
    const pattern = escapeRegex(query.q);
    filter.$or = [
      { name: { $regex: pattern, $options: "i" } },
      { sku: { $regex: pattern, $options: "i" } },
      { barcode: { $regex: pattern, $options: "i" } },
      { brand: { $regex: pattern, $options: "i" } },
    ];
  }
  if (query.categoryId) filter.categoryId = query.categoryId;
  if (query.supplierId) filter.supplierId = query.supplierId;
  if (query.stock === "low") filter.$expr = { $and: [{ $gt: ["$availableQuantity", 0] }, { $lte: ["$availableQuantity", "$minStock"] }] };
  if (query.stock === "out") filter.availableQuantity = { $lte: 0 };
  const sortField = SORTS.has(query.sort ?? "") ? query.sort! : "createdAt";
  const [items, total] = await Promise.all([
    Product.find(filter)
      .sort({ [sortField]: query.dir === "asc" ? 1 : -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Product.countDocuments(filter),
  ]);
  const result = { items, total, page, pages: Math.max(1, Math.ceil(total / limit)) };
  await cacheSet(cacheKey, result, 120);
  return result;
}

type ProductInput = {
  sku: string;
  name: string;
  description?: string;
  imageUrl?: string;
  categoryId?: string;
  brand?: string;
  barcode?: string;
  purchasePrice: number;
  sellingPrice: number;
  minStock?: number;
  maxStock?: number;
  unit?: string;
  supplierId?: string;
  manufacturingDate?: string;
  expiryDate?: string;
  batchNumber?: string;
  location?: string;
  openingQuantity?: number;
};

export async function createProduct(actor: Actor, input: ProductInput) {
  try {
    const product = await Product.create({
      organizationId: orgId(actor),
      sku: input.sku.trim(),
      name: input.name,
      description: input.description ?? "",
      imageUrl: input.imageUrl ?? "",
      categoryId: input.categoryId || null,
      brand: input.brand ?? "",
      barcode: input.barcode?.trim() || undefined,
      purchasePrice: input.purchasePrice,
      sellingPrice: input.sellingPrice,
      minStock: input.minStock ?? 0,
      maxStock: input.maxStock ?? 0,
      unit: input.unit || "pcs",
      supplierId: input.supplierId || null,
      manufacturingDate: input.manufacturingDate ? new Date(input.manufacturingDate) : null,
      location: input.location || "Main",
      batchNumber: input.batchNumber ?? "",
      createdBy: actor.userId,
      updatedBy: actor.userId,
    });
    if ((input.openingQuantity ?? 0) > 0) {
      await applyStock(actor, {
        type: "stock_in",
        productId: String(product._id),
        quantity: input.openingQuantity!,
        batchNumber: input.batchNumber || `OPEN-${input.sku}`,
        expiryDate: input.expiryDate,
        manufacturingDate: input.manufacturingDate,
        location: input.location || "Main",
        reason: "Opening stock",
        unitCost: input.purchasePrice,
      });
    }
    await invalidateOrg(orgId(actor), ["products", "dashboard", "categories", "reports"]);
    await writeAudit({
      organizationId: orgId(actor),
      userId: actor.userId,
      userEmail: actor.email,
      action: "product.created",
      entity: "product",
      entityId: String(product._id),
      changes: { sku: product.sku, name: product.name },
      ip: actor.ip,
    });
    await publishEvent(orgId(actor), "product.created", { productId: String(product._id), sku: product.sku });
    return product;
  } catch (error) {
    if ((error as { code?: number }).code === 11000) throw new Error("A product with this SKU or barcode already exists");
    throw error;
  }
}

export async function updateProduct(actor: Actor, id: string, input: Partial<ProductInput>) {
  const existing = await Product.findOne({ _id: id, organizationId: orgId(actor), deletedAt: null });
  if (!existing) throw new Error("Product not found");
  const previous = { sku: existing.sku, name: existing.name, purchasePrice: existing.purchasePrice, sellingPrice: existing.sellingPrice };
  Object.assign(existing, {
    sku: input.sku?.trim() ?? existing.sku,
    name: input.name ?? existing.name,
    description: input.description ?? existing.description,
    imageUrl: input.imageUrl ?? existing.imageUrl,
    categoryId: input.categoryId === undefined ? existing.categoryId : input.categoryId || null,
    brand: input.brand ?? existing.brand,
    barcode: input.barcode === undefined ? existing.barcode : input.barcode.trim() || undefined,
    purchasePrice: input.purchasePrice ?? existing.purchasePrice,
    sellingPrice: input.sellingPrice ?? existing.sellingPrice,
    minStock: input.minStock ?? existing.minStock,
    maxStock: input.maxStock ?? existing.maxStock,
    unit: input.unit ?? existing.unit,
    supplierId: input.supplierId === undefined ? existing.supplierId : input.supplierId || null,
    location: input.location ?? existing.location,
    batchNumber: input.batchNumber ?? existing.batchNumber,
    updatedBy: actor.userId,
  });
  if (input.manufacturingDate !== undefined) existing.manufacturingDate = input.manufacturingDate ? new Date(input.manufacturingDate) : null;
  try {
    await existing.save();
  } catch (error) {
    if ((error as { code?: number }).code === 11000) throw new Error("A product with this SKU or barcode already exists");
    throw error;
  }
  await invalidateOrg(orgId(actor), ["products", "dashboard", "reports"]);
  await writeAudit({
    organizationId: orgId(actor),
    userId: actor.userId,
    userEmail: actor.email,
    action: "product.updated",
    entity: "product",
    entityId: id,
    changes: { previous, next: { sku: existing.sku, name: existing.name, purchasePrice: existing.purchasePrice, sellingPrice: existing.sellingPrice } },
    ip: actor.ip,
  });
  await publishEvent(orgId(actor), "product.updated", { productId: id, sku: existing.sku });
  return existing;
}

export async function deleteProduct(actor: Actor, id: string, confirm = false) {
  const product = await Product.findOne({ _id: id, organizationId: orgId(actor), deletedAt: null });
  if (!product) throw new Error("Product not found");
  if (product.availableQuantity > 0 && !confirm) {
    throw new Error("This product still has stock. Confirm deletion to archive it.");
  }
  product.deletedAt = new Date();
  await product.save();
  await invalidateOrg(orgId(actor), ["products", "dashboard", "categories", "reports"]);
  await writeAudit({
    organizationId: orgId(actor),
    userId: actor.userId,
    userEmail: actor.email,
    action: "product.deleted",
    entity: "product",
    entityId: id,
    changes: { sku: product.sku },
    ip: actor.ip,
  });
  await publishEvent(orgId(actor), "product.deleted", { productId: id, sku: product.sku });
}

export async function getProduct(actor: Actor, id: string) {
  const product = await Product.findOne({ _id: id, organizationId: orgId(actor), deletedAt: null }).lean();
  if (!product) throw new Error("Product not found");
  return product;
}
