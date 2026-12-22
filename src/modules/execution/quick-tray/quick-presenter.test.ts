import { describe, expect, it } from "vitest";
import { buildState } from "@/modules/state/test-support";
import { presentQuickTray } from "./quick-presenter";

const TODAY = "2026-12-22"; // Tuesday

describe("quick tasks tray", () => {
  it("splits due, upcoming and cleared tasks and tags the ones scheduled for today", () => {
    const earlier = buildState(
      [() => ({ type: "quick.add", text: "Renew domain", scheduledFor: TODAY }), () => ({ type: "quick.add", text: "Email landlord" })],
      "2026-12-18",
    );
    const state = buildState(
      [
        () => ({ type: "quick.add", text: "Call bank" }),
        () => ({ type: "quick.add", text: "Place order Fri" }),
        () => ({ type: "quick.add", text: "Water plants", repeat: { kind: "weekdays", days: [1, 2, 3, 4, 5] } }),
        (s) => ({ type: "quick.check", quickTaskId: s.quickTasks[2].id }),
      ],
      TODAY,
      earlier,
    );

    const tray = presentQuickTray(state, TODAY);

    expect(tray.due.map((t) => [t.title, t.tag, t.stale, t.repeat])).toEqual([
      ["Renew domain", "Scheduled for today", false, null],
      ["Email landlord", null, true, null],
      ["Water plants", null, false, "Weekdays"],
    ]);
    expect(tray.upcoming.map((t) => [t.title, t.date])).toEqual([["Place order", "Fri 25 Dec"]]);
    expect(tray.cleared).toBe(1);
  });
});
