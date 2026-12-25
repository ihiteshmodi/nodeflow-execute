# Delta: a focus session for the whole dashboard

**Why:** the timer holds one step or routine item. Working through several dashboard tasks, there is no way to clear it, and only that one item is logged.

**Approved**

- "Working on" can be cleared (⇄ → "Clear: work on Dashboard"). It then reads "Dashboard" until something else is picked.
- A dashboard session is logged as one line, with every step and quick win ticked during it and the time of each tick. This includes ticks made by an agent.
- Time is not split between the ticked items.
- Routine items are not listed.
- A repeating task, or a task with no steps, keeps its tick times in `lastTicks` so they can still be listed.
- Sessions on a single step are unchanged, and ▶ on a card still ends the current session and starts that step.

Scenarios: [dashboard-session.feature](../../../tests/focus/dashboard-session/dashboard-session.feature).
