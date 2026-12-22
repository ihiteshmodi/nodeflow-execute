import { describe, expect, it } from "vitest";
import { createAppStore } from "@/shared/client/app-store";
import { createFakeGateway } from "@/shared/client/fake-app-gateway";
import { presentReview } from "@/modules/execution/review/review-presenter";
import { buildState, newPipeline } from "@/modules/state/test-support";
import { presentBoard } from "./board-presenter";

const TODAY = "2026-12-22";
const NOW = Date.parse("2026-12-22T11:00:00.000Z");

describe("dashboard flow: hand a step to an agent, then verify it", () => {
  it("keeps the slot and shows the wait, then unlocks the next step on verify", async () => {
    const state = buildState([
      newPipeline("Build App", "Schema", "UI"),
      (s) => ({ type: "frog.pin", pipelineId: s.pipelines[0].id, role: "primary" }),
    ]);
    const app = createAppStore(createFakeGateway({ state }));
    await app.load();
    const view = () => presentBoard(app.store.get().state, TODAY, NOW);
    const { id: pipelineId } = app.store.get().state.pipelines[0];
    const [schema] = view().slots[0].pipeline!.nodes;

    await app.dispatch({ type: "pipeline.initiateStep", pipelineId, stepId: schema.id });

    expect(view().slots[0].pipeline).toMatchObject({
      awaitingAgent: true,
      nodes: [{ state: "initiated", initiatedLabel: "Initiated - AI Agent · 2h ago" }, { state: "locked" }],
    });
    expect(presentReview(app.store.get().state, NOW, "queue").detail).toMatchObject({
      pipelineTitle: "Build App",
      stepTitle: "Schema",
      stepNumber: 1,
      confirm: "Confirm the AI agent finished this step to unlock UI",
    });

    await app.dispatch({ type: "pipeline.completeStep", pipelineId, stepId: schema.id });

    expect(view().slots[0].pipeline).toMatchObject({
      awaitingAgent: false,
      done: 1,
      total: 2,
      nodes: [{ state: "done" }, { state: "ready" }],
    });
    expect(presentReview(app.store.get().state, NOW, "queue").detail).toBeNull();
  });
});

describe("frog slots", () => {
  it("shows a primary and two secondary slots, offering Up Next before the longest idle", () => {
    const old = buildState([newPipeline("Old", "a")], "2026-12-01");
    const state = buildState(
      [
        newPipeline("Fresh", "b"),
        newPipeline("Urgent", "c"),
        (s) => ({ type: "pipeline.setUpNext", pipelineId: s.pipelines[2].id, upNext: true }),
      ],
      TODAY,
      old,
    );

    const board = presentBoard(state, TODAY, NOW);

    expect(board.slots.map((s) => [s.role, s.pipeline])).toEqual([
      ["primary", null],
      ["secondary", null],
      ["secondary", null],
    ]);
    expect(board.candidates.map((c) => [c.title, c.upNext, c.daysIdle])).toEqual([
      ["Urgent", true, 0],
      ["Old", false, 21],
      ["Fresh", false, 0],
    ]);
  });
});

describe("step cards", () => {
  it("labels locked steps with what they wait for and marks delays", () => {
    const state = buildState([
      newPipeline("Build App", "Schema", "UI", "Deploy"),
      (s) => ({ type: "frog.pin", pipelineId: s.pipelines[0].id, role: "primary" }),
      (s) => ({ type: "pipeline.defer", pipelineId: s.pipelines[0].id }),
    ]);

    const { pipeline } = presentBoard(state, TODAY, NOW).slots[0];

    expect(pipeline).toMatchObject({ delayLabel: "Delayed 1d", deferredToday: true });
    expect(pipeline!.nodes.map((n) => n.lockedLabel)).toEqual([null, "Locked (Awaiting #1)", "Locked (Awaiting #2)"]);
    expect(pipeline!.edges.map((e) => e.solid)).toEqual([false, false]);
  });
});
