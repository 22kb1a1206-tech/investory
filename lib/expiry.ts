export type ExpiryStatus = "none" | "expired" | "critical" | "soon" | "safe";

export type ExpiryWindow =
  | "today"
  | "7"
  | "15"
  | "30"
  | "60"
  | "expired"
  | "none";

/** Calendar date in the organization timezone, as YYYY-MM-DD. */
export function calendarDay(date: Date, timeZone: string) {
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(date);
  } catch {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: "UTC",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(date);
  }
}

export function daysUntilExpiry(expiry: Date, now: Date, timeZone: string) {
  const expiryDay = Date.parse(`${calendarDay(expiry, timeZone)}T00:00:00Z`);
  const today = Date.parse(`${calendarDay(now, timeZone)}T00:00:00Z`);
  return Math.round((expiryDay - today) / 86_400_000);
}

export function expiryStatus(expiry: Date | null | undefined, now: Date, timeZone: string): ExpiryStatus {
  if (!expiry) return "none";
  const days = daysUntilExpiry(expiry, now, timeZone);
  if (days < 0) return "expired";
  if (days <= 7) return "critical";
  if (days <= 30) return "soon";
  return "safe";
}

export function expiryWindowMatch(
  expiry: Date | null | undefined,
  window: ExpiryWindow,
  now: Date,
  timeZone: string,
) {
  if (window === "none") return !expiry;
  if (!expiry) return false;
  const days = daysUntilExpiry(expiry, now, timeZone);
  if (window === "expired") return days < 0;
  if (window === "today") return days === 0;
  const max = Number(window);
  return days >= 0 && days <= max;
}

export type FefoBatch = {
  id: string;
  quantity: number;
  reservedQuantity: number;
  expiryDate?: Date | null;
  location?: string;
};

export function sellableQuantity(batch: { quantity: number; reservedQuantity?: number }) {
  return batch.quantity - (batch.reservedQuantity ?? 0);
}

export function sortFefo<T extends { expiryDate?: Date | null }>(batches: T[]) {
  return [...batches].sort((a, b) => {
    if (!a.expiryDate && !b.expiryDate) return 0;
    if (!a.expiryDate) return 1;
    if (!b.expiryDate) return -1;
    return a.expiryDate.getTime() - b.expiryDate.getTime();
  });
}

export function allocateFefo(
  batches: FefoBatch[],
  quantity: number,
  options: { timeZone: string; now?: Date; allowExpired?: boolean; location?: string } ,
) {
  if (!Number.isFinite(quantity) || quantity <= 0) {
    throw new Error("Quantity must be greater than zero");
  }
  const now = options.now ?? new Date();
  const ordered = sortFefo(
    batches.filter((batch) => !options.location || batch.location === options.location),
  );
  let remaining = quantity;
  const allocations: { id: string; take: number }[] = [];
  for (const batch of ordered) {
    if (remaining <= 0) break;
    const expired = batch.expiryDate
      ? expiryStatus(batch.expiryDate, now, options.timeZone) === "expired"
      : false;
    if (expired && !options.allowExpired) continue;
    const available = sellableQuantity(batch);
    if (available <= 0) continue;
    const take = Math.min(available, remaining);
    allocations.push({ id: batch.id, take });
    remaining -= take;
  }
  if (remaining > 0) {
    throw new Error("Insufficient sellable stock for this product");
  }
  return allocations;
}
