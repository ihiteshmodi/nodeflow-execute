# Delta: pick several statuses in the Backlog

**Why:** to look at more than one status at once, for example everything not done, and to drop filters quickly.

**Approved**

- Status is a menu of tick boxes: Open, Waiting, Blocked, Done. It works in the Steps and Tasks views.
- "Open" now means only open. The page starts with Open, Waiting and Blocked ticked ("Status: Not done").
- "Clear" inside the menu unticks everything. Nothing ticked means no filter, so done items show too ("Status: All").
- "Clear all" on the Backlog filter row empties status, search, category and "Show". It leaves Focus / Extra Time and the sort order alone.

**Added later:** an "On Dashboard" button. Steps shows only the steps on the dashboard (every step of a task that is on it), Tasks only the tasks on it. It combines with the other filters and "Clear all" turns it off.

Scenarios: [backlog-page.feature](../../../tests/tasks/backlog-page/backlog-page.feature).
