"use client";

import { ArrowLeftRight, Pause, Play, RotateCcw, SkipForward, Zap } from "lucide-react";
import { useState } from "react";
import { useApp, useAppView, useStore } from "@/shared/composition/app-provider";
import { Popover } from "@/shared/ui/popover";
import { presentPomodoro } from "./pomodoro-presenter";
import { readyTargets, resolveTarget } from "./targets";

export function PomodoroWidget() {
  const { timer: controller, chime } = useApp();
  const { timer, now } = useStore(controller.store);
  const { state, ready, routineDay } = useAppView();
  const [picking, setPicking] = useState(false);
  const fallback = ready ? resolveTarget(state, routineDay, timer.target) : timer.target;
  const view = presentPomodoro(timer, now, fallback);
  const targets = ready ? readyTargets(state, routineDay) : [];
  const { quick } = state.settings.durations;

  function toggle() {
    chime.prime();
    if (view.running) controller.pause();
    else controller.start();
  }

  return (
    <div className="flex items-center gap-1.5 xl:gap-3">
      <div className="min-w-0 text-right">
        <div className={`text-2xl font-semibold tabular-nums ${view.running ? "text-done" : ""}`}>{view.clock}</div>
        <div className="max-w-24 truncate text-xs text-muted xl:max-w-52" title={view.subtitle}>
          {view.subtitle}
        </div>
      </div>

      <Popover
        label="Attach a ready step"
        buttonClass="btn-icon"
        buttonContent={<ArrowLeftRight size={16} />}
        open={picking}
        onOpenChange={setPicking}
      >
        {targets.length === 0 && <p className="px-3 py-2 text-sm text-muted">No ready steps yet.</p>}
        {targets.map((target) => (
          <button
            key={target.key}
            type="button"
            className="popover-item"
            onClick={() => {
              controller.attach(target);
              setPicking(false);
            }}
          >
            <span>{target.label}</span>
            <span className="text-xs text-muted">{target.pipelineName ?? "Routine"}</span>
          </button>
        ))}
      </Popover>

      <button type="button" className="btn-done" disabled={!view.canStart} onClick={toggle}>
        {view.running ? <Pause size={14} /> : <Play size={14} />}
        {view.running ? "Pause" : view.started ? "Resume" : "Start"}
      </button>
      <button type="button" className="btn-icon" aria-label="Reset" title="Reset" onClick={() => void controller.reset()}>
        <RotateCcw size={16} />
      </button>
      <button type="button" className="btn-icon" aria-label="Skip" title="Skip" onClick={() => void controller.skip()}>
        <SkipForward size={16} />
      </button>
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
    </div>
  );
}
