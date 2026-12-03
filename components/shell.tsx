"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import { useTheme } from "next-themes";
import { useEffect, useState } from "react";
import { Menu, X, Bell, Moon, Sun } from "lucide-react";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/dashboard", label: "Dashboard" },
  {
    label: "Inventory",
    children: [
      { href: "/inventory/products", label: "All Products" },
      { href: "/inventory/products/new", label: "Add Product" },
      { href: "/inventory/stock?type=stock_in", label: "Stock In" },
      { href: "/inventory/stock?type=stock_out", label: "Stock Out" },
      { href: "/inventory/stock?type=adjustment", label: "Stock Adjustment" },
      { href: "/inventory/stock?type=transfer", label: "Stock Transfers" },
      { href: "/inventory/batches", label: "Batch Management" },
    ],
  },
  {
    label: "Expiry Management",
    children: [
      { href: "/expiry?window=30", label: "Expiring Soon" },
      { href: "/expiry?window=expired", label: "Expired Products" },
      { href: "/expiry?view=calendar", label: "Expiry Calendar" },
    ],
  },
  { href: "/categories", label: "Categories" },
  { href: "/suppliers", label: "Suppliers" },
  {
    label: "Purchases",
    children: [
      { href: "/purchases", label: "Purchase Orders" },
      { href: "/purchases/receive", label: "Receive Stock" },
    ],
  },
  { href: "/sales", label: "Sales / Stock Issues" },
  { href: "/reports", label: "Reports & Analytics" },
  { href: "/notifications", label: "Notifications" },
  { href: "/webhooks", label: "Webhook Management" },
  { href: "/users", label: "User Management" },
  { href: "/audit", label: "Audit Logs" },
  {
    label: "Settings",
    children: [
      { href: "/settings?section=profile", label: "Profile" },
      { href: "/settings?section=organization", label: "Organization" },
      { href: "/settings?section=roles", label: "Roles & Permissions" },
      { href: "/settings?section=security", label: "Security" },
      { href: "/settings?section=notifications", label: "Notification Preferences" },
    ],
  },
];

type ShellUser = { name?: string | null; email?: string | null; role?: string; organizationName?: string };

export function Shell({ user, children }: { user: ShellUser; children: React.ReactNode }) {
  const pathname = usePathname();
  const { theme, setTheme } = useTheme();
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const [query, setQuery] = useState("");

  useEffect(() => {
    api<{ unread: number }>("/api/notifications").then((data) => setUnread(data.unread)).catch(() => setUnread(0));
  }, [pathname]);

  const links = (
    <nav className="space-y-4">
      {NAV.map((item) => (
        <div key={item.label ?? item.href}>
          {item.href ? (
            <Link href={item.href} onClick={() => setOpen(false)} className={cn("block rounded-lg px-3 py-2 text-sm", pathname === item.href && "bg-white/10")}>
              {item.label}
            </Link>
          ) : (
            <>
              <p className="px-3 text-xs font-semibold uppercase tracking-wide text-white/50">{item.label}</p>
              <div className="mt-1 space-y-1">
                {item.children?.map((child) => (
                  <Link key={child.href} href={child.href} onClick={() => setOpen(false)} className="block rounded-lg px-3 py-1.5 text-sm text-white/80 hover:bg-white/10">
                    {child.label}
                  </Link>
                ))}
              </div>
            </>
          )}
        </div>
      ))}
    </nav>
  );

  return (
    <div className="min-h-screen md:grid md:grid-cols-[260px_1fr]">
      <aside className="hidden bg-sidebar text-sidebar-foreground md:block">
        <div className="sticky top-0 flex h-screen flex-col overflow-y-auto p-4">
          <Link href="/dashboard" className="mb-6 text-lg font-semibold">SmartStock</Link>
          {links}
        </div>
      </aside>
      {open && (
        <div className="fixed inset-0 z-40 bg-black/50 md:hidden" onClick={() => setOpen(false)}>
          <aside className="h-full w-72 overflow-y-auto bg-sidebar p-4 text-sidebar-foreground" onClick={(event) => event.stopPropagation()}>
            <div className="mb-4 flex items-center justify-between">
              <span className="font-semibold">SmartStock</span>
              <button onClick={() => setOpen(false)} aria-label="Close menu"><X size={18} /></button>
            </div>
            {links}
          </aside>
        </div>
      )}
      <div className="min-w-0">
        <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-border bg-background/90 px-4 py-3 backdrop-blur">
          <button className="md:hidden" onClick={() => setOpen(true)} aria-label="Open menu"><Menu size={20} /></button>
          <form action="/inventory/products" className="hidden flex-1 md:block">
            <input value={query} onChange={(event) => setQuery(event.target.value)} name="q" placeholder="Search products, SKU, barcode" className="h-10 w-full max-w-xl rounded-lg border border-border bg-card px-3 text-sm" />
          </form>
          <button className="ml-auto" aria-label="Toggle theme" onClick={() => setTheme(theme === "dark" ? "light" : "dark")}>
            {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
          </button>
          <Link href="/notifications" className="relative" aria-label="Notifications">
            <Bell size={18} />
            {unread > 0 && <span className="absolute -right-2 -top-2 rounded-full bg-danger px-1 text-[10px] text-white">{unread}</span>}
          </Link>
          <details className="relative">
            <summary className="cursor-pointer list-none rounded-lg border border-border px-3 py-2 text-sm">
              {user.name || user.email}
              <span className="ml-2 text-muted">{user.role?.replace("_", " ")}</span>
            </summary>
            <div className="absolute right-0 mt-2 w-56 rounded-xl border border-border bg-card p-3 text-sm shadow-lg">
              <p className="font-medium">{user.organizationName}</p>
              <p className="truncate text-muted">{user.email}</p>
              <Link
                href="/settings?section=profile"
                onClick={(event) => {
                  const details = event.currentTarget.closest("details");
                  if (details) details.open = false;
                }}
                className="mt-3 block rounded-md px-2 py-1.5 hover:bg-black/5 dark:hover:bg-white/10"
              >
                Profile
              </Link>
              <button
                className="mt-1 w-full rounded-md px-2 py-1.5 text-left text-danger hover:bg-red-50 dark:hover:bg-red-950/30"
                onClick={() => signOut({ callbackUrl: "/signin" })}
              >
                Log out
              </button>
            </div>
          </details>
        </header>
        <main className="mx-auto max-w-7xl p-4 md:p-6">{children}</main>
      </div>
    </div>
  );
}
