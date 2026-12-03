"use client";

import { FormEvent, useEffect, useState } from "react";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { api } from "@/lib/api";
import { Button, Card, Input, Label } from "@/components/ui";

type Product = { _id: string; name: string; sku: string };
type Supplier = { _id: string; name: string };
type Order = { _id: string; number: string; status: string; supplierName: string; items: { productId: string; sku: string; quantity: number; receivedQuantity: number; purchasePrice: number }[] };

export function PurchasesView({ receive = false }: { receive?: boolean }) {
  const [products, setProducts] = useState<Product[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [pending, setPending] = useState(false);

  function load() {
    api<Order[]>("/api/purchases").then(setOrders).catch((error) => toast.error(error instanceof Error ? error.message : "Failed to load orders"));
  }
  useEffect(() => {
    api<{ items: Product[] }>("/api/products?limit=100").then((data) => setProducts(data.items)).catch(() => undefined);
    api<Supplier[]>("/api/suppliers").then(setSuppliers).catch(() => undefined);
    load();
  }, []);

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    const formEl = event.currentTarget;
    const form = new FormData(formEl);
    try {
      await api("/api/purchases", {
        method: "POST",
        body: JSON.stringify({
          supplierId: form.get("supplierId"),
          notes: form.get("notes"),
          expectedDate: form.get("expectedDate"),
          items: [{ productId: form.get("productId"), quantity: Number(form.get("quantity")), purchasePrice: Number(form.get("purchasePrice")) }],
        }),
      });
      toast.success("Purchase order created successfully");
      formEl.reset();
      load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not create order");
    } finally {
      setPending(false);
    }
  }

  async function receiveOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    const formEl = event.currentTarget;
    const form = new FormData(formEl);
    try {
      await api(`/api/purchases/${form.get("orderId")}/receive`, {
        method: "POST",
        headers: { "idempotency-key": crypto.randomUUID() },
        body: JSON.stringify({
          items: [{
            productId: form.get("productId"),
            quantity: Number(form.get("quantity")),
            batchNumber: form.get("batchNumber"),
            expiryDate: form.get("expiryDate"),
            location: form.get("location"),
          }],
        }),
      });
      toast.success("Stock received successfully");
      formEl.reset();
      load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Receive failed");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">{receive ? "Receive stock" : "Purchase orders"}</h1>
      {!receive && (
        <Card>
          <form onSubmit={create} className="grid gap-3 md:grid-cols-3">
            <div><Label>Supplier</Label><select name="supplierId" disabled={pending} required className="h-10 w-full rounded-lg border border-border bg-card px-3 text-sm">{suppliers.map((supplier) => <option key={supplier._id} value={supplier._id}>{supplier.name}</option>)}</select></div>
            <div><Label>Product</Label><select name="productId" disabled={pending} required className="h-10 w-full rounded-lg border border-border bg-card px-3 text-sm">{products.map((product) => <option key={product._id} value={product._id}>{product.sku} · {product.name}</option>)}</select></div>
            <div><Label>Quantity</Label><Input name="quantity" type="number" min="0.01" step="any" disabled={pending} required /></div>
            <div><Label>Purchase price</Label><Input name="purchasePrice" type="number" min="0" step="any" disabled={pending} required /></div>
            <div><Label>Expected</Label><Input name="expectedDate" type="date" disabled={pending} /></div>
            <div><Label>Notes</Label><Input name="notes" disabled={pending} /></div>
            <div className="md:col-span-3">
              <Button type="submit" disabled={pending} className="gap-2">
                {pending && <Loader2 size={16} className="animate-spin" />}
                {pending ? "Creating..." : "Create order"}
              </Button>
            </div>
          </form>
        </Card>
      )}
      {receive && (
        <Card>
          <form onSubmit={receiveOrder} className="grid gap-3 md:grid-cols-3">
            <div><Label>Order</Label><select name="orderId" disabled={pending} required className="h-10 w-full rounded-lg border border-border bg-card px-3 text-sm">{orders.map((order) => <option key={order._id} value={order._id}>{order.number}</option>)}</select></div>
            <div><Label>Product</Label><select name="productId" disabled={pending} required className="h-10 w-full rounded-lg border border-border bg-card px-3 text-sm">{products.map((product) => <option key={product._id} value={product._id}>{product.sku} · {product.name}</option>)}</select></div>
            <div><Label>Quantity</Label><Input name="quantity" type="number" min="0.01" step="any" disabled={pending} required /></div>
            <div><Label>Batch</Label><Input name="batchNumber" disabled={pending} required /></div>
            <div><Label>Expiry</Label><Input name="expiryDate" type="date" disabled={pending} /></div>
            <div><Label>Location</Label><Input name="location" defaultValue="Main" disabled={pending} /></div>
            <div className="md:col-span-3">
              <Button type="submit" disabled={pending} className="gap-2">
                {pending && <Loader2 size={16} className="animate-spin" />}
                {pending ? "Receiving..." : "Receive stock"}
              </Button>
            </div>
          </form>
        </Card>
      )}
      <div className="grid gap-3">
        {orders.length === 0 && <Card><p className="text-sm text-muted">No purchase orders yet.</p></Card>}
        {orders.map((order) => (
          <Card key={order._id}>
            <div className="flex justify-between"><h2 className="font-medium">{order.number}</h2><span className="capitalize text-sm text-muted">{order.status}</span></div>
            <p className="text-sm text-muted">{order.supplierName}</p>
            <ul className="mt-2 text-sm">{order.items.map((item) => <li key={item.sku}>{item.sku} · ordered {item.quantity} · received {item.receivedQuantity} · {item.purchasePrice}</li>)}</ul>
          </Card>
        ))}
      </div>
    </div>
  );
}
