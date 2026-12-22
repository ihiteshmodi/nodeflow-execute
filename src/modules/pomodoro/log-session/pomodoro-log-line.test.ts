import { describe, expect, it } from "vitest";
import { formatPomodoroLine, parsePomodoroLine } from "./pomodoro-log-line";

describe("parsePomodoroLine", () => {
  it("reads back a line written by either app, even when the group name has a dash in it", () => {
    const line = formatPomodoroLine({
      startedAt: new Date(2026, 11, 22, 9, 5),
      plannedMinutes: 25,
      elapsedSeconds: 754,
      label: "Frontend UI",
      category: "Site — v2",
      completed: false,
      notes: "lost focus — phone",
    });

    expect(parsePomodoroLine(line)).toEqual({
      date: "2026-12-22",
      time: "09:05",
      plannedMinutes: 25,
      elapsedSeconds: 754,
      label: "Frontend UI",
      category: "Site — v2",
      completed: false,
    });
  });

  it("ignores headings, blank lines and hand-written notes", () => {
    expect(["# pomodoro-log", "", "- [ ] buy milk"].map(parsePomodoroLine)).toEqual([null, null, null]);
  });
});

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
