"use client";

import { FormEvent, useEffect, useState } from "react";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { api } from "@/lib/api";
import { Button, Card, Input, Label } from "@/components/ui";
import { formatMoney } from "@/lib/utils";

type Product = { _id: string; sku: string; name: string };
type Sale = { _id: string; number: string; status: string; total: number; customerName: string };

export default function SalesPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [sales, setSales] = useState<Sale[]>([]);
  const [pending, setPending] = useState(false);

  function load() {
    api<Sale[]>("/api/sales").then(setSales).catch((error) => toast.error(error instanceof Error ? error.message : "Failed to load stock issues"));
  }
  useEffect(() => {
    api<{ items: Product[] }>("/api/products?limit=100").then((data) => setProducts(data.items)).catch(() => undefined);
    load();
  }, []);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    const formEl = event.currentTarget;
    const form = new FormData(formEl);
    try {
      await api("/api/sales", {
        method: "POST",
        headers: { "idempotency-key": crypto.randomUUID() },
        body: JSON.stringify({
          customerName: form.get("customerName"),
          notes: form.get("notes"),
          allowExpired: form.get("allowExpired") === "on",
          items: [{
            productId: form.get("productId"),
            quantity: Number(form.get("quantity")),
            sellingPrice: form.get("sellingPrice") ? Number(form.get("sellingPrice")) : undefined,
            batchId: form.get("batchId") || undefined,
          }],
        }),
      });
      toast.success("Stock issued successfully");
      formEl.reset();
      load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Issue failed");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="space-y-4">
      <Card>
        <h1 className="text-2xl font-semibold">Stock issues</h1>
        <form onSubmit={onSubmit} className="mt-4 grid gap-3 md:grid-cols-3">
          <div><Label>Customer</Label><Input name="customerName" disabled={pending} /></div>
          <div><Label>Product</Label><select name="productId" disabled={pending} required className="h-10 w-full rounded-lg border border-border bg-card px-3 text-sm">{products.map((product) => <option key={product._id} value={product._id}>{product.sku} · {product.name}</option>)}</select></div>
          <div><Label>Quantity</Label><Input name="quantity" type="number" min="0.01" step="any" disabled={pending} required /></div>
          <div><Label>Selling price</Label><Input name="sellingPrice" type="number" min="0" step="any" disabled={pending} /></div>
          <div><Label>Batch id</Label><Input name="batchId" placeholder="Optional, otherwise FEFO" disabled={pending} /></div>
          <div><Label>Notes</Label><Input name="notes" disabled={pending} /></div>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="allowExpired" disabled={pending} /> Expired override</label>
          <div className="md:col-span-3">
            <Button type="submit" disabled={pending} className="gap-2">
              {pending && <Loader2 size={16} className="animate-spin" />}
              {pending ? "Issuing..." : "Issue stock"}
            </Button>
          </div>
        </form>
      </Card>
      {sales.length === 0 && <Card><p className="text-sm text-muted">No stock issues recorded yet.</p></Card>}
      {sales.map((sale) => <Card key={sale._id}><strong>{sale.number}</strong> · {sale.customerName || "Internal"} · {formatMoney(sale.total)} · {sale.status}</Card>)}
    </div>
  );
}
