"use client";

import { FormEvent, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { PERMISSIONS, ROLES, hasPermission } from "@/lib/rbac";
import { api } from "@/lib/api";
import { Button, Card, Input, Label } from "@/components/ui";

export function SettingsView() {
  const params = useSearchParams();
  const section = params.get("section") ?? "profile";
  const [settings, setSettings] = useState<{ profile: { name: string; email: string; role: string }; organization: { name: string; timezone: string; currency: string; allowNegativeStock: boolean; expiredStockPolicy: string } } | null>(null);
  const [prefs, setPrefs] = useState<Record<string, boolean>>({});

  useEffect(() => {
    api<NonNullable<typeof settings>>("/api/settings").then(setSettings).catch((error) => toast.error(error.message));
    api<Record<string, boolean>>("/api/notification-preferences").then(setPrefs).catch(() => undefined);
  }, []);

  async function save(event: FormEvent<HTMLFormElement>, target: string) {
    event.preventDefault();
    const body = Object.fromEntries(new FormData(event.currentTarget).entries());
    const payload = target === "organization" ? { ...body, allowNegativeStock: body.allowNegativeStock === "on" } : target === "notifications" ? Object.fromEntries(Object.entries(prefs)) : body;
    try {
      if (target === "notifications") await api("/api/notification-preferences", { method: "PUT", body: JSON.stringify(payload) });
      else await api(`/api/settings?section=${target === "security" ? "password" : target === "profile" ? "profile" : ""}`, { method: "PATCH", body: JSON.stringify(payload) });
      toast.success("Saved");
    } catch (error) { toast.error(error instanceof Error ? error.message : "Save failed"); }
  }

  if (!settings) return <p className="text-muted">Loading settings…</p>;
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold capitalize">{section.replace("-", " ")}</h1>
      {section === "profile" && (
        <Card><form onSubmit={(event) => save(event, "profile")} className="space-y-3"><Label>Name</Label><Input name="name" defaultValue={settings.profile.name} /><p className="text-sm text-muted">{settings.profile.email} · {settings.profile.role}</p><Button type="submit">Save profile</Button></form></Card>
      )}
      {section === "organization" && (
        <Card><form onSubmit={(event) => save(event, "organization")} className="grid gap-3 md:grid-cols-2">
          <div><Label>Name</Label><Input name="name" defaultValue={settings.organization.name} /></div>
          <div><Label>Timezone</Label><Input name="timezone" defaultValue={settings.organization.timezone} /></div>
          <div><Label>Currency</Label><Input name="currency" defaultValue={settings.organization.currency} maxLength={3} /></div>
          <div><Label>Expired stock policy</Label><select name="expiredStockPolicy" defaultValue={settings.organization.expiredStockPolicy} className="h-10 w-full rounded-lg border border-border bg-card px-3 text-sm"><option value="block">Block expired issues</option><option value="admin_override">Allow audited admin override</option></select></div>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="allowNegativeStock" defaultChecked={settings.organization.allowNegativeStock} /> Allow negative stock</label>
          <Button type="submit">Save organization</Button>
        </form></Card>
      )}
      {section === "security" && (
        <Card><form onSubmit={(event) => save(event, "security")} className="space-y-3"><Label>Current password</Label><Input name="currentPassword" type="password" required /><Label>New password</Label><Input name="newPassword" type="password" minLength={8} required /><Button type="submit">Update password</Button></form></Card>
      )}
      {section === "notifications" && (
        <Card><form onSubmit={(event) => save(event, "notifications")} className="space-y-2 text-sm">
          {["emailLowStock", "emailOutOfStock", "emailExpiring", "emailExpired", "emailPurchase", "emailStockReceived", "inApp"].map((key) => (
            <label key={key} className="flex gap-2"><input type="checkbox" checked={prefs[key] !== false} onChange={(event) => setPrefs((current) => ({ ...current, [key]: event.target.checked }))} />{key}</label>
          ))}
          <Button type="submit">Save preferences</Button>
        </form></Card>
      )}
      {section === "roles" && (
        <Card>
          <h2 className="font-medium">Role permissions</h2>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr><th className="p-2 text-left">Permission</th>{ROLES.map((role) => <th key={role} className="p-2">{role}</th>)}</tr></thead>
              <tbody>{PERMISSIONS.map((permission) => <tr key={permission} className="border-t border-border"><td className="p-2">{permission}</td>{ROLES.map((role) => <td key={role} className="p-2 text-center">{hasPermission(role, permission) ? "Yes" : "—"}</td>)}</tr>)}</tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
