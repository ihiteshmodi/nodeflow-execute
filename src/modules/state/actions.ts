import { isDueOn, type Recurrence } from "@/modules/execution/recurrence/recurrence";
import { chainGraph } from "@/modules/execution/tracking/routine-chain";
import { stageProgress, type RoutineStage } from "@/modules/execution/tracking/routine-stages";
import { MAX_PLANNED_MINUTES } from "@/modules/pomodoro/log-session/session-limits";
import { applyTaskAction, type TaskAction } from "@/modules/tasks/domain/task-actions";
import { ActionError } from "@/shared/errors/action-error";
import { type AppState, type Routine, type Settings } from "./app-state";
import { describe, remember, takeBack } from "./undo";

export { ActionError };

export interface ActionContext {
  today: string; // YYYY-MM-DD
  routineDay?: string; // differs from today before the reset hour; defaults to today
  now: string; // ISO timestamp
  newId: () => string;
}

// `dependsOn` holds positions of earlier steps. An `id` keeps an existing step's progress through an edit.
export type StepInput = { id?: string; title: string; dependsOn: number[] };
export type StageInput = { id?: string; label: string; value: number };
type RoutineInput = { title: string; cadence: Recurrence } & (
  | { kind: "chain"; steps: StepInput[] }
  | { kind: "stages"; targetTotal: number; unit: string; stages: StageInput[] }
);

export type Action =
  | TaskAction
  | ({ type: "routine.create" } & RoutineInput)
  | ({ type: "routine.update"; routineId: string } & RoutineInput)
  | { type: "routine.checkNode"; routineId: string; nodeId: string }
  | { type: "routine.checkStage"; routineId: string; stageId: string }
  | { type: "routine.setCadence"; routineId: string; cadence: Recurrence }
  | { type: "settings.update"; settings: Settings }
  | { type: "undo" };

function findRoutine<T extends Routine["kind"]>(state: AppState, id: string, kind: T) {
  const routine = state.routines.find((r) => r.id === id);
  if (!routine) throw new ActionError(`Unknown routine: ${id}`);
  if (routine.kind !== kind) throw new ActionError(`Routine ${routine.title} is not a ${kind} routine`);
  return routine as Extract<Routine, { kind: T }>;
}

function replaceRoutine(state: AppState, routine: Routine): AppState {
  return { ...state, routines: state.routines.map((r) => (r.id === routine.id ? routine : r)) };
}

function buildSteps(inputs: StepInput[], newId: () => string, existing: ReadonlySet<string>) {
  if (inputs.length === 0) throw new ActionError("Add at least one step");
  const ids = inputs.map((input) => (input.id && existing.has(input.id) ? input.id : newId()));
  if (new Set(ids).size !== ids.length) throw new ActionError("A step appears twice");

  return inputs.map((input, index) => {
    const title = input.title.trim();
    if (!title) throw new ActionError(`Step ${index + 1} needs a name`);
    for (const dep of input.dependsOn) {
      if (!Number.isInteger(dep) || dep < 0 || dep >= index) {
        throw new ActionError(`Step "${title}" can only depend on an earlier step`);
      }
    }
    return { id: ids[index], title, dependsOn: input.dependsOn.map((dep) => ids[dep]) };
  });
}

function buildStages(inputs: StageInput[], newId: () => string, existing: RoutineStage[] = []): RoutineStage[] {
  if (inputs.length === 0) throw new ActionError("Add at least one stage");
  return inputs.map((input) => {
    const label = input.label.trim();
    if (!label) throw new ActionError("Every stage needs a name");
    if (!(input.value > 0)) throw new ActionError(`Stage "${label}" needs an amount above zero`);
    const previous = existing.find((s) => s.id === input.id);
    return { id: previous?.id ?? newId(), label, value: input.value, checkedOn: previous?.checkedOn ?? null };
  });
}

function buildRoutine(input: RoutineInput, id: string, newId: () => string, previous?: Routine): Routine {
  const title = input.title.trim();
  if (!title) throw new ActionError("Routine needs a title");
  const base = { id, title, cadence: input.cadence };

  if (input.kind === "chain") {
    const before = previous?.kind === "chain" ? previous.nodes : [];
    const nodes = buildSteps(input.steps, newId, new Set(before.map((n) => n.id))).map((step) => ({
      ...step,
      doneOn: before.find((n) => n.id === step.id)?.doneOn ?? null,
    }));
    return { ...base, kind: "chain", nodes };
  }

  if (!(input.targetTotal > 0)) throw new ActionError("The daily target must be above zero");
  const stages = buildStages(input.stages, newId, previous?.kind === "stages" ? previous.stages : []);
  return { ...base, kind: "stages", targetTotal: input.targetTotal, unit: input.unit.trim(), stages };
}

// Keeps one completion figure per day for the consistency heatmap.
function withHistory(routine: Routine, day: string): Routine {
  const fraction =
    routine.kind === "chain"
      ? routine.nodes.filter((n) => n.doneOn === day).length / routine.nodes.length
      : Math.min(1, stageProgress(routine, day).fraction);
  return { ...routine, history: { ...routine.history, [day]: fraction } };
}

const isTaskAction = (action: Action): action is TaskAction => /^(task|tasks|step)\./.test(action.type);

export function applyAction(state: AppState, action: Action, ctx: ActionContext): AppState {
  if (action.type === "undo") {
    if (!state.undo) throw new ActionError("Nothing to undo");
    return takeBack(state, state.undo);
  }
  const next = reduce(state, action, ctx);
  return remember(state, next, describe(state, next, action), action.type === "settings.update");
}

export type Change = Exclude<Action, { type: "undo" }>;

// Several actions saved, and undone, as one change. `work` returns the wording for the undo bar.
export function applyTogether(state: AppState, ctx: ActionContext, work: (apply: (action: Change) => AppState) => string) {
  let next = state;
  const label = work((action) => (next = reduce(next, action, ctx)));
  return { state: remember(state, next, label), label };
}

function reduce(state: AppState, action: Change, ctx: ActionContext): AppState {
  const { today } = ctx;

  if (isTaskAction(action)) return { ...state, tasks: applyTaskAction(state.tasks, action, ctx) };

  switch (action.type) {
    case "routine.create": {
      const routine = buildRoutine(action, ctx.newId(), ctx.newId);
      const createdOn = ctx.routineDay ?? today;
      return { ...state, routines: [...state.routines, { ...routine, createdOn, history: {} }] };
    }

    case "routine.update": {
      const previous = findRoutine(state, action.routineId, action.kind);
      const { createdOn, history } = previous;
      const rebuilt = buildRoutine(action, previous.id, ctx.newId, previous);
      return replaceRoutine(state, { ...rebuilt, createdOn, history });
    }

    case "routine.checkNode": {
      const day = ctx.routineDay ?? today;
      const routine = findRoutine(state, action.routineId, "chain");
      if (!isDueOn(routine.cadence, day)) throw new ActionError(`Routine is not due today: ${routine.title}`);
      const node = routine.nodes.find((n) => n.id === action.nodeId);
      if (!node) throw new ActionError(`Unknown step: ${action.nodeId}`);

      if (node.doneOn === day) {
        const laterDone = routine.nodes.some((n) => n.dependsOn.includes(node.id) && n.doneOn === day);
        if (laterDone) throw new ActionError(`Uncheck the later steps of ${routine.title} first`);
        return replaceRoutine(
          state,
          withHistory({ ...routine, nodes: routine.nodes.map((n) => (n.id === node.id ? { ...n, doneOn: null } : n)) }, day),
        );
      }

      const step = chainGraph(routine.nodes, day).find((s) => s.id === node.id);
      if (step?.state !== "ready") throw new ActionError(`Step is locked: ${node.title}`);
      return replaceRoutine(
        state,
        withHistory({ ...routine, nodes: routine.nodes.map((n) => (n.id === node.id ? { ...n, doneOn: day } : n)) }, day),
      );
    }

    case "routine.checkStage": {
      const day = ctx.routineDay ?? today;
      const routine = findRoutine(state, action.routineId, "stages");
      const stage = routine.stages.find((s) => s.id === action.stageId);
      if (!stage) throw new ActionError(`Unknown stage: ${action.stageId}`);
      const checkedOn = stage.checkedOn === day ? null : day;
      return replaceRoutine(
        state,
        withHistory({ ...routine, stages: routine.stages.map((s) => (s.id === stage.id ? { ...s, checkedOn } : s)) }, day),
      );
    }

    case "routine.setCadence": {
      const routine = state.routines.find((r) => r.id === action.routineId);
      if (!routine) throw new ActionError(`Unknown routine: ${action.routineId}`);
      return replaceRoutine(state, { ...routine, cadence: action.cadence });
    }

    case "settings.update": {
      const { resetHour, durations } = action.settings;
      const vaultPath = action.settings.vaultPath?.trim();
      const whole = (value: number, min: number, max: number) => Number.isInteger(value) && value >= min && value <= max;
      if (!whole(resetHour, 0, 23)) throw new ActionError("The reset hour must be from 0 to 23");
      if (!vaultPath) throw new ActionError("The vault path cannot be empty");
      if (![durations?.focus, durations?.break, durations?.quick].every((m) => whole(m, 1, MAX_PLANNED_MINUTES))) {
        throw new ActionError(`Timer lengths must be whole minutes from 1 to ${MAX_PLANNED_MINUTES}`);
      }
      const { focus, quick } = durations;
      const settings = { resetHour, vaultPath, durations: { focus, break: durations.break, quick } };
      return { ...state, settings };
    }

    default:
      throw new ActionError(`Unknown action: ${(action as { type: string }).type}`);
  }
}
