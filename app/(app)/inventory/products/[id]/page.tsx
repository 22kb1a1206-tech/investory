"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { ProductForm } from "@/components/product-form";
import { api } from "@/lib/api";
import { Button, Card } from "@/components/ui";

export default function ProductDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [product, setProduct] = useState<Record<string, unknown> | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api<Record<string, unknown>>(`/api/products/${params.id}`)
      .then(setProduct)
      .catch((err) => {
        const msg = err instanceof Error ? err.message : "Failed to load product";
        setError(msg);
        toast.error(msg);
      });
  }, [params.id]);

  async function removeProduct() {
    if (deleting) return;
    const confirmDelete = window.confirm("Archive this product? Stocked products need a second confirmation.");
    if (!confirmDelete) return;
    setDeleting(true);
    try {
      await api(`/api/products/${params.id}`, { method: "DELETE" });
      toast.success("Product archived successfully");
      router.push("/inventory/products");
    } catch (err) {
      if (err instanceof Error && err.message.includes("Confirm")) {
        if (!window.confirm(err.message)) {
          setDeleting(false);
          return;
        }
        try {
          await api(`/api/products/${params.id}?confirm=true`, { method: "DELETE" });
          toast.success("Product archived successfully");
          router.push("/inventory/products");
          return;
        } catch (secondErr) {
          toast.error(secondErr instanceof Error ? secondErr.message : "Delete failed");
        }
      } else {
        toast.error(err instanceof Error ? err.message : "Delete failed");
      }
    } finally {
      setDeleting(false);
    }
  }

  if (error) return <p className="text-danger">{error}</p>;
  if (!product) return <p className="text-muted">Loading product…</p>;
  if (editing) return <ProductForm productId={params.id} />;

  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm text-muted">{String(product.sku)}</p>
          <h1 className="text-2xl font-semibold">{String(product.name)}</h1>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setEditing(true)}>Edit</Button>
          <Button variant="danger" disabled={deleting} onClick={removeProduct} className="gap-2">
            {deleting && <Loader2 size={15} className="animate-spin" />}
            {deleting ? "Deleting..." : "Delete"}
          </Button>
        </div>
      </div>
      {product.imageUrl ? <img src={String(product.imageUrl)} alt={String(product.name)} className="mt-4 h-40 rounded-xl object-cover" /> : null}
      <dl className="mt-6 grid gap-3 text-sm md:grid-cols-3">
        {["brand", "barcode", "availableQuantity", "reservedQuantity", "purchasePrice", "sellingPrice", "minStock", "maxStock", "unit", "location", "batchNumber"].map((field) => (
          <div key={field}><dt className="text-muted">{field}</dt><dd>{String(product[field] ?? "—")}</dd></div>
        ))}
      </dl>
      <p className="mt-4 text-sm">{String(product.description ?? "")}</p>
    </Card>
  );
}
