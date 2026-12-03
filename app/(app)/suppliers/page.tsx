"use client";

import { FormEvent, useEffect, useState } from "react";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { api } from "@/lib/api";
import { Button, Card, Input, Label } from "@/components/ui";

type Supplier = { _id: string; name: string; company: string; email: string; phone: string; address?: string; contactPerson: string; gstNumber: string };

export default function SuppliersPage() {
  const [rows, setRows] = useState<Supplier[]>([]);
  const [orders, setOrders] = useState<string>("");
  const [pending, setPending] = useState(false);
  const [busyId, setBusyId] = useState("");

  function load() {
    api<Supplier[]>("/api/suppliers").then(setRows).catch((error) => toast.error(error instanceof Error ? error.message : "Failed to load suppliers"));
  }
  useEffect(load, []);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    const formEl = event.currentTarget;
    try {
      await api("/api/suppliers", { method: "POST", body: JSON.stringify(Object.fromEntries(new FormData(formEl).entries())) });
      toast.success("Supplier added successfully");
      formEl.reset();
      load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Save failed");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="space-y-4">
      <Card>
        <h1 className="text-2xl font-semibold">Suppliers</h1>
        <form onSubmit={onSubmit} className="mt-4 grid gap-3 md:grid-cols-3">
          {[
            ["name", "Supplier Name"],
            ["company", "Company"],
            ["email", "Email"],
            ["phone", "Phone"],
            ["address", "Address"],
            ["gstNumber", "GST Number"],
            ["contactPerson", "Contact Person"],
          ].map(([field, label]) => (
            <div key={field}>
              <Label>{label}</Label>
              <Input name={field} type={field === "email" ? "email" : "text"} disabled={pending} required={field === "name"} />
            </div>
          ))}
          <div className="flex items-end">
            <Button type="submit" disabled={pending} className="gap-2">
              {pending && <Loader2 size={16} className="animate-spin" />}
              {pending ? "Adding..." : "Add supplier"}
            </Button>
          </div>
        </form>
      </Card>
      <div className="grid gap-3 md:grid-cols-2">
        {rows.length === 0 && <Card><p className="text-sm text-muted">No suppliers added yet.</p></Card>}
        {rows.map((row) => (
          <Card key={row._id}>
            <h2 className="font-medium">{row.name}</h2>
            <p className="text-sm text-muted">{[row.company, row.contactPerson, row.email, row.phone].filter(Boolean).join(" · ") || "No contact details"}</p>
            <p className="text-sm">GST {row.gstNumber || "—"}</p>
            <div className="mt-3 flex gap-2">
              <Button
                variant="outline"
                onClick={async () => {
                  try {
                    const data = await api<{ orderCount: number }>(`/api/suppliers/${row._id}`);
                    setOrders(`${row.name}: ${data.orderCount} purchase orders`);
                  } catch (error) {
                    toast.error(error instanceof Error ? error.message : "Failed to load purchase history");
                  }
                }}
              >
                Purchase history
              </Button>
              <Button
                variant="danger"
                disabled={busyId === row._id}
                onClick={async () => {
                  if (!window.confirm(`Delete supplier "${row.name}"?`)) return;
                  setBusyId(row._id);
                  try {
                    await api(`/api/suppliers/${row._id}`, { method: "DELETE" });
                    toast.success("Supplier deleted successfully");
                    load();
                  } catch (error) {
                    toast.error(error instanceof Error ? error.message : "Delete failed");
                  } finally {
                    setBusyId("");
                  }
                }}
              >
                {busyId === row._id ? "Deleting..." : "Delete"}
              </Button>
            </div>
          </Card>
        ))}
      </div>
      {orders && <Card><p className="text-sm font-medium">{orders}</p></Card>}
    </div>
  );
}
