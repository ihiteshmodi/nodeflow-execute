// Every function an agent can call is defined in this file. GET /api/agent is generated from it.
import { isDueOn, type Recurrence } from "@/modules/execution/recurrence/recurrence";
import type { Change } from "@/modules/state/actions";
import type { AppState } from "@/modules/state/app-state";
import type { StateView } from "@/modules/state/state-service";
import { looseStatus, projectStatus } from "@/modules/tasks/backlog/backlog-presenter";
import { repeatRule, type RepeatOption } from "@/modules/tasks/backlog/repeat-options";
import { isLoose } from "@/modules/tasks/domain/loose-step";
import { lastSteps } from "@/modules/tasks/domain/step-graph";
import { isClosed, taskStatus, type Task } from "@/modules/tasks/domain/task";
import { addDays, weekdayOf } from "@/shared/calendar/calendar-day";
import { ActionError } from "@/shared/errors/action-error";
import { findEntry, findItem, findOrNewEntry, findRoutine, findStepOf, namesake, NameError, type Item } from "./find-by-name";

interface Input {
  type: "string" | "boolean" | "array";
  description: string;
  items?: { type: "string" };
  enum?: readonly string[];
}

export interface Parameters {
  type: "object";
  properties: Record<string, Input>;
  required: string[];
}

export type Args = Record<string, unknown>;
type Apply = (action: Change) => AppState;

interface Described {
  name: string;
  description: string;
  parameters: Parameters;
  example: Args;
}

export type AgentFunction = Described &
  (
    | { kind: "read"; run: (view: StateView, args: Args) => { message: string; data: unknown } }
    | { kind: "change"; run: (view: StateView, args: Args, apply: Apply) => string }
    | { kind: "undo" }
  );

const text = (description: string): Input => ({ type: "string", description });
const choice = (description: string, options: readonly string[]): Input => ({ type: "string", description, enum: options });
const flag = (description: string): Input => ({ type: "boolean", description });
const list = (description: string): Input => ({ type: "array", items: { type: "string" }, description });
const inputs = (properties: Record<string, Input>, required: string[] = []): Parameters => ({ type: "object", properties, required });

// Arguments are checked against `parameters` before a function runs.
const str = (args: Args, key: string) => args[key] as string;
const optional = (args: Args, key: string) => args[key] as string | undefined;
const strings = (args: Args, key: string) => args[key] as string[];

const quoted = (names: string[]) => names.map((n) => `"${n}"`).join(", ");
const titleOf = ({ task, step }: Item) => step?.title ?? task.title;
const stepOf = ({ task, step }: Item) => step ?? namesake(task);

const IN_TASK = text("Only needed when a step name is used in several tasks: the task it is in.");

const itemInputs = (what: string) => ({ items: list(`Names of the ${what}.`), task: IN_TASK });

// Looks up every name before anything changes. A thing named twice counts once.
function findAll(state: AppState, names: string[], inTask?: string): Item[] {
  const found = names.map((name) => findItem(state, name, inTask));
  return [...new Map(found.map((item) => [(item.step ?? item.task).id, item])).values()];
}

const itemsIn = (state: AppState, args: Args) => findAll(state, strings(args, "items"), optional(args, "task"));

// Applies one action per named item.
function each(verb: string, change: (item: Item) => Change) {
  return (view: StateView, args: Args, apply: Apply) => {
    const found = itemsIn(view.state, args);
    found.forEach((item) => apply(change(item)));
    return `${verb} ${quoted(found.map(titleOf))}`;
  };
}

// For actions on a step: a one-step task counts as its step.
function onStep(item: Item) {
  const step = stepOf(item);
  if (step) return { taskId: item.task.id, stepId: step.id };
  if (isLoose(item.task)) throw new ActionError(`Pick up "${item.task.title}" first`);
  throw new ActionError(`Name the step of "${item.task.title}": ${quoted(item.task.steps.map((s) => s.title))}`);
}

// Waiting and blocked also apply to a loose step, which has no step of its own.
const holdable = (item: Item) => (isLoose(item.task) ? { taskId: item.task.id, stepId: null } : onStep(item));

function hold(status: "waiting" | "blocked", input: string, said: string) {
  return ({ state }: StateView, args: Args, apply: Apply) => {
    const item = findItem(state, str(args, "name"), optional(args, "task"));
    apply({ type: "tasks.setStatus", ...holdable(item), status, note: optional(args, input) });
    return `"${titleOf(item)}" is ${said}`;
  };
}

function wholeTask({ task, step }: Item) {
  if (step) throw new ActionError(`"${step.title}" is a step of "${task.title}". Use the task's name here.`);
  return task;
}

const categoriesOf = (tasks: Task[]) =>
  [...new Set(tasks.flatMap((t) => [t.category, ...t.steps.flatMap((s) => s.category ?? [])]))];

// Keeps "home" and "Home" from becoming two categories.
const categoryName = (tasks: Task[], name: string) =>
  categoriesOf(tasks).find((c) => c.toLowerCase() === name.trim().toLowerCase()) ?? name.trim();

// A step added to a task with an order goes at the end; a task with no order keeps none.
const endOf = (task: Task) => (task.steps.some((s) => s.dependsOn.length) ? lastSteps(task.steps) : []);

// Changes the name or notes of a task or step, leaving everything else as it is.
function edit({ task, step }: Item, changes: { title?: string; details?: string; links?: string[] }, apply: Apply) {
  if (step) {
    const { title, details, links } = { ...step, ...changes };
    apply({ type: "step.update", taskId: task.id, stepId: step.id, title, details, links });
    return;
  }
  const { title, category, details, links } = { ...task, ...changes };
  apply({ type: "task.update", taskId: task.id, title, category, details, links });
  const own = namesake(task);
  // The step of a one-step task carries the same name and holds the notes.
  if (own) edit({ task, step: own }, changes, apply);
}

function dateFrom(value: string | undefined, today: string) {
  if (!value) return null;
  if (value === "today") return today;
  return value === "tomorrow" ? addDays(today, 1) : value;
}

function repeatFrom(option: string | undefined, date: string | null, today: string): Recurrence | null {
  if (!option) return null;
  const day = date ?? today;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) throw new ActionError(`Not a date: ${day}`);
  return repeatRule(option as RepeatOption, { days: [weekdayOf(day)], monthDay: Number(day.slice(8)) }, today);
}

// Whether something holds it up: a loose step itself, or any step of a task.
function held(task: Task, tasks: Task[]) {
  const status = isLoose(task) ? looseStatus(task) : projectStatus(task, tasks);
  return status === "waiting" || status === "blocked" ? status : null;
}

function summary(task: Task, tasks: Task[]) {
  const done = task.steps.filter((s) => s.state === "done").length;
  const skipped = task.steps.filter((s) => s.state === "wontdo").length;
  const holding = held(task, tasks);
  return {
    name: task.title,
    kind: isLoose(task) || namesake(task) ? "loose step" : "task",
    category: task.category,
    status: task.wontDo ? "wontdo" : taskStatus(task),
    ...(holding && { held: holding }),
    ...(task.steps.length > 1 && { steps: `${done} of ${task.steps.length} done${skipped ? `, ${skipped} won't do` : ""}` }),
    ...(task.starred && { starred: true }),
    ...(task.scheduledFor && { date: task.scheduledFor }),
  };
}

const STATUSES = ["open", "backlog", "doing", "waiting", "blocked", "done", "wontdo", "all"] as const;

function listTasks({ state }: StateView, args: Args) {
  const show = optional(args, "show") ?? "open";
  const category = optional(args, "category")?.toLowerCase();
  const search = optional(args, "search")?.toLowerCase() ?? "";
  const open = state.tasks.filter((t) => !t.doneOn);
  const categories = [...new Set(state.tasks.map((t) => t.category))]
    .sort()
    .map((name) => ({ name, count: open.filter((t) => t.category === name).length }));
  const tasks = state.tasks.filter((t) => {
    const status = taskStatus(t);
    const matches = show === "wontdo" ? t.wontDo === true : (status === show && !t.wontDo) || held(t, state.tasks) === show;
    if (show === "open" ? status === "done" : show !== "all" && !matches) return false;
    if (category && t.category.toLowerCase() !== category) return false;
    return [t.title, ...t.steps.map((s) => s.title)].some((title) => title.toLowerCase().includes(search));
  });
  return { message: `${tasks.length} found`, data: { categories, tasks: tasks.map((t) => summary(t, state.tasks)) } };
}

function getTask({ state }: StateView, args: Args) {
  const { task } = findItem(state, str(args, "name"));
  const title = (id: string) => task.steps.find((s) => s.id === id)?.title;
  return {
    message: task.title,
    data: {
      ...summary(task, state.tasks),
      details: task.details,
      links: task.links,
      repeats: task.repeat?.kind,
      steps: task.steps.map((s) => ({
        name: s.title,
        state: s.state,
        after: s.dependsOn.map(title),
        ...(s.note && (s.state === "blocked" ? { blocked_reason: s.note } : { waiting_for: s.note })),
        ...(s.details && { details: s.details }),
      })),
    },
  };
}

function listRoutines({ state, routineDay }: StateView) {
  const data = state.routines.map((r) => ({
    name: r.title,
    due_today: isDueOn(r.cadence, routineDay),
    steps:
      r.kind === "chain"
        ? r.nodes.map((n) => ({ name: n.title, done_today: n.doneOn === routineDay }))
        : r.stages.map((s) => ({ name: s.label, done_today: s.checkedOn === routineDay })),
  }));
  return { message: `${data.length} routines`, data };
}

function putUnder(view: StateView, args: Args, apply: Apply) {
  let state = view.state;
  const run = (action: Change) => (state = apply(action));
  const sources = findAll(state, strings(args, "items"));
  const name = str(args, "task");
  const target = findOrNewEntry(state, name, args.new_task === true);

  for (const { task, step } of sources) {
    if (task.id === target?.id) throw new ActionError(`"${step?.title ?? task.title}" is already part of "${target.title}"`);
    if (!step && !isLoose(task) && !namesake(task)) {
      throw new ActionError(`"${task.title}" is a task with its own steps. Name the steps to move.`);
    }
  }

  if (!target) {
    // A task is made from loose steps, so steps of other tasks are taken out of them first.
    const ids = sources.map((source) => {
      const step = stepOf(source);
      if (!step) return source.task.id;
      const known = new Set(state.tasks.map((t) => t.id));
      run({ type: "step.release", taskId: source.task.id, stepId: step.id });
      return state.tasks.find((t) => !known.has(t.id))!.id;
    });
    run({ type: "task.make", title: name, sourceIds: ids });
  } else {
    if (isLoose(target)) run({ type: "task.make", title: target.title, sourceIds: [target.id] });
    for (const source of sources) {
      const step = stepOf(source);
      const current = state.tasks.find((t) => t.id === target.id)!;
      const underWay = step && (isClosed(step.state) || step.state === "waiting");
      run({
        type: "step.take",
        taskId: target.id,
        sourceId: source.task.id,
        sourceStepId: step?.id ?? null,
        after: underWay ? [] : endOf(current),
        before: [],
      });
    }
  }
  return `Put ${quoted(sources.map(titleOf))} under "${target?.title ?? name.trim()}"`;
}

function orderSteps({ state }: StateView, args: Args, apply: Apply) {
  const task = findEntry(state, str(args, "task"));
  const chosen = strings(args, "steps").map((name) => findStepOf(task, name));
  const ids = chosen.map((s) => s.id);
  if (new Set(ids).size < 2) throw new ActionError("Give at least two different steps");

  for (const step of chosen) {
    for (const from of step.dependsOn.filter((id) => ids.includes(id))) {
      apply({ type: "step.disconnect", taskId: task.id, from, to: step.id });
    }
  }
  ids.slice(1).forEach((to, i) => apply({ type: "step.connect", taskId: task.id, from: ids[i], to }));
  return `Ordered the steps of "${task.title}": ${quoted(chosen.map((s) => s.title))}`;
}

function tickRoutine({ state, routineDay }: StateView, args: Args, apply: Apply) {
  const routine = findRoutine(state, str(args, "routine"));
  const done = args.done !== false;
  const wanted = str(args, "step").trim().toLowerCase();
  const steps =
    routine.kind === "chain"
      ? routine.nodes.map((n) => ({ id: n.id, name: n.title, done: n.doneOn === routineDay }))
      : routine.stages.map((s) => ({ id: s.id, name: s.label, done: s.checkedOn === routineDay }));
  const step = steps.find((s) => s.name.toLowerCase() === wanted || s.id === wanted);
  if (!step) throw new NameError(`"${routine.title}" has no step called "${str(args, "step")}"`, steps.map((s) => s.name));

  // The app's tick is a switch, so it is only pressed when the answer would differ.
  if (step.done !== done) {
    apply(
      routine.kind === "chain"
        ? { type: "routine.checkNode", routineId: routine.id, nodeId: step.id }
        : { type: "routine.checkStage", routineId: routine.id, stageId: step.id },
    );
  }
  return `${done ? "Ticked" : "Unticked"} "${step.name}" in "${routine.title}"`;
}

export const FUNCTIONS: AgentFunction[] = [
  {
    name: "list_tasks",
    description: "List tasks and loose steps, with the categories.",
    parameters: inputs({
      show: choice("Which ones; the default is everything not finished.", STATUSES),
      category: text("Only this category."),
      search: text("Only names containing this text."),
    }),
    example: { category: "Home" },
    kind: "read",
    run: listTasks,
  },
  {
    name: "get_task",
    description: "Show one task with its notes, steps and their order.",
    parameters: inputs({ name: text("A task or one of its steps.") }, ["name"]),
    example: { name: "Gate latch" },
    kind: "read",
    run: getTask,
  },
  {
    name: "list_routines",
    description: "List routines, their steps and what is ticked today.",
    parameters: inputs({}),
    example: {},
    kind: "read",
    run: listRoutines,
  },
  {
    name: "add_task",
    description: "Add a new item to the backlog.",
    parameters: inputs(
      {
        name: text("What to do."),
        category: text("The area it belongs to."),
        date: text('"today", "tomorrow" or YYYY-MM-DD.'),
        repeat: choice("How often it comes back.", ["every_day", "weekdays", "weekends", "weekly", "monthly", "every_other_day"]),
        details: text("Notes."),
      },
      ["name"],
    ),
    example: { name: "Water plants", category: "Home", date: "tomorrow" },
    kind: "change",
    run: ({ state, today }, args, apply) => {
      const date = dateFrom(optional(args, "date"), today);
      const after = apply({
        type: "task.add",
        title: str(args, "name"),
        category: categoryName(state.tasks, optional(args, "category") ?? "Uncategorized"),
        details: optional(args, "details"),
        scheduledFor: date,
        repeat: repeatFrom(optional(args, "repeat"), date, today),
      });
      return `Added "${after.tasks.at(-1)!.title}" to the backlog`;
    },
  },
  {
    name: "add_step",
    description: "Add a new step to a task.",
    parameters: inputs(
      { task: text("The task."), name: text("The new step."), after: text("A step of the task it should follow.") },
      ["task", "name"],
    ),
    example: { task: "Gate latch", name: "Paint the gate", after: "Buy latch" },
    kind: "change",
    run: ({ state }, args, apply) => {
      const task = findEntry(state, str(args, "task"));
      const named = optional(args, "after");
      const previous = named ? findStepOf(task, named) : null;
      // Steps that were waiting for `previous` now wait for the new one.
      const followers = task.steps.filter((s) => previous && s.dependsOn.includes(previous.id) && ["ready", "locked", "blocked"].includes(s.state));
      apply({
        type: "step.add",
        taskId: task.id,
        title: str(args, "name"),
        after: previous ? [previous.id] : endOf(task),
        before: followers.map((s) => s.id),
      });
      return `Added "${str(args, "name").trim()}" to "${task.title}"`;
    },
  },
  {
    name: "rename",
    description: "Give a task or a step a new name.",
    parameters: inputs({ name: text("Its name now."), new_name: text("The new name."), task: IN_TASK }, ["name", "new_name"]),
    example: { name: "Gate latch", new_name: "Garden gate" },
    kind: "change",
    run: ({ state }, args, apply) => {
      const item = findItem(state, str(args, "name"), optional(args, "task"));
      edit(item, { title: str(args, "new_name").trim() }, apply);
      return `Renamed "${titleOf(item)}" to "${str(args, "new_name").trim()}"`;
    },
  },
  {
    name: "set_details",
    description: "Replace the notes of a task or a step, and optionally its links.",
    parameters: inputs(
      { name: text("The task or step."), details: text("The notes."), links: list("Web addresses."), task: IN_TASK },
      ["name", "details"],
    ),
    example: { name: "Buy latch", details: "Size 40 mm" },
    kind: "change",
    run: ({ state }, args, apply) => {
      const item = findItem(state, str(args, "name"), optional(args, "task"));
      const links = args.links as string[] | undefined;
      edit(item, { details: str(args, "details"), ...(links && { links }) }, apply);
      return `Updated the notes of "${titleOf(item)}"`;
    },
  },
  {
    name: "set_category",
    description: "Move tasks or loose steps into a category.",
    parameters: inputs({ items: list("Names of tasks or loose steps."), category: text("The category; a new one is made if needed.") }, [
      "items",
      "category",
    ]),
    example: { items: ["Fix fence", "Paint shed"], category: "Garden" },
    kind: "change",
    run: ({ state }, args, apply) => {
      const found = itemsIn(state, args).map(wholeTask);
      const category = categoryName(state.tasks, str(args, "category"));
      found.forEach(({ id, title, details, links }) => apply({ type: "task.update", taskId: id, title, category, details, links }));
      return `Moved ${quoted(found.map((t) => t.title))} to the category "${category}"`;
    },
  },
  {
    name: "rename_category",
    description: "Rename a category everywhere.",
    parameters: inputs({ from: text("The category now."), to: text("The new name.") }, ["from", "to"]),
    example: { from: "Home", to: "House" },
    kind: "change",
    run: ({ state }, args, apply) => {
      const all = categoriesOf(state.tasks);
      const from = categoryName(state.tasks, str(args, "from"));
      if (!all.includes(from)) throw new NameError(`There is no category called "${from}"`, all);
      apply({ type: "tasks.renameCategory", from, to: str(args, "to") });
      return `Renamed the category "${from}" to "${str(args, "to").trim()}"`;
    },
  },
  {
    name: "put_under",
    description: "Put steps under a task, making the task if it does not exist.",
    parameters: inputs(
      {
        task: text("The task to put them under."),
        items: list("Names of loose steps or steps of other tasks."),
        new_task: flag("Make the task even though its name is close to an existing one."),
      },
      ["task", "items"],
    ),
    example: { task: "Garden work", items: ["Fix fence", "Paint shed"] },
    kind: "change",
    run: putUnder,
  },
  {
    name: "take_out",
    description: "Take steps out of their task, back to the backlog as loose steps.",
    parameters: inputs(itemInputs("steps"), ["items"]),
    example: { items: ["Buy latch"] },
    kind: "change",
    run: each("Took out", ({ task, step }) => {
      if (!step) throw new ActionError(`"${task.title}" is not a step inside a task`);
      return { type: "step.release", taskId: task.id, stepId: step.id };
    }),
  },
  {
    name: "order_steps",
    description: "Set the order in which steps of a task are shown. It locks none of them.",
    parameters: inputs({ task: text("The task."), steps: list("Its steps, first one first.") }, ["task", "steps"]),
    example: { task: "Gate latch", steps: ["Measure gate", "Buy latch"] },
    kind: "change",
    run: orderSteps,
  },
  {
    name: "pick_up",
    description: "Start working on tasks, which puts them on the dashboard.",
    parameters: inputs(itemInputs("tasks"), ["items"]),
    example: { items: ["Fix fence"] },
    kind: "change",
    run: each("Picked up", (item) => ({ type: "task.pickUp", taskId: wholeTask(item).id })),
  },
  {
    name: "put_back",
    description: "Return tasks from the dashboard to the backlog.",
    parameters: inputs(itemInputs("tasks"), ["items"]),
    example: { items: ["Gate latch"] },
    kind: "change",
    run: each("Put back", (item) => ({ type: "task.putBack", taskId: wholeTask(item).id })),
  },
  {
    name: "finish",
    description: "Mark steps or tasks done.",
    parameters: inputs(itemInputs("steps or tasks"), ["items"]),
    example: { items: ["Measure gate"] },
    kind: "change",
    run: each("Marked done", (item) => {
      const step = stepOf(item);
      return step ? { type: "step.finish", taskId: item.task.id, stepId: step.id } : { type: "task.finish", taskId: item.task.id };
    }),
  },
  {
    name: "wont_do",
    description: "Give up steps or tasks that are no longer needed; a repeating one is only skipped this time.",
    parameters: inputs(itemInputs("steps or tasks"), ["items"]),
    example: { items: ["Measure gate"] },
    kind: "change",
    run: each("Marked won't do", (item) => ({ type: "tasks.setStatus", taskId: item.task.id, stepId: stepOf(item)?.id ?? null, status: "wontdo" })),
  },
  {
    name: "reopen",
    description: "Mark finished steps or tasks as not done.",
    parameters: inputs(itemInputs("steps or tasks"), ["items"]),
    example: { items: ["Measure gate"] },
    kind: "change",
    run: each("Reopened", (item) => {
      const step = stepOf(item);
      return step ? { type: "step.reopen", taskId: item.task.id, stepId: step.id } : { type: "task.reopen", taskId: item.task.id };
    }),
  },
  {
    name: "wait",
    description: "Mark a step as waiting for an agent or a person who is working on it.",
    parameters: inputs({ name: text("The step."), note: text("What it is waiting for."), task: IN_TASK }, ["name"]),
    example: { name: "Buy latch", note: "delivery" },
    kind: "change",
    run: hold("waiting", "note", "waiting"),
  },
  {
    name: "block",
    description: "Mark a step as blocked: something got in the way and it cannot move now.",
    parameters: inputs({ name: text("The step."), reason: text("Why it cannot move."), task: IN_TASK }, ["name"]),
    example: { name: "Buy latch", reason: "Shop is closed until Monday" },
    kind: "change",
    run: hold("blocked", "reason", "blocked"),
  },
  {
    name: "resume",
    description: "Stop a step waiting or being blocked, so it can be worked on again.",
    parameters: inputs({ name: text("The step."), task: IN_TASK }, ["name"]),
    example: { name: "Buy latch" },
    kind: "change",
    run: ({ state }, args, apply) => {
      const item = findItem(state, str(args, "name"), optional(args, "task"));
      if (isLoose(item.task) && item.task.doneOn) throw new ActionError(`"${item.task.title}" is finished; use reopen`);
      apply(isLoose(item.task) ? { type: "tasks.setStatus", ...holdable(item), status: "open" } : { type: "step.resume", ...onStep(item) });
      return `Resumed "${titleOf(item)}"`;
    },
  },
  {
    name: "star",
    description: "Star up to three dashboard tasks as top priority, or remove the star.",
    parameters: inputs({ ...itemInputs("tasks"), starred: flag("false removes the star.") }, ["items"]),
    example: { items: ["Gate latch"] },
    kind: "change",
    run: (view, args, apply) => {
      const starred = args.starred !== false;
      return each(starred ? "Starred" : "Removed the star from", (item) => ({
        type: "task.star",
        taskId: wholeTask(item).id,
        starred,
      }))(view, args, apply);
    },
  },
  {
    name: "tick_routine",
    description: "Tick or untick one step of a routine for today.",
    parameters: inputs(
      { routine: text("The routine."), step: text("Its step."), done: flag("false unticks it.") },
      ["routine", "step"],
    ),
    example: { routine: "Skin", step: "Serum" },
    kind: "change",
    run: tickRoutine,
  },
  {
    name: "delete",
    description: "Delete tasks or steps at once.",
    parameters: inputs(itemInputs("tasks or steps"), ["items"]),
    example: { items: ["Paint shed"] },
    kind: "change",
    run: ({ state }, args, apply) => {
      const found = itemsIn(state, args);
      let latest = state;
      for (const { task, step } of found) {
        // An earlier name in the same call may already have taken this one with it.
        const current = latest.tasks.find((t) => t.id === task.id);
        if (!current) continue;
        if (!step) latest = apply({ type: "task.delete", taskId: task.id });
        else if (current.steps.some((s) => s.id === step.id)) latest = apply({ type: "step.delete", taskId: task.id, stepId: step.id });
      }
      return `Deleted ${quoted(found.map(titleOf))}`;
    },
  },
  {
    name: "undo",
    description: "Take back the last change.",
    parameters: inputs({}),
    example: {},
    kind: "undo",
  },
];
