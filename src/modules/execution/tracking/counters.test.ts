import { describe, expect, it } from "vitest";
import { deferToTomorrow, daysIdle, resetCompletion } from "./counters";

describe("deferToTomorrow", () => {
  it("increments delayCount and records today as the last deferral", () => {
    const task = deferToTomorrow({ id: "a", delayCount: 1, lastDeferredDate: "2026-12-20" }, "2026-12-21");
    expect(task).toMatchObject({ delayCount: 2, lastDeferredDate: "2026-12-21" });
  });
});

describe("resetCompletion", () => {
  it("resets delayCount to zero when the task is completed", () => {
    expect(resetCompletion({ id: "a", delayCount: 3, lastDeferredDate: "2026-12-21" }).delayCount).toBe(0);
  });
});

describe("daysIdle", () => {
  it("counts calendar days since the last touch", () => {
    expect(daysIdle({ lastTouchedOn: "2026-12-18", icebox: false, scheduledFor: null }, "2026-12-22")).toBe(4);
  });

  it("is paused for icebox items", () => {
    expect(daysIdle({ lastTouchedOn: "2026-12-18", icebox: true, scheduledFor: null }, "2026-12-22")).toBe(0);
  });

  it("is paused while the item is scheduled for a future day", () => {
    expect(daysIdle({ lastTouchedOn: "2026-12-18", icebox: false, scheduledFor: "2026-12-25" }, "2026-12-22")).toBe(0);
  });
});
