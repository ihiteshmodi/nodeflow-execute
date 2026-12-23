"use client";

import { useState } from "react";
import { MAX_PLANNED_MINUTES } from "@/modules/pomodoro/log-session/session-limits";
import { useApp, useAppView } from "@/shared/composition/app-provider";
import { Popover } from "@/shared/ui/popover";
import { LENGTH_CHOICES, setLength, type LengthOf } from "./length";

const NAMES: Record<LengthOf, string> = { focus: "Work", break: "Break" };

// The clock, which opens the lengths on offer when clicked.
export function LengthPicker({ mode, clock }: { mode: LengthOf; clock: string }) {
  const { app } = useApp();
  const { state } = useAppView();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const current = state.settings.durations[mode];
  const label = `Change the ${NAMES[mode].toLowerCase()} length`;

  async function set(minutes: number) {
    if (!(await app.dispatch(setLength(app.store.get().state.settings, mode, minutes)))) return;
    setTyped("");
    setOpen(false);
  }

  return (
    <Popover
      label={label}
      buttonClass="ml-auto block cursor-pointer text-2xl font-semibold tabular-nums hover:text-done"
      buttonContent={clock}
      open={open}
      onOpenChange={setOpen}
    >
      <div className="space-y-1.5 p-2 text-left">
        <p className="text-xs text-muted">{NAMES[mode]} length in minutes</p>
        <div className="flex gap-1.5">
          {LENGTH_CHOICES[mode].map((minutes) => (
            <button
              key={minutes}
              type="button"
              aria-pressed={minutes === current}
              className={`btn-ghost flex-1 tabular-nums ${minutes === current ? "border-done text-done" : ""}`}
              onClick={() => void set(minutes)}
            >
              {minutes}
            </button>
          ))}
        </div>
        <form
          className="flex gap-1.5"
          onSubmit={(event) => {
            event.preventDefault();
            void set(Number(typed));
          }}
        >
          <input
            type="number"
            min={1}
            max={MAX_PLANNED_MINUTES}
            required
            className="field"
            placeholder={`Other (1–${MAX_PLANNED_MINUTES})`}
            aria-label={`${NAMES[mode]} minutes`}
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
          />
          <button type="submit" className="btn-ghost">
            Set
          </button>
        </form>
      </div>
    </Popover>
  );
}
