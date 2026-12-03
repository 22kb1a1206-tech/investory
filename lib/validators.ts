import { z } from "zod";
import { ROLES } from "@/lib/rbac";

const objectId = z.string().regex(/^[a-f\d]{24}$/i, "Invalid id");
const money = z.coerce.number().min(0);
const qty = z.coerce.number().positive();

export const signupSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().max(160),
  password: z.string().min(8).max(128),
  organizationName: z.string().trim().min(2).max(120),
});

export const forgotSchema = z.object({
  email: z.string().trim().email(),
});

export const resetSchema = z.object({
  token: z.string().min(20),
  password: z.string().min(8).max(128),
});

export const verifySchema = z.object({
  token: z.string().min(20),
});

export const categorySchema = z.object({
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().max(500).optional().default(""),
  imageUrl: z.string().trim().max(500).optional().default(""),
});

export const supplierSchema = z.object({
  name: z.string().trim().min(2).max(120),
  company: z.string().trim().max(160).optional().default(""),
  email: z.string().trim().email().optional().or(z.literal("")).default(""),
  phone: z.string().trim().max(40).optional().default(""),
  address: z.string().trim().max(300).optional().default(""),
  gstNumber: z.string().trim().max(40).optional().default(""),
  contactPerson: z.string().trim().max(120).optional().default(""),
});

export const productSchema = z.object({
  sku: z.string().trim().min(1).max(64),
  name: z.string().trim().min(2).max(160),
  description: z.string().trim().max(2000).optional().default(""),
  imageUrl: z.string().trim().max(500).optional().default(""),
  categoryId: objectId.optional().or(z.literal("")).transform((value) => value || undefined),
  brand: z.string().trim().max(80).optional().default(""),
  barcode: z.string().trim().max(64).optional().default(""),
  purchasePrice: money,
  sellingPrice: money,
  minStock: z.coerce.number().min(0).default(0),
  maxStock: z.coerce.number().min(0).default(0),
  unit: z.string().trim().min(1).max(32).default("pcs"),
  supplierId: objectId.optional().or(z.literal("")).transform((value) => value || undefined),
  manufacturingDate: z.string().optional().or(z.literal("")),
  expiryDate: z.string().optional().or(z.literal("")),
  batchNumber: z.string().trim().max(64).optional().default(""),
  location: z.string().trim().max(120).optional().default("Main"),
  openingQuantity: z.coerce.number().min(0).optional().default(0),
});

export const stockSchema = z.object({
  type: z.enum([
    "stock_in",
    "stock_out",
    "adjustment",
    "transfer",
    "return",
    "damaged",
    "reserve",
    "release",
  ]),
  productId: objectId,
  quantity: qty,
  batchId: objectId.optional(),
  batchNumber: z.string().trim().max(64).optional(),
  expiryDate: z.string().optional().or(z.literal("")),
  manufacturingDate: z.string().optional().or(z.literal("")),
  location: z.string().trim().max(120).optional(),
  toLocation: z.string().trim().max(120).optional(),
  direction: z.enum(["increase", "decrease", "set"]).optional(),
  reason: z.string().trim().min(2).max(300),
  unitCost: money.optional(),
  allowExpired: z.boolean().optional().default(false),
  idempotencyKey: z.string().trim().min(8).max(120).optional(),
});

export const purchaseSchema = z.object({
  supplierId: objectId,
  expectedDate: z.string().optional().or(z.literal("")),
  notes: z.string().trim().max(500).optional().default(""),
  items: z
    .array(
      z.object({
        productId: objectId,
        quantity: qty,
        purchasePrice: money,
      }),
    )
    .min(1),
});

export const receiveSchema = z.object({
  items: z
    .array(
      z.object({
        productId: objectId,
        quantity: qty,
        batchNumber: z.string().trim().min(1).max(64),
        expiryDate: z.string().optional().or(z.literal("")),
        location: z.string().trim().max(120).optional(),
      }),
    )
    .min(1),
  idempotencyKey: z.string().trim().min(8).max(120).optional(),
});

export const saleSchema = z.object({
  customerName: z.string().trim().max(160).optional().default(""),
  notes: z.string().trim().max(500).optional().default(""),
  allowExpired: z.boolean().optional().default(false),
  idempotencyKey: z.string().trim().min(8).max(120).optional(),
  items: z
    .array(
      z.object({
        productId: objectId,
        quantity: qty,
        batchId: objectId.optional(),
        sellingPrice: money.optional(),
      }),
    )
    .min(1),
});

export const webhookSchema = z.object({
  url: z.string().url().max(400),
  description: z.string().trim().max(200).optional().default(""),
  events: z.array(z.string()).min(1),
  enabled: z.boolean().optional().default(true),
});

export const memberSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email(),
  password: z.string().min(8).max(128).optional(),
  role: z.enum(ROLES),
});

export const roleChangeSchema = z.object({
  role: z.enum(ROLES),
});

export const profileSchema = z.object({
  name: z.string().trim().min(2).max(80),
});

export const passwordChangeSchema = z.object({
  currentPassword: z.string().min(8).max(128),
  newPassword: z.string().min(8).max(128),
});

export const organizationSchema = z.object({
  name: z.string().trim().min(2).max(120),
  timezone: z.string().trim().min(1).max(80),
  currency: z.string().trim().length(3),
  allowNegativeStock: z.boolean(),
  expiredStockPolicy: z.enum(["block", "admin_override"]),
});

export const preferenceSchema = z.object({
  emailLowStock: z.boolean(),
  emailOutOfStock: z.boolean(),
  emailExpiring: z.boolean(),
  emailExpired: z.boolean(),
  emailPurchase: z.boolean(),
  emailStockReceived: z.boolean(),
  inApp: z.boolean(),
});

export const listQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  q: z.string().trim().max(120).optional().default(""),
  sort: z.string().trim().max(40).optional().default("createdAt"),
  dir: z.enum(["asc", "desc"]).optional().default("desc"),
});
