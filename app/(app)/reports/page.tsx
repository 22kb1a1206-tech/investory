"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { Button, Card } from "@/components/ui";

const REPORTS = ["inventory", "valuation", "low-stock", "stock-in", "stock-out", "movements", "expiry", "purchases", "suppliers"];

export default function ReportsPage() {
  const [type, setType] = useState("inventory");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [rows, setRows] = useState<Record<string, unknown>[]>([]);
  const [columns, setColumns] = useState<string[]>([]);

  function load(next = type) {
    const query = new URLSearchParams();
    if (from) query.set("from", from);
    if (to) query.set("to", to);
    api<{ columns: string[]; rows: Record<string, unknown>[] }>(`/api/reports/${next}?${query}`).then((data) => {
      setColumns(data.columns);
      setRows(data.rows);
    }).catch(() => setRows([]));
  }
  useEffect(() => { load("inventory"); }, []);

  const exportUrl = `/api/reports/${type}?from=${from}&to=${to}`;

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Reports</h1>
      <div className="flex flex-wrap gap-2">
        {REPORTS.map((item) => <Button key={item} variant={item === type ? "primary" : "outline"} onClick={() => { setType(item); load(item); }}>{item}</Button>)}
      </div>
      <div className="flex flex-wrap gap-2">
        <input type="date" value={from} onChange={(event) => setFrom(event.target.value)} className="h-10 rounded-lg border border-border bg-card px-3 text-sm" />
        <input type="date" value={to} onChange={(event) => setTo(event.target.value)} className="h-10 rounded-lg border border-border bg-card px-3 text-sm" />
        <Button variant="outline" onClick={() => load()}>Apply</Button>
        <a className="rounded-lg border border-border px-3 py-2 text-sm" href={`${exportUrl}&format=csv`}>CSV</a>
        <a className="rounded-lg border border-border px-3 py-2 text-sm" href={`${exportUrl}&format=xlsx`}>Excel</a>
        <a className="rounded-lg border border-border px-3 py-2 text-sm" href={`${exportUrl}&format=pdf`}>PDF</a>
      </div>
      <Card className="overflow-x-auto p-0">
        <table className="w-full min-w-[640px] text-sm">
          <thead><tr>{columns.map((column) => <th key={column} className="p-3 text-left">{column}</th>)}</tr></thead>
          <tbody>
            {rows.map((row, index) => <tr key={index} className="border-t border-border">{columns.map((column) => <td key={column} className="p-3">{String(row[column] ?? "")}</td>)}</tr>)}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
