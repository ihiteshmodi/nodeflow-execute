import { dueNow } from "@/modules/execution/quick-tasks/quick-tasks";
import type { AppState } from "@/modules/state/app-state";

export interface StatusPills {
  ready: number;
  waiting: number;
  delayed: number;
  quick: number;
}

export function presentStatus(state: AppState, today: string): StatusPills {
  const active = state.pipelines.filter((p) => !p.icebox);
  const steps = active.flatMap((p) => p.nodes);
  return {
    ready: steps.filter((n) => n.state === "ready").length,
    waiting: steps.filter((n) => n.state === "initiated").length,
    delayed: active.filter((p) => p.delayCount >= 1).length,
    quick: dueNow(state.quickTasks, today).length,
  };
}
