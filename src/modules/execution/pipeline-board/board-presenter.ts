import type { Step } from "@/modules/execution/step-graph/step-graph";
import { daysIdle } from "@/modules/execution/tracking/counters";
import { pickNextPriority } from "@/modules/execution/tracking/frog-slots";
import { pipelineStatus } from "@/modules/execution/tracking/pipeline-status";
import type { AppState, Pipeline } from "@/modules/state/app-state";
import { timeAgo } from "@/shared/calendar/time-ago";
import { layoutSteps } from "./step-layout";

export type SlotRole = "primary" | "secondary";

export function stepView(pipeline: Pipeline, step: Step, now: number) {
  const number = pipeline.nodes.indexOf(step) + 1;
  const waitingFor = step.dependsOn
    .filter((id) => pipeline.nodes.find((n) => n.id === id)?.state !== "done")
    .map((id) => `#${pipeline.nodes.findIndex((n) => n.id === id) + 1}`);

  return {
    id: step.id,
    number,
    title: step.title,
    state: step.state ?? "locked",
    lockedLabel: step.state === "locked" ? `Locked (Awaiting ${waitingFor.join(", ")})` : null,
    initiatedLabel:
      step.state === "initiated" && step.initiatedAt
        ? `Initiated - AI Agent · ${timeAgo(step.initiatedAt, now)}`
        : null,
    agentNote: step.agentNote ?? null,
    notePath: step.notePath ?? null,
    promptTemplate: step.promptTemplate ?? null,
  };
}

export type StepView = ReturnType<typeof stepView>;

export function cardView(pipeline: Pipeline, today: string, now: number) {
  const delays = pipeline.delayCount;
  return {
    id: pipeline.id,
    title: pipeline.title,
    done: pipeline.nodes.filter((n) => n.state === "done").length,
    total: pipeline.nodes.length,
    awaitingAgent: pipeline.nodes.some((n) => n.state === "initiated"),
    delays,
    delayLabel: delays >= 1 ? `Delayed ${delays}d` : null,
    deferredToday: pipeline.lastDeferredDate === today,
    nodes: pipeline.nodes.map((step) => stepView(pipeline, step, now)),
    ...layoutSteps(pipeline.nodes),
  };
}

export type CardView = ReturnType<typeof cardView>;

export function presentCandidates(state: AppState, today: string) {
  const open = state.pipelines.filter((p) => !p.icebox);
  const candidates = open.map((p) => ({
    id: p.id,
    title: p.title,
    upNext: p.upNext,
    status: pipelineStatus(p),
    daysIdle: daysIdle(p, today),
  }));
  return pickNextPriority(candidates, state.frogSlots).map((id) => candidates.find((c) => c.id === id)!);
}

export function presentBoard(state: AppState, today: string, now: number) {
  const { primaryId, secondaryIds } = state.frogSlots;
  const slot = (role: SlotRole, id: string | null | undefined) => {
    const pipeline = state.pipelines.find((p) => p.id === id);
    return { role, pipeline: pipeline ? cardView(pipeline, today, now) : null };
  };

  return {
    slots: [slot("primary", primaryId), slot("secondary", secondaryIds[0]), slot("secondary", secondaryIds[1])],
    candidates: presentCandidates(state, today),
    readySteps: state.pipelines
      .filter((p) => !p.icebox)
      .flatMap((p) =>
        p.nodes
          .filter((n) => n.state === "ready")
          .map((n) => ({ pipelineId: p.id, pipelineTitle: p.title, step: stepView(p, n, now) })),
      ),
    empty: state.pipelines.length === 0,
  };
}
