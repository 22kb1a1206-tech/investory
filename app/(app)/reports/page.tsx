"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { Button, Card } from "@/components/ui";

const REPORTS = ["inventory", "valuation", "low-stock", "stock-in", "stock-out", "movements", "expiry", "purchases", "suppliers"];

export default function ReportsPage() {
  const [type, setType] = useState("inventory");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [rows, setRows] = useState<Record<string, unknown>[]>([]);
  const [columns, setColumns] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  function load(next = type) {
    setLoading(true);
    setError("");
    const query = new URLSearchParams();
    if (from) query.set("from", from);
    if (to) query.set("to", to);
    api<{ columns: string[]; rows: Record<string, unknown>[] }>(`/api/reports/${next}?${query}`)
      .then((data) => {
        setColumns(data.columns);
        setRows(data.rows);
      })
      .catch((err) => {
        const msg = err instanceof Error ? err.message : "Failed to load report";
        setError(msg);
        setRows([]);
        toast.error(msg);
      })
      .finally(() => setLoading(false));
  }
  useEffect(() => {
    let active = true;
    api<{ columns: string[]; rows: Record<string, unknown>[] }>("/api/reports/inventory?")
      .then((data) => {
        if (active) {
          setColumns(data.columns);
          setRows(data.rows);
        }
      })
      .catch((err) => {
        if (active) {
          const msg = err instanceof Error ? err.message : "Failed to load report";
          setError(msg);
          setRows([]);
          toast.error(msg);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  const exportUrl = `/api/reports/${type}?from=${from}&to=${to}`;

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Reports</h1>
      <div className="flex flex-wrap gap-2">
        {REPORTS.map((item) => (
          <Button key={item} variant={item === type ? "primary" : "outline"} onClick={() => { setType(item); load(item); }}>
            {item}
          </Button>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        <input type="date" value={from} onChange={(event) => setFrom(event.target.value)} className="h-10 rounded-lg border border-border bg-card px-3 text-sm" />
        <input type="date" value={to} onChange={(event) => setTo(event.target.value)} className="h-10 rounded-lg border border-border bg-card px-3 text-sm" />
        <Button variant="outline" onClick={() => load()} disabled={loading}>Apply</Button>
        <a className="rounded-lg border border-border px-3 py-2 text-sm" href={`${exportUrl}&format=csv`}>CSV</a>
        <a className="rounded-lg border border-border px-3 py-2 text-sm" href={`${exportUrl}&format=xlsx`}>Excel</a>
        <a className="rounded-lg border border-border px-3 py-2 text-sm" href={`${exportUrl}&format=pdf`}>PDF</a>
      </div>
      {error && <p className="text-sm text-danger">{error}</p>}
      <Card className="overflow-x-auto p-0">
        {loading ? (
          <p className="p-4 text-sm text-muted">Loading report…</p>
        ) : (
          <table className="w-full min-w-[640px] text-sm">
            <thead><tr>{columns.map((column) => <th key={column} className="p-3 text-left">{column}</th>)}</tr></thead>
            <tbody>
              {rows.length === 0 && (
                <tr><td colSpan={Math.max(columns.length, 1)} className="p-4 text-center text-muted">No rows for this report.</td></tr>
              )}
              {rows.map((row, index) => (
                <tr key={index} className="border-t border-border">
                  {columns.map((column) => <td key={column} className="p-3">{String(row[column] ?? "")}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </div>
  );
}
