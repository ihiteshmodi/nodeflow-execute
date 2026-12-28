"use client";

import { MessageSquare, Plus, Star, Undo2 } from "lucide-react";
import { useState } from "react";
import { RoutinesSection } from "@/modules/execution/routines-today/routines-section";
import { SizeButtons } from "@/modules/tasks/board-size/size-buttons";
import { GROUP_LABELS } from "@/modules/tasks/domain/groups";
import { FocusButton } from "@/modules/tasks/focus-moment/focus-button";
import { covers, shownBoxes, veil } from "@/modules/tasks/focus-moment/focus-moment";
import { GroupSwitch } from "@/modules/tasks/group-switch";
import { StepMap } from "@/modules/tasks/task-map/step-map";
import { SkippedCount } from "@/modules/tasks/skipped-count";
import { useApp, useAppView, useStore } from "@/shared/composition/app-provider";
import { Popover } from "@/shared/ui/popover";
import { OrderList, OrderToggle } from "@/shared/ui/order-list";
import { BoardSearch } from "./board-search";
import { pickable, presentDashboard, type TaskBoxView } from "./dashboard-presenter";
import { QuickWins } from "./quick-wins";

export function DashboardView() {
  const { app, ui } = useApp();
  const { filter, zoom, focus, focusKind } = useStore(ui.store);
  const { state, today, now } = useAppView();
  const view = presentDashboard(state, today, now, filter);
  const [arranging, setArranging] = useState(false);
  const focusing = focus !== null;
  const blurring = focusing && focusKind === "blur";
  const boxes = shownBoxes(view.boxes, focus, focusKind);
  const others = veil(blurring ? "blurred" : "clear"); // what belongs to no task on the left

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 p-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,1fr)]">
      <section aria-label="Tasks in progress" className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-lg font-semibold">In progress</h1>
          <SizeButtons />
          {!focusing && <BoardSearch />}
          <FocusButton tasks={view.order} />
          <span className="flex-1" />
          {filter !== "all" && (
            <button type="button" className="btn-ghost" onClick={() => ui.setFilter("all")}>
              Showing {filter} only · Show all
            </button>
          )}
          {!focusing && view.order.length > 1 && <OrderToggle on={arranging} label="Change the order of tasks in progress" text="Reorder" onToggle={() => setArranging(!arranging)} />}
        </div>
        <div className="space-y-4" style={{ zoom: zoom / 100 }}>
          {arranging && !focusing ? (
            <OrderList
              kind="box"
              label="Task order"
              items={view.order}
              onSwap={(taskId, withId) => void app.dispatch({ type: "task.swap", taskId, withId })}
              onStar={(taskId, starred) => void app.dispatch({ type: "task.star", taskId, starred })}
            />
          ) : (
            <>
              {view.boxes.length === 0 && view.quickWins.picked.length === 0 && (
                <p className="text-sm text-muted">
                  {filter === "all" ? "Nothing picked up yet. Pick a task from the backlog." : `Nothing is ${filter}.`}
                </p>
              )}
              {focusing && view.boxes.length > 0 && !view.boxes.some((box) => covers(focus, box.id)) && (
                <p className="text-sm text-muted">None of the ticked tasks is here. Press Exit focus to see everything.</p>
              )}
              {boxes.map((box) => (
                <TaskBox key={box.id} box={box} />
              ))}
              {(!focusing || blurring) && (
                <div {...others}>
                  <PickUp />
                </div>
              )}
              {(filter === "all" || view.quickWins.picked.length > 0) && (
                <div {...others}>
                  <QuickWins wins={view.quickWins} filtered={filter !== "all"} />
                </div>
              )}
            </>
          )}
        </div>
      </section>

      <aside className="space-y-6">
        <RoutinesSection />
        {view.due.length > 0 && (
          <section aria-label="Due now" className="space-y-2">
            <h2 className="font-semibold">Due now</h2>
            <ul className="space-y-1">
              {view.due.map((task) => (
                <li key={task.id} className="card flex items-center gap-2 px-3 py-2 text-sm">
                  <span className="min-w-0 flex-1 break-words">{task.title}</span>
                  <button type="button" className="btn-ghost text-xs" onClick={() => void app.dispatch({ type: "task.pickUp", taskId: task.id })}>
                    Pick up
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
        {view.finished.length > 0 && (
          <section aria-label="Finished today" className="space-y-2">
            <h2 className="font-semibold">Finished today ({view.finished.length})</h2>
            <ul className="space-y-1">
              {view.finished.map((task) => (
                <li key={task.id} className="flex items-center gap-2 text-sm text-muted">
                  <span className="min-w-0 flex-1 break-words">
                    {task.wontDo ? (
                      <span className="text-skip" title="Won't do">
                        ✕
                      </span>
                    ) : (
                      "✓"
                    )}{" "}
                    {task.title}
                  </span>
                  {!task.repeats && (
                    <button type="button" className="btn-icon" aria-label={`Reopen ${task.title}`} title="Reopen" onClick={() => void app.dispatch({ type: "task.reopen", taskId: task.id })}>
                      <Undo2 size={14} />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}
      </aside>
    </div>
  );
}

function TaskBox({ box }: { box: TaskBoxView }) {
  const { app, ui } = useApp();
  const { focus, ticked, focusKind } = useStore(ui.store);
  const blurring = focus !== null && focusKind === "blur";
  const covered = blurring && covers(focus, box.id);
  // An unticked task steps back whole; in a ticked one only the name stays clear.
  const whole = veil(blurring && !covered ? "blurred" : "clear");
  const extra = veil(covered ? "blurred" : "clear");

  return (
    <article
      className={`card p-4 ${box.blocked ? "border-alert shadow-[0_0_18px_rgba(239,68,68,0.25)]" : box.waiting ? "border-wait shadow-[0_0_18px_rgba(245,158,11,0.2)]" : ""} ${whole.className}`}
      inert={whole.inert}
      aria-label={box.title}
    >
      <header className="mb-3 flex flex-wrap items-center gap-2">
        {focus === null && (
          <input
            type="checkbox"
            className="size-4 shrink-0 cursor-pointer accent-done"
            aria-label={`Focus on ${box.title}`}
            title="Tick for Focus moment"
            checked={ticked.includes(box.id)}
            onChange={(e) => ui.tick(box.id, e.target.checked)}
          />
        )}
        <button
          type="button"
          className={`btn-icon p-0.5 ${box.starred ? "text-done" : ""} ${extra.className}`}
          inert={extra.inert}
          aria-pressed={box.starred}
          aria-label={`Star ${box.title}`}
          title="Top priority"
          onClick={() => void app.dispatch({ type: "task.star", taskId: box.id, starred: !box.starred })}
        >
          <Star size={16} fill={box.starred ? "currentColor" : "none"} />
        </button>
        <h2 className="min-w-0 font-semibold break-words">
          {box.parentTitle && <span className="font-normal text-muted">{box.parentTitle} › </span>}
          <button type="button" className="cursor-pointer text-left hover:underline" onClick={() => ui.openPanel({ taskId: box.id, stepId: null })}>
            {box.title}
          </button>
        </h2>
        <div className={`flex min-w-0 flex-1 flex-wrap items-center gap-2 ${extra.className}`} inert={extra.inert}>
          <span className="pill border-line text-muted">{box.category}</span>
          {box.group === "extra" && <span className="pill border-line text-muted">{GROUP_LABELS.extra}</span>}
          {box.total > 1 && (
            <span className="text-xs text-muted tabular-nums">
              {box.done} of {box.total} done
              <SkippedCount count={box.skipped} />
            </span>
          )}
          {box.comments > 0 && (
            <span className="inline-flex items-center gap-1 text-xs text-muted" title={`${box.comments} ${box.comments === 1 ? "comment" : "comments"} on this task`}>
              <MessageSquare size={12} />
              {box.comments}
            </span>
          )}
          {box.blocked > 0 && <span className="pill border-alert/60 text-alert">⛔ {box.blocked} blocked</span>}
          {box.waiting > 0 && <span className="pill border-wait/60 text-wait">⏳ {box.waiting} waiting</span>}
          {box.untouched !== null && <span className="pill border-wait/60 text-wait">untouched {box.untouched} days</span>}
          <button type="button" className="btn-ghost ml-auto text-xs" onClick={() => void app.dispatch({ type: "task.putBack", taskId: box.id })}>
            Put back
          </button>
        </div>
      </header>
      <StepMap box={box} focusing={covered} />
    </article>
  );
}

function PickUp() {
  const { app, ui } = useApp();
  const { state } = useAppView();
  const { group } = useStore(ui.store);
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const matches = open ? pickable(state, search, group) : [];

  return (
    <div className="rounded-xl border border-dashed border-line p-3">
      <Popover
        label="Pick up a task from the backlog"
        buttonClass="btn-ghost"
        buttonContent={
          <>
            <Plus size={14} /> Pick up a task
          </>
        }
        open={open}
        onOpenChange={setOpen}
      >
        <div className="px-2 py-1">
          <GroupSwitch />
        </div>
        <input autoFocus className="field mb-1" placeholder="Search the backlog" aria-label="Search the backlog" value={search} onChange={(e) => setSearch(e.target.value)} />
        {matches.length === 0 && <p className="px-3 py-2 text-sm text-muted">Nothing found.</p>}
        {matches.map((task) => (
          <button
            key={task.id}
            type="button"
            className="popover-item"
            onClick={() => {
              void app.dispatch({ type: "task.pickUp", taskId: task.id });
              setOpen(false);
              setSearch("");
            }}
          >
            <span>{task.title}</span>
            <span className="text-xs text-muted">
              {task.category}
              {task.parent && ` · in ${task.parent}`}
              {task.steps > 0 && ` · ${task.steps} ${task.steps === 1 ? "step" : "steps"}`}
            </span>
          </button>
        ))}
      </Popover>
    </div>
  );
}
