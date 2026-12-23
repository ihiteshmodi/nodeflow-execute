import { applyAction, type Action } from "@/modules/state/actions";
import { emptyState, type AppState } from "@/modules/state/app-state";

// Builds state by replaying real actions, so fixtures cannot drift from the reducer.
export function world(today = "2026-12-22") {
  let state: AppState = emptyState();
  let ids = 0;

  const act = (action: Action, day = today) => {
    state = applyAction(state, action, { today: day, now: `${day}T09:00:00.000Z`, newId: () => `id-${++ids}` });
  };
  const task = (title: string) => {
    const found = state.tasks.find((t) => t.title === title);
    if (!found) throw new Error(`No task called ${title}`);
    return found;
  };
  const step = (taskTitle: string, stepTitle: string) => {
    const found = task(taskTitle).steps.find((s) => s.title === stepTitle);
    if (!found) throw new Error(`No step called ${stepTitle}`);
    return found;
  };
  const ids_ = (taskTitle: string, stepTitle: string) => ({ taskId: task(taskTitle).id, stepId: step(taskTitle, stepTitle).id });

  return {
    act,
    task,
    step,
    get state() {
      return state;
    },
    // A task whose steps have no order yet, as an imported one has.
    given(title: string, options: { category?: string; steps?: string[]; ordered?: boolean; strict?: boolean; picked?: boolean } = {}) {
      const { category = "Home", steps = [], ordered = false, strict = false, picked = false } = options;
      act({
        type: "tasks.import",
        tasks: [{ title, category, details: "", links: [], source: title, steps: steps.map((s) => ({ title: s, details: "", links: [] })) }],
      });
      if (ordered) {
        for (let i = 1; i < steps.length; i++) {
          act({ type: "step.connect", taskId: task(title).id, from: step(title, steps[i - 1]).id, to: step(title, steps[i]).id });
        }
      }
      // Each step is then locked until the ones before it are done.
      if (strict) for (const name of steps) act({ type: "step.setStrict", ...ids_(title, name), strict: true });
      if (picked) act({ type: "task.pickUp", taskId: task(title).id });
    },
    finishStep: (taskTitle: string, stepTitle: string) => act({ type: "step.finish", ...ids_(taskTitle, stepTitle) }),
    addBetween(taskTitle: string, title: string, after: string, before: string) {
      act({ type: "step.add", taskId: task(taskTitle).id, title, after: [step(taskTitle, after).id], before: [step(taskTitle, before).id] });
    },
    connect(taskTitle: string, from: string, to: string) {
      act({ type: "step.connect", taskId: task(taskTitle).id, from: step(taskTitle, from).id, to: step(taskTitle, to).id });
    },
    states: (taskTitle: string) => Object.fromEntries(task(taskTitle).steps.map((s) => [s.title, s.state])),
  };
}
