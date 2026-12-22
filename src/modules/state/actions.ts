import { isDueOn, type Recurrence } from "@/modules/execution/recurrence/recurrence";
import { completeStep, initiateStep, startGraph, type Step } from "@/modules/execution/step-graph/step-graph";
import { daysIdle, deferToTomorrow, resetCompletion } from "@/modules/execution/tracking/counters";
import { pickNextPriority, pinFrog, releaseCompleted, type Candidate } from "@/modules/execution/tracking/frog-slots";
import { parseQuickTaskInput, sweepAll } from "@/modules/execution/quick-tasks/quick-tasks";
import type { RoutineStage } from "@/modules/execution/tracking/routine-stages";
import { type AppState, type Pipeline, type Routine } from "./app-state";

export interface ActionContext {
  today: string; // YYYY-MM-DD
  now: string; // ISO timestamp
  newId: () => string;
}

export class ActionError extends Error {}

type StepInput = { title: string; dependsOn: number[] };
type ChainRoutine = Extract<Routine, { kind: "chain" }>;
type StagesRoutine = Extract<Routine, { kind: "stages" }>;

export type Action =
  | { type: "pipeline.create"; title: string; steps: StepInput[] }
  | { type: "pipeline.defer"; pipelineId: string }
  | { type: "pipeline.completeStep"; pipelineId: string; stepId: string }
  | { type: "pipeline.initiateStep"; pipelineId: string; stepId: string; agentNote?: string }
  | { type: "pipeline.resetDelay"; pipelineId: string }
  | { type: "pipeline.setUpNext"; pipelineId: string; upNext: boolean }
  | { type: "frog.pin"; pipelineId: string; role: "primary" | "secondary" }
  | { type: "frog.pullNext"; role: "primary" | "secondary" }
  | { type: "routine.create"; title: string; cadence: Recurrence; kind: "chain"; steps: StepInput[] }
  | {
      type: "routine.create";
      title: string;
      cadence: Recurrence;
      kind: "stages";
      targetTotal: number;
      unit: string;
      stages: { label: string; value: number }[];
    }
  | { type: "routine.checkNode"; routineId: string; nodeId: string }
  | { type: "routine.checkStage"; routineId: string; stageId: string }
  | { type: "quick.add"; text: string }
  | { type: "quick.check"; quickTaskId: string }
  | { type: "quick.sweepAll" };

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

// Chain steps are checked off per day. Replays today's checks so unlocks reflect today only.
function chainGraph(routine: ChainRoutine, today: string): Step[] {
  let graph = startGraph(routine.nodes.map(({ id, title, dependsOn }) => ({ id, title, dependsOn })));
  let pending = routine.nodes.filter((n) => n.doneOn === today).map((n) => n.id);
  let progressed = true;
  while (pending.length > 0 && progressed) {
    progressed = false;
    for (const id of pending) {
      if (graph.find((s) => s.id === id)?.state === "ready") {
        graph = completeStep(graph, id, today);
        progressed = true;
      }
    }
    pending = pending.filter((id) => graph.find((s) => s.id === id)?.state !== "done");
  }
  return graph;
}

function pipelineStatus(p: Pipeline): Candidate["status"] {
  if (p.nodes.length > 0 && p.nodes.every((n) => n.state === "done")) return "done";
  if (p.nodes.some((n) => n.state === "initiated")) return "initiated";
  if (p.nodes.some((n) => n.state === "ready")) return "ready";
  return "locked";
}

function buildSteps(inputs: StepInput[], newId: () => string) {
  const ids = inputs.map(() => newId());
  const nodes = inputs.map((input, index) => {
    for (const dep of input.dependsOn) {
      if (!Number.isInteger(dep) || dep < 0 || dep >= index) {
        throw new ActionError(`Step "${input.title}" can only depend on an earlier step`);
      }
    }
    return { id: ids[index], title: input.title, dependsOn: input.dependsOn.map((dep) => ids[dep]) };
  });
  return nodes;
}

export function applyAction(state: AppState, action: Action, ctx: ActionContext): AppState {
  const { today, now } = ctx;

  switch (action.type) {
    case "pipeline.create": {
      if (!action.title.trim()) throw new ActionError("Pipeline needs a title");
      if (action.steps.length === 0) throw new ActionError("Pipeline needs at least one step");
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

    case "pipeline.defer": {
      const pipeline = findPipeline(state, action.pipelineId);
      return replacePipeline(state, { ...deferToTomorrow(pipeline, today), lastTouchedOn: today });
    }

    case "pipeline.completeStep": {
      const pipeline = findPipeline(state, action.pipelineId);
      let nodes: Step[];
      try {
        nodes = completeStep(pipeline.nodes, action.stepId, now);
      } catch (error) {
        throw new ActionError((error as Error).message);
      }
      const finished = nodes.every((n) => n.state === "done");
      let updated: Pipeline = { ...pipeline, nodes, lastTouchedOn: today };
      if (finished) updated = resetCompletion(updated);
      let next = replacePipeline(state, updated);
      if (finished) {
        next = {
          ...next,
          frogSlots: releaseCompleted(next.frogSlots, new Set([pipeline.id])),
        };
      }
      return next;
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
      return replacePipeline(state, { ...pipeline, delayCount: 0, lastDeferredDate: null });
    }

    case "pipeline.setUpNext": {
      const pipeline = findPipeline(state, action.pipelineId);
      return replacePipeline(state, { ...pipeline, upNext: action.upNext });
    }

    case "frog.pin": {
      findPipeline(state, action.pipelineId);
      return { ...state, frogSlots: pinFrog(state.frogSlots, action.pipelineId, action.role) };
    }

    case "frog.pullNext": {
      const candidates: Candidate[] = state.pipelines.map((p) => ({
        id: p.id,
        upNext: p.upNext,
        status: pipelineStatus(p),
        daysIdle: daysIdle({ lastTouchedOn: p.lastTouchedOn, icebox: p.icebox, scheduledFor: p.scheduledFor }, today),
      }));
      const [nextId] = pickNextPriority(candidates, state.frogSlots);
      if (!nextId) throw new ActionError("No ready priority to pull");
      return { ...state, frogSlots: pinFrog(state.frogSlots, nextId, action.role) };
    }

    case "routine.create": {
      if (!action.title.trim()) throw new ActionError("Routine needs a title");
      if (action.kind === "chain") {
        if (action.steps.length === 0) throw new ActionError("Routine needs at least one step");
        const routine: ChainRoutine = {
          id: ctx.newId(),
          title: action.title.trim(),
          kind: "chain",
          cadence: action.cadence,
          nodes: buildSteps(action.steps, ctx.newId).map((n) => ({ ...n, doneOn: null })),
        };
        return { ...state, routines: [...state.routines, routine] };
      }
      const stages: RoutineStage[] = action.stages.map((s) => ({
        id: ctx.newId(),
        label: s.label,
        value: s.value,
        checkedOn: null,
      }));
      const routine: StagesRoutine = {
        id: ctx.newId(),
        title: action.title.trim(),
        kind: "stages",
        cadence: action.cadence,
        targetTotal: action.targetTotal,
        unit: action.unit,
        stages,
      };
      return { ...state, routines: [...state.routines, routine] };
    }

    case "routine.checkNode": {
      const routine = findRoutine(state, action.routineId, "chain");
      if (!isDueOn(routine.cadence, today)) throw new ActionError(`Routine is not due today: ${routine.title}`);
      const node = routine.nodes.find((n) => n.id === action.nodeId);
      if (!node) throw new ActionError(`Unknown step: ${action.nodeId}`);

      if (node.doneOn === today) {
        const laterDone = routine.nodes.some((n) => n.dependsOn.includes(node.id) && n.doneOn === today);
        if (laterDone) throw new ActionError(`Uncheck the later steps of ${routine.title} first`);
        return replaceRoutine(state, {
          ...routine,
          nodes: routine.nodes.map((n) => (n.id === node.id ? { ...n, doneOn: null } : n)),
        });
      }

      const step = chainGraph(routine, today).find((s) => s.id === node.id);
      if (step?.state !== "ready") throw new ActionError(`Step is locked: ${node.title}`);
      return replaceRoutine(state, {
        ...routine,
        nodes: routine.nodes.map((n) => (n.id === node.id ? { ...n, doneOn: today } : n)),
      });
    }

    case "routine.checkStage": {
      const routine = findRoutine(state, action.routineId, "stages");
      const stage = routine.stages.find((s) => s.id === action.stageId);
      if (!stage) throw new ActionError(`Unknown stage: ${action.stageId}`);
      const checkedOn = stage.checkedOn === today ? null : today;
      return replaceRoutine(state, {
        ...routine,
        stages: routine.stages.map((s) => (s.id === stage.id ? { ...s, checkedOn } : s)),
      });
    }

    case "quick.add": {
      const { title, scheduledFor } = parseQuickTaskInput(action.text, today);
      if (!title) throw new ActionError("Quick task needs a title");
      return {
        ...state,
        quickTasks: [...state.quickTasks, { id: ctx.newId(), title, scheduledFor, checked: false, lastTouchedOn: today }],
      };
    }

    case "quick.check": {
      const task = state.quickTasks.find((t) => t.id === action.quickTaskId);
      if (!task) throw new ActionError(`Unknown quick task: ${action.quickTaskId}`);
      return {
        ...state,
        quickTasks: state.quickTasks.map((t) =>
          t.id === task.id ? { ...t, checked: true, lastTouchedOn: today } : t,
        ),
      };
    }

    case "quick.sweepAll":
      return { ...state, quickTasks: sweepAll(state.quickTasks, today) };

    default:
      throw new ActionError(`Unknown action: ${(action as { type: string }).type}`);
  }
}
