import type { StepInput } from "@/modules/state/actions";

// The editable form of a step list. Links are by key, so steps can be moved without renumbering.
export interface DraftStep {
  key: string;
  id?: string;
  title: string;
  dependsOn: string[];
  notePath: string;
  promptTemplate: string;
}

let counter = 0;
const blank = (dependsOn: string[]): DraftStep => ({
  key: `new-${++counter}`,
  title: "",
  dependsOn,
  notePath: "",
  promptTemplate: "",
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

const isLinear = (steps: DraftStep[]) =>
  steps.every((s, i) => s.dependsOn.join() === (i === 0 ? "" : steps[i - 1].key));

export function moveStep(steps: DraftStep[], key: string, delta: -1 | 1): DraftStep[] {
  const from = steps.findIndex((s) => s.key === key);
  const to = from + delta;
  if (from < 0 || to < 0 || to >= steps.length) return steps;

  const moved = [...steps];
  [moved[from], moved[to]] = [moved[to], moved[from]];
  if (isLinear(steps)) return moved.map((s, i) => ({ ...s, dependsOn: i === 0 ? [] : [moved[i - 1].key] }));

  return moved.map((s, i) => {
    const earlier = new Set(moved.slice(0, i).map((m) => m.key));
    return { ...s, dependsOn: s.dependsOn.filter((d) => earlier.has(d)) };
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
  notePath?: string;
  promptTemplate?: string;
}

export function draftFrom(nodes: ExistingStep[]): DraftStep[] {
  return nodes.map((n) => ({
    key: n.id,
    id: n.id,
    title: n.title,
    dependsOn: n.dependsOn,
    notePath: n.notePath ?? "",
    promptTemplate: n.promptTemplate ?? "",
  }));
}

export function toStepInputs(steps: DraftStep[]): StepInput[] {
  return steps.map((step) => ({
    ...(step.id ? { id: step.id } : {}),
    title: step.title.trim(),
    dependsOn: step.dependsOn.map((key) => steps.findIndex((s) => s.key === key)).sort((a, b) => a - b),
    ...(step.notePath.trim() ? { notePath: step.notePath.trim() } : {}),
    ...(step.promptTemplate.trim() ? { promptTemplate: step.promptTemplate.trim() } : {}),
  }));
}
