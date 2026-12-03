"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { api } from "@/lib/api";
import { formatMoney, formatNumber } from "@/lib/utils";
import { Card } from "@/components/ui";

type Dashboard = {
  currency: string;
  cached: boolean;
  cards: Record<string, number>;
  movements: { _id: { month: string; type: string }; quantity: number }[];
  categories: { name: string; count: number }[];
  expiry: Record<string, number>;
  recentTransactions: { _id: string; type: string; quantity: number; reason: string; createdAt: string }[];
  activity: { _id: string; action: string; userEmail: string; createdAt: string }[];
  lowStock: { _id: string; name: string; availableQuantity: number; sku: string }[];
  expiryAlerts: { _id: string; batchNumber: string; status: string; productName?: string; days: number | null }[];
};

const COLORS = ["#0f766e", "#0ea5e9", "#f59e0b", "#ef4444", "#8b5cf6", "#14b8a6"];

export function DashboardView() {
  const [data, setData] = useState<Dashboard | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api<Dashboard>("/api/dashboard").then(setData).catch((reason) => setError(reason.message));
  }, []);

  if (error) return <p className="text-danger">{error}</p>;
  if (!data) return <p className="text-muted">Loading live inventory data…</p>;

  const months = new Map<string, { month: string; stockIn: number; stockOut: number }>();
  for (const row of data.movements) {
    const entry = months.get(row._id.month) ?? { month: row._id.month, stockIn: 0, stockOut: 0 };
    if (row._id.type === "stock_in" || row._id.type === "return") entry.stockIn += row.quantity;
    if (row._id.type === "stock_out" || row._id.type === "damaged") entry.stockOut += row.quantity;
    months.set(row._id.month, entry);
  }
  const cards = [
    ["Products", data.cards.products],
    ["Stock quantity", data.cards.stockQuantity],
    ["Inventory value", formatMoney(data.cards.inventoryValue, data.currency)],
    ["Low stock", data.cards.lowStock],
    ["Out of stock", data.cards.outOfStock],
    ["Expiring soon", data.cards.expiringSoon],
    ["Expired", data.cards.expired],
    ["Suppliers", data.cards.suppliers],
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Dashboard</h1>
          <p className="text-sm text-muted">{data.cached ? "Served from cache" : "Loaded from the database"}</p>
        </div>
        <div className="flex gap-2 text-sm">
          <Link className="rounded-lg bg-primary px-3 py-2 text-primary-foreground" href="/inventory/products/new">Add product</Link>
          <Link className="rounded-lg border border-border px-3 py-2" href="/inventory/stock?type=stock_in">Stock in</Link>
          <Link className="rounded-lg border border-border px-3 py-2" href="/purchases">New purchase</Link>
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map(([label, value]) => (
          <Card key={String(label)}>
            <p className="text-sm text-muted">{label}</p>
            <p className="mt-2 text-2xl font-semibold">{typeof value === "number" ? formatNumber(value) : value}</p>
          </Card>
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <h2 className="mb-4 font-medium">Monthly stock movement</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={[...months.values()]}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="month" />
                <YAxis />
                <Tooltip />
                <Bar dataKey="stockIn" fill="#0f766e" />
                <Bar dataKey="stockOut" fill="#b45309" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <Card>
          <h2 className="mb-4 font-medium">Category distribution</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={data.categories} dataKey="count" nameKey="name" outerRadius={90}>
                  {data.categories.map((entry, index) => <Cell key={entry.name} fill={COLORS[index % COLORS.length]} />)}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <h2 className="font-medium">Expiry overview</h2>
          <ul className="mt-3 space-y-2 text-sm">
            {Object.entries(data.expiry).map(([status, count]) => <li key={status} className="flex justify-between"><span className="capitalize">{status}</span><span>{count}</span></li>)}
          </ul>
        </Card>
        <Card>
          <h2 className="font-medium">Low stock</h2>
          <ul className="mt-3 space-y-2 text-sm">
            {data.lowStock.length === 0 && <li className="text-muted">No low-stock products.</li>}
            {data.lowStock.map((product) => <li key={product._id}><Link href={`/inventory/products/${product._id}`}>{product.name}</Link> · {product.availableQuantity}</li>)}
          </ul>
        </Card>
        <Card>
          <h2 className="font-medium">Expiry alerts</h2>
          <ul className="mt-3 space-y-2 text-sm">
            {data.expiryAlerts.length === 0 && <li className="text-muted">No upcoming expiries.</li>}
            {data.expiryAlerts.map((batch) => <li key={batch._id}>{batch.batchNumber} · {batch.status}</li>)}
          </ul>
        </Card>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <h2 className="font-medium">Recent stock transactions</h2>
          <ul className="mt-3 space-y-2 text-sm">
            {data.recentTransactions.map((row) => <li key={row._id}>{row.type} · {row.quantity} · {row.reason}</li>)}
          </ul>
        </Card>
        <Card>
          <h2 className="font-medium">Recent activity</h2>
          <ul className="mt-3 space-y-2 text-sm">
            {data.activity.map((row) => <li key={row._id}>{row.action} · {row.userEmail}</li>)}
          </ul>
        </Card>
      </div>
    </div>
  );
}
