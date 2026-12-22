import type { Recurrence } from "@/modules/execution/recurrence/recurrence";

// Today, Tomorrow and a picked date are one-off and set a date instead of a rule.
export const REPEAT_OPTIONS = [
  ["none", "Does not repeat"],
  ["days", "Specific days of the week"],
  ["weekly", "Once a week"],
  ["monthly", "Once a month"],
  ["every_other_day", "Every other day"],
  ["every_day", "Every day"],
  ["weekdays", "Weekdays only"],
  ["weekends", "Weekends only"],
] as const;

export type RepeatOption = (typeof REPEAT_OPTIONS)[number][0];

export function repeatRule(
  option: RepeatOption,
  choice: { days: number[]; monthDay: number },
  today: string,
): Recurrence | null {
  switch (option) {
    case "none":
      return null;
    case "days":
      return choice.days.length ? { kind: "weekdays", days: choice.days } : null;
    case "weekly":
      return choice.days.length ? { kind: "weekdays", days: choice.days.slice(0, 1) } : null;
    case "monthly":
      return { kind: "monthly", dayOfMonth: Math.min(31, Math.max(1, Math.trunc(choice.monthDay) || 1)) };
    case "every_other_day":
      return { kind: "every_other_day", anchor: today };
    case "every_day":
      return { kind: "every_day" };
    case "weekdays":
      return { kind: "weekdays", days: [1, 2, 3, 4, 5] };
    case "weekends":
      return { kind: "weekdays", days: [0, 6] };
  }
}
