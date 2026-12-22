export type StepState = "locked" | "ready" | "initiated" | "done";

export interface Step {
  id: string;
  title: string;
  dependsOn: string[];
  state?: StepState;
  initiatedAt?: string;
  agentNote?: string;
  doneAt?: string;
  notePath?: string; // Obsidian note linked to the step
  promptTemplate?: string; // prompt to hand to an AI agent
}

// Steps with no prerequisites start ready; everything else starts locked.
export function startGraph(steps: Step[]): Step[] {
  return steps.map((step) => ({
    ...step,
    state: step.dependsOn.length === 0 ? "ready" : "locked",
  }));
}

function requireStep(steps: Step[], id: string): Step {
  const step = steps.find((s) => s.id === id);
  if (!step) throw new Error(`Unknown step: ${id}`);
  return step;
}

// Marks a step done and unlocks any dependent whose prerequisites are now all done.
export function completeStep(steps: Step[], id: string, at: string): Step[] {
  const target = requireStep(steps, id);
  if (target.state === "locked") throw new Error(`Step is locked: ${id}`);
  if (target.state === "done") return steps;

  const done = steps.map((s) => (s.id === id ? { ...s, state: "done" as const, doneAt: at } : s));
  return done.map((s) => {
    if (s.state !== "locked") return s;
    const allDone = s.dependsOn.every((dep) => done.find((d) => d.id === dep)?.state === "done");
    return allDone ? { ...s, state: "ready" as const } : s;
  });
}

export function initiateStep(steps: Step[], id: string, at: string, agentNote?: string): Step[] {
  const target = requireStep(steps, id);
  if (target.state !== "ready") throw new Error(`Only ready steps can be initiated: ${id}`);
  return steps.map((s) =>
    s.id === id ? { ...s, state: "initiated" as const, initiatedAt: at, agentNote } : s,
  );
}
