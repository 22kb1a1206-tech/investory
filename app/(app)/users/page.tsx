"use client";

import { FormEvent, useEffect, useState } from "react";
import { toast } from "sonner";
import { ROLES } from "@/lib/rbac";
import { api } from "@/lib/api";
import { Button, Card, Input, Label } from "@/components/ui";

type Member = { id: string; name: string; email: string; role: string; emailVerified: boolean };

export default function UsersPage() {
  const [members, setMembers] = useState<Member[]>([]);
  function load() { api<Member[]>("/api/users").then(setMembers).catch((error) => toast.error(error.message)); }
  useEffect(load, []);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      await api("/api/users", { method: "POST", body: JSON.stringify(Object.fromEntries(new FormData(event.currentTarget).entries())) });
      toast.success("User added");
      load();
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not add user"); }
  }

  return (
    <div className="space-y-4">
      <Card>
        <h1 className="text-2xl font-semibold">Users</h1>
        <form onSubmit={onSubmit} className="mt-4 grid gap-3 md:grid-cols-2">
          <div><Label>Name</Label><Input name="name" required /></div>
          <div><Label>Email</Label><Input name="email" type="email" required /></div>
          <div><Label>Temporary password</Label><Input name="password" type="password" minLength={8} required /></div>
          <div><Label>Role</Label><select name="role" className="h-10 w-full rounded-lg border border-border bg-card px-3 text-sm">{ROLES.filter((role) => role !== "super_admin").map((role) => <option key={role}>{role}</option>)}</select></div>
          <Button type="submit">Add user</Button>
        </form>
      </Card>
      {members.map((member) => (
        <Card key={member.id} className="flex flex-wrap items-center justify-between gap-3">
          <div><h2 className="font-medium">{member.name}</h2><p className="text-sm text-muted">{member.email} · {member.emailVerified ? "verified" : "unverified"}</p></div>
          <select defaultValue={member.role} className="h-10 rounded-lg border border-border bg-card px-3 text-sm" onChange={async (event) => {
            try { await api(`/api/users/${member.id}`, { method: "PATCH", body: JSON.stringify({ role: event.target.value }) }); toast.success("Role updated"); }
            catch (error) { toast.error(error instanceof Error ? error.message : "Update failed"); load(); }
          }}>
            {ROLES.map((role) => <option key={role} value={role}>{role}</option>)}
          </select>
        </Card>
      ))}
    </div>
  );
}
