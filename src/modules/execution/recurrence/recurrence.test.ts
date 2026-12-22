import { describe, expect, it } from "vitest";
import { isDueOn, type Recurrence } from "./recurrence";

// 2026-12-22 is a Tuesday (getUTCDay() === 2).
const TUE = "2026-12-22";

describe("isDueOn", () => {
  it("a one-off date is due only on that day", () => {
    const rule: Recurrence = { kind: "once", date: "2026-12-25" };
    expect(isDueOn(rule, "2026-12-25")).toBe(true);
    expect(isDueOn(rule, TUE)).toBe(false);
  });

  it("weekday rules match the chosen days of the week", () => {
    const monWedFri: Recurrence = { kind: "weekdays", days: [1, 3, 5] };
    expect(isDueOn(monWedFri, "2026-12-21")).toBe(true); // Mon
    expect(isDueOn(monWedFri, TUE)).toBe(false);
  });

  it("weekdays-only and weekends-only are weekday rules", () => {
    expect(isDueOn({ kind: "weekdays", days: [1, 2, 3, 4, 5] }, TUE)).toBe(true);
    expect(isDueOn({ kind: "weekdays", days: [0, 6] }, TUE)).toBe(false);
    expect(isDueOn({ kind: "weekdays", days: [0, 6] }, "2026-12-26")).toBe(true); // Sat
  });

  it("every other day alternates from its anchor date", () => {
    const rule: Recurrence = { kind: "every_other_day", anchor: "2026-12-20" };
    expect(isDueOn(rule, "2026-12-20")).toBe(true);
    expect(isDueOn(rule, "2026-12-21")).toBe(false);
    expect(isDueOn(rule, "2026-12-22")).toBe(true);
    expect(isDueOn(rule, "2026-12-19")).toBe(false); // before the anchor
  });

  it("monthly on a date falls back to the last day in shorter months", () => {
    const rule: Recurrence = { kind: "monthly", dayOfMonth: 31 };
    expect(isDueOn(rule, "2026-01-31")).toBe(true);
    expect(isDueOn(rule, "2026-02-28")).toBe(true);
    expect(isDueOn(rule, "2026-02-27")).toBe(false);
  });

  it("every day is always due", () => {
    expect(isDueOn({ kind: "every_day" }, TUE)).toBe(true);
  });
});
