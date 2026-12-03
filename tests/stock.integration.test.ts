import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

process.env.AUTH_SECRET = "test-secret-test-secret-test-secret";

let memory: MongoMemoryServer;

beforeAll(async () => {
  memory = await MongoMemoryServer.create();
  process.env.MONGODB_URI = memory.getUri();
});

afterAll(async () => {
  await mongoose.disconnect();
  await memory.stop();
});

describe("stock ledger", () => {
  it("keeps quantities correct when two deductions race", async () => {
    const { Organization, Product } = await import("@/server/models");
    const { applyStock } = await import("@/server/stock");
    const { dbConnect } = await import("@/server/db");
    await dbConnect();
    const organization = await Organization.create({ name: "Test Org", slug: `test-${Date.now()}`, timezone: "UTC" });
    const actor = {
      userId: new mongoose.Types.ObjectId().toString(),
      email: "manager@example.com",
      organizationId: String(organization._id),
      role: "manager",
    };
    const product = await Product.create({
      organizationId: organization._id,
      sku: "RACE-1",
      name: "Race item",
      purchasePrice: 2,
      sellingPrice: 4,
      minStock: 1,
    });
    const soon = new Date(Date.now() + 3 * 86_400_000).toISOString();
    const later = new Date(Date.now() + 40 * 86_400_000).toISOString();
    await applyStock(actor, {
      type: "stock_in",
      productId: String(product._id),
      quantity: 5,
      batchNumber: "SOON",
      expiryDate: soon,
      reason: "Receipt",
    });
    await applyStock(actor, {
      type: "stock_in",
      productId: String(product._id),
      quantity: 5,
      batchNumber: "LATER",
      expiryDate: later,
      reason: "Receipt",
    });
    const results = await Promise.allSettled([
      applyStock(actor, { type: "stock_out", productId: String(product._id), quantity: 8, reason: "Issue A" }),
      applyStock(actor, { type: "stock_out", productId: String(product._id), quantity: 8, reason: "Issue B" }),
    ]);
    const updated = await Product.findById(product._id);
    expect(updated?.availableQuantity).toBeGreaterThanOrEqual(0);
    expect(updated?.availableQuantity).toBeLessThanOrEqual(10);
    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
    expect(updated?.availableQuantity).toBe(2);
  });
});
