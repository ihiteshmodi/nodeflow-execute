import { isDueOn } from "@/modules/execution/recurrence/recurrence";
import { chainGraph } from "@/modules/execution/tracking/routine-chain";
import { sessionGroup, taskStatus } from "@/modules/tasks/domain/task";
import type { AppState } from "@/modules/state/app-state";
import type { PomodoroTarget } from "./timer";

// Work that is not in the app: any name, with a category if the user picks one.
export function freeTarget(name: string, category: string): PomodoroTarget | null {
  const label = name.trim();
  return label ? { key: `free:${label}`, itemType: "free", label, ...(category ? { category } : {}) } : null;
}

const pickedTasks = (state: AppState) => {
  const picked = state.tasks
    .filter((t) => ["doing", "waiting"].includes(taskStatus(t)))
    .sort((a, b) => Number(b.starred) - Number(a.starred));
  // A task inside one that is in progress can be worked on there too.
  const inside = picked.flatMap((t) => t.steps.flatMap((s) => state.tasks.filter((c) => c.id === s.subtaskId && !c.pickedOn)));
  return [...picked, ...inside];
};

// The next steps of one picked-up task.
function taskTargets(task: AppState["tasks"][number]): PomodoroTarget[] {
  return task.steps
    .filter((s) => s.state === "ready" && s.subtaskId === undefined)
    .map((s) => ({ key: `${task.id}:${s.id}`, itemType: "task" as const, label: s.title, taskName: sessionGroup(task, s.title), stepId: s.id }));
}

export function readyTargets(state: AppState, today: string): PomodoroTarget[] {
  const routineSteps = state.routines.flatMap((routine) => {
    if (routine.kind !== "chain" || !isDueOn(routine.cadence, today)) return [];
    return chainGraph(routine.nodes, today)
      .filter((n) => n.state === "ready")
      .map((n) => ({ key: `${routine.id}:${n.id}`, itemType: "routine_chain" as const, label: n.title }));
  });

  return [...pickedTasks(state).flatMap(taskTargets), ...routineSteps];
}

// The steps to offer for what has been typed, matched on the two lines each one shows.
export function matchingTargets(targets: PomodoroTarget[], typed: string) {
  const wanted = typed.trim().toLowerCase();
  return targets.filter((t) => `${t.label} ${t.taskName ?? "Routine"}`.toLowerCase().includes(wanted));
}

// What was attached while it can still be worked on, otherwise the next step of a starred task.
export function resolveTarget(state: AppState, today: string, chosen: PomodoroTarget | null): PomodoroTarget | null {
  if (chosen?.itemType === "free") return chosen;
  const attached = readyTargets(state, today).find((t) => t.key === chosen?.key);
  if (attached) return attached;
  return pickedTasks(state).filter((t) => t.starred).flatMap(taskTargets)[0] ?? null;
}
