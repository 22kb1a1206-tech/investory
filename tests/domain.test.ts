import { describe, expect, it } from "vitest";
import { hasPermission } from "@/lib/rbac";
import { allocateFefo, daysUntilExpiry, expiryStatus, expiryWindowMatch } from "@/lib/expiry";
import { sha256, signWebhook, verifyWebhookSignature, webhookTimestampFresh } from "@/lib/crypto";

describe("permissions", () => {
  it("lets viewers read and blocks them from writing", () => {
    expect(hasPermission("viewer", "products:read")).toBe(true);
    expect(hasPermission("viewer", "products:write")).toBe(false);
    expect(hasPermission("staff", "stock:operate")).toBe(true);
    expect(hasPermission("staff", "stock:adjust")).toBe(false);
    expect(hasPermission("manager", "stock:adjust")).toBe(true);
    expect(hasPermission("admin", "users:write")).toBe(true);
    expect(hasPermission("admin", "roles:assign_admin")).toBe(false);
    expect(hasPermission("viewer", "webhooks:manage", "super_admin")).toBe(true);
  });
});

describe("expiry", () => {
  const now = new Date("2026-06-15T18:00:00Z");

  it("uses the organization calendar day", () => {
    const expiry = new Date("2026-06-15T02:00:00Z");
    expect(daysUntilExpiry(expiry, now, "UTC")).toBe(0);
    expect(expiryStatus(expiry, now, "UTC")).toBe("critical");
    expect(expiryStatus(new Date("2026-06-10T00:00:00Z"), now, "UTC")).toBe("expired");
    expect(expiryStatus(new Date("2026-08-01T00:00:00Z"), now, "UTC")).toBe("safe");
    expect(expiryStatus(null, now, "UTC")).toBe("none");
    expect(expiryWindowMatch(new Date("2026-06-20T00:00:00Z"), "7", now, "UTC")).toBe(true);
    expect(expiryWindowMatch(null, "none", now, "UTC")).toBe(true);
  });

  it("allocates the earliest non-expired batch first", () => {
    const allocations = allocateFefo(
      [
        { id: "later", quantity: 5, reservedQuantity: 0, expiryDate: new Date("2026-07-01T00:00:00Z") },
        { id: "sooner", quantity: 4, reservedQuantity: 1, expiryDate: new Date("2026-06-18T00:00:00Z") },
        { id: "expired", quantity: 9, reservedQuantity: 0, expiryDate: new Date("2026-06-01T00:00:00Z") },
      ],
      5,
      { timeZone: "UTC", now },
    );
    expect(allocations).toEqual([
      { id: "sooner", take: 3 },
      { id: "later", take: 2 },
    ]);
  });

  it("refuses expired stock unless override is explicit", () => {
    expect(() =>
      allocateFefo([{ id: "expired", quantity: 5, reservedQuantity: 0, expiryDate: new Date("2026-06-01T00:00:00Z") }], 1, { timeZone: "UTC", now }),
    ).toThrow(/Insufficient/);
    const override = allocateFefo(
      [{ id: "expired", quantity: 5, reservedQuantity: 0, expiryDate: new Date("2026-06-01T00:00:00Z") }],
      2,
      { timeZone: "UTC", now, allowExpired: true },
    );
    expect(override).toEqual([{ id: "expired", take: 2 }]);
  });
});

describe("webhook signatures", () => {
  it("accepts a fresh HMAC and rejects tampering", () => {
    const body = JSON.stringify({ id: "evt_1" });
    const timestamp = Date.now().toString();
    const signature = signWebhook("secret", timestamp, body);
    expect(verifyWebhookSignature("secret", timestamp, body, signature)).toBe(true);
    expect(verifyWebhookSignature("secret", timestamp, body, sha256("nope"))).toBe(false);
    expect(webhookTimestampFresh(timestamp)).toBe(true);
    expect(webhookTimestampFresh(String(Date.now() - 10 * 60 * 1000))).toBe(false);
  });
});
