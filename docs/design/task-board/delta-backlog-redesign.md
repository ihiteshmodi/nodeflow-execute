# Change: calm backlog page, one task window, Blocked

Status: approved 2026-12-22 (all recommended answers).

## Who and why
The owner of this board finds the backlog page noisy and the side drawer cramped, and cannot
show that a step is stuck. Success: every setting is reachable in one window with no sideways
scrolling, rows are one line, and a stuck task is visible on the dashboard.

## Features
1. Backlog page: one-line toolbar, foldable categories, one-line rows.
2. "+ New Task / Step" popup instead of the fixed form.
3. One centred window for tasks and steps, opened from the dashboard and the backlog.
4. Drag steps to reorder inside the window.
5. Blocked status with an optional reason, shown in red on the dashboard.

Examples: [blocked-steps](../../../tests/tasks/blocked-steps/blocked-steps.feature),
[detail-window](../../../tests/tasks/detail-window/detail-window.feature),
[backlog-page](../../../tests/tasks/backlog-page/backlog-page.feature).

## Decided
- Blocked is separate from Waiting. Reason optional, no date.
- No Icebox.
- The row checkbox keeps selecting. Status is changed from the row, so the ✓ button goes.
- "Pick up" and "On Dashboard" become one switch.
- The dashboard changes only for the new window and the Blocked marks.

- Dragging keeps the shape: cards trade spots, links stay. Done steps do not move.
- A blocked or waiting step holds nothing back, unless a later step is switched to
  "Needs earlier steps done".
- The dashboard box shows the stuck steps in place and only the last finished one;
  the window folds older finished steps.
- The top bar counts blocked tasks. "+ New" makes a task when steps are typed (one per line,
  in that order). Times stay 2, 5, 30, 60 and custom. The window saves by itself.
