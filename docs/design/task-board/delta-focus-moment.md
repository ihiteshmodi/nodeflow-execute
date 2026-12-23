# Change: Focus moment and board size (approved)

**System:** the owner has several tasks in progress, many held by agents (state A), and wants to check and move each one without the rest of the board pulling them away (state B).

| Feature | What the owner gets | Spec |
|---|---|---|
| Focus moment | A button beside "In progress". In each chosen task only the live cards stay clear. | [focus moment](../../../tests/tasks/focus-moment/focus-moment.feature) |
| Board size | − and + beside "In progress" resize the left side, and the size is remembered. | [board size](../../../tests/tasks/board-size/board-size.feature) |

**Decisions**
- It is started by hand. Ticking no task means all tasks. It stays on, also after a refresh, until **Exit** or Esc.
- Live cards: every waiting or blocked card, and the card that can be done now. In a task with no order that is the first one.
- The card after the live ones is slightly blurred; every other card is blurred. Task names stay readable.
- Unticked tasks, Quick wins and "Pick up a task" are blurred. The top bar and the right column are not touched.
- Blurred things cannot be clicked.
- Done and Waiting work as before; there are no extra buttons to move between tasks.
- **Added later:** a "Blur | Filter" switch beside the button, remembered and usable while focus is on. Blur is everything above. Filter blurs nothing: only the ticked tasks (all when none is ticked) and Quick wins are shown, "Pick up a task" is hidden, and the right column stays.
- **Changed later:** tasks are ticked with a box on their card, not in a list under the button. One press of "Focus moment" starts. Ticks are kept in this browser until removed, one at a time or with "Clear selection". The boxes are hidden while focus is on.
- Size is 70% to 150% in steps of 10, kept in this browser. Only the left side changes.
