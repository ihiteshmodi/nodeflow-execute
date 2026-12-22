export interface PomodoroLogEntry {
  startedAt: Date;
  plannedMinutes: number;
  elapsedSeconds: number;
  label: string;
  category: string;
  completed: boolean;
  notes?: string;
}

// Mirrors the companion's vault.py format so both apps write identical lines.
function pad(value: number): string {
  return String(value).padStart(2, "0");
}

// Collapse to a single line so one session is always one log line.
function scalar(value: string): string {
  return value.split(/\s+/).filter(Boolean).join(" ").replaceAll('"', "'");
}

function formatStartedAt(date: Date): string {
  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` +
    ` ${pad(date.getHours())}:${pad(date.getMinutes())}`
  );
}

export function formatPomodoroLine(entry: PomodoroLogEntry): string {
  const seconds = Math.max(Math.trunc(entry.elapsedSeconds), 0);
  const elapsed = `${pad(Math.floor(seconds / 60))}:${pad(seconds % 60)}`;
  const status = entry.completed ? "completed" : "aborted";

  let line =
    `- [${entry.completed ? "x" : " "}] ${formatStartedAt(entry.startedAt)}` +
    ` — ${Math.trunc(entry.plannedMinutes)} min planned, ${elapsed} elapsed` +
    ` — "${scalar(entry.label)}"` +
    ` — ${scalar(entry.category) || "Uncategorized"}` +
    ` — ${status}`;

  const notes = scalar(entry.notes ?? "");
  if (notes) {
    line += ` — ${notes}`;
  }
  return line;
}
