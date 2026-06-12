// Due-date status + formatting helpers (shared by card faces, calendar,
// filters and the API tests).

export type DueStatus = "overdue" | "due-soon" | "scheduled" | "none";

/** Hours before a due date during which a card counts as "due soon". */
export const DUE_SOON_HOURS = 48;

export function dueStatus(due: string | Date | null | undefined, now: Date = new Date()): DueStatus {
  if (!due) return "none";
  const d = typeof due === "string" ? new Date(due) : due;
  if (Number.isNaN(d.getTime())) return "none";
  const diffMs = d.getTime() - now.getTime();
  if (diffMs < 0) return "overdue";
  if (diffMs <= DUE_SOON_HOURS * 3600 * 1000) return "due-soon";
  return "scheduled";
}

/** True when a due date falls within the current week (Mon–Sun) of `now`. */
export function isDueThisWeek(due: string | Date | null | undefined, now: Date = new Date()): boolean {
  if (!due) return false;
  const d = typeof due === "string" ? new Date(due) : due;
  if (Number.isNaN(d.getTime())) return false;
  const start = startOfWeek(now);
  const end = new Date(start);
  end.setDate(end.getDate() + 7);
  return d.getTime() >= start.getTime() && d.getTime() < end.getTime();
}

export function startOfWeek(now: Date): Date {
  const d = new Date(now);
  d.setHours(0, 0, 0, 0);
  const day = d.getDay(); // 0 = Sunday
  const diff = day === 0 ? 6 : day - 1; // Monday start
  d.setDate(d.getDate() - diff);
  return d;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function formatDue(due: string | Date, now: Date = new Date()): string {
  const d = typeof due === "string" ? new Date(due) : due;
  if (Number.isNaN(d.getTime())) return "";
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  const that = new Date(d);
  that.setHours(0, 0, 0, 0);
  const dayDiff = Math.round((that.getTime() - today.getTime()) / 86400000);
  if (dayDiff === 0) return "Today";
  if (dayDiff === 1) return "Tomorrow";
  if (dayDiff === -1) return "Yesterday";
  const sameYear = d.getFullYear() === now.getFullYear();
  return `${MONTHS[d.getMonth()]} ${d.getDate()}${sameYear ? "" : ` ${d.getFullYear()}`}`;
}

export function formatTimestamp(iso: string | Date): string {
  const d = typeof iso === "string" ? new Date(iso) : iso;
  if (Number.isNaN(d.getTime())) return "";
  const hh = d.getHours();
  const mm = String(d.getMinutes()).padStart(2, "0");
  const h12 = hh % 12 === 0 ? 12 : hh % 12;
  const ap = hh < 12 ? "am" : "pm";
  return `${MONTHS[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()} · ${h12}:${mm}${ap}`;
}

/** yyyy-mm-dd for <input type="date"> */
export function toDateInputValue(due: string | Date | null): string {
  if (!due) return "";
  const d = typeof due === "string" ? new Date(due) : due;
  if (Number.isNaN(d.getTime())) return "";
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/** Parse yyyy-mm-dd from a date input into a local end-of-day Date ISO. */
export function fromDateInputValue(value: string): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 17, 0, 0, 0);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString();
}
