import { describe, expect, it } from "vitest";
import { buildState } from "@/modules/state/test-support";
import { presentStatus } from "./status-presenter";

const TODAY = "2026-12-22";

describe("status pills", () => {
  it("counts picked-up tasks that are waiting or untouched", () => {
    const add = (title: string) => () => ({ type: "task.add" as const, title, category: "Home" });
    const state = buildState(
      [
        add("Parcel"),
        add("Gym bag"),
        (s) => ({ type: "task.pickUp", taskId: s.tasks[0].id }),
        (s) => ({ type: "task.pickUp", taskId: s.tasks[1].id }),
        (s) => ({ type: "step.wait", taskId: s.tasks[0].id, stepId: s.tasks[0].steps[0].id, note: "courier" }),
      ],
      "2026-12-19",
    );

    expect(presentStatus(state, TODAY)).toEqual({ waiting: 1, blocked: 0, untouched: 2 });
  });
});
