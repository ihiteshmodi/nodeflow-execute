# Change: feedback round 1 (approved)

| # | Change | Spec |
|---|---|---|
| F1 | Every routine card has an edit button. Routines can be renamed, reordered and deleted. | [routines](../../../tests/execution/routines/routines.feature) |
| F2 | Two new routines in the owner's data: Anki (daily) and Code practice (optional). | same |
| F3 | Schedules: any weekdays and every N days, also from the card. A routine can be optional. | same |
| F4 | Dropping a step card on another swaps them; arrows swap with the neighbour. | [task map](../../../tests/tasks/task-map/task-map.feature) |
| F5 | "+" in front of every card that is not done, ordered or not. | same |
| F6 | Undo and redo in the top bar and on the keyboard, 50 changes deep. No pop-up. | [undo](../../../tests/tasks/undo/undo.feature) |

**Decisions**
- Moving a card changes the order only. No lock is added or removed; a chain of locks follows the new order.
- A done card does not move.
- Code practice has no fixed days: it is shown every day as optional, and a skipped day is not counted against consistency.
- This replaces the earlier rule "only the last change can be undone".
- Timer sessions and Settings are not part of undo.

**F9 (next round)**
- Routines are listed in the order the owner sets, from a "change order" mode on the dashboard. This replaces "an optional routine is shown after the others".

**F7 (added during the build)**
- Every step has "mark done" in the backlog and on its card, and every routine item can be ticked. Order is shown, never enforced.
- A step done early stays in its place; what follows it still waits for the unfinished steps before it.
- Any done step can be reopened. This replaces "a locked step cannot be finished".
- The backlog's square box only selects loose steps for a new task, and is hidden on steps already in one.
