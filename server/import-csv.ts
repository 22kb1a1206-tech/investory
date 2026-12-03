import { parse } from "csv-parse/sync";
import type { Actor } from "@/server/actor";
import { createProduct } from "@/server/catalog";
import { Category, Supplier } from "@/server/models";

export async function importProductCsv(actor: Actor, csv: string) {
  const rows = parse(csv, { columns: true, skip_empty_lines: true, trim: true }) as Record<string, string>[];
  const results: { sku: string; ok: boolean; error?: string }[] = [];
  for (const row of rows) {
    try {
      let categoryId: string | undefined;
      if (row.category) {
        let category = await Category.findOne({ organizationId: actor.organizationId, name: row.category, deletedAt: null });
        if (!category) category = await Category.create({ organizationId: actor.organizationId, name: row.category });
        categoryId = String(category._id);
      }
      let supplierId: string | undefined;
      if (row.supplier) {
        let supplier = await Supplier.findOne({ organizationId: actor.organizationId, name: row.supplier, deletedAt: null });
        if (!supplier) supplier = await Supplier.create({ organizationId: actor.organizationId, name: row.supplier });
        supplierId = String(supplier._id);
      }
      await createProduct(actor, {
        sku: row.sku,
        name: row.name,
        description: row.description,
        brand: row.brand,
        barcode: row.barcode,
        purchasePrice: Number(row.purchasePrice || 0),
        sellingPrice: Number(row.sellingPrice || 0),
        minStock: Number(row.minStock || 0),
        maxStock: Number(row.maxStock || 0),
        unit: row.unit || "pcs",
        openingQuantity: Number(row.quantity || 0),
        expiryDate: row.expiryDate,
        batchNumber: row.batchNumber,
        location: row.location,
        categoryId,
        supplierId,
      });
      results.push({ sku: row.sku, ok: true });
    } catch (error) {
      results.push({ sku: row.sku ?? "", ok: false, error: error instanceof Error ? error.message : "Import failed" });
    }
  }
  return { imported: results.filter((row) => row.ok).length, failed: results.filter((row) => !row.ok).length, results };
}
