"use client";

import { FormEvent, useEffect, useState } from "react";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { WEBHOOK_EVENTS } from "@/lib/events";
import { api } from "@/lib/api";
import { Button, Card, Input, Label } from "@/components/ui";

type Endpoint = { id: string; url: string; description: string; events: string[]; enabled: boolean; secretHint: string };
type Delivery = { id: string; event: string; status: string; attempts: number; lastError: string };

export default function WebhooksPage() {
  const [endpoints, setEndpoints] = useState<Endpoint[]>([]);
  const [secret, setSecret] = useState("");
  const [logs, setLogs] = useState<Delivery[]>([]);
  const [pending, setPending] = useState(false);

  function load() {
    api<{ endpoints: Endpoint[] }>("/api/webhooks")
      .then((data) => setEndpoints(data.endpoints))
      .catch((error) => toast.error(error instanceof Error ? error.message : "Failed to load webhooks"));
  }
  useEffect(load, []);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const formEl = event.currentTarget;
    const form = new FormData(formEl);
    const events = WEBHOOK_EVENTS.filter((name) => form.get(name) === "on");
    if (events.length === 0) {
      toast.error("Select at least one webhook event.");
      return;
    }
    setPending(true);
    try {
      const created = await api<{ secret: string }>("/api/webhooks", {
        method: "POST",
        body: JSON.stringify({ url: form.get("url"), description: form.get("description"), events }),
      });
      setSecret(created.secret);
      toast.success("Webhook endpoint registered");
      formEl.reset();
      load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save webhook");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="space-y-4">
      <Card>
        <h1 className="text-2xl font-semibold">Webhooks</h1>
        <p className="text-sm text-muted">The signing secret is shown once. Deliveries are signed with HMAC SHA-256 over timestamp.body.</p>
        <form onSubmit={onSubmit} className="mt-4 space-y-3">
          <div><Label>URL</Label><Input name="url" type="url" disabled={pending} required /></div>
          <div><Label>Description</Label><Input name="description" disabled={pending} /></div>
          <div className="grid gap-2 md:grid-cols-3 text-sm">
            {WEBHOOK_EVENTS.map((event) => (
              <label key={event} className="flex gap-2">
                <input type="checkbox" name={event} disabled={pending} defaultChecked={event.startsWith("stock") || event.startsWith("product")} />
                {event}
              </label>
            ))}
          </div>
          <Button type="submit" disabled={pending} className="gap-2">
            {pending && <Loader2 size={15} className="animate-spin" />}
            {pending ? "Registering..." : "Register endpoint"}
          </Button>
        </form>
        {secret && <p className="mt-3 break-all rounded-lg bg-amber-50 p-3 text-sm dark:bg-amber-950">Copy this secret now: {secret}</p>}
      </Card>
      {endpoints.map((endpoint) => (
        <Card key={endpoint.id}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-medium">{endpoint.url}</h2>
              <p className="text-sm text-muted">{endpoint.enabled ? "Enabled" : "Disabled"} · secret ends {endpoint.secretHint}</p>
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                onClick={async () => {
                  try {
                    await api(`/api/webhooks/${endpoint.id}`, {
                      method: "PATCH",
                      body: JSON.stringify({ enabled: !endpoint.enabled, url: endpoint.url, events: endpoint.events }),
                    });
                    toast.success(endpoint.enabled ? "Webhook disabled" : "Webhook enabled");
                    load();
                  } catch (error) {
                    toast.error(error instanceof Error ? error.message : "Update failed");
                  }
                }}
              >
                {endpoint.enabled ? "Disable" : "Enable"}
              </Button>
              <Button
                variant="outline"
                onClick={async () => {
                  try {
                    setLogs(await api(`/api/webhooks/${endpoint.id}/deliveries`));
                  } catch (error) {
                    toast.error(error instanceof Error ? error.message : "Failed to load delivery logs");
                  }
                }}
              >
                Logs
              </Button>
              <Button
                variant="danger"
                onClick={async () => {
                  try {
                    await api(`/api/webhooks/${endpoint.id}`, { method: "DELETE" });
                    toast.success("Webhook deleted");
                    load();
                  } catch (error) {
                    toast.error(error instanceof Error ? error.message : "Delete failed");
                  }
                }}
              >
                Delete
              </Button>
            </div>
          </div>
          <p className="mt-2 text-sm">{endpoint.events.join(", ")}</p>
        </Card>
      ))}
      {logs.length > 0 && (
        <Card>
          <h2 className="font-medium">Delivery log</h2>
          <ul className="mt-2 text-sm">
            {logs.map((log) => <li key={log.id}>{log.event} · {log.status} · attempts {log.attempts} {log.lastError}</li>)}
          </ul>
        </Card>
      )}
    </div>
  );
}
