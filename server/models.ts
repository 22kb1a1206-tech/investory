import mongoose, { Schema, type Model } from "mongoose";

function looseSchema(definition: object, options?: object) {
  return new Schema(definition as never, options as never);
}

const oid = { type: Schema.Types.ObjectId, required: true, index: true };

const UserSchema = looseSchema(
  {
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    emailVerified: { type: Date, default: null },
    platformRole: { type: String, default: null },
    activeOrganizationId: { type: Schema.Types.ObjectId, default: null },
    failedLoginAttempts: { type: Number, default: 0 },
    lockedUntil: { type: Date, default: null },
  },
  { timestamps: true },
);

const OrganizationSchema = looseSchema(
  {
    name: { type: String, required: true },
    slug: { type: String, required: true, unique: true },
    timezone: { type: String, default: "UTC" },
    currency: { type: String, default: "USD" },
    allowNegativeStock: { type: Boolean, default: false },
    expiredStockPolicy: { type: String, enum: ["block", "admin_override"], default: "block" },
  },
  { timestamps: true },
);

const MembershipSchema = looseSchema(
  {
    userId: oid,
    organizationId: oid,
    role: {
      type: String,
      enum: ["super_admin", "admin", "manager", "staff", "viewer"],
      required: true,
    },
    status: { type: String, enum: ["active", "disabled"], default: "active" },
  },
  { timestamps: true },
);
MembershipSchema.index({ userId: 1, organizationId: 1 }, { unique: true });

const TokenSchema = looseSchema(
  {
    userId: oid,
    type: { type: String, enum: ["verify", "reset"], required: true },
    tokenHash: { type: String, required: true, unique: true },
    expiresAt: { type: Date, required: true },
    usedAt: { type: Date, default: null },
  },
  { timestamps: true },
);
TokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const CategorySchema = looseSchema(
  {
    organizationId: oid,
    name: { type: String, required: true },
    description: { type: String, default: "" },
    imageUrl: { type: String, default: "" },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true },
);
CategorySchema.index({ organizationId: 1, name: 1 }, { unique: true });

const SupplierSchema = looseSchema(
  {
    organizationId: oid,
    name: { type: String, required: true },
    company: { type: String, default: "" },
    email: { type: String, default: "" },
    phone: { type: String, default: "" },
    address: { type: String, default: "" },
    gstNumber: { type: String, default: "" },
    contactPerson: { type: String, default: "" },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true },
);
SupplierSchema.index({ organizationId: 1, name: 1 });

const ProductSchema = looseSchema(
  {
    organizationId: oid,
    sku: { type: String, required: true },
    name: { type: String, required: true },
    description: { type: String, default: "" },
    imageUrl: { type: String, default: "" },
    categoryId: { type: Schema.Types.ObjectId, default: null },
    brand: { type: String, default: "" },
    barcode: { type: String, default: undefined },
    purchasePrice: { type: Number, required: true, min: 0 },
    sellingPrice: { type: Number, required: true, min: 0 },
    availableQuantity: { type: Number, default: 0 },
    reservedQuantity: { type: Number, default: 0 },
    minStock: { type: Number, default: 0 },
    maxStock: { type: Number, default: 0 },
    unit: { type: String, default: "pcs" },
    supplierId: { type: Schema.Types.ObjectId, default: null },
    manufacturingDate: { type: Date, default: null },
    expiryDate: { type: Date, default: null },
    batchNumber: { type: String, default: "" },
    location: { type: String, default: "Main" },
    deletedAt: { type: Date, default: null },
    createdBy: { type: Schema.Types.ObjectId, default: null },
    updatedBy: { type: Schema.Types.ObjectId, default: null },
  },
  { timestamps: true },
);
ProductSchema.index({ organizationId: 1, sku: 1 }, { unique: true });
ProductSchema.index(
  { organizationId: 1, barcode: 1 },
  { unique: true, partialFilterExpression: { barcode: { $type: "string" } } },
);
ProductSchema.index({ organizationId: 1, name: 1 });
ProductSchema.index({ organizationId: 1, deletedAt: 1, availableQuantity: 1 });
ProductSchema.index({ organizationId: 1, categoryId: 1 });

const BatchSchema = looseSchema(
  {
    organizationId: oid,
    productId: oid,
    batchNumber: { type: String, required: true },
    quantity: { type: Number, required: true },
    reservedQuantity: { type: Number, default: 0, min: 0 },
    purchasePrice: { type: Number, default: 0 },
    expiryDate: { type: Date, default: null },
    manufacturingDate: { type: Date, default: null },
    location: { type: String, default: "Main" },
    supplierId: { type: Schema.Types.ObjectId, default: null },
    status: { type: String, enum: ["active", "exhausted"], default: "active" },
  },
  { timestamps: true },
);
BatchSchema.index({ organizationId: 1, productId: 1, expiryDate: 1 });
BatchSchema.index({ organizationId: 1, expiryDate: 1 });
BatchSchema.index({ organizationId: 1, location: 1 });

const TransactionSchema = looseSchema(
  {
    organizationId: oid,
    productId: oid,
    batchId: { type: Schema.Types.ObjectId, default: null },
    type: { type: String, required: true },
    quantity: { type: Number, required: true },
    beforeQuantity: { type: Number, required: true },
    afterQuantity: { type: Number, required: true },
    reason: { type: String, default: "" },
    location: { type: String, default: "" },
    toLocation: { type: String, default: "" },
    referenceType: { type: String, default: "" },
    referenceId: { type: Schema.Types.ObjectId, default: null },
    actorId: oid,
    idempotencyKey: { type: String, default: undefined },
    allowExpired: { type: Boolean, default: false },
  },
  { timestamps: true },
);
TransactionSchema.index({ organizationId: 1, createdAt: -1 });
TransactionSchema.index({ organizationId: 1, productId: 1, createdAt: -1 });
TransactionSchema.index(
  { organizationId: 1, idempotencyKey: 1 },
  { unique: true, partialFilterExpression: { idempotencyKey: { $type: "string" } } },
);

const PurchaseSchema = looseSchema(
  {
    organizationId: oid,
    number: { type: String, required: true },
    supplierId: oid,
    status: {
      type: String,
      enum: ["draft", "ordered", "partial", "received", "cancelled"],
      default: "ordered",
    },
    items: [
      {
        productId: { type: Schema.Types.ObjectId, required: true },
        sku: String,
        name: String,
        quantity: Number,
        receivedQuantity: { type: Number, default: 0 },
        purchasePrice: Number,
      },
    ],
    notes: { type: String, default: "" },
    expectedDate: { type: Date, default: null },
    createdBy: oid,
  },
  { timestamps: true },
);
PurchaseSchema.index({ organizationId: 1, number: 1 }, { unique: true });
PurchaseSchema.index({ organizationId: 1, supplierId: 1, createdAt: -1 });

const SaleSchema = looseSchema(
  {
    organizationId: oid,
    number: { type: String, required: true },
    customerName: { type: String, default: "" },
    status: { type: String, enum: ["issued", "cancelled"], default: "issued" },
    items: [
      {
        productId: { type: Schema.Types.ObjectId, required: true },
        batchId: { type: Schema.Types.ObjectId, default: null },
        sku: String,
        name: String,
        quantity: Number,
        sellingPrice: Number,
      },
    ],
    total: { type: Number, default: 0 },
    notes: { type: String, default: "" },
    createdBy: oid,
  },
  { timestamps: true },
);
SaleSchema.index({ organizationId: 1, number: 1 }, { unique: true });
SaleSchema.index({ organizationId: 1, createdAt: -1 });

const NotificationSchema = looseSchema(
  {
    organizationId: oid,
    userId: oid,
    type: { type: String, required: true },
    title: { type: String, required: true },
    body: { type: String, default: "" },
    href: { type: String, default: "" },
    readAt: { type: Date, default: null },
    dedupeKey: { type: String, default: undefined },
  },
  { timestamps: true },
);
NotificationSchema.index({ organizationId: 1, userId: 1, createdAt: -1 });
NotificationSchema.index(
  { userId: 1, dedupeKey: 1 },
  { unique: true, partialFilterExpression: { dedupeKey: { $type: "string" } } },
);

const PreferenceSchema = looseSchema(
  {
    organizationId: oid,
    userId: oid,
    emailLowStock: { type: Boolean, default: true },
    emailOutOfStock: { type: Boolean, default: true },
    emailExpiring: { type: Boolean, default: true },
    emailExpired: { type: Boolean, default: true },
    emailPurchase: { type: Boolean, default: true },
    emailStockReceived: { type: Boolean, default: true },
    inApp: { type: Boolean, default: true },
  },
  { timestamps: true },
);
PreferenceSchema.index({ organizationId: 1, userId: 1 }, { unique: true });

const WebhookEndpointSchema = looseSchema(
  {
    organizationId: oid,
    url: { type: String, required: true },
    description: { type: String, default: "" },
    events: [{ type: String }],
    secretEncrypted: { type: String, required: true },
    secretHint: { type: String, required: true },
    enabled: { type: Boolean, default: true },
    createdBy: oid,
  },
  { timestamps: true },
);
WebhookEndpointSchema.index({ organizationId: 1, enabled: 1 });

const WebhookDeliverySchema = looseSchema(
  {
    organizationId: oid,
    endpointId: oid,
    eventId: { type: String, required: true },
    event: { type: String, required: true },
    payload: { type: Schema.Types.Mixed, required: true },
    status: { type: String, enum: ["pending", "success", "failed"], default: "pending" },
    attempts: { type: Number, default: 0 },
    nextAttemptAt: { type: Date, default: () => new Date() },
    lastError: { type: String, default: "" },
    responseStatus: { type: Number, default: null },
  },
  { timestamps: true },
);
WebhookDeliverySchema.index({ endpointId: 1, eventId: 1 }, { unique: true });
WebhookDeliverySchema.index({ status: 1, nextAttemptAt: 1 });

const AuditSchema = looseSchema(
  {
    organizationId: { type: Schema.Types.ObjectId, default: null, index: true },
    userId: { type: Schema.Types.ObjectId, default: null },
    userEmail: { type: String, default: "" },
    action: { type: String, required: true },
    entity: { type: String, required: true },
    entityId: { type: String, default: "" },
    changes: { type: Schema.Types.Mixed, default: null },
    ip: { type: String, default: "" },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);
AuditSchema.index({ organizationId: 1, createdAt: -1 });
for (const hook of ["updateOne", "updateMany", "findOneAndUpdate", "deleteOne", "deleteMany", "findOneAndDelete"] as const) {
  AuditSchema.pre(hook, function rejectAuditMutation() {
    throw new Error("Audit logs are append-only");
  });
}

function model(name: string, schema: Schema): Model<any> {
  return (mongoose.models[name] as Model<any>) || mongoose.model(name, schema);
}

export const User = model("User", UserSchema);
export const Organization = model("Organization", OrganizationSchema);
export const Membership = model("Membership", MembershipSchema);
export const VerificationToken = model("VerificationToken", TokenSchema);
export const Category = model("Category", CategorySchema);
export const Supplier = model("Supplier", SupplierSchema);
export const Product = model("Product", ProductSchema);
export const Batch = model("Batch", BatchSchema);
export const InventoryTransaction = model("InventoryTransaction", TransactionSchema);
export const PurchaseOrder = model("PurchaseOrder", PurchaseSchema);
export const SaleOrder = model("SaleOrder", SaleSchema);
export const Notification = model("Notification", NotificationSchema);
export const NotificationPreference = model("NotificationPreference", PreferenceSchema);
export const WebhookEndpoint = model("WebhookEndpoint", WebhookEndpointSchema);
export const WebhookDelivery = model("WebhookDelivery", WebhookDeliverySchema);
export const AuditLog = model("AuditLog", AuditSchema);
