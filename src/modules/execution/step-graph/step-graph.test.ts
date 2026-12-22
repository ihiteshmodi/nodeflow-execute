import { describe, expect, it } from "vitest";
import { completeStep, initiateStep, startGraph, type Step } from "./step-graph";

const NOW = new Date("2026-12-22T09:00:00");

// Kojic routine: two parallel starters, each followed by its own moisturizer.
const kojicSteps: Step[] = [
  { id: "kojic-body", title: "Apply Kojic on body", dependsOn: [] },
  { id: "kojic-lips", title: "Apply Kojic on lips", dependsOn: [] },
  { id: "moist-body", title: "Apply moisturizer on body", dependsOn: ["kojic-body"] },
  { id: "moist-lips", title: "Apply moisturizer on lips", dependsOn: ["kojic-lips"] },
];

describe("startGraph", () => {
  it("marks steps with no dependencies ready and everything else locked", () => {
    const steps = startGraph(kojicSteps);
    expect(steps.map((s) => [s.id, s.state])).toEqual([
      ["kojic-body", "ready"],
      ["kojic-lips", "ready"],
      ["moist-body", "locked"],
      ["moist-lips", "locked"],
    ]);
  });
});

describe("completeStep", () => {
  it("unlocks only the dependent step whose own prerequisites are all done", () => {
    const steps = completeStep(startGraph(kojicSteps), "kojic-body", NOW);
    expect(steps.find((s) => s.id === "moist-body")?.state).toBe("ready");
    expect(steps.find((s) => s.id === "moist-lips")?.state).toBe("locked");
    expect(steps.find((s) => s.id === "kojic-body")?.doneAt).toEqual(NOW);
  });

  it("refuses to complete a locked step", () => {
    expect(() => completeStep(startGraph(kojicSteps), "moist-body", NOW)).toThrow(/locked/);
  });
});

describe("initiateStep", () => {
  it("moves a ready step to initiated and records when and why", () => {
    const steps = initiateStep(startGraph(kojicSteps), "kojic-lips", NOW, "agent started");
    const step = steps.find((s) => s.id === "kojic-lips");
    expect(step).toMatchObject({ state: "initiated", initiatedAt: NOW, agentNote: "agent started" });
  });

  it("keeps the step's unlocked successor locked until it is verified", () => {
    const steps = initiateStep(startGraph(kojicSteps), "kojic-lips", NOW);
    expect(steps.find((s) => s.id === "moist-lips")?.state).toBe("locked");
  });
});
