"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { api } from "@/lib/api";
import { Badge, Button, Card, Input } from "@/components/ui";
import { formatNumber } from "@/lib/utils";
import { toast } from "sonner";

type Product = {
  _id: string;
  sku: string;
  name: string;
  availableQuantity: number;
  minStock: number;
  sellingPrice: number;
  unit: string;
};

export function ProductsView() {
  const params = useSearchParams();
  const [q, setQ] = useState(params.get("q") ?? "");
  const [stock, setStock] = useState("");
  const [sort, setSort] = useState("createdAt");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<{ items: Product[]; total: number; pages: number } | null>(null);

  useEffect(() => {
    const query = new URLSearchParams({ q, stock, sort, page: String(page), limit: "20" });
    api<{ items: Product[]; total: number; pages: number }>(`/api/products?${query}`).then(setData).catch((error) => toast.error(error.message));
  }, [q, stock, sort, page]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Products</h1>
          <p className="text-sm text-muted">{data ? `${data.total} products` : "Loading"}</p>
        </div>
        <div className="flex gap-2">
          <a className="rounded-lg border border-border px-3 py-2 text-sm" href="/api/products/export?format=csv">Export CSV</a>
          <a className="rounded-lg border border-border px-3 py-2 text-sm" href="/api/products/export?format=xlsx">Export Excel</a>
          <Link className="rounded-lg bg-primary px-3 py-2 text-sm text-primary-foreground" href="/inventory/products/new">Add product</Link>
        </div>
      </div>
      <div className="grid gap-2 md:grid-cols-4">
        <Input value={q} onChange={(event) => { setPage(1); setQ(event.target.value); }} placeholder="Search name, SKU, barcode" />
        <select className="h-10 rounded-lg border border-border bg-card px-3 text-sm" value={stock} onChange={(event) => { setPage(1); setStock(event.target.value); }}>
          <option value="">All stock</option>
          <option value="low">Low stock</option>
          <option value="out">Out of stock</option>
        </select>
        <select className="h-10 rounded-lg border border-border bg-card px-3 text-sm" value={sort} onChange={(event) => setSort(event.target.value)}>
          <option value="createdAt">Newest</option>
          <option value="name">Name</option>
          <option value="availableQuantity">Quantity</option>
          <option value="expiryDate">Expiry</option>
        </select>
      </div>
      <Card className="overflow-x-auto p-0">
        <table className="w-full min-w-[680px] text-sm">
          <thead className="border-b border-border text-left text-muted">
            <tr><th className="p-3">SKU</th><th>Name</th><th>On hand</th><th>Price</th><th>Status</th></tr>
          </thead>
          <tbody>
            {data?.items.map((product) => (
              <tr key={product._id} className="border-b border-border">
                <td className="p-3">{product.sku}</td>
                <td><Link href={`/inventory/products/${product._id}`}>{product.name}</Link></td>
                <td>{formatNumber(product.availableQuantity)} {product.unit}</td>
                <td>{product.sellingPrice}</td>
                <td>{product.availableQuantity <= 0 ? <Badge tone="danger">Out</Badge> : product.availableQuantity <= product.minStock ? <Badge tone="warning">Low</Badge> : <Badge tone="ok">In stock</Badge>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
      <div className="flex gap-2">
        <Button variant="outline" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>Previous</Button>
        <Button variant="outline" disabled={!data || page >= data.pages} onClick={() => setPage((value) => value + 1)}>Next</Button>
      </div>
    </div>
  );
}
