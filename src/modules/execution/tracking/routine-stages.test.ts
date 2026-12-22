import { describe, expect, it } from "vitest";
import { stageProgress, type RoutineStages } from "./routine-stages";

const water: RoutineStages = {
  id: "water",
  targetTotal: 3.5,
  unit: "L",
  stages: [
    { id: "morning", label: "Morning Water", value: 1.0, checkedOn: "2026-12-22" },
    { id: "sodium", label: "Sodium-Potassium Water", value: 1.0, checkedOn: null },
    { id: "refill", label: "Afternoon/Refill Water", value: 1.5, checkedOn: null },
  ],
};

describe("stageProgress", () => {
  it("sums checked stages for today and reports the fraction of the target", () => {
    expect(stageProgress(water, "2026-12-22")).toEqual({ total: 1.0, target: 3.5, fraction: 1.0 / 3.5 });
  });

  it("treats yesterday's check-offs as reset", () => {
    expect(stageProgress(water, "2026-12-23").total).toBe(0);
  });
});
