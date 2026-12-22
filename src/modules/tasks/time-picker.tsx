"use client";

import { useState } from "react";
import { formatMinutes, PRESET_MINUTES } from "@/modules/tasks/domain/minutes";

// The four usual lengths, or one typed in. `null` takes the time off again.
export function TimePicker({
  label,
  value,
  quiet = false,
  onPick,
}: {
  label: string;
  value: number | null;
  quiet?: boolean; // while unset, shows only when the row is pointed at or focused
  onPick: (minutes: number | null) => void;
}) {
  const [typing, setTyping] = useState(false);
  const [custom, setCustom] = useState("");
  const extra = value !== null && !PRESET_MINUTES.includes(value);

  if (typing) {
    return (
      <form
        className="flex shrink-0 items-center gap-1"
        onSubmit={(event) => {
          event.preventDefault();
          if (custom) onPick(Number(custom));
          setTyping(false);
          setCustom("");
        }}
      >
        <input
          autoFocus
          type="number"
          min={1}
          max={1440}
          className="field w-20 px-2 py-0.5 text-xs"
          placeholder="min"
          aria-label={`${label} in minutes`}
          value={custom}
          onChange={(event) => setCustom(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== "Escape") return;
            event.preventDefault();
            setTyping(false);
          }}
        />
        <button type="submit" className="btn-ghost px-2 py-0.5 text-xs">
          Set
        </button>
      </form>
    );
  }

  return (
    <select
      className={`pill shrink-0 cursor-pointer border-line bg-surface ${value === null ? "text-muted" : "text-ink"} ${
        quiet && value === null ? "opacity-0 group-hover:opacity-100 focus:opacity-100" : ""
      }`}
      aria-label={label}
      value={value ?? ""}
      onChange={(event) => {
        const picked = event.target.value;
        if (picked === "custom") setTyping(true);
        else onPick(picked ? Number(picked) : null);
      }}
    >
      <option value="">{value === null ? "Time…" : "No time"}</option>
      {[...PRESET_MINUTES, ...(extra ? [value] : [])].map((minutes) => (
        <option key={minutes} value={minutes}>
          {formatMinutes(minutes)}
        </option>
      ))}
      <option value="custom">Custom…</option>
    </select>
  );
}
