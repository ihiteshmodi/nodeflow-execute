import { describe, expect, it } from "vitest";
import { buildState, newPipeline } from "@/modules/state/test-support";
import { readyTargets, resolveTarget } from "./targets";

const TODAY = "2026-12-22";

const state = buildState([
  newPipeline("Blog", "Draft"),
  newPipeline("Build App", "Schema", "UI"),
  () => ({
    type: "routine.create",
    kind: "chain",
    title: "Skincare",
    cadence: { kind: "every_day" },
    steps: [{ title: "Serum", dependsOn: [] }, { title: "Cream", dependsOn: [0] }],
  }),
  (s) => ({ type: "frog.pin", pipelineId: s.pipelines[1].id, role: "primary" }),
]);

describe("pomodoro targets", () => {
  it("offers every ready pipeline step and today's unlocked routine steps", () => {
    expect(readyTargets(state, TODAY).map((t) => [t.label, t.pipelineName ?? t.itemType])).toEqual([
      ["Draft", "Blog"],
      ["Schema", "Build App"],
      ["Serum", "routine_chain"],
    ]);
  });

  it("preloads the Primary Frog unless another ready step is attached", () => {
    expect(resolveTarget(state, TODAY, null)?.label).toBe("Schema");
    const draft = readyTargets(state, TODAY)[0];
    expect(resolveTarget(state, TODAY, draft)?.label).toBe("Draft");
    expect(resolveTarget(state, TODAY, { ...draft, key: "gone" })?.label).toBe("Schema");
  });
});
