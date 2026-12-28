"use client";

import { ArrowLeft, ArrowRight, ChevronLeft, ChevronRight, Clock, FileText, Lock, MessageSquare, Play, Plus } from "lucide-react";
import { useState } from "react";
import { formatMinutes } from "@/modules/tasks/domain/minutes";
import { isClosed, sessionGroup } from "@/modules/tasks/domain/task";
import { SkippedCount } from "@/modules/tasks/skipped-count";
import type { NodeView, TaskBoxView } from "@/modules/tasks/dashboard/dashboard-presenter";
import { cardClarity, veil, type Clarity } from "@/modules/tasks/focus-moment/focus-moment";
import { useApp, useAppView, useStore } from "@/shared/composition/app-provider";
import { Popover } from "@/shared/ui/popover";
import { StepPicker } from "./step-picker";
import { boxSlots, placeWindow, spotBefore } from "./step-places";

const DRAG_TYPE = "application/x-nodeflow-step";

const STYLES = {
  done: "border-done",
  ready: "border-ready shadow-[0_0_14px_rgba(59,130,246,0.35)]",
  waiting: "border-wait",
  blocked: "border-alert shadow-[0_0_14px_rgba(239,68,68,0.35)]",
  locked: "border-line text-muted",
  wontdo: "border-skip",
};

// A card that is a whole task looks like a stack of cards.
const STACKED = "border-2 shadow-[5px_-5px_0_-1px_var(--color-bg),5px_-5px_0_0_var(--color-muted)]";

// Four fixed places. Until the arrows are used it shows what is stuck, what was finished last and what is next.
export function StepMap({ box, focusing = false }: { box: TaskBoxView; focusing?: boolean }) {
  const { ui } = useApp();
  const clarity = focusing ? cardClarity(box.places) : null;
  const [requested, setRequested] = useState<number | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const home = box.home.places;
  const anchor = home[0]?.index ?? 0;
  const row = placeWindow(box.places.length, anchor + 1, requested);
  const atHome = requested === null;
  const shown = atHome ? home : box.places.slice(row.start, row.end).map((nodes, i) => ({ index: row.start + i, nodes, hiddenBefore: 0 }));
  const slots = boxSlots(shown);
  const atEnd = (shown.at(-1)?.index ?? -1) === box.places.length - 1;
  const { partial } = box.home;
  const earlierStart = atHome ? (partial || anchor > 0 ? Math.max(0, anchor - 2) : null) : row.previous;
  const laterStart = atHome && atEnd && !partial ? null : row.next;
  const append = { taskId: box.id, after: box.lastSteps, before: [] };
  const inner = box.places.flat().find((n) => n.stepId === openId)?.subtask;
  // Opens the whole row just where the hidden steps are.
  const reveal = (slot: number) => setRequested(slot ? home[slot - 1].index + 1 : 0);

  return (
    <div>
      <div className="flex items-start">
        <button
          type="button"
          className="btn-icon h-40 px-0.5"
          aria-label={`Earlier steps of ${box.title}`}
          disabled={earlierStart === null}
          onClick={() => setRequested(earlierStart)}
        >
          <ChevronLeft size={18} />
        </button>
        {/* Four equal places that stretch with the box. */}
        <ol className="flex min-w-0 flex-1 items-start">
          {slots.map((place, index) => {
            // The place before this one, even when it is out of view.
            const previous = place ? (box.places[place.index - 1] ?? null) : null;
            const linked = index > 0 && previous && place ? place.nodes.some((n) => n.dependsOn.some((d) => previous.some((p) => p.stepId === d))) : false;
            const spot = place && !place.hiddenBefore ? spotBefore(previous, place.nodes) : null;
            return (
              <li key={place?.index ?? `empty-${index}`} className="flex min-w-0 flex-1 items-start">
                <div className="relative flex h-40 w-5 shrink-0 items-center justify-center">
                  {linked && (
                    <span
                      className={`absolute top-1/2 w-full border-t-2 ${previous!.every((n) => isClosed(n.state)) ? "border-done" : "border-dashed border-line"}`}
                    />
                  )}
                  {place && place.hiddenBefore > 0 && <Hidden count={place.hiddenBefore} onShow={() => reveal(index)} />}
                  {spot && <AddStep label={`Add a step before ${place!.nodes[0].title}`} taskId={box.id} veiled={focusing} {...spot} />}
                </div>
                <div className="min-w-0 flex-1 space-y-2">
                  {place?.nodes.map((node) => (
                    <StepCard
                      key={node.stepId}
                      box={box}
                      node={node}
                      clarity={clarity?.[node.stepId]}
                      expanded={openId === node.stepId}
                      onToggle={() => setOpenId(openId === node.stepId ? null : node.stepId)}
                    />
                  )) ??
                    (atEnd && index === shown.length ? (
                      <AddStep label={`Add a step at the end of ${box.title}`} square veiled={focusing} {...append} />
                    ) : (
                      <div aria-hidden className="h-40 w-full rounded-lg border border-dashed border-line/60" />
                    ))}
                </div>
              </li>
            );
          })}
        </ol>
        {atHome && box.home.hiddenAfter > 0 && (
          <div className="ml-1 flex h-40 items-center">
            <Hidden count={box.home.hiddenAfter} onShow={() => reveal(shown.length)} />
          </div>
        )}
        {atEnd && shown.length === slots.length && (
          <div className="ml-1 flex h-40 items-center">
            <AddStep label={`Add a step at the end of ${box.title}`} align="right" veiled={focusing} {...append} />
          </div>
        )}
        <button
          type="button"
          className="btn-icon h-40 px-0.5"
          aria-label={`Later steps of ${box.title}`}
          disabled={laterStart === null}
          onClick={() => setRequested(laterStart)}
        >
          <ChevronRight size={18} />
        </button>
      </div>
      {!atHome && (
        <button type="button" className="btn-ghost mx-auto mt-2 flex text-xs" onClick={() => setRequested(null)}>
          Back to current step
        </button>
      )}
      {inner && (
        <div className="mt-3 ml-2 border-l-4 border-done pl-3">
          <button type="button" className="mb-2 cursor-pointer text-sm text-muted hover:underline" onClick={() => ui.openPanel({ taskId: inner.id, stepId: null })}>
            Inside: {inner.title}
          </button>
          <StepMap key={inner.id} box={inner} focusing={focusing} />
        </div>
      )}
    </div>
  );
}

function Hidden({ count, onShow }: { count: number; onShow: () => void }) {
  const label = `${count} finished ${count === 1 ? "step" : "steps"} hidden`;
  return (
    <button
      type="button"
      className="relative z-10 cursor-pointer rounded-full border border-dashed border-done bg-surface text-[10px] leading-4 text-done"
      aria-label={`${label}, show`}
      title={label}
      onClick={onShow}
    >
      ✓{count}
    </button>
  );
}

function AddStep({
  label,
  square = false,
  align = "left",
  veiled,
  ...where
}: {
  label: string;
  square?: boolean; // fills an empty place; otherwise a small round button on a connector
  align?: "left" | "right";
  veiled: boolean;
  taskId: string;
  after: string[];
  before: string[];
  rowAfter?: string | null;
}) {
  const [open, setOpen] = useState(false);
  const shape = square ? "h-40 w-full rounded-lg border-dashed text-xs gap-1" : "h-5 w-5 rounded-full";
  const hidden = veil(veiled ? "blurred" : "clear");

  return (
    <div className={`${square ? "w-full" : ""} ${hidden.className}`} inert={hidden.inert}>
      <Popover
        label={label}
        buttonClass={`relative flex cursor-pointer items-center justify-center border border-muted bg-surface text-muted hover:border-ink hover:text-ink ${shape}`}
        buttonContent={
          <>
            <Plus size={12} /> {square && "step"}
          </>
        }
        align={align}
        open={open}
        onOpenChange={setOpen}
      >
        <StepPicker {...where} browse onAdded={() => setOpen(false)} />
      </Popover>
    </div>
  );
}

function StepCard({
  box,
  node,
  clarity,
  expanded,
  onToggle,
}: {
  box: TaskBoxView;
  node: NodeView;
  clarity?: Clarity; // set while Focus moment covers the task
  expanded: boolean;
  onToggle: () => void;
}) {
  const { app, ui, timer, chime } = useApp();
  const look = veil(clarity ?? "clear");
  const arrows = veil(clarity ? "blurred" : "clear");
  const inner = node.subtask;
  const { flashStepId } = useStore(timer.store);
  const { state } = useAppView();
  const [asking, setAsking] = useState(false);
  const [note, setNote] = useState("");
  const flash = flashStepId === node.stepId ? "animate-pulse ring-2 ring-done" : "";
  const ids = { taskId: box.id, stepId: node.stepId };
  const open = !isClosed(node.state);
  const swap = (stepId: string, withId: string) => void app.dispatch({ type: "step.swap", taskId: box.id, stepId, withId });

  function focus() {
    const task = state.tasks.find((t) => t.id === box.id);
    if (!task) return;
    chime.prime();
    void timer.kickOff({
      key: `${box.id}:${node.stepId}`,
      itemType: "task",
      label: node.title,
      taskName: sessionGroup(task, node.title),
      stepId: node.stepId,
    });
  }

  return (
    <div className="relative">
      <div
        className={`flex h-40 w-full min-w-0 flex-col rounded-lg border bg-bg p-2 ${STYLES[node.state]} ${flash} ${inner ? STACKED : ""} ${inner?.blocked ? "border-alert" : ""} ${look.className}`}
        inert={look.inert}
        draggable={open}
        onDragStart={(event) => event.dataTransfer.setData(DRAG_TYPE, `${box.id}|${node.stepId}`)}
        onDragOver={(event) => open && event.dataTransfer.types.includes(DRAG_TYPE) && event.preventDefault()}
        onDrop={(event) => {
          event.preventDefault();
          const [taskId, stepId] = event.dataTransfer.getData(DRAG_TYPE).split("|");
          if (taskId === box.id && stepId !== node.stepId) swap(stepId, node.stepId);
        }}
      >
        <button
          type="button"
          className="flex min-h-0 w-full flex-1 cursor-pointer items-start gap-1 overflow-hidden text-left text-sm leading-snug font-medium"
          title={node.title}
          aria-expanded={inner ? expanded : undefined}
          onClick={() => (inner ? onToggle() : ui.openPanel(ids))}
        >
          {node.state === "locked" && (
            <span className="mt-0.5 shrink-0" title="Comes after an unfinished step">
              <Lock size={13} />
            </span>
          )}
          <span className="line-clamp-4 min-w-0 flex-1 break-words">
            {node.state === "done" && "✓ "}
            {node.state === "wontdo" && "✕ "}
            {node.title}
          </span>
          {node.hasDetails && <FileText size={13} className="mt-0.5 shrink-0 text-muted" />}
          {node.comments > 0 && (
            <span className="mt-0.5 flex shrink-0 items-center gap-0.5 text-xs text-muted" title={`${node.comments} ${node.comments === 1 ? "comment" : "comments"}`}>
              <MessageSquare size={12} />
              {node.comments}
            </span>
          )}
        </button>

        {inner && (
          <>
            <div className="my-1 flex h-1 overflow-hidden rounded-full bg-line">
              <div className="h-full bg-done" style={{ width: `${inner.total ? (inner.done / inner.total) * 100 : 0}%` }} />
              <div className="h-full bg-skip" style={{ width: `${inner.total ? (inner.skipped / inner.total) * 100 : 0}%` }} />
            </div>
            <div className="text-xs text-muted">
              {inner.done} of {inner.total}
              <SkippedCount count={inner.skipped} /> · {expanded ? "close" : "open"}
              {inner.blocked > 0 && <span className="text-alert"> · ⛔ {inner.blocked}</span>}
            </div>
          </>
        )}
        {node.state === "done" && <div className="text-xs text-done">done</div>}
        {node.state === "wontdo" && <div className="text-xs text-skip">won&apos;t do</div>}
        {node.minutes !== null && !isClosed(node.state) && <div className="text-xs text-muted">{formatMinutes(node.minutes)}</div>}
        {node.stuckLabel && (
          <div className={`truncate text-xs ${node.state === "blocked" ? "text-alert" : "text-wait"}`} title={node.stuckLabel}>
            {node.state === "blocked" && "⛔ "}
            {node.stuckLabel}
          </div>
        )}
        {node.orderNote && (
          <div className="truncate text-xs text-muted" title={node.orderNote}>
            {node.orderNote}
          </div>
        )}

        {open && (
          <div className="mt-1 flex gap-1">
            <button type="button" className="btn-done px-2 py-0.5 text-xs" onClick={() => void app.dispatch({ type: "step.finish", ...ids })}>
              Done
            </button>
            {node.state === "ready" && !inner && (
              <>
                <button
                  type="button"
                  className="btn-ghost px-1.5 py-0.5 text-xs"
                  aria-label="Waiting"
                  aria-expanded={asking}
                  title="Waiting on an agent, a delivery or a person"
                  onClick={() => setAsking(!asking)}
                >
                  <Clock size={12} />
                </button>
                <button type="button" className="btn-ghost px-1.5 py-0.5 text-xs" aria-label={`Start a focus session on ${node.title}`} title="Focus on this" onClick={focus}>
                  <Play size={12} />
                </button>
              </>
            )}
            {(node.state === "waiting" || node.state === "blocked") && (
              <button type="button" className="btn-ghost px-1.5 py-0.5 text-xs" onClick={() => void app.dispatch({ type: "step.resume", ...ids })}>
                {node.state === "blocked" ? "Unblock" : "Resume"}
              </button>
            )}
          </div>
        )}
      </div>
      {(node.swapLeft || node.swapRight) && (
        <div className={`flex justify-between ${arrows.className}`} inert={arrows.inert}>
          <button
            type="button"
            className="btn-icon p-0.5"
            aria-label={`Move ${node.title} left`}
            title="Swap with the card before"
            disabled={!node.swapLeft}
            onClick={() => swap(node.stepId, node.swapLeft!)}
          >
            <ArrowLeft size={14} />
          </button>
          <button
            type="button"
            className="btn-icon p-0.5"
            aria-label={`Move ${node.title} right`}
            title="Swap with the card after"
            disabled={!node.swapRight}
            onClick={() => swap(node.stepId, node.swapRight!)}
          >
            <ArrowRight size={14} />
          </button>
        </div>
      )}
      {asking && node.state === "ready" && (
        <form
          className="popover left-0 mt-1 flex w-60 gap-1 p-2"
          onSubmit={(event) => {
            event.preventDefault();
            void app.dispatch({ type: "step.wait", ...ids, note });
            setAsking(false);
          }}
        >
          <input
            autoFocus
            className="field px-2 py-1 text-xs"
            placeholder="On what? (optional)"
            aria-label="What is it waiting on?"
            value={note}
            onChange={(event) => setNote(event.target.value)}
            onKeyDown={(event) => event.key === "Escape" && setAsking(false)}
          />
          <button type="submit" className="btn-ghost px-2 py-0.5 text-xs">
            OK
          </button>
        </form>
      )}
    </div>
  );
}
