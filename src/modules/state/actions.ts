import { isDueOn, nextDueOn, type Recurrence } from "@/modules/execution/recurrence/recurrence";
import { completeStep, initiateStep, startGraph, type Step } from "@/modules/execution/step-graph/step-graph";
import { daysIdle, deferToTomorrow, resetCompletion } from "@/modules/execution/tracking/counters";
import { pickNextPriority, pinFrog, releaseCompleted, type Candidate } from "@/modules/execution/tracking/frog-slots";
import { checkTask, parseQuickTaskInput, sweepAll } from "@/modules/execution/quick-tasks/quick-tasks";
import { pipelineStatus } from "@/modules/execution/tracking/pipeline-status";
import { chainGraph } from "@/modules/execution/tracking/routine-chain";
import { stageProgress, type RoutineStage } from "@/modules/execution/tracking/routine-stages";
import { MAX_PLANNED_MINUTES } from "@/modules/pomodoro/log-session/session-limits";
import { applyTaskAction, type TaskAction } from "@/modules/tasks/domain/task-actions";
import { ActionError } from "@/shared/errors/action-error";
import { type AppState, type Pipeline, type Routine, type Settings } from "./app-state";

export { ActionError };

export interface ActionContext {
  today: string; // YYYY-MM-DD
  routineDay?: string; // differs from today before the reset hour; defaults to today
  now: string; // ISO timestamp
  newId: () => string;
}

// `dependsOn` holds positions of earlier steps. An `id` keeps an existing step's progress through an edit.
export type StepInput = { id?: string; title: string; dependsOn: number[]; notePath?: string; promptTemplate?: string };
export type StageInput = { id?: string; label: string; value: number };
type RoutineInput = { title: string; cadence: Recurrence } & (
  | { kind: "chain"; steps: StepInput[] }
  | { kind: "stages"; targetTotal: number; unit: string; stages: StageInput[] }
);

export type Action =
  | TaskAction
  | { type: "pipeline.create"; title: string; steps: StepInput[] }
  | { type: "pipeline.update"; pipelineId: string; title: string; steps: StepInput[] }
  | { type: "pipeline.setIcebox"; pipelineId: string; icebox: boolean }
  | { type: "pipeline.defer"; pipelineId: string }
  | { type: "pipeline.completeStep"; pipelineId: string; stepId: string }
  | { type: "pipeline.initiateStep"; pipelineId: string; stepId: string; agentNote?: string }
  | { type: "pipeline.resetDelay"; pipelineId: string }
  | { type: "pipeline.schedule"; pipelineId: string; scheduledFor: string | null }
  | { type: "pipeline.noteStep"; pipelineId: string; stepId: string; agentNote: string }
  | { type: "pipeline.setUpNext"; pipelineId: string; upNext: boolean }
  | { type: "frog.pin"; pipelineId: string; role: "primary" | "secondary" }
  | { type: "frog.pullNext"; role: "primary" | "secondary" }
  | ({ type: "routine.create" } & RoutineInput)
  | ({ type: "routine.update"; routineId: string } & RoutineInput)
  | { type: "routine.checkNode"; routineId: string; nodeId: string }
  | { type: "routine.checkStage"; routineId: string; stageId: string }
  | { type: "routine.setCadence"; routineId: string; cadence: Recurrence }
  | { type: "quick.add"; text: string; scheduledFor?: string | null; repeat?: Recurrence | null }
  | { type: "quick.check"; quickTaskId: string }
  | { type: "quick.drop"; quickTaskId: string }
  | { type: "quick.promote"; quickTaskId: string }
  | { type: "quick.sweepAll" }
  | { type: "settings.update"; settings: Settings };

function findQuickTask(state: AppState, id: string) {
  const task = state.quickTasks.find((t) => t.id === id);
  if (!task) throw new ActionError(`Unknown quick task: ${id}`);
  return task;
}

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

function requireDay(value: string | null | undefined) {
  if (value && !ISO_DAY.test(value)) throw new ActionError(`Not a date: ${value}`);
}

// Pinning rules that the slot limits alone do not cover.
function pin(state: AppState, pipelineId: string, role: "primary" | "secondary"): AppState {
  const pipeline = findPipeline(state, pipelineId);
  const { primaryId, secondaryIds } = state.frogSlots;
  if (primaryId === pipelineId || secondaryIds.includes(pipelineId)) {
    throw new ActionError(`${pipeline.title} is already pinned`);
  }
  if (pipelineStatus(pipeline) === "done") throw new ActionError(`${pipeline.title} is already finished`);
  try {
    return { ...state, frogSlots: pinFrog(state.frogSlots, pipelineId, role) };
  } catch (error) {
    throw new ActionError((error as Error).message);
  }
}

function findPipeline(state: AppState, id: string): Pipeline {
  const pipeline = state.pipelines.find((p) => p.id === id);
  if (!pipeline) throw new ActionError(`Unknown pipeline: ${id}`);
  return pipeline;
}

function replacePipeline(state: AppState, pipeline: Pipeline): AppState {
  return { ...state, pipelines: state.pipelines.map((p) => (p.id === pipeline.id ? pipeline : p)) };
}

function findRoutine<T extends Routine["kind"]>(state: AppState, id: string, kind: T) {
  const routine = state.routines.find((r) => r.id === id);
  if (!routine) throw new ActionError(`Unknown routine: ${id}`);
  if (routine.kind !== kind) throw new ActionError(`Routine ${routine.title} is not a ${kind} routine`);
  return routine as Extract<Routine, { kind: T }>;
}

function replaceRoutine(state: AppState, routine: Routine): AppState {
  return { ...state, routines: state.routines.map((r) => (r.id === routine.id ? routine : r)) };
}

function buildSteps(inputs: StepInput[], newId: () => string, existing: ReadonlySet<string> = new Set()) {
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
    return {
      id: ids[index],
      title,
      dependsOn: input.dependsOn.map((dep) => ids[dep]),
      ...(input.notePath?.trim() ? { notePath: input.notePath.trim() } : {}),
      ...(input.promptTemplate?.trim() ? { promptTemplate: input.promptTemplate.trim() } : {}),
    };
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
    const nodes = buildSteps(input.steps, newId, new Set(before.map((n) => n.id))).map(({ id, title, dependsOn }) => ({
      id,
      title,
      dependsOn,
      doneOn: before.find((n) => n.id === id)?.doneOn ?? null,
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

// A pipeline with every step done loses its delay count and frees its frog slot.
function settle(state: AppState, pipeline: Pipeline): AppState {
  if (!pipeline.nodes.every((n) => n.state === "done")) return replacePipeline(state, pipeline);
  const next = replacePipeline(state, resetCompletion(pipeline));
  return { ...next, frogSlots: releaseCompleted(next.frogSlots, new Set([pipeline.id])) };
}

// Existing steps keep their progress; everything else is ready or locked according to the new links.
function carryProgress(previous: Step[], next: Step[]): Step[] {
  const carried = next.map((step) => {
    const old = previous.find((s) => s.id === step.id);
    return { ...step, state: old?.state, initiatedAt: old?.initiatedAt, agentNote: old?.agentNote, doneAt: old?.doneAt };
  });
  const done = new Set(carried.filter((s) => s.state === "done").map((s) => s.id));
  return carried.map((step) => {
    const unlocked = step.dependsOn.every((id) => done.has(id));
    if (step.state === "done" || step.state === "initiated") {
      if (!unlocked) throw new ActionError(`"${step.title}" is already under way, so its earlier steps must be finished`);
      return step;
    }
    return { ...step, state: unlocked ? ("ready" as const) : ("locked" as const) };
  });
}

export function applyAction(state: AppState, action: Action, ctx: ActionContext): AppState {
  const { today, now } = ctx;

  if (action.type.startsWith("task.") || action.type.startsWith("tasks.") || action.type.startsWith("step.")) {
    return { ...state, tasks: applyTaskAction(state.tasks, action as TaskAction, ctx) };
  }

  switch (action.type) {
    case "pipeline.create": {
      if (!action.title.trim()) throw new ActionError("Pipeline needs a title");
      const pipeline: Pipeline = {
        id: ctx.newId(),
        title: action.title.trim(),
        nodes: startGraph(buildSteps(action.steps, ctx.newId)),
        upNext: false,
        icebox: false,
        scheduledFor: null,
        lastTouchedOn: today,
        delayCount: 0,
        lastDeferredDate: null,
      };
      return { ...state, pipelines: [...state.pipelines, pipeline] };
    }

    case "pipeline.update": {
      const pipeline = findPipeline(state, action.pipelineId);
      const title = action.title.trim();
      if (!title) throw new ActionError("Pipeline needs a title");
      const steps = buildSteps(action.steps, ctx.newId, new Set(pipeline.nodes.map((n) => n.id)));
      const nodes = carryProgress(pipeline.nodes, steps);
      return settle(state, { ...pipeline, title, nodes, lastTouchedOn: today });
    }

    case "pipeline.setIcebox": {
      const pipeline = findPipeline(state, action.pipelineId);
      const { primaryId, secondaryIds } = state.frogSlots;
      if (action.icebox && (primaryId === pipeline.id || secondaryIds.includes(pipeline.id))) {
        throw new ActionError(`${pipeline.title} is pinned; only finishing it frees the slot`);
      }
      return replacePipeline(state, { ...pipeline, icebox: action.icebox, lastTouchedOn: today });
    }

    case "pipeline.defer": {
      const pipeline = findPipeline(state, action.pipelineId);
      const deferred = deferToTomorrow(pipeline, today);
      if (deferred !== pipeline) {
        deferred.totalDelays = (pipeline.totalDelays ?? pipeline.delayCount) + 1;
        deferred.longestStreak = Math.max(pipeline.longestStreak ?? pipeline.delayCount, deferred.delayCount);
      }
      return replacePipeline(state, { ...deferred, lastTouchedOn: today });
    }

    case "pipeline.completeStep": {
      const pipeline = findPipeline(state, action.pipelineId);
      let nodes: Step[];
      try {
        nodes = completeStep(pipeline.nodes, action.stepId, now);
      } catch (error) {
        throw new ActionError((error as Error).message);
      }
      return settle(state, { ...pipeline, nodes, lastTouchedOn: today });
    }

    case "pipeline.initiateStep": {
      const pipeline = findPipeline(state, action.pipelineId);
      let nodes: Step[];
      try {
        nodes = initiateStep(pipeline.nodes, action.stepId, now, action.agentNote);
      } catch (error) {
        throw new ActionError((error as Error).message);
      }
      return replacePipeline(state, { ...pipeline, nodes, lastTouchedOn: today });
    }

    case "pipeline.resetDelay": {
      const pipeline = findPipeline(state, action.pipelineId);
      // lastDeferredDate stays, so the same day cannot be counted a second time.
      return replacePipeline(state, { ...pipeline, delayCount: 0 });
    }

    case "pipeline.schedule": {
      const pipeline = findPipeline(state, action.pipelineId);
      requireDay(action.scheduledFor);
      return replacePipeline(state, {
        ...pipeline,
        scheduledFor: action.scheduledFor,
        delayCount: 0,
        lastTouchedOn: today,
      });
    }

    case "pipeline.noteStep": {
      const pipeline = findPipeline(state, action.pipelineId);
      if (!pipeline.nodes.some((n) => n.id === action.stepId)) throw new ActionError(`Unknown step: ${action.stepId}`);
      const agentNote = action.agentNote.trim() || undefined;
      return replacePipeline(state, {
        ...pipeline,
        nodes: pipeline.nodes.map((n) => (n.id === action.stepId ? { ...n, agentNote } : n)),
        lastTouchedOn: today,
      });
    }

    case "pipeline.setUpNext": {
      const pipeline = findPipeline(state, action.pipelineId);
      return replacePipeline(state, { ...pipeline, upNext: action.upNext });
    }

    case "frog.pin":
      return pin(state, action.pipelineId, action.role);

    case "frog.pullNext": {
      const candidates: Candidate[] = state.pipelines
        .filter((p) => !p.icebox)
        .map((p) => ({
          id: p.id,
          upNext: p.upNext,
          status: pipelineStatus(p),
          daysIdle: daysIdle({ lastTouchedOn: p.lastTouchedOn, icebox: p.icebox, scheduledFor: p.scheduledFor }, today),
        }));
      const [nextId] = pickNextPriority(candidates, state.frogSlots);
      if (!nextId) throw new ActionError("No ready priority to pull");
      return pin(state, nextId, action.role);
    }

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

    case "quick.add": {
      const parsed = parseQuickTaskInput(action.text, today);
      if (!parsed.title) throw new ActionError("Quick task needs a title");
      requireDay(action.scheduledFor);
      const chosen = action.scheduledFor ?? parsed.scheduledFor;
      const requested = action.repeat ?? null;
      // "Every other day" counts from the day the user chose, not from the day it was typed.
      const repeat = requested?.kind === "every_other_day" ? { ...requested, anchor: chosen ?? today } : requested;
      let scheduledFor = chosen;
      if (repeat) {
        scheduledFor = nextDueOn(repeat, scheduledFor ?? today);
        if (!scheduledFor) throw new ActionError("That repeat rule never comes due");
      }
      const task = { id: ctx.newId(), title: parsed.title, scheduledFor, repeat, checked: false, lastTouchedOn: today };
      return { ...state, quickTasks: [...state.quickTasks, task] };
    }

    case "quick.check": {
      const task = findQuickTask(state, action.quickTaskId);
      return {
        ...state,
        quickTasks: state.quickTasks.map((t) => (t.id === task.id ? checkTask(t, today) : t)),
      };
    }

    case "quick.drop": {
      const task = findQuickTask(state, action.quickTaskId);
      return { ...state, quickTasks: state.quickTasks.filter((t) => t.id !== task.id) };
    }

    case "quick.promote": {
      const task = findQuickTask(state, action.quickTaskId);
      const promoted = applyAction(
        state,
        { type: "pipeline.create", title: task.title, steps: [{ title: task.title, dependsOn: [] }] },
        ctx,
      );
      return { ...promoted, quickTasks: promoted.quickTasks.filter((t) => t.id !== task.id) };
    }

    case "quick.sweepAll":
      return { ...state, quickTasks: sweepAll(state.quickTasks, today) };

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
