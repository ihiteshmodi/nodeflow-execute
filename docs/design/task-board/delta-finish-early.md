# Delta: finish a Pomodoro early

**Why:** work often ends before the time does, and Reset records the session as aborted.

**Approved**

- A "Finish" button shows while a focus session or the quick timer is running or paused.
- It logs the session as completed with the time actually spent, then moves on as if the time had run out.
- It only ends the timer. The step is not ticked Done.
- Reset is unchanged.
- To fit the top bar, the ⚡ quick-timer button (unusable during a session) is hidden while "Finish" shows, and "Finish" is only a ✓ on narrower screens.

Scenarios: [finish-early.feature](../../../tests/focus/finish-early/finish-early.feature).
