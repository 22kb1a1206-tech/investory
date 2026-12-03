"use client";

import { FormEvent, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { PERMISSIONS, ROLES, hasPermission } from "@/lib/rbac";
import { api } from "@/lib/api";
import { Button, Card, Input, Label } from "@/components/ui";

const PREF_KEYS = [
  "emailLowStock",
  "emailOutOfStock",
  "emailExpiring",
  "emailExpired",
  "emailPurchase",
  "emailStockReceived",
  "inApp",
] as const;

const DEFAULT_PREFS: Record<string, boolean> = {
  emailLowStock: true,
  emailOutOfStock: true,
  emailExpiring: true,
  emailExpired: true,
  emailPurchase: true,
  emailStockReceived: true,
  inApp: true,
};

export function SettingsView() {
  const params = useSearchParams();
  const { update: updateSession } = useSession();
  const section = params.get("section") ?? "profile";
  const [settings, setSettings] = useState<{
    profile: { name: string; email: string; role: string };
    organization: { name: string; timezone: string; currency: string; allowNegativeStock: boolean; expiredStockPolicy: string };
  } | null>(null);
  const [prefs, setPrefs] = useState<Record<string, boolean>>(DEFAULT_PREFS);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    api<NonNullable<typeof settings>>("/api/settings")
      .then(setSettings)
      .catch((error) => toast.error(error instanceof Error ? error.message : "Failed to load settings"));
    api<Record<string, unknown>>("/api/notification-preferences")
      .then((data) => {
        const next: Record<string, boolean> = { ...DEFAULT_PREFS };
        for (const key of PREF_KEYS) {
          if (typeof data[key] === "boolean") next[key] = data[key] as boolean;
        }
        setPrefs(next);
      })
      .catch(() => undefined);
  }, []);

  async function save(event: FormEvent<HTMLFormElement>, target: string) {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    const formEl = event.currentTarget;
    const body = Object.fromEntries(new FormData(formEl).entries());
    const payload =
      target === "organization"
        ? { ...body, allowNegativeStock: body.allowNegativeStock === "on" }
        : target === "notifications"
          ? Object.fromEntries(PREF_KEYS.map((key) => [key, prefs[key] !== false]))
          : body;
    try {
      if (target === "notifications") {
        await api("/api/notification-preferences", { method: "PUT", body: JSON.stringify(payload) });
        toast.success("Notification preferences saved");
      } else {
        await api(`/api/settings?section=${target === "security" ? "password" : target === "profile" ? "profile" : ""}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        });
        if (target === "profile" && typeof body.name === "string") {
          await updateSession({ name: body.name });
          setSettings((prev) => (prev ? { ...prev, profile: { ...prev.profile, name: String(body.name) } } : prev));
        }
        if (target === "security") {
          formEl.reset();
        }
        toast.success(
          target === "profile"
            ? "Profile updated successfully"
            : target === "security"
              ? "Password updated successfully"
              : "Organization settings saved",
        );
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Save failed");
    } finally {
      setPending(false);
    }
  }

  if (!settings) return <p className="text-muted">Loading settings…</p>;
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold capitalize">{section.replace("-", " ")}</h1>
      {section === "profile" && (
        <Card>
          <form onSubmit={(event) => save(event, "profile")} className="space-y-3">
            <Label>Name</Label>
            <Input name="name" defaultValue={settings.profile.name} disabled={pending} required minLength={2} />
            <p className="text-sm text-muted">{settings.profile.email} · {settings.profile.role}</p>
            <Button type="submit" disabled={pending} className="gap-2">
              {pending && <Loader2 size={15} className="animate-spin" />}
              {pending ? "Saving..." : "Save profile"}
            </Button>
          </form>
        </Card>
      )}
      {section === "organization" && (
        <Card>
          <form onSubmit={(event) => save(event, "organization")} className="grid gap-3 md:grid-cols-2">
            <div><Label>Name</Label><Input name="name" defaultValue={settings.organization.name} disabled={pending} required /></div>
            <div><Label>Timezone</Label><Input name="timezone" defaultValue={settings.organization.timezone} disabled={pending} required /></div>
            <div><Label>Currency</Label><Input name="currency" defaultValue={settings.organization.currency} maxLength={3} disabled={pending} required /></div>
            <div>
              <Label>Expired stock policy</Label>
              <select name="expiredStockPolicy" defaultValue={settings.organization.expiredStockPolicy} disabled={pending} className="h-10 w-full rounded-lg border border-border bg-card px-3 text-sm">
                <option value="block">Block expired issues</option>
                <option value="admin_override">Allow audited admin override</option>
              </select>
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="allowNegativeStock" defaultChecked={settings.organization.allowNegativeStock} disabled={pending} /> Allow negative stock
            </label>
            <div className="md:col-span-2">
              <Button type="submit" disabled={pending} className="gap-2">
                {pending && <Loader2 size={15} className="animate-spin" />}
                {pending ? "Saving..." : "Save organization"}
              </Button>
            </div>
          </form>
        </Card>
      )}
      {section === "security" && (
        <Card>
          <form onSubmit={(event) => save(event, "security")} className="space-y-3">
            <div><Label>Current password</Label><Input name="currentPassword" type="password" disabled={pending} required /></div>
            <div><Label>New password</Label><Input name="newPassword" type="password" minLength={8} disabled={pending} required /></div>
            <Button type="submit" disabled={pending} className="gap-2">
              {pending && <Loader2 size={15} className="animate-spin" />}
              {pending ? "Updating..." : "Update password"}
            </Button>
          </form>
        </Card>
      )}
      {section === "notifications" && (
        <Card>
          <form onSubmit={(event) => save(event, "notifications")} className="space-y-2 text-sm">
            {PREF_KEYS.map((key) => (
              <label key={key} className="flex gap-2">
                <input
                  type="checkbox"
                  disabled={pending}
                  checked={prefs[key] !== false}
                  onChange={(event) => setPrefs((current) => ({ ...current, [key]: event.target.checked }))}
                />
                {key}
              </label>
            ))}
            <div className="pt-2">
              <Button type="submit" disabled={pending} className="gap-2">
                {pending && <Loader2 size={15} className="animate-spin" />}
                {pending ? "Saving..." : "Save preferences"}
              </Button>
            </div>
          </form>
        </Card>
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
