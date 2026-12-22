# Task board: states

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
- A task with steps becomes Done when its last step is done.
- A task with steps shows Waiting when no step can be worked on and at least one is waiting.
- Doing and Waiting are both shown on the dashboard.
- At most 3 tasks are starred, and only picked-up tasks.
- Not allowed: Backlog → Waiting, Done → Waiting, Done → Backlog.

## Step

```mermaid
stateDiagram-v2
  [*] --> Locked: has unfinished earlier steps
  [*] --> Next: has none
  Locked --> Next: earlier steps all done
  Next --> Locked: a step is added before it
  Next --> Waiting: wait
  Waiting --> Next: resume
  Next --> Done: finish
  Waiting --> Done: finish
  Done --> Next: reopen
```

- Steps can never form a loop.
- A step that is waiting or done cannot get a new unfinished step before it.
- A step can be reopened only while no later step is waiting or done.
