import { describe, expect, it } from "vitest";
import { buildState, newPipeline } from "@/modules/state/test-support";
import { presentPipelineList } from "./list-presenter";

const TODAY = "2026-12-22";

const older = buildState([newPipeline("Taxes", "Collect")], "2026-12-01");
const state = buildState(
  [
    newPipeline("Build App", "Schema"),
    newPipeline("Blog", "Draft"),
    newPipeline("Someday", "Idea"),
    (s) => ({ type: "pipeline.initiateStep", pipelineId: s.pipelines[1].id, stepId: s.pipelines[1].nodes[0].id }),
    (s) => ({ type: "pipeline.completeStep", pipelineId: s.pipelines[2].id, stepId: s.pipelines[2].nodes[0].id }),
    (s) => ({ type: "pipeline.setIcebox", pipelineId: s.pipelines[3].id, icebox: true }),
  ],
  TODAY,
  older,
);

const titles = (filter: Parameters<typeof presentPipelineList>[1], search = "") =>
  presentPipelineList(state, filter, search, TODAY).map((p) => p.title);

describe("pipeline list", () => {
  it.each([
    ["active", ["Taxes", "Build App"]],
    ["waiting", ["Build App"]],
    ["completed", ["Blog"]],
    ["icebox", ["Someday"]],
  ] as const)("filters %s pipelines", (filter, expected) => {
    expect(titles(filter)).toEqual(expected);
  });

  it("searches titles and step names", () => {
    expect(titles("active", "coll")).toEqual(["Taxes"]);
  });

  it("shows idle days only for untouched pipelines that are not being worked on", () => {
    const [taxes, build] = presentPipelineList(state, "active", "", TODAY);

    expect([taxes.idleLabel, build.idleLabel]).toEqual(["Idle 21d", null]);
  });
});
