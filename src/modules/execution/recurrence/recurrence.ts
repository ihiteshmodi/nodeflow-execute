export type Recurrence =
  | { kind: "once"; date: string } // YYYY-MM-DD: Today, Tomorrow, or a picked date
  | { kind: "every_day" }
  | { kind: "every_other_day"; anchor: string }
  | { kind: "every_n_days"; days: number; anchor: string }
  // days: 0 = Sunday ... 6 = Saturday. One day = weekly; [1..5] = weekdays; [0,6] = weekends.
  | { kind: "weekdays"; days: number[] }
  | { kind: "monthly"; dayOfMonth: number };

import { addDays, daysBetween, toUtcMs, weekdayOf } from "@/shared/calendar/calendar-day";

// The first day on or after `from` that the rule matches, looking up to a year ahead.
export function nextDueOn(rule: Recurrence, from: string): string | null {
  for (let offset = 0; offset <= 366; offset++) {
    const day = addDays(from, offset);
    if (isDueOn(rule, day)) return day;
  }
  return null;
}

export function isDueOn(rule: Recurrence, date: string): boolean {
  switch (rule.kind) {
    case "once":
      return rule.date === date;
    case "every_day":
      return true;
    case "every_other_day": {
      const diff = daysBetween(rule.anchor, date);
      return diff >= 0 && diff % 2 === 0;
    }
    case "every_n_days": {
      const diff = daysBetween(rule.anchor, date);
      return diff >= 0 && diff % rule.days === 0;
    }
    case "weekdays":
      return rule.days.includes(weekdayOf(date));
    case "monthly": {
      const d = new Date(toUtcMs(date));
      const lastDay = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
      return d.getUTCDate() === Math.min(rule.dayOfMonth, lastDay);
    }
  }
}
