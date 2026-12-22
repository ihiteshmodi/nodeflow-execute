import { describe, expect, it } from "vitest";
import { presentPomodoro } from "./pomodoro-presenter";
import { idleTimer, resumeTimer, type PomodoroTarget } from "./timer";

const durations = { focus: 25, break: 5, quick: 2 };
const step: PomodoroTarget = { key: "p:s", itemType: "pipeline", label: "UI", pipelineName: "Build App", stepId: "s" };

describe("pomodoro view model", () => {
  it("shows the step being worked on and counts down in mm:ss", () => {
    const timer = resumeTimer(idleTimer("focus", durations, step), 0);

    expect(presentPomodoro(timer, 61_500, step)).toMatchObject({
      clock: "23:59",
      running: true,
      subtitle: "Working on: UI",
      canStart: true,
      canQuick: false,
    });
  });

  it("asks for a step when there is nothing to work on", () => {
    expect(presentPomodoro(idleTimer("focus", durations, null), 0, null)).toMatchObject({
      clock: "25:00",
      subtitle: "Attach a ready step to start",
      canStart: false,
      canQuick: true,
    });
  });
});
