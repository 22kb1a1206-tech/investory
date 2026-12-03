"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { api } from "@/lib/api";
import { Badge, Card } from "@/components/ui";
import { formatDate } from "@/lib/utils";

type Batch = { _id: string; sku: string; productName: string; batchNumber: string; quantity: number; reservedQuantity: number; expiryDate?: string; location: string; status: string };

const tone = { expired: "danger", critical: "danger", soon: "warning", safe: "ok", none: "neutral" } as const;

export function ExpiryView() {
  const params = useSearchParams();
  const window = params.get("window") ?? "";
  const calendar = params.get("view") === "calendar";
  const [rows, setRows] = useState<Batch[]>([]);

  useEffect(() => {
    api<Batch[]>(`/api/batches${window ? `?window=${window}` : ""}`).then(setRows).catch(() => setRows([]));
  }, [window]);

  const groups = rows.reduce<Record<string, Batch[]>>((acc, row) => {
    const key = row.expiryDate ? row.expiryDate.slice(0, 10) : "No expiry";
    acc[key] = acc[key] ?? [];
    acc[key].push(row);
    return acc;
  }, {});

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">{calendar ? "Expiry calendar" : "Expiry management"}</h1>
      <div className="flex flex-wrap gap-2 text-sm">
        {["today", "7", "15", "30", "60", "expired", "none"].map((item) => (
          <a key={item} className="rounded-full border border-border px-3 py-1" href={`/expiry?window=${item}`}>{item}</a>
        ))}
      </div>
      {calendar ? (
        <div className="grid gap-3 md:grid-cols-2">
          {Object.entries(groups).map(([day, items]) => (
            <Card key={day}><h2 className="font-medium">{day}</h2><ul className="mt-2 text-sm">{items.map((item) => <li key={item._id}>{item.productName} · {item.batchNumber} · {item.quantity}</li>)}</ul></Card>
          ))}
        </div>
      ) : (
        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="text-left text-muted"><tr><th className="p-3">Product</th><th>Batch</th><th>Qty</th><th>Reserved</th><th>Expiry</th><th>Status</th><th>Location</th></tr></thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row._id} className="border-t border-border">
                  <td className="p-3">{row.sku} · {row.productName}</td>
                  <td>{row.batchNumber}</td>
                  <td>{row.quantity}</td>
                  <td>{row.reservedQuantity}</td>
                  <td>{formatDate(row.expiryDate)}</td>
                  <td><Badge tone={tone[row.status as keyof typeof tone] ?? "neutral"}>{row.status}</Badge></td>
                  <td>{row.location}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}
