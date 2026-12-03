"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { Button, Card } from "@/components/ui";
import { formatDate } from "@/lib/utils";

type Item = { _id: string; title: string; body: string; readAt?: string; createdAt: string; href?: string };

export default function NotificationsPage() {
  const [items, setItems] = useState<Item[]>([]);
  function load() { api<{ items: Item[] }>("/api/notifications").then((data) => setItems(data.items)); }
  useEffect(load, []);
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between"><h1 className="text-2xl font-semibold">Notifications</h1><Button variant="outline" onClick={async () => { await api("/api/notifications", { method: "POST" }); load(); }}>Mark all read</Button></div>
      {items.map((item) => (
        <Card key={item._id}>
          <div className="flex justify-between gap-3"><h2 className="font-medium">{item.title}</h2><span className="text-sm text-muted">{formatDate(item.createdAt)}</span></div>
          <p className="text-sm">{item.body}</p>
          {!item.readAt && <Button className="mt-2" variant="ghost" onClick={async () => { await api(`/api/notifications/${item._id}`, { method: "PATCH" }); load(); }}>Mark read</Button>}
        </Card>
      ))}
    </div>
  );
}
