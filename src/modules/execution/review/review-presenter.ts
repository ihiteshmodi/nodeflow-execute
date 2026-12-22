import type { AppState } from "@/modules/state/app-state";
import { timeAgo } from "@/shared/calendar/time-ago";

export type ReviewSelection = "queue" | { pipelineId: string; stepId: string };

export function presentReview(state: AppState, now: number, selection: ReviewSelection) {
  const queue = state.pipelines.flatMap((pipeline) =>
    pipeline.nodes
      .filter((n) => n.state === "initiated")
      .map((step) => ({
        pipelineId: pipeline.id,
        stepId: step.id,
        pipelineTitle: pipeline.title,
        stepTitle: step.title,
        ago: step.initiatedAt ? timeAgo(step.initiatedAt, now) : "",
      })),
  );

  // The queue opens straight into the only waiting step.
  const wanted = selection === "queue" ? (queue.length === 1 ? queue[0] : null) : selection;
  const item = queue.find((q) => q.pipelineId === wanted?.pipelineId && q.stepId === wanted?.stepId);
  if (!item) return { queue, detail: null };

  const pipeline = state.pipelines.find((p) => p.id === item.pipelineId)!;
  const step = pipeline.nodes.find((n) => n.id === item.stepId)!;
  const isDone = (id: string) => id === step.id || pipeline.nodes.find((n) => n.id === id)?.state === "done";
  const unlocks = pipeline.nodes.filter((n) => n.dependsOn.includes(step.id) && n.dependsOn.every(isDone));
  const finishes = pipeline.nodes.every((n) => isDone(n.id));
  const outcome = unlocks.length
    ? `to unlock ${unlocks.map((n) => n.title).join(" and ")}`
    : finishes
      ? "to complete the pipeline"
      : "so it can be marked done";

  return {
    queue,
    detail: {
      ...item,
      stepNumber: pipeline.nodes.indexOf(step) + 1,
      confirm: `Confirm the AI agent finished this step ${outcome}`,
      agentNote: step.agentNote ?? "",
    },
  };
}
