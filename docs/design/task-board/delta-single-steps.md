# Delta: single steps are not tasks, and "Move to task"

**Why:** items with no task of their own filled the dashboard and the Tasks view, and there was no way to put one into a task that already exists.

**Rule:** an item with no task of its own (a loose step, or one picked up on its own) is a step, never a task. Its category does not change that.

**Approved**

- Dashboard: such items have no big box. They show only in Quick wins.
- Quick wins has a switch. "On dashboard" (the start): the ones switched on. "All": every one in Focus, switched on or not. Shortest time first, no time last. Waiting and blocked ones switched on stay, with a label. It stays one sideways row.
- The top-bar Waiting / Blocked / Untouched counts still include them.
- Backlog: they show under Steps only, never under Tasks, and are not counted as tasks.
- Item window: "Move to task" searches the existing tasks; the item becomes the last step of the one picked. A step already in a task can be moved the same way. Notes, links, comments, time and status move with it.

Scenarios: [time-estimates.feature](../../../tests/tasks/time-estimates/time-estimates.feature), [backlog-page.feature](../../../tests/tasks/backlog-page/backlog-page.feature), [detail-window.feature](../../../tests/tasks/detail-window/detail-window.feature).
