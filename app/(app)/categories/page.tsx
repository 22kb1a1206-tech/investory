"use client";

import { FormEvent, useEffect, useState } from "react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { Button, Card, Input, Label, TextArea } from "@/components/ui";

type Category = { _id: string; name: string; description: string; productCount: number };

export default function CategoriesPage() {
  const [rows, setRows] = useState<Category[]>([]);
  function load() { api<Category[]>("/api/categories").then(setRows).catch((error) => toast.error(error.message)); }
  useEffect(load, []);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      await api("/api/categories", { method: "POST", body: JSON.stringify(Object.fromEntries(form.entries())) });
      event.currentTarget.reset();
      load();
    } catch (error) { toast.error(error instanceof Error ? error.message : "Save failed"); }
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
      <Card>
        <h1 className="text-xl font-semibold">Add category</h1>
        <form onSubmit={onSubmit} className="mt-3 space-y-3">
          <div><Label>Name</Label><Input name="name" required /></div>
          <div><Label>Description</Label><TextArea name="description" /></div>
          <div><Label>Image URL</Label><Input name="imageUrl" /></div>
          <Button type="submit">Save</Button>
        </form>
      </Card>
      <div className="grid gap-3">
        {rows.map((row) => (
          <Card key={row._id} className="flex items-center justify-between">
            <div><h2 className="font-medium">{row.name}</h2><p className="text-sm text-muted">{row.productCount} products · {row.description}</p></div>
            <Button variant="outline" onClick={async () => { try { await api(`/api/categories/${row._id}`, { method: "DELETE" }); load(); } catch (error) { toast.error(error instanceof Error ? error.message : "Delete failed"); } }}>Delete</Button>
          </Card>
        ))}
      </div>
    </div>
  );
}
