import { describe, expect, it } from "vitest";
import {
  nextWeekdayDate,
  parseQuickTaskInput,
  dueNow,
  isStale,
  scheduledLater,
  sweepAll,
  clearedToday,
  type QuickTask,
} from "./quick-tasks";
import type { Recurrence } from "@/modules/execution/recurrence/recurrence";

const TODAY = "2026-12-22"; // Tuesday

describe("parseQuickTaskInput", () => {
  it("reads a trailing weekday as the next occurrence of that day", () => {
    expect(parseQuickTaskInput("Place order Fri", TODAY)).toEqual({ title: "Place order", scheduledFor: "2026-12-25" });
  });

  it("reads Today and Tomorrow", () => {
    expect(parseQuickTaskInput("Call bank tomorrow", TODAY)).toEqual({ title: "Call bank", scheduledFor: "2026-12-23" });
  });

  it("leaves the title untouched when there is no date word", () => {
    expect(parseQuickTaskInput("Refill printer", TODAY)).toEqual({ title: "Refill printer", scheduledFor: null });
  });
});

describe("nextWeekdayDate", () => {
  it("returns today when today matches the requested weekday", () => {
    expect(nextWeekdayDate(2, TODAY)).toBe(TODAY);
  });
});

describe("quick task views", () => {
  const tasks: QuickTask[] = [
    { id: "now", title: "Pay bill", scheduledFor: null, checked: false, lastTouchedOn: TODAY },
    { id: "later", title: "Place order", scheduledFor: "2026-12-25", checked: false, lastTouchedOn: TODAY },
    { id: "stale", title: "Email landlord", scheduledFor: null, checked: false, lastTouchedOn: "2026-12-18" },
  ];

  it("Due Now excludes future-dated tasks", () => {
    expect(dueNow(tasks, TODAY).map((t) => t.id)).toEqual(["now", "stale"]);
  });

  it("Scheduled lists only future-dated tasks", () => {
    expect(scheduledLater(tasks, TODAY).map((t) => t.id)).toEqual(["later"]);
  });

  it("flags an unchecked due task untouched for 3+ days as stale", () => {
    expect(isStale(tasks[2], TODAY)).toBe(true);
    expect(isStale(tasks[0], TODAY)).toBe(false);
  });

  it("does not call a task stale on the day it comes due, however long ago it was added", () => {
    const planned: QuickTask = { id: "p", title: "Renew", scheduledFor: TODAY, checked: false, lastTouchedOn: "2026-12-01" };
    expect(isStale(planned, TODAY)).toBe(false);
    expect(isStale(planned, "2026-12-25")).toBe(true);
  });

  it("Sweep All checks every due-now task and leaves scheduled ones alone", () => {
    const swept = sweepAll(tasks, TODAY);
    expect(swept.find((t) => t.id === "now")?.checked).toBe(true);
    expect(swept.find((t) => t.id === "later")?.checked).toBe(false);
  });
});

describe("repeating quick tasks", () => {
  const base: QuickTask = { id: "w", title: "Water plants", scheduledFor: TODAY, checked: false, lastTouchedOn: TODAY };

  it.each<[string, Recurrence, string]>([
    ["every day", { kind: "every_day" }, "2026-12-23"],
    ["every other day", { kind: "every_other_day", anchor: TODAY }, "2026-12-24"],
    ["chosen weekdays", { kind: "weekdays", days: [1, 4] }, "2026-12-24"],
    ["monthly on the 5th", { kind: "monthly", dayOfMonth: 5 }, "2027-01-05"],
  ])("moves to its next date when checked: %s", (_, repeat, next) => {
    const [checked] = sweepAll([{ ...base, repeat }], TODAY);

    expect(checked).toMatchObject({ checked: false, scheduledFor: next, clearedOn: TODAY });
    expect(dueNow([checked], TODAY)).toEqual([]);
    expect(clearedToday([checked], TODAY)).toBe(1);
  });
});
