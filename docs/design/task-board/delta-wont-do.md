# Delta: Won't do

**Why:** some tickets stop being needed. Deleting them loses the record, and leaving them open keeps a finished task on the dashboard.

**Approved**

- "Won't do" is a status, chosen in the status drop-down; the dashboard card has no button for it.
- It can be set on a step, a loose step or a whole task. A whole task gives up every step still open, also in the tasks it holds.
- A task leaves the dashboard when every step is done or won't do. It is "Done" if anything was done, otherwise "Won't do".
- Lemon yellow (`--color-skip`), kept apart from the amber of Waiting.
- A repeating item is only skipped this time.
- A given up step holds nothing back, including steps that need the earlier ones.
- Analytics does not count it. The agent has `wont_do`.

**How it is stored:** a step has the state `wontdo`, with `doneAt` as the time it was closed. A task closed with nothing done has `wontDo` next to `doneOn`.

**Reopening a task** brings back the steps given up in the action that closed it, or else its last steps.

Scenarios: [wont-do.feature](../../../tests/tasks/wont-do/wont-do.feature).
