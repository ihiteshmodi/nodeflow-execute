# Delta: create a task while moving, search existing steps, tuck the dates

**Approved**

- "Move to task": when no unfinished task has exactly the typed name, offer "Create task <name> and move this step into it". The task takes the step's category, is on the dashboard if the step was, and ⌘Z undoes it in one press. It cannot take the step's own name, or it would count as a single step.
- "New Task / Step": steps are added one at a time, with a search over existing unfinished steps, those inside other tasks too (marked "already in <task>"). A picked one moves into the new task. Chosen steps are tagged "existing" or "new". The new task is on the dashboard if a moved step was.
- Date and Repeat sit behind a "Schedule" link, in the popup and the item window. They mean "show this from that day", not an end date. An item that already has one shows them open.

Scenarios: [detail-window.feature](../../../tests/tasks/detail-window/detail-window.feature), [backlog-page.feature](../../../tests/tasks/backlog-page/backlog-page.feature).
