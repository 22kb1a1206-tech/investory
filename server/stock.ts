import mongoose, { type ClientSession } from "mongoose";
import { hasPermission } from "@/lib/rbac";
import { allocateFefo, expiryStatus, type FefoBatch } from "@/lib/expiry";
import type { Actor } from "@/server/actor";
import { writeAudit } from "@/server/audit";
import { Batch, InventoryTransaction, Organization, Product } from "@/server/models";
import { publishEvent } from "@/server/webhooks";
import { notifyOrg } from "@/server/notifications";
import { claimIdempotency, getIdempotent, invalidateOrg, setIdempotent, cacheDel } from "@/server/redis";
import { stockEventName } from "@/lib/events";

export type StockInput = {
  type: "stock_in" | "stock_out" | "adjustment" | "transfer" | "return" | "damaged" | "reserve" | "release";
  productId: string;
  quantity: number;
  batchId?: string;
  batchNumber?: string;
  expiryDate?: string;
  manufacturingDate?: string;
  location?: string;
  toLocation?: string;
  reason: string;
  unitCost?: number;
  allowExpired?: boolean;
  direction?: "increase" | "decrease" | "set";
  idempotencyKey?: string;
  referenceType?: string;
  referenceId?: string;
};

const MANAGER_OPS = new Set(["adjustment", "transfer", "damaged", "reserve", "release"]);

function parseDate(value?: string) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) throw new Error("Invalid date");
  return date;
}

function transactionsUnsupported(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  return message.includes("replica set") || message.includes("Transaction numbers are only allowed");
}

async function withMongoTransaction<T>(work: (session: ClientSession | null) => Promise<T>) {
  const session = await mongoose.startSession();
  try {
    try {
      session.startTransaction();
      const result = await work(session);
      await session.commitTransaction();
      return result;
    } catch (error) {
      if (session.inTransaction()) await session.abortTransaction();
      if (!transactionsUnsupported(error)) throw error;
      return work(null);
    }
  } finally {
    await session.endSession();
  }
}

function attach<T>(query: mongoose.Query<T, unknown>, session: ClientSession | null) {
  return session ? query.session(session) : query;
}

export async function applyStock(actor: Actor, input: StockInput) {
  if (MANAGER_OPS.has(input.type) && !hasPermission(actor.role, "stock:adjust", actor.platformRole)) {
    throw new Error("Forbidden");
  }
  if (!MANAGER_OPS.has(input.type) && !hasPermission(actor.role, "stock:operate", actor.platformRole)) {
    throw new Error("Forbidden");
  }

  const replay = await getIdempotent<Record<string, unknown>>(actor.organizationId, input.idempotencyKey);
  if (replay) return { ...replay, replayed: true };
  if (input.idempotencyKey) {
    const claimed = await claimIdempotency(actor.organizationId, input.idempotencyKey);
    if (!claimed) {
      const again = await getIdempotent<Record<string, unknown>>(actor.organizationId, input.idempotencyKey);
      if (again) return { ...again, replayed: true };
      throw new Error("Duplicate request is already in progress");
    }
  }

  try {
    const result = await withMongoTransaction((session) => applyInside(actor, input, session));
    await setIdempotent(actor.organizationId, input.idempotencyKey, result);
    await invalidateOrg(actor.organizationId, ["dashboard", "products", "reports", "categories"]);
    await writeAudit({
      organizationId: actor.organizationId,
      userId: actor.userId,
      userEmail: actor.email,
      action: input.type,
      entity: "inventory",
      entityId: input.productId,
      changes: { quantity: input.quantity, reason: input.reason, allowExpired: input.allowExpired ?? false },
      ip: actor.ip,
    });
    await publishEvent(actor.organizationId, stockEventName(input.type), {
      productId: input.productId,
      quantity: input.quantity,
      type: input.type,
    });
    if (result.availableQuantity <= result.minStock) {
      const event = result.availableQuantity <= 0 ? "stock.out_of_stock" : "stock.low";
      const title = result.availableQuantity <= 0 ? "Out of stock" : "Low stock";
      await notifyOrg({
        organizationId: actor.organizationId,
        type: event,
        title,
        body: `${result.productName} has ${result.availableQuantity} ${result.unit} on hand.`,
        href: `/inventory/products/${input.productId}`,
        dedupeKey: `${event}:${input.productId}:${new Date().toISOString().slice(0, 10)}`,
        emailFlag: result.availableQuantity <= 0 ? "emailOutOfStock" : "emailLowStock",
      });
      await publishEvent(actor.organizationId, event, { productId: input.productId, availableQuantity: result.availableQuantity });
    }
    return result;
  } catch (error) {
    if (input.idempotencyKey) await cacheDel(`idemlock:${actor.organizationId}:${input.idempotencyKey}`);
    throw error;
  }
}

async function applyInside(actor: Actor, input: StockInput, session: ClientSession | null) {
  const org: any = await attach(Organization.findById(actor.organizationId), session);
  if (!org) throw new Error("Organization not found");
  const product: any = await attach(
    Product.findOne({ _id: input.productId, organizationId: actor.organizationId, deletedAt: null }),
    session,
  );
  if (!product) throw new Error("Product not found");

  const allowExpired = await resolveExpiredOverride(actor, org.expiredStockPolicy, input.allowExpired);
  const location = input.location || product.location || "Main";

  if (input.type === "stock_in" || input.type === "return") {
    await createBatch(actor, product, input, location, session);
  } else if (input.type === "transfer") {
    if (!input.toLocation) throw new Error("A destination location is required");
    await moveStock(actor, product, input, org, allowExpired, session);
  } else if (input.type === "reserve" || input.type === "release") {
    await changeReservation(actor, product, input, org.timezone, allowExpired, session);
  } else if (input.type === "adjustment" && input.direction !== "increase") {
    await adjustStock(actor, product, input, org, allowExpired, session);
  } else if (input.type === "adjustment") {
    await createBatch(actor, product, input, location, session);
  } else {
    await removeStock(actor, product, input, org, allowExpired, session);
  }

  const totals = await recompute(product, actor.organizationId, session);
  return {
    productId: String(product._id),
    productName: product.name,
    unit: product.unit,
    minStock: product.minStock,
    availableQuantity: totals.available,
    reservedQuantity: totals.reserved,
    type: input.type,
  };
}

async function resolveExpiredOverride(actor: Actor, policy: string, requested?: boolean) {
  if (!requested) return false;
  if (policy !== "admin_override") {
    throw new Error("Expired stock cannot be issued. An admin must enable the override policy first.");
  }
  if (!hasPermission(actor.role, "stock:override_expired", actor.platformRole)) {
    throw new Error("Forbidden");
  }
  return true;
}

async function createBatch(
  actor: Actor,
  product: mongoose.Document & { _id: mongoose.Types.ObjectId; purchasePrice: number; supplierId?: mongoose.Types.ObjectId | null },
  input: StockInput,
  location: string,
  session: ClientSession | null,
) {
  const before = product.get("availableQuantity") as number;
  const docs = await Batch.create(
    [
      {
        organizationId: actor.organizationId,
        productId: product._id,
        batchNumber: input.batchNumber || `B-${Date.now()}`,
        quantity: input.quantity,
        purchasePrice: input.unitCost ?? product.purchasePrice,
        expiryDate: parseDate(input.expiryDate),
        manufacturingDate: parseDate(input.manufacturingDate),
        location,
        supplierId: product.supplierId ?? null,
      },
    ],
    session ? { session } : undefined,
  );
    await record(actor, input, String(docs[0]._id), before, before + input.quantity, location, session, input.quantity);
}

async function removeStock(
  actor: Actor,
  product: { _id: mongoose.Types.ObjectId; availableQuantity: number },
  input: StockInput,
  org: { timezone: string; allowNegativeStock: boolean },
  allowExpired: boolean,
  session: ClientSession | null,
) {
  const batches: any[] = await attach(Batch.find({ organizationId: actor.organizationId, productId: product._id }), session);
  const selected = input.batchId ? batches.filter((batch) => String(batch._id) === input.batchId) : batches;
  if (input.batchId && selected.length === 0) throw new Error("Batch not found");
  assertBatchesUsable(selected, allowExpired, org.timezone);
  const allocations = allocateFefo(toFefo(selected), input.quantity, {
    timeZone: org.timezone,
    allowExpired,
    location: input.location,
  });
  const applied: { id: string; take: number; location: string }[] = [];
  let cursor = product.availableQuantity;
  try {
    for (const allocation of allocations) {
      const updated = await conditionalQuantityUpdate(actor.organizationId, allocation.id, -allocation.take, org.allowNegativeStock, session);
      applied.push({ id: allocation.id, take: allocation.take, location: updated.location });
    }
  } catch (error) {
    if (!session) {
      for (const allocation of applied) {
        await Batch.updateOne({ _id: allocation.id, organizationId: actor.organizationId }, { $inc: { quantity: allocation.take } });
      }
    }
    throw error;
  }
  for (const allocation of applied) {
    await record(actor, input, allocation.id, cursor, cursor - allocation.take, allocation.location, session, allocation.take, allowExpired);
    cursor -= allocation.take;
  }
}

async function adjustStock(
  actor: Actor,
  product: { _id: mongoose.Types.ObjectId; availableQuantity: number; location?: string },
  input: StockInput,
  org: { timezone: string; allowNegativeStock: boolean },
  allowExpired: boolean,
  session: ClientSession | null,
) {
  if (input.direction === "set") {
    if (!input.batchId) throw new Error("Choose a batch to set its quantity");
    const batch: any = await attach(
      Batch.findOne({ _id: input.batchId, organizationId: actor.organizationId, productId: product._id }),
      session,
    );
    if (!batch) throw new Error("Batch not found");
    if (!org.allowNegativeStock && input.quantity < batch.reservedQuantity) {
      throw new Error("Quantity cannot drop below reserved stock");
    }
    const delta = input.quantity - batch.quantity;
    if (delta < 0) {
      await conditionalQuantityUpdate(actor.organizationId, String(batch._id), delta, org.allowNegativeStock, session);
    } else if (delta > 0) {
      batch.quantity += delta;
      await batch.save(session ? { session } : undefined);
    }
    await record(actor, input, String(batch._id), product.availableQuantity, product.availableQuantity + delta, batch.location, session, Math.abs(delta), allowExpired);
    return;
  }
  await removeStock(actor, product, input, org, allowExpired, session);
}

async function moveStock(
  actor: Actor,
  product: { _id: mongoose.Types.ObjectId; availableQuantity: number; purchasePrice: number; supplierId?: mongoose.Types.ObjectId | null },
  input: StockInput,
  org: { timezone: string; allowNegativeStock: boolean },
  allowExpired: boolean,
  session: ClientSession | null,
) {
  const from = input.location;
  if (!from) throw new Error("A source location is required");
  const batches: any[] = await attach(
    Batch.find({ organizationId: actor.organizationId, productId: product._id, location: from }),
    session,
  );
  const selected = input.batchId ? batches.filter((batch) => String(batch._id) === input.batchId) : batches;
  assertBatchesUsable(selected, allowExpired, org.timezone);
  const allocations = allocateFefo(toFefo(selected), input.quantity, { timeZone: org.timezone, allowExpired });
  for (const allocation of allocations) {
    const source = await conditionalQuantityUpdate(actor.organizationId, allocation.id, -allocation.take, false, session);
    const destFilter = {
      organizationId: actor.organizationId,
      productId: product._id,
      batchNumber: source.batchNumber,
      location: input.toLocation,
      expiryDate: source.expiryDate ?? null,
    };
    const existing: any = await attach(Batch.findOne(destFilter), session);
    if (existing) {
      existing.quantity += allocation.take;
      await existing.save(session ? { session } : undefined);
    } else {
      await Batch.create(
        [
          {
            ...destFilter,
            quantity: allocation.take,
            purchasePrice: source.purchasePrice,
            manufacturingDate: source.manufacturingDate,
            supplierId: source.supplierId,
          },
        ],
        session ? { session } : undefined,
      );
    }
    await record(actor, input, allocation.id, product.availableQuantity, product.availableQuantity, source.location, session, allocation.take, allowExpired);
  }
}

async function changeReservation(
  actor: Actor,
  product: { _id: mongoose.Types.ObjectId; availableQuantity: number },
  input: StockInput,
  timeZone: string,
  allowExpired: boolean,
  session: ClientSession | null,
) {
  const batches: any[] = await attach(Batch.find({ organizationId: actor.organizationId, productId: product._id }), session);
  const selected = input.batchId ? batches.filter((batch) => String(batch._id) === input.batchId) : batches;
  if (input.type === "reserve") {
    assertBatchesUsable(selected, allowExpired, timeZone);
    const allocations = allocateFefo(toFefo(selected), input.quantity, { timeZone, allowExpired, location: input.location });
    for (const allocation of allocations) {
      const updated: any = await attach(
        Batch.findOneAndUpdate(
          {
            _id: allocation.id,
            organizationId: actor.organizationId,
            $expr: { $gte: [{ $subtract: ["$quantity", "$reservedQuantity"] }, allocation.take] },
          },
          { $inc: { reservedQuantity: allocation.take } },
          { new: true },
        ),
        session,
      );
      if (!updated) throw new Error("Insufficient sellable stock for this product");
      await record(actor, input, allocation.id, product.availableQuantity, product.availableQuantity, updated.location, session, allocation.take, allowExpired);
    }
    return;
  }
  let remaining = input.quantity;
  const ordered = selected.filter((batch) => (input.location ? batch.location === input.location : true));
  for (const batch of ordered) {
    if (remaining <= 0) break;
    const take = Math.min(batch.reservedQuantity, remaining);
    if (take <= 0) continue;
    const updated: any = await attach(
      Batch.findOneAndUpdate(
        { _id: batch._id, organizationId: actor.organizationId, reservedQuantity: { $gte: take } },
        { $inc: { reservedQuantity: -take } },
        { new: true },
      ),
      session,
    );
    if (!updated) throw new Error("Reserved quantity changed. Retry the release.");
    remaining -= take;
    await record(actor, input, String(batch._id), product.availableQuantity, product.availableQuantity, batch.location, session, take);
  }
  if (remaining > 0) throw new Error("Not enough reserved stock to release");
}

function assertBatchesUsable(
  batches: { expiryDate?: Date | null; quantity: number }[],
  allowExpired: boolean,
  timeZone: string,
) {
  if (allowExpired) return;
  const usable = batches.some((batch) => expiryStatus(batch.expiryDate, new Date(), timeZone) !== "expired" && batch.quantity > 0);
  const onlyExpired = batches.length > 0 && batches.every((batch) => batch.expiryDate && expiryStatus(batch.expiryDate, new Date(), timeZone) === "expired");
  if (!usable && onlyExpired) {
    throw new Error("Expired batches cannot be issued without an authorized override");
  }
}

function toFefo(batches: { _id: mongoose.Types.ObjectId; quantity: number; reservedQuantity?: number; expiryDate?: Date | null; location?: string }[]): FefoBatch[] {
  return batches.map((batch) => ({
    id: String(batch._id),
    quantity: batch.quantity,
    reservedQuantity: batch.reservedQuantity ?? 0,
    expiryDate: batch.expiryDate,
    location: batch.location,
  }));
}

async function conditionalQuantityUpdate(
  organizationId: string,
  batchId: string,
  delta: number,
  allowNegative: boolean,
  session: ClientSession | null,
) {
  const filter: Record<string, unknown> = { _id: batchId, organizationId };
  if (!allowNegative) {
    filter.$expr = { $gte: [{ $subtract: ["$quantity", "$reservedQuantity"] }, Math.abs(delta)] };
  }
  const updated: any = await attach(
    Batch.findOneAndUpdate(filter, { $inc: { quantity: delta } }, { new: true }),
    session,
  );
  if (!updated) throw new Error("Insufficient sellable stock for this product");
  updated.status = updated.quantity <= 0 ? "exhausted" : "active";
  await updated.save(session ? { session } : undefined);
  return updated;
}

async function recompute(
  product: mongoose.Document & { availableQuantity: number; reservedQuantity: number; expiryDate?: Date | null },
  organizationId: string,
  session: ClientSession | null,
) {
  const batches: any[] = await attach(Batch.find({ organizationId, productId: product._id }), session);
  const available = batches.reduce((sum, batch) => sum + batch.quantity, 0);
  const reserved = batches.reduce((sum, batch) => sum + batch.reservedQuantity, 0);
  const nearest = batches
    .filter((batch) => batch.quantity > 0 && batch.expiryDate)
    .sort((a, b) => a.expiryDate!.getTime() - b.expiryDate!.getTime())[0];
  product.availableQuantity = available;
  product.reservedQuantity = reserved;
  product.expiryDate = nearest?.expiryDate ?? null;
  await product.save(session ? { session } : undefined);
  return { available, reserved };
}

async function record(
  actor: Actor,
  input: StockInput,
  batchId: string,
  beforeQuantity: number,
  afterQuantity: number,
  location: string,
  session: ClientSession | null,
  moved: number,
  allowExpired = false,
) {
  await InventoryTransaction.create(
    [
      {
        organizationId: actor.organizationId,
        productId: input.productId,
        batchId,
        type: input.type,
        quantity: moved,
        beforeQuantity,
        afterQuantity,
        reason: input.reason,
        location,
        toLocation: input.toLocation ?? "",
        referenceType: input.referenceType ?? "",
        referenceId: input.referenceId || null,
        actorId: actor.userId,
        allowExpired,
        idempotencyKey: input.idempotencyKey ? `${input.idempotencyKey}:${batchId}` : undefined,
      },
    ],
    session ? { session } : undefined,
  );
}
