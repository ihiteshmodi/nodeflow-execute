# Task board: impact map (draft, awaiting approval)

**Vision:** a personal task tracker. Every task sits in a backlog; the ones picked up are shown on the dashboard as maps of steps that are worked through one by one. It borrows Jira's ideas (backlog, dependencies), not its look.

**System:** the owner has tasks spread over several note files (state A), wants to see them all, pick some up and finish them step by step (state B), and today cannot see what is next or what depends on what.

**Roles:** one person, who is user, customer and developer.

| Goal | Capability | Feature | Spec |
|---|---|---|---|
| Start with real work | Copy the notes into the app once | Import from notes | [import](../../../tests/tasks/import-from-notes/import-from-notes.feature) |
| Know what is open | See every task by category | Backlog page | [dashboard](../../../tests/tasks/backlog-and-dashboard/backlog-and-dashboard.feature) |
| Finish what was started | Pick up, work the map, wait, finish | Dashboard | same |
| Know what to do next | Order steps, add steps in between | Task map | [map](../../../tests/tasks/task-map/task-map.feature) |
| Focus on anything | Time work that is not in the app | Free Pomodoro | [pomodoro](../../../tests/focus/free-pomodoro/free-pomodoro.feature) |

**Unchanged:** routines, Pomodoro timer and log format.

**Confirmed by the user**
- The notes are copied once. The app never reads or writes them afterwards.
- Nothing is picked up after the import.
- There is no "Today" section and no status columns.
- The dashboard keeps its original layout: one box per picked-up task with its step map, updated and extended in place.
- A step map shows four places: the last finished step, the current one and two ahead. Arrows look further; one button returns to the current step.
- The backlog is its own page.
- Statuses are doing, waiting and completed. There is no "blocked" status.
- A Pomodoro can be started by typing a name, with an optional category.

**Assumed, awaiting approval**
- Steps are ordered by connecting them; "+" on a connector adds a step in between.
- Frogs become up to 3 optional stars, shown first.
- Quick tasks become ordinary tasks without steps; repeat still works.
- "Delayed" and "→ Tomorrow" become an "untouched N days" mark.
- Tasks from the immediate-items file get the category "Immediate".
