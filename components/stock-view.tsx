"use client";

import { FormEvent, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { Button, Card, Input, Label } from "@/components/ui";

const TYPES = ["stock_in", "stock_out", "adjustment", "transfer", "return", "damaged", "reserve", "release"] as const;

export function StockView() {
  const params = useSearchParams();
  const initial = TYPES.includes(params.get("type") as typeof TYPES[number]) ? params.get("type")! : "stock_in";
  const [type, setType] = useState(initial);
  const [products, setProducts] = useState<{ _id: string; name: string; sku: string }[]>([]);
  const [batches, setBatches] = useState<{ _id: string; batchNumber: string; productId: string; quantity: number; location: string }[]>([]);
  const [history, setHistory] = useState<{ _id: string; type: string; quantity: number; reason: string; createdAt: string }[]>([]);

  function load() {
    api<{ items: { _id: string; name: string; sku: string }[] }>("/api/products?limit=100").then((data) => setProducts(data.items)).catch(() => undefined);
    api<typeof batches>("/api/batches").then(setBatches).catch(() => undefined);
    api<typeof history>("/api/stock?limit=20").then(setHistory).catch(() => undefined);
  }
  useEffect(load, []);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const body = Object.fromEntries(form.entries());
    try {
      await api("/api/stock", {
        method: "POST",
        headers: { "idempotency-key": crypto.randomUUID() },
        body: JSON.stringify({ ...body, quantity: Number(body.quantity), allowExpired: form.get("allowExpired") === "on" }),
      });
      toast.success("Stock updated");
      event.currentTarget.reset();
      load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Stock update failed");
    }
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_1fr]">
      <Card>
        <h1 className="text-2xl font-semibold">Stock operation</h1>
        <form onSubmit={onSubmit} className="mt-4 space-y-3">
          <div><Label>Operation</Label>
            <select name="type" value={type} onChange={(event) => setType(event.target.value)} className="h-10 w-full rounded-lg border border-border bg-card px-3 text-sm">
              {TYPES.map((item) => <option key={item} value={item}>{item.replaceAll("_", " ")}</option>)}
            </select>
          </div>
          <div><Label>Product</Label>
            <select name="productId" required className="h-10 w-full rounded-lg border border-border bg-card px-3 text-sm">
              {products.map((product) => <option key={product._id} value={product._id}>{product.sku} · {product.name}</option>)}
            </select>
          </div>
          <div><Label>Batch</Label>
            <select name="batchId" className="h-10 w-full rounded-lg border border-border bg-card px-3 text-sm">
              <option value="">FEFO automatic</option>
              {batches.map((batch) => <option key={batch._id} value={batch._id}>{batch.batchNumber} · {batch.quantity} · {batch.location}</option>)}
            </select>
          </div>
          <div><Label>Quantity</Label><Input name="quantity" type="number" min="0.01" step="any" required /></div>
          {type === "adjustment" && <div><Label>Direction</Label><select name="direction" className="h-10 w-full rounded-lg border border-border bg-card px-3 text-sm"><option value="decrease">Decrease</option><option value="increase">Increase</option><option value="set">Set batch quantity</option></select></div>}
          <div><Label>Batch number</Label><Input name="batchNumber" /></div>
          <div><Label>Expiry</Label><Input name="expiryDate" type="date" /></div>
          <div><Label>From location</Label><Input name="location" defaultValue="Main" /></div>
          {type === "transfer" && <div><Label>To location</Label><Input name="toLocation" required /></div>}
          <div><Label>Reason</Label><Input name="reason" required minLength={2} /></div>
          <label className="flex items-center gap-2 text-sm"><input name="allowExpired" type="checkbox" /> Allow expired batch override</label>
          <Button type="submit">Post movement</Button>
        </form>
      </Card>
      <Card>
        <h2 className="font-medium">Recent movements</h2>
        <ul className="mt-3 space-y-2 text-sm">
          {history.map((row) => <li key={row._id}>{row.type} · {row.quantity} · {row.reason}</li>)}
        </ul>
      </Card>
    </div>
  );
}
