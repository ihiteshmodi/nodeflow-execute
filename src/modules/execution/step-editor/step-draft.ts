import type { StepInput } from "@/modules/state/actions";

// The editable form of a step list. Links are by key, so steps can be moved without renumbering.
export interface DraftStep {
  key: string;
  id?: string;
  title: string;
  dependsOn: string[];
}

let counter = 0;
const blank = (dependsOn: string[]): DraftStep => ({
  key: `new-${++counter}`,
  title: "",
  dependsOn,
});

export const newDraft = (): DraftStep[] => [blank([])];

export function addStep(steps: DraftStep[]): DraftStep[] {
  const last = steps.at(-1);
  return [...steps, blank(last ? [last.key] : [])];
}

export function updateStep(steps: DraftStep[], key: string, changes: Partial<DraftStep>): DraftStep[] {
  return steps.map((s) => (s.key === key ? { ...s, ...changes } : s));
}

export function removeStep(steps: DraftStep[], key: string): DraftStep[] {
  const removed = steps.find((s) => s.key === key);
  return steps
    .filter((s) => s.key !== key)
    .map((s) => ({
      ...s,
      dependsOn: [...new Set(s.dependsOn.flatMap((d) => (d === key ? (removed?.dependsOn ?? []) : [d])))],
    }));
}

// Swaps a step with its neighbour. When one waits for the other they trade places in the chain too.
export function moveStep(steps: DraftStep[], key: string, delta: -1 | 1): DraftStep[] {
  const from = steps.findIndex((s) => s.key === key);
  const to = from + delta;
  if (from < 0 || to < 0 || to >= steps.length) return steps;

  const moved = [...steps];
  [moved[from], moved[to]] = [moved[to], moved[from]];
  const [upper, lower] = from < to ? [steps[from], steps[to]] : [steps[to], steps[from]];
  if (!lower.dependsOn.includes(upper.key)) return moved;

  const trade = (k: string) => (k === upper.key ? lower.key : k === lower.key ? upper.key : k);
  return moved.map((s) => {
    const own = s.key === upper.key ? lower.dependsOn : s.key === lower.key ? upper.dependsOn : s.dependsOn;
    return { ...s, dependsOn: own.map(trade) };
  });
}

export function toggleDependency(steps: DraftStep[], key: string, dependency: string): DraftStep[] {
  return steps.map((s) => {
    if (s.key !== key) return s;
    const has = s.dependsOn.includes(dependency);
    return { ...s, dependsOn: has ? s.dependsOn.filter((d) => d !== dependency) : [...s.dependsOn, dependency] };
  });
}

interface ExistingStep {
  id: string;
  title: string;
  dependsOn: string[];
}

// Listed the way the card shows them: each starter followed by what waits for it.
export function draftFrom(nodes: ExistingStep[]): DraftStep[] {
  const ordered: ExistingStep[] = [];
  const visit = (node: ExistingStep) => {
    if (ordered.includes(node) || !node.dependsOn.every((d) => ordered.some((o) => o.id === d))) return;
    ordered.push(node);
    nodes.filter((n) => n.dependsOn.includes(node.id)).forEach(visit);
  };
  nodes.filter((n) => !n.dependsOn.length).forEach(visit);
  return ordered.map((n) => ({ key: n.id, id: n.id, title: n.title, dependsOn: n.dependsOn }));
}

export function toStepInputs(steps: DraftStep[]): StepInput[] {
  return steps.map((step) => ({
    ...(step.id ? { id: step.id } : {}),
    title: step.title.trim(),
    dependsOn: step.dependsOn.map((key) => steps.findIndex((s) => s.key === key)).sort((a, b) => a - b),
  }));
}
