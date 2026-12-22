import { isDueOn } from "@/modules/execution/recurrence/recurrence";
import { chainGraph } from "@/modules/execution/tracking/routine-chain";
import type { AppState } from "@/modules/state/app-state";
import type { PomodoroTarget } from "./timer";

// Work that is not in the app: any name, with a category if the user picks one.
export function freeTarget(name: string, category: string): PomodoroTarget | null {
  const label = name.trim();
  return label ? { key: `free:${label}`, itemType: "free", label, ...(category ? { category } : {}) } : null;
}

export function readyTargets(state: AppState, today: string): PomodoroTarget[] {
  const steps: PomodoroTarget[] = state.pipelines
    .filter((p) => !p.icebox)
    .flatMap((p) =>
      p.nodes
        .filter((n) => n.state === "ready")
        .map((n) => ({
          key: `${p.id}:${n.id}`,
          itemType: "pipeline" as const,
          label: n.title,
          pipelineName: p.title,
          stepId: n.id,
        })),
    );

  const routineSteps = state.routines.flatMap((routine) => {
    if (routine.kind !== "chain" || !isDueOn(routine.cadence, today)) return [];
    return chainGraph(routine.nodes, today)
      .filter((n) => n.state === "ready")
      .map((n) => ({ key: `${routine.id}:${n.id}`, itemType: "routine_chain" as const, label: n.title }));
  });

  return [...steps, ...routineSteps];
}

// The attached step while it is still ready, otherwise the Primary Frog's first ready step.
export function resolveTarget(state: AppState, today: string, chosen: PomodoroTarget | null): PomodoroTarget | null {
  if (chosen?.itemType === "free") return chosen;
  const targets = readyTargets(state, today);
  const attached = targets.find((t) => t.key === chosen?.key);
  if (attached) return attached;
  const primaryId = state.frogSlots.primaryId;
  return targets.find((t) => primaryId !== null && t.key.startsWith(`${primaryId}:`)) ?? null;
}
