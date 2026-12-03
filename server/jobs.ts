import { calendarDay, expiryStatus } from "@/lib/expiry";
import { Batch, Organization, Product } from "@/server/models";
import { notifyOrg } from "@/server/notifications";
import { deliverPending, publishEvent } from "@/server/webhooks";

export async function runExpiryScan(now = new Date()) {
  const organizations = await Organization.find().lean();
  let alerts = 0;
  for (const organization of organizations) {
    const batches = await Batch.find({
      organizationId: organization._id,
      quantity: { $gt: 0 },
      expiryDate: { $ne: null },
    }).lean();
    const products = await Product.find({ organizationId: organization._id, deletedAt: null }).lean();
    const names = new Map(products.map((product) => [String(product._id), product.name]));
    const day = calendarDay(now, organization.timezone || "UTC");
    for (const batch of batches) {
      const status = expiryStatus(batch.expiryDate, now, organization.timezone || "UTC");
      if (status !== "expired" && status !== "critical" && status !== "soon") continue;
      const event = status === "expired" ? "product.expired" : "product.expiring";
      const name = names.get(String(batch.productId)) ?? "Product";
      await notifyOrg({
        organizationId: String(organization._id),
        type: event,
        title: status === "expired" ? `${name} has expired` : `${name} is expiring`,
        body: `Batch ${batch.batchNumber} (${batch.quantity} on hand) is ${status}.`,
        href: "/expiry",
        dedupeKey: `${event}:${batch._id}:${day}`,
        emailFlag: status === "expired" ? "emailExpired" : "emailExpiring",
      });
      await publishEvent(String(organization._id), event, {
        productId: String(batch.productId),
        batchId: String(batch._id),
        batchNumber: batch.batchNumber,
        status,
      });
      alerts += 1;
    }
  }
  return { alerts };
}

export async function runMaintenance() {
  const expiry = await runExpiryScan();
  const webhooks = await deliverPending();
  return { expiry, webhooks };
}
