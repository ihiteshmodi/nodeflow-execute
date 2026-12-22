import { daysIdle } from "@/modules/execution/tracking/counters";
import { pipelineStatus } from "@/modules/execution/tracking/pipeline-status";
import type { AppState } from "@/modules/state/app-state";

export const FILTERS = [
  ["active", "Active"],
  ["waiting", "Waiting on Agent"],
  ["completed", "Completed"],
  ["icebox", "Icebox"],
] as const;

export type PipelineFilter = (typeof FILTERS)[number][0];

export function presentPipelineList(state: AppState, filter: PipelineFilter, search: string, today: string) {
  const pinned = new Set([state.frogSlots.primaryId, ...state.frogSlots.secondaryIds]);
  const needle = search.trim().toLowerCase();

  return state.pipelines
    .filter((p) => {
      const done = pipelineStatus(p) === "done";
      if (filter === "icebox") return p.icebox;
      if (p.icebox) return false;
      if (filter === "completed") return done;
      if (filter === "waiting") return p.nodes.some((n) => n.state === "initiated");
      return !done;
    })
    .filter((p) => !needle || [p.title, ...p.nodes.map((n) => n.title)].some((t) => t.toLowerCase().includes(needle)))
    .map((p) => {
      const status = pipelineStatus(p);
      const idle = daysIdle(p, today);
      // Idle time only matters while choosing what to work on next.
      const underWay = pinned.has(p.id) || status === "initiated" || status === "done";
      return {
        id: p.id,
        title: p.title,
        upNext: p.upNext,
        icebox: p.icebox,
        pinned: pinned.has(p.id),
        done: p.nodes.filter((n) => n.state === "done").length,
        total: p.nodes.length,
        steps: p.nodes.map((n) => n.title),
        idleLabel: !underWay && idle > 0 ? `Idle ${idle}d` : null,
        scheduledFor: p.scheduledFor && p.scheduledFor > today ? p.scheduledFor : null,
      };
    });
}
