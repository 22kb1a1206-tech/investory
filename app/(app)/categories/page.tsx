"use client";

import { FormEvent, useEffect, useState } from "react";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { api } from "@/lib/api";
import { Button, Card, Input, Label, TextArea } from "@/components/ui";

type Category = { _id: string; name: string; description: string; imageUrl?: string; productCount: number };

export default function CategoriesPage() {
  const [rows, setRows] = useState<Category[]>([]);
  const [pending, setPending] = useState(false);
  const [busyId, setBusyId] = useState("");
  const [editing, setEditing] = useState<Category | null>(null);

  function load() {
    api<Category[]>("/api/categories").then(setRows).catch((error) => toast.error(error instanceof Error ? error.message : "Failed to load categories"));
  }
  useEffect(load, []);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    const formEl = event.currentTarget;
    const form = new FormData(formEl);
    try {
      if (editing) {
        await api(`/api/categories/${editing._id}`, { method: "PATCH", body: JSON.stringify(Object.fromEntries(form.entries())) });
        toast.success("Category updated successfully");
        setEditing(null);
      } else {
        await api("/api/categories", { method: "POST", body: JSON.stringify(Object.fromEntries(form.entries())) });
        toast.success("Category created successfully");
      }
      formEl.reset();
      load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Save failed");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[340px_1fr]">
      <Card>
        <h1 className="text-xl font-semibold">{editing ? "Edit category" : "Add category"}</h1>
        <form key={editing?._id ?? "new"} onSubmit={onSubmit} className="mt-3 space-y-3">
          <div><Label>Name</Label><Input name="name" defaultValue={editing?.name ?? ""} disabled={pending} required /></div>
          <div><Label>Description</Label><TextArea name="description" defaultValue={editing?.description ?? ""} disabled={pending} /></div>
          <div><Label>Image URL</Label><Input name="imageUrl" defaultValue={editing?.imageUrl ?? ""} disabled={pending} /></div>
          <div className="flex gap-2">
            <Button type="submit" disabled={pending} className="gap-2">
              {pending && <Loader2 size={15} className="animate-spin" />}
              {pending ? "Saving..." : editing ? "Update" : "Save"}
            </Button>
            {editing && (
              <Button type="button" variant="outline" disabled={pending} onClick={() => setEditing(null)}>Cancel</Button>
            )}
          </div>
        </form>
      </Card>
      <div className="grid gap-3">
        {rows.length === 0 && <Card><p className="text-sm text-muted">No categories created yet.</p></Card>}
        {rows.map((row) => (
          <Card key={row._id} className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-medium">{row.name}</h2>
              <p className="text-sm text-muted">{row.productCount} products{row.description ? ` · ${row.description}` : ""}</p>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setEditing(row)}>Edit</Button>
              <Button
                variant="outline"
                disabled={busyId === row._id}
                onClick={async () => {
                  setBusyId(row._id);
                  try {
                    await api(`/api/categories/${row._id}`, { method: "DELETE" });
                    toast.success("Category deleted successfully");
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
    </div>
  );
}
