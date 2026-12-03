"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { Button, Card } from "@/components/ui";
import { formatDate } from "@/lib/utils";

type Item = { _id: string; title: string; body: string; readAt?: string; createdAt: string; href?: string };

export default function NotificationsPage() {
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  function load() {
    api<{ items: Item[] }>("/api/notifications")
      .then((data) => setItems(data.items))
      .catch((error) => toast.error(error instanceof Error ? error.message : "Failed to load notifications"))
      .finally(() => setLoading(false));
  }
  useEffect(() => {
    let active = true;
    api<{ items: Item[] }>("/api/notifications")
      .then((data) => {
        if (active) setItems(data.items);
      })
      .catch((error) => {
        if (active) toast.error(error instanceof Error ? error.message : "Failed to load notifications");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Notifications</h1>
        <Button
          variant="outline"
          disabled={busy || items.length === 0}
          onClick={async () => {
            setBusy(true);
            try {
              await api("/api/notifications", { method: "POST" });
              toast.success("All notifications marked as read");
              load();
            } catch (error) {
              toast.error(error instanceof Error ? error.message : "Action failed");
            } finally {
              setBusy(false);
            }
          }}
        >
          Mark all read
        </Button>
      </div>
      {loading && <p className="text-sm text-muted">Loading notifications…</p>}
      {!loading && items.length === 0 && <Card><p className="text-sm text-muted">You are all caught up. No notifications.</p></Card>}
      {items.map((item) => (
        <Card key={item._id}>
          <div className="flex justify-between gap-3">
            <h2 className="font-medium">{item.title}</h2>
            <span className="text-sm text-muted">{formatDate(item.createdAt)}</span>
          </div>
          <p className="text-sm">{item.body}</p>
          {!item.readAt && (
            <Button
              className="mt-2"
              variant="ghost"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await api(`/api/notifications/${item._id}`, { method: "PATCH" });
                  toast.success("Notification marked as read");
                  load();
                } catch (error) {
                  toast.error(error instanceof Error ? error.message : "Action failed");
                } finally {
                  setBusy(false);
                }
              }}
            >
              Mark read
            </Button>
          )}
        </Card>
      ))}
    </div>
  );
}
