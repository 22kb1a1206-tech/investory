"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { Card } from "@/components/ui";
import { formatDate } from "@/lib/utils";

type Log = { _id: string; action: string; entity: string; userEmail: string; ip: string; createdAt: string; changes?: unknown };

export default function AuditPage() {
  const [items, setItems] = useState<Log[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    api<{ items: Log[] }>("/api/audit")
      .then((data) => setItems(data.items))
      .catch((err) => {
        const msg = err instanceof Error ? err.message : "Failed to load audit logs";
        setError(msg);
        setItems([]);
        toast.error(msg);
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-3">
      <h1 className="text-2xl font-semibold">Audit logs</h1>
      <p className="text-sm text-muted">These records are append-only. Updates and deletes are rejected by the database model.</p>
      {loading && <p className="text-sm text-muted">Loading audit logs…</p>}
      {error && <p className="text-sm text-danger">{error}</p>}
      {!loading && !error && items.length === 0 && <Card><p className="text-sm text-muted">No audit logs recorded yet.</p></Card>}
      {items.map((item) => (
        <Card key={item._id}>
          <div className="flex justify-between text-sm"><strong>{item.action}</strong><span>{formatDate(item.createdAt)}</span></div>
          <p className="text-sm text-muted">{item.userEmail} · {item.entity} · {item.ip || "no IP"}</p>
          {item.changes ? <pre className="mt-2 overflow-auto text-xs">{JSON.stringify(item.changes, null, 2)}</pre> : null}
        </Card>
      ))}
    </div>
  );
}
