"use client";

import { FormEvent, useEffect, useState } from "react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { Button, Card, Input, Label } from "@/components/ui";

type Supplier = { _id: string; name: string; company: string; email: string; phone: string; contactPerson: string; gstNumber: string };

export default function SuppliersPage() {
  const [rows, setRows] = useState<Supplier[]>([]);
  const [orders, setOrders] = useState<string>("");
  function load() { api<Supplier[]>("/api/suppliers").then(setRows).catch((error) => toast.error(error.message)); }
  useEffect(load, []);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      await api("/api/suppliers", { method: "POST", body: JSON.stringify(Object.fromEntries(new FormData(event.currentTarget).entries())) });
      event.currentTarget.reset();
      load();
    } catch (error) { toast.error(error instanceof Error ? error.message : "Save failed"); }
  }

  return (
    <div className="space-y-4">
      <Card>
        <h1 className="text-2xl font-semibold">Suppliers</h1>
        <form onSubmit={onSubmit} className="mt-4 grid gap-3 md:grid-cols-3">
          {["name", "company", "email", "phone", "address", "gstNumber", "contactPerson"].map((field) => (
            <div key={field}><Label>{field}</Label><Input name={field} required={field === "name"} /></div>
          ))}
          <div className="flex items-end"><Button type="submit">Add supplier</Button></div>
        </form>
      </Card>
      <div className="grid gap-3 md:grid-cols-2">
        {rows.map((row) => (
          <Card key={row._id}>
            <h2 className="font-medium">{row.name}</h2>
            <p className="text-sm text-muted">{row.company} · {row.contactPerson} · {row.email} · {row.phone}</p>
            <p className="text-sm">GST {row.gstNumber || "—"}</p>
            <Button className="mt-3" variant="outline" onClick={async () => {
              const data = await api<{ orderCount: number }>(`/api/suppliers/${row._id}`);
              setOrders(`${row.name}: ${data.orderCount} purchase orders`);
            }}>Purchase history</Button>
          </Card>
        ))}
      </div>
      {orders && <p className="text-sm">{orders}</p>}
    </div>
  );
}
