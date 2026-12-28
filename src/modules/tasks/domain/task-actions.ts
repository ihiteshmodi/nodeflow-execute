import { nextDueOn, type Recurrence } from "@/modules/execution/recurrence/recurrence";
import { addDays } from "@/shared/calendar/calendar-day";
import { ActionError } from "@/shared/errors/action-error";
import { parseTitle, schedule } from "./schedule";
import { categoryGroup, type Group } from "./groups";
import { arrange, boardOrder, onBoard } from "./board";
import { holdsTasks, isCard, isOwnStep, parentOf, requireNesting } from "./nesting";
import { asLoose, blankStep, isLoose, stuckFields, withOwnStep } from "./loose-step";
import { joinComments, withComments, type Comment } from "./comments";
import * as graph from "./step-graph";
import { stepTicks } from "./ticks";
import { isClosed, type ItemStatus, type Step, type Task } from "./task";

export const MAX_STARS = 3;

export interface ImportedTask {
  title: string;
  category: string;
  section?: string;
  details: string;
  links: string[];
  steps: { title: string; details: string; links: string[] }[];
  source: string;
}

type OnTask = { taskId: string };
type OnStep = OnTask & { stepId: string };
// A step that already exists; `stepId` is null for a loose one.
export type StepRef = { taskId: string; stepId: string | null };

export type TaskAction =
  // `steps` makes it a task, done in the order given.
  // A step given by reference already exists, and moves into the new task.
  | { type: "task.add"; kind?: "task" | "step"; title: string; category: string; details?: string; steps?: (string | StepRef)[]; scheduledFor?: string | null; repeat?: Recurrence | null }
  | ({ type: "task.fromStep" } & OnTask)
  | ({ type: "task.update"; title: string; category: string; details: string; links: string[] } & OnTask)
  | ({ type: "task.schedule"; scheduledFor: string | null; repeat: Recurrence | null } & OnTask)
  | ({ type: "task.delete" } & OnTask)
  // `stepId` is null for a comment on the task itself, or on a loose step.
  | ({ type: "task.addComment"; stepId: string | null; text: string } & OnTask)
  | ({ type: "task.editComment"; commentId: string; text: string } & OnTask)
  | ({ type: "task.deleteComment"; commentId: string } & OnTask)
  | ({ type: "task.pickUp" } & OnTask)
  | ({ type: "task.putBack" } & OnTask)
  | ({ type: "task.finish" } & OnTask)
  | ({ type: "task.reopen" } & OnTask)
  | ({ type: "task.star"; starred: boolean } & OnTask)
  | ({ type: "task.swap"; withId: string } & OnTask)
  | { type: "task.make"; title: string; sourceIds: string[] }
  | { type: "tasks.import"; tasks: ImportedTask[] }
  | { type: "tasks.renameCategory"; from: string; to: string }
  | { type: "tasks.setGroup"; taskIds: string[]; group: Group | null }
  | { type: "tasks.setMinutes"; items: { taskId: string; stepId: string | null }[]; minutes: number | null }
  // `stepId` is null for a loose step, or for a whole task.
  | { type: "tasks.setStatus"; taskId: string; stepId: string | null; status: ItemStatus; note?: string }
  | ({ type: "step.add"; title: string; after: string[]; before: string[]; rowAfter?: string | null; strict?: boolean } & OnTask)
  | ({ type: "step.take"; sourceId: string; sourceStepId: string | null; after: string[]; before: string[]; rowAfter?: string | null } & OnTask)
  | ({ type: "step.release" } & OnStep)
  | ({ type: "step.connect"; from: string; to: string } & OnTask)
  | ({ type: "step.disconnect"; from: string; to: string } & OnTask)
  | ({ type: "step.swap"; withId: string } & OnStep)
  | ({ type: "step.move"; ontoId: string } & OnStep)
  | ({ type: "step.setStrict"; strict: boolean } & OnStep)
  | ({ type: "step.update"; title: string; details: string; links: string[] } & OnStep)
  | ({ type: "step.wait"; note?: string } & OnStep)
  | ({ type: "step.resume" } & OnStep)
  | ({ type: "step.finish" } & OnStep)
  | ({ type: "step.reopen" } & OnStep)
  | ({ type: "step.delete" } & OnStep);

export interface TaskContext {
  today: string;
  now: string;
  newId: () => string;
  extraCategories: string[]; // the categories in Extra Time
}

function named(value: string, what: string): string {
  const title = typeof value === "string" ? value.trim() : "";
  if (!title) throw new ActionError(`${what} needs a name`);
  return title;
}

function webLinks(links: string[]): string[] {
  const cleaned = links.map((l) => l.trim()).filter(Boolean);
  const bad = cleaned.find((l) => !/^https?:\/\//i.test(l));
  if (bad) throw new ActionError(`Links must start with http:// or https://: ${bad}`);
  return cleaned;
}

function blankTask(ctx: TaskContext, title: string, category: string): Task {
  return {
    id: ctx.newId(),
    title,
    category: category.trim() || "Uncategorized",
    details: "",
    links: [],
    steps: [],
    pickedOn: null,
    doneOn: null,
    starred: false,
    waiting: null,
    createdOn: ctx.today,
    lastTouchedOn: ctx.today,
    scheduledFor: null,
    repeat: null,
    sources: [],
  };
}

// A closed task leaves the dashboard. A repeating one goes back to the backlog for its next day.
// `now` is needed only for a task with no steps, which is ticked itself; `skipped` gives such a task up.
// A task with steps is won't do when every one of them is.
function complete(task: Task, today: string, now?: string, skipped = false): Task {
  const wontDo = task.steps.length ? graph.allSkipped(task.steps) : skipped;
  const next = task.repeat ? nextDueOn(task.repeat, addDays(today, 1)) : null;
  const ticks = !task.steps.length && now ? [{ title: task.title, at: now }] : next ? stepTicks(task.steps) : undefined;
  // What was given up leaves no record of work done.
  const rest = { ...task, starred: false, waiting: null, blocked: undefined, wontDo: undefined, lastTouchedOn: today, ...(!wontDo && ticks && { lastTicks: ticks }) };
  if (!next) return { ...rest, doneOn: today, ...(wontDo && { wontDo, ...(!task.steps.length && { lastTicks: undefined }) }) };
  return asLoose({ ...rest, steps: graph.restart(task.steps), pickedOn: null, ...(!wontDo && { clearedOn: today }), scheduledFor: next });
}

// The step map decides whether a task with steps is finished.
function withSteps(task: Task, steps: Step[], today: string): Task {
  const next = { ...task, steps, lastTouchedOn: today };
  if (graph.finished(steps)) return task.doneOn ? { ...next, wontDo: graph.allSkipped(steps) || undefined } : complete(next, today);
  return next.doneOn && steps.length ? { ...next, doneOn: null, wontDo: undefined, pickedOn: next.pickedOn ?? today } : next;
}

function find(tasks: Task[], id: string): Task {
  const task = tasks.find((t) => t.id === id);
  if (!task) throw new ActionError(`Unknown task: ${id}`);
  return task;
}

const replace = (tasks: Task[], task: Task) => tasks.map((t) => (t.id === task.id ? task : t));

// Builds a task out of loose steps, to be done in the order they were chosen.
function make(tasks: Task[], sourceIds: string[], name: string, ctx: TaskContext): Task[] {
  const chosen = [...new Set(sourceIds)].map((id) => find(tasks, id));
  if (!chosen.length) throw new ActionError("A task needs at least one step");
  for (const entry of chosen) {
    if (!isLoose(entry)) throw new ActionError(`"${entry.title}" is a task, or already belongs to one`);
    if (entry.doneOn) throw new ActionError(`"${entry.title}" is already finished`);
  }
  const title = named(name, "A task");
  const own = chosen.map((entry) => withOwnStep(entry, ctx.newId()));
  // One step keeps its entry, and with it any date or repeat rule.
  if (own.length === 1) return replace(tasks, { ...own[0], title, lastTouchedOn: ctx.today });

  const steps = own.reduce<Step[]>((done, { steps: [step] }) => graph.addStep(done, step, done.slice(-1).map((s) => s.id), []), []);
  const made: Task = { ...blankTask(ctx, title, chosen[0].category), group: chosen[0].group, steps, sources: chosen.flatMap((t) => t.sources) };
  const gone = new Set(chosen.map((t) => t.id));
  return [...tasks.filter((t) => !gone.has(t.id)), made];
}

// Takes one step, or a loose one, out of wherever it is. A task left with no steps goes.
function lift(tasks: Task[], sourceId: string, stepId: string | null, ctx: TaskContext) {
  // An item picked up on its own is still just a step: it moves whole, with the notes and links kept on it.
  const source = asLoose(find(tasks, sourceId));
  let step: Step;
  let remaining: Step[] = [];
  let stays = false;
  if (isLoose(source)) {
    if (source.doneOn) throw new ActionError(`"${source.title}" is already finished`);
    step = withOwnStep(source, ctx.newId()).steps[0];
  } else {
    const found = graph.requireStep(source.steps, stepId!);
    step = { ...found, category: found.category ?? source.category };
    remaining = graph.deleteStep(source.steps, found.id);
    stays = remaining.length > 0 || Boolean(source.isTask);
    if (!stays) step = { ...step, ...withComments(joinComments(source.comments, found.comments)) };
  }
  const rest = stays ? replace(tasks, withSteps(source, remaining, ctx.today)) : tasks.filter((t) => t.id !== source.id);
  return { step, rest, sources: stays ? [] : source.sources, group: source.group };
}

// Moves a loose step, a step of another task, or a whole task (as one card) into a task.
function take(tasks: Task[], action: Extract<TaskAction, { type: "step.take" }>, ctx: TaskContext): Task[] {
  const target = find(tasks, action.taskId);
  const source = asLoose(find(tasks, action.sourceId));
  if (source.id === target.id) throw new ActionError(`That step is already part of "${target.title}"`);
  if (isLoose(target)) throw new ActionError(`Pick up "${target.title}" first`);
  const add = (step: graph.NewStep) => graph.addStep(target.steps, step, action.after, action.before, action.rowAfter);

  if (action.sourceStepId === null && !isLoose(source)) {
    requireNesting(tasks, target, source);
    const card = { id: ctx.newId(), title: source.title, details: "", links: [], subtaskId: source.id };
    return replace(tasks, withSteps(target, add(card), ctx.today));
  }
  if (!isLoose(source)) {
    const found = graph.requireStep(source.steps, action.sourceStepId!);
    if (isCard(found)) requireNesting(tasks.filter((t) => t.id !== source.id), target, find(tasks, found.subtaskId!));
  }

  const { step, rest, sources } = lift(tasks, action.sourceId, action.sourceStepId, ctx);
  return replace(rest, withSteps({ ...target, sources: [...target.sources, ...sources] }, add(step), ctx.today));
}

// A new task, from typed step names and from steps that already exist, in the order given.
function add(tasks: Task[], action: Extract<TaskAction, { type: "task.add" }>, ctx: TaskContext): Task[] {
  const entries = action.steps ?? [];
  if (action.kind === "step" && entries.length) throw new ActionError("A step has no steps of its own");
  const gathering = entries.some((entry) => typeof entry !== "string");
  // A name typed while gathering existing steps stands as it is; otherwise a day word at its end dates the task.
  const typed = named(action.title, "A task");
  const parsed = gathering ? { title: typed, scheduledFor: null } : parseTitle(typed, ctx.today);
  const title = named(parsed.title, "A task");

  let rest = tasks;
  let showing = false;
  let sources: string[] = [];
  let group: Group | undefined;
  const parts: graph.NewStep[] = [];
  for (const entry of entries) {
    if (typeof entry === "string") {
      if (entry.trim()) parts.push(blankStep(ctx.newId(), entry.trim()));
      continue;
    }
    const owner = find(tasks, entry.taskId);
    const holder = parentOf(tasks, owner.id);
    const picked = owner.steps.find((s) => s.id === entry.stepId);
    if (picked && isCard(picked)) throw new ActionError(`"${picked.title}" is a task, so it cannot be a step here`);
    showing ||= onBoard(owner) || (holder !== undefined && onBoard(holder));
    const lifted = lift(rest, entry.taskId, entry.stepId, ctx);
    rest = lifted.rest;
    sources = [...sources, ...lifted.sources];
    group ??= lifted.group;
    parts.push(lifted.step);
  }
  if (gathering && parts.length === 1 && parts[0].title === title) throw new ActionError("Give the task a name different from its step");

  const steps = parts.reduce<Step[]>((done, step) => graph.addStep(done, step, done.slice(-1).map((s) => s.id), []), []);
  // With no category chosen, the task takes that of its first step, and that step's own pool.
  const inherited = !action.category.trim() && gathering;
  const made: Task = {
    ...blankTask(ctx, title, inherited ? (parts[0].category ?? "") : action.category),
    ...when(action.scheduledFor ?? parsed.scheduledFor, action.repeat ?? null, ctx.today),
    ...(inherited && group && { group }),
    // What was on the dashboard stays on it.
    ...(showing && { pickedOn: ctx.today }),
    steps,
    sources,
    details: action.details?.trim() ?? "",
    ...(action.kind === "task" && { isTask: true }),
  };
  return [...rest, made];
}

function release(tasks: Task[], taskId: string, stepId: string, ctx: TaskContext): Task[] {
  const source = find(tasks, taskId);
  const step = graph.requireStep(source.steps, stepId);
  const remaining = graph.deleteStep(source.steps, stepId);
  const kept = remaining.length || source.isTask ? [withSteps(source, remaining, ctx.today)] : [];
  // The task behind a card already stands on its own.
  if (isCard(step)) return tasks.flatMap((t) => (t.id === source.id ? kept : [t]));
  const entry: Task = {
    ...blankTask(ctx, step.title, step.category ?? source.category),
    group: source.group,
    minutes: step.minutes,
    details: step.details,
    links: step.links,
    // When the task goes with its last step, what was said about the task goes along.
    ...withComments(joinComments(kept.length ? undefined : source.comments, step.comments)),
    doneOn: isClosed(step.state) ? ctx.today : null,
    ...(step.state === "wontdo" && { wontDo: true }),
    ...stuckFields(step),
    sources: kept.length ? [] : source.sources,
  };
  return tasks.flatMap((t) => (t.id === source.id ? [...kept, entry] : [t]));
}

function importTasks(tasks: Task[], incoming: ImportedTask[], ctx: TaskContext): Task[] {
  const known = new Set(tasks.flatMap((t) => t.sources));
  const added = incoming
    .filter((item) => !known.has(item.source))
    .map((item) => ({
      ...blankTask(ctx, named(item.title, "An imported task"), item.category),
      section: item.section,
      details: item.details,
      links: item.links,
      steps: item.steps.map((s) => blankStep(ctx.newId(), s.title, s.details, s.links)),
      sources: [item.source],
    }));
  return [...tasks, ...added];
}

// Steps kept from loose steps carry their own category, so it is renamed with the tasks'.
function renameCategory(tasks: Task[], from: string, to: string, today: string): Task[] {
  const name = named(to, "A category");
  return tasks.map((task) => {
    if (task.category !== from && !task.steps.some((s) => s.category === from)) return task;
    return {
      ...task,
      category: task.category === from ? name : task.category,
      steps: task.steps.map((s) => (s.category === from ? { ...s, category: name } : s)),
      lastTouchedOn: today,
    };
  });
}

// A choice that matches the category's group is dropped, so the item moves with its category again.
function setGroup(tasks: Task[], ids: string[], group: Group | null, extraCategories: string[]): Task[] {
  const chosen = new Set(ids.map((id) => find(tasks, id).id));
  return tasks.map((task) => {
    if (!chosen.has(task.id)) return task;
    const own = group && group !== categoryGroup(task.category, extraCategories) ? group : undefined;
    return own === task.group ? task : { ...task, group: own };
  });
}

// Trades the places of two boxes in progress.
function swapBoxes(tasks: Task[], taskId: string, withId: string): Task[] {
  const [first, second] = [taskId, withId].map((id) => {
    const task = find(tasks, id);
    if (!onBoard(task)) throw new ActionError(`Pick up "${task.title}" first`);
    return task;
  });
  if (first.starred !== second.starred) throw new ActionError("Starred tasks stay above the others");
  const order = boardOrder(tasks).map((t) => t.id);
  return arrange(
    tasks,
    order.map((id) => (id === taskId ? withId : id === withId ? taskId : id)),
  );
}

// A box just picked up, or made with work from the dashboard, joins at the end; a box just starred jumps to the top.
function placed(before: Task[], after: Task[], action: TaskAction): Task[] {
  if (action.type === "task.add") {
    const made = after.find((t) => onBoard(t) && !before.some((b) => b.id === t.id));
    return made ? arrange(after, [...boardOrder(before).map((t) => t.id), made.id]) : after;
  }
  if (action.type !== "task.pickUp" && !(action.type === "task.star" && action.starred)) return after;
  const others = boardOrder(before)
    .map((t) => t.id)
    .filter((id) => id !== action.taskId);
  if (action.type === "task.star") return arrange(after, [action.taskId, ...others]);
  return boardOrder(before).some((t) => t.id === action.taskId) ? after : arrange(after, [...others, action.taskId]);
}

// One estimate for many steps at once; a loose step has no step id.
function setMinutes(tasks: Task[], items: { taskId: string; stepId: string | null }[], minutes: number | null): Task[] {
  if (minutes !== null && !(Number.isInteger(minutes) && minutes >= 1 && minutes <= 1440)) {
    throw new ActionError("A time needs a whole number of minutes, from 1 to 1440");
  }
  const value = minutes ?? undefined;
  return items.reduce((list, { taskId, stepId }) => {
    const task = find(list, taskId);
    if (stepId === null) {
      if (!isLoose(task)) throw new ActionError(`Set the time on the steps of "${task.title}"`);
      return task.minutes === value ? list : replace(list, { ...task, minutes: value });
    }
    const step = graph.requireStep(task.steps, stepId);
    if (isCard(step)) throw new ActionError(`"${step.title}" is a task; set the time on its steps`);
    if (step.minutes === value) return list;
    return replace(list, { ...task, steps: task.steps.map((s) => (s.id === stepId ? { ...s, minutes: value } : s)) });
  }, tasks);
}

// A date and a repeat rule, checked together.
function when(chosen: string | null, repeat: Recurrence | null, today: string) {
  if (chosen && !/^\d{4}-\d{2}-\d{2}$/.test(chosen)) throw new ActionError(`Not a date: ${chosen}`);
  const next = schedule(chosen, repeat, today);
  if (next.repeat && !next.scheduledFor) throw new ActionError("That repeat rule never comes due");
  return next;
}

// Gives up a whole task: whatever is still open in it, and in the tasks it holds, is no longer needed.
function giveUp(tasks: Task[], taskId: string, ctx: TaskContext): Task[] {
  const task = find(tasks, taskId);
  if (task.doneOn) {
    if (task.wontDo) return tasks;
    if (task.steps.length) throw new ActionError(`"${task.title}" is done. Set it to Open first`);
    return replace(tasks, { ...task, wontDo: true, lastTicks: undefined, lastTouchedOn: ctx.today });
  }
  if (!task.steps.length) return replace(tasks, complete(task, ctx.today, undefined, true));
  const open = task.steps.filter((s) => !isClosed(s.state));
  // A card follows the task behind it, so that one is given up instead.
  const rest = open.filter(isCard).reduce((next, card) => giveUp(next, card.subtaskId!, ctx), tasks);
  const steps = open.filter((s) => !isCard(s)).reduce((next, s) => graph.skipStep(next, s.id, ctx.now), task.steps);
  return replace(rest, withSteps(find(rest, taskId), steps, ctx.today));
}

// The one place a status is chosen: for a step, a loose step or a whole task.
function setStatus(tasks: Task[], action: Extract<TaskAction, { type: "tasks.setStatus" }>, ctx: TaskContext): Task[] {
  const { taskId, stepId, status } = action;
  const note = action.note?.trim() || undefined;
  const task = find(tasks, taskId);
  const step = stepId === null ? null : graph.requireStep(task.steps, stepId);
  const run = (next: TaskAction) => applyToTasks(tasks, next, ctx);
  const closed = step ? isClosed(step.state) : task.doneOn !== null;

  if (status === "wontdo") {
    if (!step) return giveUp(tasks, taskId, ctx);
    if (isCard(step)) return giveUp(tasks, step.subtaskId!, ctx);
    return replace(tasks, withSteps(task, graph.skipStep(task.steps, step.id, ctx.now), ctx.today));
  }
  if (status === "done") return run(step ? { type: "step.finish", taskId, stepId: step.id } : { type: "task.finish", taskId });
  if (closed) {
    const was = graph.closedAs(step ? step.state === "wontdo" : task.wontDo);
    if (status !== "open") throw new ActionError(`"${step?.title ?? task.title}" is ${was}. Set it to Open first`);
    return run(step ? { type: "step.reopen", taskId, stepId: step.id } : { type: "task.reopen", taskId });
  }
  if (step) {
    if (isCard(step)) throw new ActionError(`"${step.title}" is a task; set this on its steps`);
    const steps =
      status === "open"
        ? graph.resumeStep(task.steps, step.id)
        : status === "waiting"
          ? graph.waitStep(task.steps, step.id, note, ctx.now)
          : graph.blockStep(task.steps, step.id, note);
    return replace(tasks, withSteps(task, steps, ctx.today));
  }
  if (!isLoose(task)) {
    if (status === "open") return tasks;
    throw new ActionError(`Set that on one of the steps of "${task.title}"`);
  }
  const waiting = status === "waiting" ? { note, since: task.waiting?.since ?? ctx.now } : null;
  return replace(tasks, { ...task, waiting, blocked: status === "blocked" ? { note } : undefined, lastTouchedOn: ctx.today });
}

const commentText = (value: string) => {
  const text = typeof value === "string" ? value.trim() : "";
  if (!text) throw new ActionError("A comment needs some words");
  return text;
};

// Changes the list that holds a comment, on the task or on one of its steps.
function rewriteComment(task: Task, commentId: string, change: (comments: Comment[]) => Comment[]): Partial<Task> {
  const holds = (entry: { comments?: Comment[] }) => entry.comments?.some((c) => c.id === commentId) ?? false;
  if (!holds(task) && !task.steps.some(holds)) throw new ActionError("That comment is gone");
  const changed = <T extends { comments?: Comment[] }>(entry: T): T => {
    if (!holds(entry)) return entry;
    const comments = change(entry.comments!);
    return { ...entry, comments: comments.length ? comments : undefined };
  };
  return { comments: changed(task).comments, steps: task.steps.map(changed) };
}

function changeTask(task: Task, action: Extract<TaskAction, OnTask>, tasks: Task[], ctx: TaskContext): Task {
  const { today, now } = ctx;
  const touched = (changes: Partial<Task>): Task => ({ ...task, ...changes, lastTouchedOn: today });
  const steps = (next: Step[]) => withSteps(task, next, today);
  const picked = () => {
    // A task inside one that is in progress can be worked on there.
    if (!(task.pickedOn ?? parentOf(tasks, task.id)?.pickedOn) || task.doneOn) throw new ActionError(`Pick up "${task.title}" first`);
  };

  switch (action.type) {
    case "task.addComment": {
      const comment = { id: ctx.newId(), text: commentText(action.text), at: now };
      if (action.stepId === null) return touched({ comments: [...(task.comments ?? []), comment] });
      graph.requireStep(task.steps, action.stepId);
      return touched({ steps: task.steps.map((s) => (s.id === action.stepId ? { ...s, comments: [...(s.comments ?? []), comment] } : s)) });
    }
    case "task.editComment": {
      const text = commentText(action.text);
      return touched(rewriteComment(task, action.commentId, (list) => list.map((c) => (c.id === action.commentId ? { ...c, text, edited: true } : c))));
    }
    case "task.deleteComment":
      return touched(rewriteComment(task, action.commentId, (list) => list.filter((c) => c.id !== action.commentId)));
    case "task.update": {
      const category = action.category.trim() || "Uncategorized";
      const [only, ...more] = task.steps;
      // The only step of a one-step task follows it into its new category.
      const follows = category !== task.category && only && !more.length && only.title === task.title;
      return touched({
        title: named(action.title, "A task"),
        category,
        details: action.details.trim(),
        links: webLinks(action.links),
        ...(follows && { steps: [{ ...only, category: undefined }] }),
      });
    }
    case "task.schedule": {
      if (task.doneOn) throw new ActionError(`"${task.title}" is already finished`);
      const next = when(action.scheduledFor, action.repeat, today);
      if (next.repeat && (holdsTasks(task) || parentOf(tasks, task.id))) {
        throw new ActionError("A repeating task cannot go inside another, or hold one");
      }
      return touched(next);
    }
    case "task.pickUp": {
      if (task.doneOn) throw new ActionError(`"${task.title}" is already finished`);
      if (task.pickedOn) return task;
      const ready = isLoose(task) ? withOwnStep(task, ctx.newId()) : task;
      return { ...ready, pickedOn: today, lastTouchedOn: today };
    }
    case "task.fromStep": {
      // A step picked up on its own is stored with one step of its own name, which folds back first.
      const item = asLoose(task);
      if (!isLoose(item)) throw new ActionError(`"${task.title}" is already a task`);
      if (item.waiting || item.blocked) throw new ActionError("Set it to Open first");
      return { ...item, isTask: true, lastTouchedOn: today };
    }
    case "task.putBack":
      picked();
      return asLoose(touched({ pickedOn: null, starred: false }));
    case "task.finish": {
      // Something given up with no steps can still turn out to have been done.
      if (task.doneOn && (!task.wontDo || task.steps.length)) return task;
      const open = task.steps.filter((s) => !isClosed(s.state)).length;
      if (open) throw new ActionError(`${open} ${open === 1 ? "step is" : "steps are"} still open`);
      return complete(task, today, now);
    }
    case "task.reopen": {
      if (!task.doneOn) return task;
      // A loose step goes back to the backlog; a task goes back to the dashboard.
      if (isLoose(task)) return touched({ doneOn: null, wontDo: undefined, pickedOn: null });
      const reopened = graph.closingSteps(task.steps).reduce((next, id) => graph.reopenStep(next, id), task.steps);
      return touched({ doneOn: null, wontDo: undefined, pickedOn: task.pickedOn ?? today, steps: reopened });
    }
    case "task.star": {
      if (!action.starred) return { ...task, starred: false };
      picked();
      if (tasks.filter((t) => t.starred && t.id !== task.id).length >= MAX_STARS) {
        throw new ActionError(`Only ${MAX_STARS} tasks can be starred`);
      }
      return { ...task, starred: true };
    }
    case "step.add": {
      const step = { id: ctx.newId(), title: named(action.title, "A step"), details: "", links: [], ...(action.strict && { strict: true }) };
      if (!isLoose(task)) return steps(graph.addStep(task.steps, step, action.after, action.before, action.rowAfter));
      const base = withOwnStep(task, ctx.newId(), now);
      return withSteps(base, graph.addStep(base.steps, step, [base.steps[0].id], []), today);
    }
    case "step.connect":
      return steps(graph.connect(task.steps, action.from, action.to));
    case "step.disconnect":
      return steps(graph.disconnect(task.steps, action.from, action.to));
    case "step.swap":
      return steps(graph.swapSteps(task.steps, action.stepId, action.withId));
    case "step.move":
      return steps(graph.moveStep(task.steps, action.stepId, action.ontoId));
    case "step.setStrict":
      return steps(graph.setStrict(task.steps, action.stepId, action.strict));
    case "step.update": {
      const previous = graph.requireStep(task.steps, action.stepId);
      const changes = { title: named(action.title, "A step"), details: action.details.trim(), links: webLinks(action.links) };
      // The only step of a one-step task carries its name, so renaming it renames both.
      const own = isOwnStep(task, previous.title);
      return touched({ ...(own && { title: changes.title }), steps: task.steps.map((s) => (s.id === action.stepId ? { ...s, ...changes } : s)) });
    }
    case "step.wait":
      picked();
      return steps(graph.waitStep(task.steps, action.stepId, action.note?.trim() || undefined, now));
    case "step.resume":
      return steps(graph.resumeStep(task.steps, action.stepId));
    case "step.finish":
      return steps(graph.finishStep(task.steps, action.stepId, now));
    case "step.reopen":
      return steps(graph.reopenStep(task.steps, action.stepId));
    case "step.delete":
      return steps(graph.deleteStep(task.steps, action.stepId));
    default:
      throw new ActionError(`Unknown action: ${(action as { type: string }).type}`);
  }
}

// Keeps every card in step with its task: its name, whether it is done, and that it still exists.
function mirrorCards(tasks: Task[], ctx: TaskContext): Task[] {
  const byId = new Map(tasks.map((t) => [t.id, t]));
  return tasks.flatMap((task) => {
    if (!holdsTasks(task)) return [task];
    let steps = task.steps;
    let touchedOn = task.lastTouchedOn;
    for (const card of task.steps.filter(isCard)) {
      const child = byId.get(card.subtaskId!);
      if (!child) {
        steps = graph.deleteStep(steps, card.id);
        continue;
      }
      steps = graph.mirrorStep(steps, card.id, child.title, child.doneOn ? (child.wontDo ? "wontdo" : "done") : null, ctx.now);
      if (child.lastTouchedOn > touchedOn) touchedOn = child.lastTouchedOn;
    }
    if (!steps.length && !task.isTask) return [];
    if (steps !== task.steps) return [withSteps(task, steps, ctx.today)];
    return [touchedOn === task.lastTouchedOn ? task : { ...task, lastTouchedOn: touchedOn }];
  });
}

// Ticks everything that is still open inside a task, or all of one that was given up.
function finishInside(tasks: Task[], task: Task, ctx: TaskContext): Task[] {
  if (task.doneOn && !task.wontDo) return tasks;
  // With no steps to tick, the task itself is finished.
  if (!task.steps.length) return replace(tasks, complete(task, ctx.today, ctx.now));
  const left = task.doneOn ? task.steps : task.steps.filter((s) => !isClosed(s.state));
  const steps = left.reduce((next, step) => graph.finishStep(next, step.id, ctx.now), task.steps);
  return replace(tasks, withSteps(task, steps, ctx.today));
}

// Opening a card again, or the task that holds it, opens the task behind it first.
function throughCards(tasks: Task[], action: Extract<TaskAction, OnTask>, ctx: TaskContext): Task[] {
  const task = find(tasks, action.taskId);
  const card = "stepId" in action ? task.steps.find((s) => s.id === action.stepId && isCard(s)) : undefined;
  const child = card && find(tasks, card.subtaskId!);

  if (action.type === "step.finish" && child) return finishInside(tasks, child, ctx);
  if (action.type === "step.reopen" && child) return reopened(tasks, child, ctx);
  if ((action.type === "step.wait" || action.type === "step.resume") && child) {
    throw new ActionError(`Open "${child.title}" and set one of its steps to waiting`);
  }
  if (action.type === "step.update" && child) return replace(tasks, { ...child, title: named(action.title, "A task"), lastTouchedOn: ctx.today });
  if (action.type === "task.reopen" && task.doneOn && !isLoose(task)) {
    const behind = graph.closingSteps(task.steps).flatMap((id) => task.steps.filter((s) => s.id === id && isCard(s)));
    return behind.reduce((next, step) => reopened(next, find(next, step.subtaskId!), ctx), tasks);
  }
  return tasks;
}

function reopened(tasks: Task[], task: Task, ctx: TaskContext): Task[] {
  return replace(tasks, changeTask(task, { type: "task.reopen", taskId: task.id }, tasks, ctx));
}

export function applyTaskAction(tasks: Task[], action: TaskAction, ctx: TaskContext): Task[] {
  return mirrorCards(applyToTasks(tasks, action, ctx), ctx);
}

function applyToTasks(tasks: Task[], action: TaskAction, ctx: TaskContext): Task[] {
  switch (action.type) {
    case "task.add":
      return placed(tasks, add(tasks, action, ctx), action);
    case "tasks.setStatus":
      return setStatus(tasks, action, ctx);
    case "task.make":
      return make(tasks, action.sourceIds, action.title, ctx);
    case "step.take":
      return take(tasks, action, ctx);
    case "step.release":
      return release(tasks, action.taskId, action.stepId, ctx);
    case "tasks.import":
      return importTasks(tasks, action.tasks, ctx);
    case "tasks.renameCategory":
      return renameCategory(tasks, action.from, action.to, ctx.today);
    case "tasks.setGroup":
      return setGroup(tasks, action.taskIds, action.group, ctx.extraCategories);
    case "task.swap":
      return swapBoxes(tasks, action.taskId, action.withId);
    case "tasks.setMinutes":
      return setMinutes(tasks, action.items, action.minutes);
  }

  const task = find(tasks, action.taskId);
  if (action.type === "task.delete") return tasks.filter((t) => t.id !== task.id);
  const inside = throughCards(tasks, action, ctx);
  // Finishing or renaming a card happens in the task behind it; the card then follows.
  const onCard = "stepId" in action && task.steps.some((s) => s.id === action.stepId && isCard(s));
  if (onCard && ["step.finish", "step.reopen", "step.update"].includes(action.type)) return inside;

  const current = find(inside, action.taskId);
  const changed = changeTask(current, action, inside, ctx);
  if (action.type === "step.delete" && isLoose(changed)) return inside.filter((t) => t.id !== task.id);
  return placed(tasks, replace(inside, changed), action);
}
