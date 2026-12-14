/**
 * Formatting for raw numbers from the API (totalAmount, budget, cost, billed, amount, margin).
 * Fields the API already formats ("$921", "42 coils") must be shown as-is, not passed here.
 */
const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const moneyCompact = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  notation: "compact",
  maximumFractionDigits: 1,
});

export function formatMoney(value: number | null | undefined): string {
  return typeof value === "number" && Number.isFinite(value) ? money.format(value) : "—";
}

/** Short form for charts and tight cells: $340K, $1.2M. */
export function formatMoneyCompact(value: number | null | undefined): string {
  return typeof value === "number" && Number.isFinite(value) ? moneyCompact.format(value) : "—";
}

/** `margin` and `completion` arrive as plain numbers such as 25.4. */
export function formatPercent(value: number | null | undefined, digits = 1): string {
  return typeof value === "number" && Number.isFinite(value) ? `${value.toFixed(digits)}%` : "—";
}

/** Accepts "2026-12-12" or a full ISO timestamp. Date-only strings are not shifted by timezone. */
export function formatDate(value: string | null | undefined): string {
  if (!value) return "—";
  const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(value);
  const d = new Date(dateOnly ? `${value}T00:00:00` : value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

export function formatDateTime(value: string | null | undefined): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

/** "partially_received" → "Partially received"; "PENDING_ACCEPTANCE" → "Pending acceptance". */
export function humanize(value: string | null | undefined): string {
  if (!value) return "—";
  const s = value.replace(/_/g, " ").toLowerCase();
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Value for <input type="datetime-local"> from a Date (local time, minute precision). */
export function toDateTimeLocal(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Value for <input type="date"> from a Date (local calendar day). */
export function toDateInput(d: Date): string {
  return toDateTimeLocal(d).slice(0, 10);
}
