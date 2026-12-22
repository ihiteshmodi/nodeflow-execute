# Change: the backlog is made of steps (approved)

Feedback after first use. It changes the approved [impact map](impact-map.md).

**Pain → benefit:** existing items cannot be joined into one task, a wrong tick is hard to take back, and task names do not say what the result is. The owner should be able to build a task from what is already in the backlog and fix mistakes at once.

## New meaning of two words

| Word | Meaning |
|---|---|
| Step | One action. Every step is listed in the backlog. A step with no task is "loose". |
| Task | A named result, made from one or more steps. The dashboard shows tasks. |

## Confirmed by the owner

- The backlog page has two sections: Steps and Tasks.
- The 135 entries without steps become loose steps. The 31 entries with steps stay as tasks holding 91 steps (226 steps in total).
- A step belongs to one task at most.
- Better task names are suggested for the 31 tasks and approved by the owner. Any task can be renamed.
- Step cards are fixed-size squares; a task box holds four.
- The sample routines "Kojic acid" and "Water 3.5L" are restored (done).

## Decided on the review page (approved)

- Four fixed squares in a row, one task box per row.
- Picking a step that is in another task moves it after a confirm; an emptied task disappears.
- Picking up a loose step makes a one-step task with the same name; it can be renamed.
- Undo takes back the last change only; the bar stays until the next change.
- Analytics lists steps and tasks finished per day and week.
- All 31 suggested task names accepted.

## Choices made while building

- "Make a task" orders the steps in the order they were ticked.
- Putting back a one-step task that still has the step's name makes it a loose step again.

## Specs

- [Steps and tasks](../../../tests/tasks/steps-and-tasks/steps-and-tasks.feature)
- [Undo](../../../tests/tasks/undo/undo.feature)

These replace "Combine separate tasks into one" (task map) and "A task without steps" (backlog and dashboard).
