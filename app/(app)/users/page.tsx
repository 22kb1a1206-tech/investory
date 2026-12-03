"use client";

import { FormEvent, useEffect, useState } from "react";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { ROLES } from "@/lib/rbac";
import { api } from "@/lib/api";
import { Button, Card, Input, Label } from "@/components/ui";

type Member = { id: string; name: string; email: string; role: string; emailVerified: boolean };

export default function UsersPage() {
  const [members, setMembers] = useState<Member[]>([]);
  const [pending, setPending] = useState(false);

  function load() {
    api<Member[]>("/api/users").then(setMembers).catch((error) => toast.error(error instanceof Error ? error.message : "Failed to load users"));
  }
  useEffect(load, []);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    const formEl = event.currentTarget;
    try {
      await api("/api/users", { method: "POST", body: JSON.stringify(Object.fromEntries(new FormData(formEl).entries())) });
      toast.success("User added successfully");
      formEl.reset();
      load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not add user");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="space-y-4">
      <Card>
        <h1 className="text-2xl font-semibold">Users</h1>
        <form onSubmit={onSubmit} className="mt-4 grid gap-3 md:grid-cols-2">
          <div><Label>Name</Label><Input name="name" disabled={pending} required /></div>
          <div><Label>Email</Label><Input name="email" type="email" disabled={pending} required /></div>
          <div><Label>Temporary password</Label><Input name="password" type="password" minLength={8} disabled={pending} required /></div>
          <div>
            <Label>Role</Label>
            <select name="role" disabled={pending} className="h-10 w-full rounded-lg border border-border bg-card px-3 text-sm">
              {ROLES.filter((role) => role !== "super_admin").map((role) => <option key={role}>{role}</option>)}
            </select>
          </div>
          <div className="md:col-span-2">
            <Button type="submit" disabled={pending} className="gap-2">
              {pending && <Loader2 size={15} className="animate-spin" />}
              {pending ? "Adding..." : "Add user"}
            </Button>
          </div>
        </form>
      </Card>
      {members.map((member) => (
        <Card key={member.id} className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-medium">{member.name}</h2>
            <p className="text-sm text-muted">{member.email} · {member.emailVerified ? "verified" : "unverified"}</p>
          </div>
          <select
            defaultValue={member.role}
            className="h-10 rounded-lg border border-border bg-card px-3 text-sm"
            onChange={async (event) => {
              try {
                await api(`/api/users/${member.id}`, { method: "PATCH", body: JSON.stringify({ role: event.target.value }) });
                toast.success("Role updated");
              } catch (error) {
                toast.error(error instanceof Error ? error.message : "Update failed");
                load();
              }
            }}
          >
            {ROLES.map((role) => <option key={role} value={role}>{role}</option>)}
          </select>
        </Card>
      ))}
    </div>
  );
}
