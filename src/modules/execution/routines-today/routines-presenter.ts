import { isDueOn, type Recurrence } from "@/modules/execution/recurrence/recurrence";
import { chainGraph } from "@/modules/execution/tracking/routine-chain";
import { stageProgress } from "@/modules/execution/tracking/routine-stages";
import type { AppState, Routine, RoutineNode } from "@/modules/state/app-state";

export type CadenceKey = "daily" | "alternate" | "mwf" | "custom";

export const CADENCE_LABELS: Record<CadenceKey, string> = {
  daily: "Daily",
  alternate: "Alt",
  mwf: "M/W/F",
  custom: "Custom",
};

export function cadenceKey(rule: Recurrence): CadenceKey {
  if (rule.kind === "every_day") return "daily";
  if (rule.kind === "every_other_day") return "alternate";
  if (rule.kind === "weekdays" && [...rule.days].sort().join() === "1,3,5") return "mwf";
  return "custom";
}

export function cadenceFor(key: Exclude<CadenceKey, "custom">, today: string): Recurrence {
  if (key === "daily") return { kind: "every_day" };
  if (key === "alternate") return { kind: "every_other_day", anchor: today };
  return { kind: "weekdays", days: [1, 3, 5] };
}

// Each starter is followed by its own follow-ups, indented by depth.
function orderByTrack(nodes: RoutineNode[]): { node: RoutineNode; depth: number }[] {
  const seen = new Set<string>();
  const ordered: { node: RoutineNode; depth: number }[] = [];
  const visit = (node: RoutineNode, depth: number) => {
    if (seen.has(node.id)) return;
    seen.add(node.id);
    ordered.push({ node, depth });
    nodes.filter((n) => n.dependsOn.includes(node.id)).forEach((child) => visit(child, depth + 1));
  };
  nodes.filter((n) => n.dependsOn.length === 0).forEach((root) => visit(root, 0));
  return ordered;
}

const amount = (value: number, unit: string) => `${value.toFixed(1)}${unit}`;

function routineView(routine: Routine, today: string) {
  const base = { id: routine.id, title: routine.title, cadence: cadenceKey(routine.cadence) };

  if (routine.kind === "chain") {
    const graph = chainGraph(routine.nodes, today);
    const steps = orderByTrack(routine.nodes).map(({ node, depth }) => ({
      id: node.id,
      title: node.title,
      depth,
      state: graph.find((s) => s.id === node.id)?.state ?? "locked",
    }));
    return { ...base, kind: "chain" as const, steps };
  }

  const { total, target, fraction } = stageProgress(routine, today);
  return {
    ...base,
    kind: "stages" as const,
    progress: `${amount(total, routine.unit)} / ${amount(target, routine.unit)}`,
    fraction: Math.min(1, fraction),
    stages: routine.stages.map((s) => ({
      id: s.id,
      label: `${s.label} · ${amount(s.value, routine.unit)}`,
      checked: s.checkedOn === today,
    })),
  };
}

export type RoutineView = ReturnType<typeof routineView>;

export function presentRoutines(state: AppState, today: string) {
  const views = state.routines.map((r) => ({ due: isDueOn(r.cadence, today), view: routineView(r, today) }));
  return {
    due: views.filter((v) => v.due).map((v) => v.view),
    later: views.filter((v) => !v.due).map((v) => v.view),
  };
}
