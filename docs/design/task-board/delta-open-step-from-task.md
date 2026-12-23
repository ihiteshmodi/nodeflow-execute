# Delta: open a step from its task

**Why:** clicking a step inside a task's window renamed it, so there was no obvious way to inspect what had been written in it.

**Approved**

- Clicking a step's name or row opens the step's window, as opening a sub-task does in Jira.
- A pencil on the row renames the step in place. Enter or Esc leaves the box.
- Each row marks what the step holds: notes, number of links, number of comments. An empty step has no mark.
- The drag handle, "+" and "⋯" work as before.
- **Added after:** "Back" returns to the window this one was opened from. It shows only when there is one.
- **Added after:** "Back" also returns to the same place: scrolled as far down, with finished steps unfolded if they were. Every other window opens at the top.

Scenarios: [detail-window.feature](../../../tests/tasks/detail-window/detail-window.feature).
