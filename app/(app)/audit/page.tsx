"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { Card } from "@/components/ui";
import { formatDate } from "@/lib/utils";

type Log = { _id: string; action: string; entity: string; userEmail: string; ip: string; createdAt: string; changes?: unknown };

export default function AuditPage() {
  const [items, setItems] = useState<Log[]>([]);
  useEffect(() => { api<{ items: Log[] }>("/api/audit").then((data) => setItems(data.items)).catch(() => setItems([])); }, []);
  return (
    <div className="space-y-3">
      <h1 className="text-2xl font-semibold">Audit logs</h1>
      <p className="text-sm text-muted">These records are append-only. Updates and deletes are rejected by the database model.</p>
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
