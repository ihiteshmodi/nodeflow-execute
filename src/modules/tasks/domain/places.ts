import type { Step } from "./task";

// Steps with nothing before them get a place each, so a task with no order reads as a row.
// Later steps share a place with the others just as far from the start.
export function placesOf(steps: Step[]): Step[][] {
  const byId = new Map(steps.map((s) => [s.id, s]));
  const depths = new Map<string, number>();
  const depth = (step: Step): number => {
    const known = depths.get(step.id);
    if (known !== undefined) return known;
    const value = step.dependsOn.length ? 1 + Math.max(...step.dependsOn.map((id) => depth(byId.get(id)!))) : 0;
    depths.set(step.id, value);
    return value;
  };

  // A start that something follows goes last, next to what comes after it.
  const followed = new Set(steps.flatMap((s) => s.dependsOn));
  const starts = steps.filter((s) => !s.dependsOn.length).sort((a, b) => Number(followed.has(a.id)) - Number(followed.has(b.id)));
  const later: Step[][] = [];
  for (const step of steps) if (step.dependsOn.length) (later[depth(step) - 1] ??= []).push(step);
  return [...starts.map((step) => [step]), ...later];
}
