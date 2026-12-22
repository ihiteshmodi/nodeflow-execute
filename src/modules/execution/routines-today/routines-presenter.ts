import type { Recurrence } from "@/modules/execution/recurrence/recurrence";
import { isDueOn } from "@/modules/execution/recurrence/recurrence";
import { chainGraph } from "@/modules/execution/tracking/routine-chain";
import { stageProgress } from "@/modules/execution/tracking/routine-stages";
import type { AppState, Routine, RoutineNode } from "@/modules/state/app-state";

export type CadenceKey = "daily" | "alternate" | "mwf" | "custom" | "interval";

export const CADENCE_LABELS: Record<CadenceKey, string> = {
  daily: "Daily",
  alternate: "Alt",
  mwf: "M/W/F",
  custom: "Pick days",
  interval: "Every N days",
};

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function cadenceKey(rule: Recurrence): CadenceKey {
  if (rule.kind === "every_day") return "daily";
  if (rule.kind === "every_other_day") return "alternate";
  if (rule.kind === "every_n_days") return "interval";
  if (rule.kind === "weekdays" && [...rule.days].sort().join() === "1,3,5") return "mwf";
  return "custom";
}

// The schedule in a few words, with its own days or interval spelled out.
export function cadenceLabel(rule: Recurrence): string {
  if (rule.kind === "every_n_days") return `Every ${rule.days} days`;
  if (rule.kind === "weekdays" && cadenceKey(rule) === "custom") return [...rule.days].sort().map((d) => DAY_NAMES[d]).join(", ");
  return CADENCE_LABELS[cadenceKey(rule)];
}

export function cadenceFor(key: "daily" | "alternate" | "mwf", today: string): Recurrence {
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
  const base = {
    id: routine.id,
    title: routine.title,
    cadence: cadenceKey(routine.cadence),
    cadenceLabel: cadenceLabel(routine.cadence),
    optional: routine.optional ?? false,
  };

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
  const views = state.routines
    .map((r) => ({ due: isDueOn(r.cadence, today), view: routineView(r, today) }))
    .sort((a, b) => Number(a.view.optional) - Number(b.view.optional));
  return {
    due: views.filter((v) => v.due).map((v) => v.view),
    later: views.filter((v) => !v.due).map((v) => v.view),
  };
}
