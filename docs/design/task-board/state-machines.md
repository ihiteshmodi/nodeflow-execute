# Task board: states

## Loose step

```mermaid
stateDiagram-v2
  [*] --> Loose: added, imported or removed from a task
  Loose --> InTask: make a task, move into a task, or pick up
  InTask --> Loose: remove from its task, or put back an untouched one-step task
  Loose --> Done: finish
  Done --> Loose: reopen
```

- A step belongs to one task at most.
- A task has at least one step; when its last one leaves, the task disappears.
- A picked-up entry always has a step.

## Task

```mermaid
stateDiagram-v2
  [*] --> Backlog: added or imported
  Backlog --> Doing: pick up
  Doing --> Waiting: wait
  Waiting --> Doing: resume
  Doing --> Done: finish
  Waiting --> Done: finish
  Backlog --> Done: finish
  Doing --> Backlog: put back
  Waiting --> Backlog: put back
  Done --> Doing: reopen
```

- A task with open steps cannot be finished by hand.
- A task becomes Done when its last step is done.
- A task shows Waiting when no step can be worked on and at least one is waiting.
- Doing and Waiting are both shown on the dashboard.
- At most 3 tasks are starred, and only picked-up tasks.
- Not allowed: Backlog → Waiting, Done → Waiting, Done → Backlog.

## Step

```mermaid
stateDiagram-v2
  [*] --> Locked: needs earlier steps, and one is unfinished
  [*] --> Next: otherwise
  Locked --> Next: earlier steps all done
  Next --> Locked: a step is added before it, or an earlier one is reopened
  Next --> Waiting: wait
  Waiting --> Next: resume
  Next --> Blocked: block
  Locked --> Blocked: block
  Waiting --> Blocked: block
  Blocked --> Waiting: wait
  Blocked --> Next: unblock
  Blocked --> Locked: unblock, needing earlier steps
  Next --> Done: finish
  Locked --> Done: finish early
  Waiting --> Done: finish
  Blocked --> Done: finish
  Done --> Next: reopen
  Done --> Locked: reopen with earlier steps unfinished
```

- Steps can never form a loop.
- A step is Locked only when it "needs earlier steps done" and a step before it, however far back,
  is unfinished. Every other step is Next whatever comes before it; the order only guides.
  A Locked step can still be finished.
- A change to the map cannot put a new unfinished step before one that is waiting or done.
  Trading places (arrows, drag) is allowed; a done step never moves.
- Not allowed: Done → Blocked, Done → Waiting, Locked → Waiting.
- Loose steps can be Waiting or Blocked too.
