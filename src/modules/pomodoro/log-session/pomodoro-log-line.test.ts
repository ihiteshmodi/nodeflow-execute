import { describe, expect, it } from "vitest";
import { formatPomodoroLine } from "./pomodoro-log-line";

describe("formatPomodoroLine", () => {
  it("matches a completed line from the companion's pomodoro-log.md", () => {
    const line = formatPomodoroLine({
      startedAt: new Date(2026, 11, 21, 7, 59),
      plannedMinutes: 30,
      elapsedSeconds: 1800,
      label: "JS and backend",
      category: "Anki",
      completed: true,
      notes: "Completed",
    });

    expect(line).toBe(
      '- [x] 2026-12-21 07:59 — 30 min planned, 30:00 elapsed — "JS and backend" — Anki — completed — Completed',
    );
  });

  it("writes aborted sessions with collapsed whitespace and no double quotes", () => {
    const line = formatPomodoroLine({
      startedAt: new Date(2026, 11, 22, 9, 5),
      plannedMinutes: 25,
      elapsedSeconds: 754,
      label: 'Apply  "Kojic"\nacid',
      category: "",
      completed: false,
    });

    expect(line).toBe(
      "- [ ] 2026-12-22 09:05 — 25 min planned, 12:34 elapsed — \"Apply 'Kojic' acid\" — Uncategorized — aborted",
    );
  });
});
