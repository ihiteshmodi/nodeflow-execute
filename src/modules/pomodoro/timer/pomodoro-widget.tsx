"use client";

import { ArrowLeftRight, Check, Pause, Play, RotateCcw, SkipForward, Zap } from "lucide-react";
import { useState } from "react";
import { useApp, useAppView, useStore } from "@/shared/composition/app-provider";
import { Popover } from "@/shared/ui/popover";
import { DASHBOARD_TARGET } from "./dashboard-session";
import { LengthPicker } from "./length-picker";
import { presentPomodoro } from "./pomodoro-presenter";
import { freeTarget, matchingTargets, readyTargets, resolveTarget } from "./targets";
import type { PomodoroTarget } from "./timer";

export function PomodoroWidget() {
  const { timer: controller, chime } = useApp();
  const { timer, now } = useStore(controller.store);
  const { state, ready, routineDay } = useAppView();
  const [picking, setPicking] = useState(false);
  const [name, setName] = useState("");
  const [category, setCategory] = useState("");
  const fallback = ready ? resolveTarget(state, routineDay, timer.target) : timer.target;
  const view = presentPomodoro(timer, now, fallback);
  const targets = ready ? readyTargets(state, routineDay) : [];
  const matches = matchingTargets(targets, name);
  const categories = [...new Set(state.tasks.map((t) => t.category))].sort();
  const { quick } = state.settings.durations;

  function toggle() {
    chime.prime();
    if (view.running) controller.pause();
    else controller.start();
  }

  function attach(target: PomodoroTarget) {
    controller.attach(target);
    setName("");
    setPicking(false);
  }

  return (
    <div className="flex items-center gap-1.5 xl:gap-3">
      <div className="min-w-0 text-right">
        {view.lengthOf && ready ? (
          <LengthPicker key={view.lengthOf} mode={view.lengthOf} clock={view.clock} />
        ) : (
          <div className={`text-2xl font-semibold tabular-nums ${view.running ? "text-done" : ""}`} title={view.started ? "Reset to change the length" : undefined}>
            {view.clock}
          </div>
        )}
        <button
          type="button"
          className="block max-w-24 cursor-pointer truncate text-xs text-muted hover:text-ink xl:max-w-52"
          title={view.subtitle}
          onClick={() => setPicking(true)}
        >
          {view.subtitle}
        </button>
      </div>

      <Popover
        label="Choose what to focus on"
        buttonClass="btn-icon"
        buttonContent={<ArrowLeftRight size={16} />}
        open={picking}
        onOpenChange={setPicking}
      >
        <form
          className="space-y-1.5 border-b border-line p-2"
          onSubmit={(event) => {
            event.preventDefault();
            const target = freeTarget(name, category);
            if (target) attach(target);
          }}
        >
          <input autoFocus className="field" placeholder="Search steps, or type a new name" aria-label="Search steps, or name other work" value={name} onChange={(e) => setName(e.target.value)} />
          <div className="flex gap-1.5">
            <select className="field" aria-label="Category (optional)" value={category} onChange={(e) => setCategory(e.target.value)}>
              <option value="">No category</option>
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <button type="submit" className="btn-ghost" disabled={!name.trim()}>
              Use
            </button>
          </div>
        </form>
        <button type="button" className="popover-item border-b border-line" onClick={() => attach(DASHBOARD_TARGET)}>
          <span>Clear: work on Dashboard</span>
          <span className="text-xs text-muted">Logs what you tick</span>
        </button>
        {targets.length === 0 && <p className="px-3 py-2 text-sm text-muted">No picked-up steps yet.</p>}
        {targets.length > 0 && matches.length === 0 && <p className="px-3 py-2 text-sm text-muted">No step matches. “Use” times it as new work.</p>}
        {matches.map((target) => (
          <button key={target.key} type="button" className="popover-item" onClick={() => attach(target)}>
            <span>{target.label}</span>
            <span className="text-xs text-muted">{target.taskName ?? "Routine"}</span>
          </button>
        ))}
      </Popover>

      <button type="button" className="btn-done" disabled={!view.canStart} onClick={toggle}>
        {view.running ? <Pause size={14} /> : <Play size={14} />}
        {view.running ? "Pause" : view.started ? "Resume" : "Start"}
      </button>
      {view.canFinish && (
        <button type="button" className="btn-ghost" aria-label="Finish" title="Finish: done early, log this session as completed" onClick={() => void controller.finish()}>
          <Check size={14} />
          <span className="hidden 2xl:inline">Finish</span>
        </button>
      )}
      <button type="button" className="btn-icon" aria-label="Reset" title="Reset" onClick={() => void controller.reset()}>
        <RotateCcw size={16} />
      </button>
      <button type="button" className="btn-icon" aria-label="Skip" title="Skip" onClick={() => void controller.skip()}>
        <SkipForward size={16} />
      </button>
      {/* The quick timer cannot start during a session, so it gives its room in the bar to "Finish". */}
      {!view.canFinish && (
        <button
          type="button"
          className="btn-ghost tabular-nums"
          disabled={!view.canQuick}
          title={`${quick} minute quick task`}
          onClick={() => {
            chime.prime();
            controller.startQuick();
          }}
        >
          <Zap size={14} />
          {quick}:00
        </button>
      )}
    </div>
  );
}
