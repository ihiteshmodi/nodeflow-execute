# Delta: change the timer length from the top bar

**Why:** the length could only be changed in Settings, so the timer looked fixed at 25 minutes.

**Approved**

- Clicking the clock offers 15, 25, 45 and 60 minutes, and a box for any length from 1 to 90.
- While a break is on the clock it changes the break, offering 5, 10 and 15.
- The new length stays until it is changed again. It is the same value as on the Settings page.
- A running or paused session keeps its length; Reset first.
- Saving Settings only writes what was typed there, so it does not undo a change made at the top.

Scenarios: [timer-length.feature](../../../tests/focus/timer-length/timer-length.feature).
