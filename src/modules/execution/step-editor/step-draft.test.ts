import { describe, expect, it } from "vitest";
import { addStep, draftFrom, moveStep, newDraft, removeStep, toStepInputs, toggleDependency, updateStep, type DraftStep } from "./step-draft";

const titled = (...titles: string[]): DraftStep[] =>
  titles.reduce<DraftStep[]>((steps, title, i) => {
    const next = i === 0 ? newDraft() : addStep(steps);
    return updateStep(next, next[i].key, { title });
  }, []);

const shape = (steps: DraftStep[]) => toStepInputs(steps).map((s) => `${s.title}:${s.dependsOn.join()}`);

describe("step draft", () => {
  it("adds steps as a linear chain", () => {
    expect(shape(titled("a", "b", "c"))).toEqual(["a:", "b:0", "c:1"]);
  });

  it("keeps a linear chain linear when steps are reordered", () => {
    const steps = titled("a", "b", "c");

    expect(shape(moveStep(steps, steps[2].key, -1))).toEqual(["a:", "c:0", "b:1"]);
  });

  it("supports branches, and drops a dependency that would point forwards after a move", () => {
    let steps = titled("ui", "test", "deploy");
    steps = toggleDependency(steps, steps[2].key, steps[1].key);
    steps = toggleDependency(steps, steps[2].key, steps[0].key);
    expect(shape(steps)).toEqual(["ui:", "test:0", "deploy:0"]);

    expect(shape(moveStep(steps, steps[0].key, 1))).toEqual(["test:", "ui:", "deploy:1"]);
  });

  it("hands a removed step's prerequisites to the steps that waited for it", () => {
    const steps = titled("a", "b", "c");

    expect(shape(removeStep(steps, steps[1].key))).toEqual(["a:", "c:0"]);
  });

  it("round-trips existing steps, keeping their ids and links", () => {
    const steps = draftFrom([
      { id: "s1", title: "Serum", dependsOn: [] },
      { id: "s2", title: "Cream", dependsOn: ["s1"] },
    ]);

    expect(toStepInputs(steps)).toEqual([
      { id: "s1", title: "Serum", dependsOn: [] },
      { id: "s2", title: "Cream", dependsOn: [0] },
    ]);
  });
});
