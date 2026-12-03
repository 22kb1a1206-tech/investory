"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { Button, Card, Input, Label, TextArea } from "@/components/ui";
import { api } from "@/lib/api";

type Option = { _id: string; name: string };

export function ProductForm({ productId }: { productId?: string }) {
  const router = useRouter();
  const [categories, setCategories] = useState<Option[]>([]);
  const [suppliers, setSuppliers] = useState<Option[]>([]);
  const [initial, setInitial] = useState<Record<string, string>>({});
  const [categoryId, setCategoryId] = useState("");
  const [supplierId, setSupplierId] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [pending, setPending] = useState(false);
  const [importing, setImporting] = useState(false);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    api<Option[]>("/api/categories").then(setCategories).catch(() => undefined);
    api<Option[]>("/api/suppliers").then(setSuppliers).catch(() => undefined);
    if (productId) {
      api<Record<string, unknown>>(`/api/products/${productId}`)
        .then((product) => {
          const toDate = (v: unknown) => (typeof v === "string" && v ? v.slice(0, 10) : "");
          setInitial({
            sku: String(product.sku ?? ""),
            name: String(product.name ?? ""),
            description: String(product.description ?? ""),
            brand: String(product.brand ?? ""),
            barcode: String(product.barcode ?? ""),
            purchasePrice: String(product.purchasePrice ?? ""),
            sellingPrice: String(product.sellingPrice ?? ""),
            minStock: String(product.minStock ?? 0),
            maxStock: String(product.maxStock ?? 0),
            unit: String(product.unit ?? "pcs"),
            location: String(product.location ?? "Main"),
            batchNumber: String(product.batchNumber ?? ""),
            manufacturingDate: toDate(product.manufacturingDate),
            expiryDate: toDate(product.expiryDate),
          });
          setCategoryId(String(product.categoryId ?? ""));
          setSupplierId(String(product.supplierId ?? ""));
          setImageUrl(String(product.imageUrl ?? ""));
        })
        .catch((error) => toast.error(error instanceof Error ? error.message : "Failed to load product"));
    }
  }, [productId]);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    const form = new FormData(event.currentTarget);
    const body = {
      ...Object.fromEntries(form.entries()),
      categoryId,
      supplierId,
      imageUrl,
    };
    try {
      if (productId) {
        await api(`/api/products/${productId}`, { method: "PATCH", body: JSON.stringify(body) });
        toast.success("Product updated successfully");
        router.refresh();
      } else {
        const created = await api<{ _id: string }>("/api/products", { method: "POST", body: JSON.stringify(body) });
        toast.success("Product created successfully");
        router.push(`/inventory/products/${created._id}`);
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Save failed");
    } finally {
      setPending(false);
    }
  }

  async function upload(file: File) {
    setUploading(true);
    try {
      const form = new FormData();
      form.set("file", file);
      const result = await api<{ url: string }>("/api/uploads", { method: "POST", body: form });
      setImageUrl(result.url);
      toast.success("Image uploaded successfully");
    } finally {
      setUploading(false);
    }
  }

  const fields = [
    ["sku", "SKU"],
    ["name", "Product name"],
    ["brand", "Brand"],
    ["barcode", "Barcode"],
    ["purchasePrice", "Purchase price"],
    ["sellingPrice", "Selling price"],
    ...(productId ? [] : [["openingQuantity", "Opening quantity"]]),
    ["minStock", "Minimum stock"],
    ["maxStock", "Maximum stock"],
    ["unit", "Unit"],
    ["location", "Warehouse / location"],
    ["batchNumber", "Batch number"],
    ["manufacturingDate", "Manufacturing date"],
    ["expiryDate", "Expiry date"],
  ];

  return (
    <Card>
      <h1 className="text-2xl font-semibold">{productId ? "Edit product" : "Add product"}</h1>
      <form key={initial.sku ?? "new"} onSubmit={onSubmit} className="mt-4 grid gap-4 md:grid-cols-2">
        {fields.map(([name, label]) => (
          <div key={name}>
            <Label>{label}</Label>
            <Input
              name={name}
              defaultValue={initial[name] ?? ""}
              disabled={pending}
              type={
                name.toLowerCase().includes("date")
                  ? "date"
                  : name.toLowerCase().includes("price") || name.toLowerCase().includes("stock") || name.toLowerCase().includes("quantity")
                    ? "number"
                    : "text"
              }
              step="any"
              required={name === "sku" || name === "name" || name === "purchasePrice" || name === "sellingPrice"}
            />
          </div>
        ))}
        <div>
          <Label>Category</Label>
          <select
            name="categoryId"
            value={categoryId}
            disabled={pending}
            onChange={(event) => setCategoryId(event.target.value)}
            className="h-10 w-full rounded-lg border border-border bg-card px-3 text-sm"
          >
            <option value="">None</option>
            {categories.map((category) => (
              <option key={category._id} value={category._id}>{category.name}</option>
            ))}
          </select>
        </div>
        <div>
          <Label>Supplier</Label>
          <select
            name="supplierId"
            value={supplierId}
            disabled={pending}
            onChange={(event) => setSupplierId(event.target.value)}
            className="h-10 w-full rounded-lg border border-border bg-card px-3 text-sm"
          >
            <option value="">None</option>
            {suppliers.map((supplier) => (
              <option key={supplier._id} value={supplier._id}>{supplier.name}</option>
            ))}
          </select>
        </div>
        <div className="md:col-span-2">
          <Label>Description</Label>
          <TextArea name="description" defaultValue={initial.description ?? ""} disabled={pending} />
        </div>
        <div>
          <Label>Image URL</Label>
          <Input name="imageUrl" value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} disabled={pending} />
        </div>
        <div>
          <Label>Upload image</Label>
          <Input
            type="file"
            disabled={pending || uploading}
            accept="image/png,image/jpeg,image/webp"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) upload(file).catch((error) => toast.error(error instanceof Error ? error.message : "Upload failed"));
            }}
          />
        </div>
        <div className="md:col-span-2">
          <Button type="submit" disabled={pending || uploading} className="gap-2">
            {pending && <Loader2 size={16} className="animate-spin" />}
            {pending ? "Saving..." : "Save product"}
          </Button>
        </div>
      </form>
      <form
        className="mt-8 border-t border-border pt-6"
        onSubmit={async (event) => {
          event.preventDefault();
          if (importing) return;
          const formEl = event.currentTarget;
          const file = new FormData(formEl).get("file");
          if (!(file instanceof File) || !file.size) {
            toast.error("Please select a CSV file to import.");
            return;
          }
          setImporting(true);
          const body = new FormData();
          body.set("file", file);
          try {
            const result = await api<{ imported: number; failed: number }>("/api/products/import", { method: "POST", body });
            toast.success(`Imported ${result.imported} products. Failed: ${result.failed}.`);
            formEl.reset();
          } catch (error) {
            toast.error(error instanceof Error ? error.message : "Import failed");
          } finally {
            setImporting(false);
          }
        }}
      >
        <h2 className="font-medium">Bulk CSV import</h2>
        <p className="mb-2 text-sm text-muted">Columns: sku, name, purchasePrice, sellingPrice, quantity, category, supplier, expiryDate, batchNumber, location</p>
        <Input type="file" name="file" accept=".csv,text/csv" disabled={importing} />
        <Button className="mt-3 gap-2" variant="outline" type="submit" disabled={importing}>
          {importing && <Loader2 size={16} className="animate-spin" />}
          {importing ? "Importing..." : "Import CSV"}
        </Button>
      </form>
    </Card>
  );
}
