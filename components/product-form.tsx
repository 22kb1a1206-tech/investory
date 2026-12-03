"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button, Card, Input, Label, TextArea } from "@/components/ui";
import { api } from "@/lib/api";

type Option = { _id: string; name: string };

export function ProductForm({ productId }: { productId?: string }) {
  const router = useRouter();
  const [categories, setCategories] = useState<Option[]>([]);
  const [suppliers, setSuppliers] = useState<Option[]>([]);
  const [initial, setInitial] = useState<Record<string, string>>({});

  useEffect(() => {
    api<Option[]>("/api/categories").then(setCategories).catch(() => undefined);
    api<Option[]>("/api/suppliers").then(setSuppliers).catch(() => undefined);
    if (productId) {
      api<Record<string, string>>(`/api/products/${productId}`).then((product) => setInitial({
        sku: product.sku ?? "",
        name: product.name ?? "",
        description: product.description ?? "",
        brand: product.brand ?? "",
        barcode: product.barcode ?? "",
        purchasePrice: String(product.purchasePrice ?? ""),
        sellingPrice: String(product.sellingPrice ?? ""),
        minStock: String(product.minStock ?? 0),
        maxStock: String(product.maxStock ?? 0),
        unit: product.unit ?? "pcs",
        location: product.location ?? "Main",
        categoryId: product.categoryId ?? "",
        supplierId: product.supplierId ?? "",
      })).catch((error) => toast.error(error.message));
    }
  }, [productId]);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const body = Object.fromEntries(form.entries());
    try {
      if (productId) {
        await api(`/api/products/${productId}`, { method: "PATCH", body: JSON.stringify(body) });
        toast.success("Product updated");
      } else {
        const created = await api<{ _id: string }>("/api/products", { method: "POST", body: JSON.stringify(body) });
        toast.success("Product created");
        router.push(`/inventory/products/${created._id}`);
        return;
      }
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Save failed");
    }
  }

  async function upload(file: File) {
    const form = new FormData();
    form.set("file", file);
    const result = await api<{ url: string }>("/api/uploads", { method: "POST", body: form });
    const input = document.querySelector<HTMLInputElement>("input[name=imageUrl]");
    if (input) input.value = result.url;
    toast.success("Image uploaded");
  }

  return (
    <Card>
      <h1 className="text-2xl font-semibold">{productId ? "Edit product" : "Add product"}</h1>
      <form key={initial.sku ?? "new"} onSubmit={onSubmit} className="mt-4 grid gap-4 md:grid-cols-2">
        {[
          ["sku", "SKU"],
          ["name", "Product name"],
          ["brand", "Brand"],
          ["barcode", "Barcode"],
          ["purchasePrice", "Purchase price"],
          ["sellingPrice", "Selling price"],
          ["openingQuantity", "Opening quantity"],
          ["minStock", "Minimum stock"],
          ["maxStock", "Maximum stock"],
          ["unit", "Unit"],
          ["location", "Warehouse / location"],
          ["batchNumber", "Batch number"],
          ["manufacturingDate", "Manufacturing date"],
          ["expiryDate", "Expiry date"],
        ].map(([name, label]) => (
          <div key={name}>
            <Label>{label}</Label>
            <Input name={name} defaultValue={initial[name] ?? ""} type={name.toLowerCase().includes("date") ? "date" : name.toLowerCase().includes("price") || name.toLowerCase().includes("stock") || name.toLowerCase().includes("quantity") ? "number" : "text"} step="any" required={name === "sku" || name === "name" || name === "purchasePrice" || name === "sellingPrice"} />
          </div>
        ))}
        <div>
          <Label>Category</Label>
          <select name="categoryId" defaultValue={initial.categoryId ?? ""} className="h-10 w-full rounded-lg border border-border bg-card px-3 text-sm">
            <option value="">None</option>
            {categories.map((category) => <option key={category._id} value={category._id}>{category.name}</option>)}
          </select>
        </div>
        <div>
          <Label>Supplier</Label>
          <select name="supplierId" defaultValue={initial.supplierId ?? ""} className="h-10 w-full rounded-lg border border-border bg-card px-3 text-sm">
            <option value="">None</option>
            {suppliers.map((supplier) => <option key={supplier._id} value={supplier._id}>{supplier.name}</option>)}
          </select>
        </div>
        <div className="md:col-span-2"><Label>Description</Label><TextArea name="description" defaultValue={initial.description ?? ""} /></div>
        <div>
          <Label>Image URL</Label>
          <Input name="imageUrl" defaultValue={initial.imageUrl ?? ""} />
        </div>
        <div>
          <Label>Upload image</Label>
          <Input type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => event.target.files?.[0] && upload(event.target.files[0]).catch((error) => toast.error(error.message))} />
        </div>
        <div className="md:col-span-2"><Button type="submit">Save product</Button></div>
      </form>
      <form className="mt-8" onSubmit={async (event) => {
        event.preventDefault();
        const file = new FormData(event.currentTarget).get("file");
        if (!(file instanceof File)) return;
        const body = new FormData();
        body.set("file", file);
        try {
          const result = await api<{ imported: number; failed: number }>("/api/products/import", { method: "POST", body });
          toast.success(`Imported ${result.imported}. Failed ${result.failed}.`);
        } catch (error) {
          toast.error(error instanceof Error ? error.message : "Import failed");
        }
      }}>
        <h2 className="font-medium">Bulk CSV import</h2>
        <p className="mb-2 text-sm text-muted">Columns: sku, name, purchasePrice, sellingPrice, quantity, category, supplier, expiryDate, batchNumber, location</p>
        <Input type="file" name="file" accept=".csv,text/csv" />
        <Button className="mt-3" variant="outline" type="submit">Import</Button>
      </form>
    </Card>
  );
}
