# Delta: a step is locked only when it needs the earlier ones

**Why:** a step with "Needs earlier steps done" switched off still showed locked, because an unfinished step before it locked it anyway.

**Rule:** switch off, never locked. Switch on, locked until every earlier step is done. This replaces "a step is locked while a step before it is unfinished". The order on the map is unchanged.

**Approved**

- Applies to steps made before too; locks already saved are opened when the data is read.
- Under "Add new", and under "Add a step" in a step's window, a box "Needs earlier steps done" shows while a name is typed. It stays as it was last set.
- A change to the map still cannot put a new unfinished step before one that is waiting or done.

Scenarios: [needs-earlier.feature](../../../tests/tasks/needs-earlier/needs-earlier.feature).
