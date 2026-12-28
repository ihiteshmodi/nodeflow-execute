"use client";

import { ArrowRightLeft, ChevronDown, ChevronRight, Plus, Search } from "lucide-react";
import { useState } from "react";
import { allCategories } from "@/modules/tasks/category-options";
import { GROUP_LABELS } from "@/modules/tasks/domain/groups";
import { formatMinutes, PRESET_MINUTES } from "@/modules/tasks/domain/minutes";
import { GroupSwitch } from "@/modules/tasks/group-switch";
import { isClosed, type ItemStatus } from "@/modules/tasks/domain/task";
import { STATUS_LABELS } from "@/modules/tasks/status-labels";
import { TimePicker } from "@/modules/tasks/time-picker";
import { useApp, useAppView, useStore } from "@/shared/composition/app-provider";
import { Popover } from "@/shared/ui/popover";
import { clearedFilters, startingFilters, statusSummary, toggleStatus, type BacklogFilters } from "./backlog-filters";
import { presentBacklog, type BacklogSection, type Membership, type Sort } from "./backlog-presenter";
import { other, Row } from "./backlog-row";
import { NewItemForm } from "./new-item-form";

const SORT_LABELS: Record<Sort, string> = { recent: "Recent", name: "Name", time: "Time" };
const compact = "rounded-lg border border-line bg-bg py-1.5 text-xs text-ink outline-none focus:border-ready";
const select = `${compact} max-w-28 min-w-0 px-1.5`;

export function BacklogView() {
  const { app, ui } = useApp();
  const { state, today } = useAppView();
  const { group } = useStore(ui.store);
  const [section, setSection] = useState<BacklogSection>("steps");
  const [filters, setFilters] = useState(startingFilters);
  const { search, category, statuses, membership, taskId, onDashboard } = filters;
  const [statusOpen, setStatusOpen] = useState(false);
  const [sort, setSort] = useState<Sort>("recent");
  const [chosen, setChosen] = useState<string[]>([]);
  const [taskName, setTaskName] = useState("");
  const [folded, setFolded] = useState<string[]>([]);
  const [adding, setAdding] = useState(false);
  const view = presentBacklog(state, today, { section, group, membership, taskId, category, search, statuses, onDashboard, sort });
  // The selection survives a change of filter; steps since finished or gone drop out of it.
  const open = presentBacklog(state, today, { section: "steps" }).groups.flatMap((g) => g.rows);
  const selected = chosen.flatMap((key) => open.filter((row) => row.key === key));
  // Rows in a folded category are out of sight, so "Select all" leaves them alone.
  const shownRows = view.groups.filter((g) => !folded.includes(g.category)).flatMap((g) => g.rows).filter((row) => !isClosed(row.status));
  const narrow = (change: Partial<BacklogFilters>) => setFilters((current) => ({ ...current, ...change }));

  async function make() {
    if (!(await app.dispatch({ type: "task.make", sourceIds: selected.map((row) => row.taskId), title: taskName }))) return;
    setChosen([]);
    setTaskName("");
  }

  async function setTime(minutes: number | null) {
    const items = selected.map(({ taskId: id, stepId }) => ({ taskId: id, stepId }));
    if (await app.dispatch({ type: "tasks.setMinutes", items, minutes })) setChosen([]);
  }

  function filterMembership(value: string) {
    const [next, task = ""] = value.split(":");
    narrow({ membership: next as Membership, taskId: task, category: null });
  }

  return (
    <div className="mx-auto max-w-[90rem] space-y-4 p-5">
      <header className="flex flex-wrap items-baseline gap-2">
        <h1 className="text-lg font-semibold">Backlog</h1>
        <span className="text-sm text-muted">
          ({view.totals.tasks} Tasks · {view.totals.steps} Steps)
        </span>
        <button type="button" className="btn-done ml-auto self-center" onClick={() => setAdding(true)}>
          <Plus size={14} /> New Task / Step
        </button>
      </header>

      <div className="flex flex-wrap items-center gap-1.5" role="toolbar" aria-label="Filters">
        <label className="relative min-w-32 flex-1">
          <Search size={14} className="absolute top-1/2 left-2.5 -translate-y-1/2 text-muted" />
          <input className={`${compact} w-full pr-2 pl-8 placeholder:text-muted`} placeholder="Search backlog, tasks, or steps..." aria-label="Search" value={search} onChange={(e) => narrow({ search: e.target.value })} />
        </label>
        <GroupSwitch />
        <div className="flex rounded-lg border border-line p-0.5" role="group" aria-label="View">
          {(["steps", "tasks"] as const).map((key) => (
            <button
              key={key}
              type="button"
              aria-pressed={section === key}
              className={`cursor-pointer rounded-md px-2.5 py-1 text-xs ${section === key ? "bg-done font-medium text-black" : "text-muted hover:text-ink"}`}
              onClick={() => {
                setSection(key);
                narrow({ category: null });
              }}
            >
              {key === "steps" ? "Steps" : "Tasks"}
            </button>
          ))}
        </div>
        <button
          type="button"
          aria-pressed={onDashboard}
          className={`cursor-pointer rounded-lg border px-2.5 py-1.5 text-xs outline-none focus-visible:border-ready ${onDashboard ? "border-done bg-done/15 font-medium text-done" : "border-line bg-bg text-ink"}`}
          // The chosen task may not be on the dashboard, so that choice is dropped too.
          onClick={() => narrow({ onDashboard: !onDashboard, category: null, taskId: "" })}
        >
          On Dashboard
        </button>
        <select className={select} aria-label="Category" value={category ?? ""} onChange={(e) => narrow({ category: e.target.value || null })}>
          <option value="">Category: All</option>
          {view.categories.map((c) => (
            <option key={c.name} value={c.name}>
              {c.name} · {c.count}
            </option>
          ))}
        </select>
        <Popover
          label={`Status: ${statusSummary(statuses)}`}
          buttonClass={`${compact} inline-flex cursor-pointer items-center gap-1 px-2`}
          buttonContent={
            <>
              Status: {statusSummary(statuses)} <ChevronDown size={12} />
            </>
          }
          open={statusOpen}
          onOpenChange={setStatusOpen}
        >
          {(Object.keys(STATUS_LABELS) as ItemStatus[]).map((key) => (
            <label key={key} className="popover-item flex-row items-center gap-2">
              <input
                type="checkbox"
                className="accent-ready"
                checked={statuses.includes(key)}
                onChange={() => narrow({ statuses: toggleStatus(statuses, key), category: null })}
              />
              {STATUS_LABELS[key]}
            </label>
          ))}
          <button type="button" className="popover-item border-t border-line text-muted" onClick={() => narrow({ statuses: [], category: null })}>
            Clear
          </button>
        </Popover>
        <select className={select} aria-label="Sort" value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
          {(Object.keys(SORT_LABELS) as Sort[]).map((key) => (
            <option key={key} value={key}>
              Sort: {SORT_LABELS[key]}
            </option>
          ))}
        </select>
        {section === "steps" && (
          <select className={select} aria-label="In a task or not" value={taskId ? `tasked:${taskId}` : membership} onChange={(e) => filterMembership(e.target.value)}>
            <option value="all">Show: All</option>
            <option value="free">Not in a task</option>
            <option value="tasked">In a task</option>
            {view.tasks.length > 0 && (
              <optgroup label="In one task">
                {view.tasks.map((task) => (
                  <option key={task.id} value={`tasked:${task.id}`}>
                    {task.title}
                  </option>
                ))}
              </optgroup>
            )}
          </select>
        )}
        <button type="button" className="btn-ghost py-1 text-xs" onClick={() => setFilters(clearedFilters)}>
          Clear all
        </button>
      </div>

      {section === "steps" && selected.length > 0 && (
        <div className="card sticky top-18 z-10 space-y-2 border-ready p-3">
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Set the time of the selected steps">
            <span className="text-sm">{selected.length} selected · takes</span>
            {PRESET_MINUTES.map((minutes) => (
              <button key={minutes} type="button" className="btn-ghost py-1" onClick={() => void setTime(minutes)}>
                {formatMinutes(minutes)}
              </button>
            ))}
            <TimePicker label="Another time for the selected steps" value={null} onPick={(minutes) => void setTime(minutes)} />
            <button type="button" className="btn-ghost ml-auto py-1" onClick={() => setChosen([])}>
              Clear selection
            </button>
          </div>
          {selected.every((row) => row.stepId === null) && (
            <form
              className="flex flex-wrap items-center gap-2"
              onSubmit={(event) => {
                event.preventDefault();
                void make();
              }}
            >
              <input className="field max-w-sm flex-1" placeholder="Task name: the result you want" aria-label="Task name" value={taskName} onChange={(e) => setTaskName(e.target.value)} />
              <button type="submit" className="btn-done" disabled={!taskName.trim()}>
                Make a task
              </button>
            </form>
          )}
        </div>
      )}

      {section === "steps" && shownRows.length > 0 && (
        <label className="flex cursor-pointer items-center gap-2 px-3 text-xs text-muted">
          <input
            type="checkbox"
            className="accent-ready"
            checked={shownRows.every((row) => chosen.includes(row.key))}
            onChange={(e) => {
              const keys = shownRows.map((row) => row.key);
              setChosen(e.target.checked ? [...new Set([...chosen, ...keys])] : chosen.filter((key) => !keys.includes(key)));
            }}
          />
          Select all {shownRows.length} shown
        </label>
      )}

      {view.groups.length === 0 && <p className="text-sm text-muted">Nothing here.</p>}
      {view.groups.map((block) => {
        const shut = folded.includes(block.category);
        return (
          <section key={block.category} aria-label={block.category} className="space-y-1">
            <div className="flex items-center gap-2">
              <h2 className="min-w-0">
                <button
                  type="button"
                  className="flex cursor-pointer items-center gap-1 text-left text-sm font-semibold break-words text-muted hover:text-ink"
                  aria-expanded={!shut}
                  onClick={() => setFolded(shut ? folded.filter((c) => c !== block.category) : [...folded, block.category])}
                >
                  {shut ? <ChevronRight size={14} /> : <ChevronDown size={14} />}
                  {block.category} ({block.rows.length})
                </button>
              </h2>
              <button
                type="button"
                className="btn-icon ml-auto text-xs"
                aria-label={`Move category to ${GROUP_LABELS[other(block.group)]}`}
                title={`Move category to ${GROUP_LABELS[other(block.group)]}: every item in it, unless moved on its own`}
                onClick={() => void app.dispatch({ type: "category.setGroup", category: block.category, group: other(block.group) })}
              >
                <ArrowRightLeft size={12} />
              </button>
            </div>
            {!shut && (
              <ul className="card divide-y divide-line">
                {block.rows.map((row) => (
                  <Row
                    key={row.key}
                    row={row}
                    section={section}
                    selected={chosen.includes(row.key)}
                    // Ticking order is the order the steps are done in.
                    onSelect={(on) => setChosen(on ? [...chosen, row.key] : chosen.filter((key) => key !== row.key))}
                  />
                ))}
              </ul>
            )}
          </section>
        );
      })}
      {adding && <NewItemForm categories={allCategories(state.tasks)} onClose={() => setAdding(false)} />}
    </div>
  );
}
