const DAY_MS = 24 * 60 * 60 * 1000;

// Calendar days are YYYY-MM-DD strings. Arithmetic runs in UTC so the local timezone cannot shift them.
export function toUtcMs(date: string): number {
  const [y, m, d] = date.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}

export function addDays(date: string, days: number): string {
  return new Date(toUtcMs(date) + days * DAY_MS).toISOString().slice(0, 10);
}

export function daysBetween(from: string, to: string): number {
  return Math.round((toUtcMs(to) - toUtcMs(from)) / DAY_MS);
}

export function weekdayOf(date: string): number {
  return new Date(toUtcMs(date)).getUTCDay();
}

// "Fri 25 Dec", independent of the machine's locale.
export function formatDay(date: string): string {
  const d = new Date(toUtcMs(date));
  const weekday = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][d.getUTCDay()];
  const month = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][d.getUTCMonth()];
  return `${weekday} ${d.getUTCDate()} ${month}`;
}

// The user's local calendar day, used for "today" when a request arrives.
export function localDate(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

// Routines can roll over later than midnight, so a late night still counts as the day it started.
export function routineDate(date: Date, resetHour: number): string {
  return localDate(new Date(date.getTime() - resetHour * 60 * 60 * 1000));
}
