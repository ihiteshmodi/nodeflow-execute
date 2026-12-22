# Database and agent access: impact map (approved)

**System:** the owner keeps tasks in the app (state A) and wants a small local agent to organise them from plain instructions (state B). Today the data is one JSON file, and changing anything from outside needs internal ids and knowledge of the code.

**Roles:** the owner (user, customer and developer) and the owner's agent, which acts for them.

| Goal | Capability | Feature | Spec |
|---|---|---|---|
| Data held properly | Keep data in a database that starts with the app | Built-in database | [database](../../../tests/storage/database/database.feature) |
| Organise by asking | Find and run every task action from one address, by name | Agent actions | [agent](../../../tests/agent/agent-actions/agent-actions.feature) |

**Unchanged:** screens, task and routine rules, Pomodoro log in the vault.

**Confirmed by the user**
- A NoSQL database, built into the app; `npm run dev` starts everything.
- The agent connects over a web address.
- The agent may delete freely, with no confirmation.
- Undo takes back only the last change.
- The agent does everything with tasks and steps, sees and ticks routines, and cannot touch settings or the timer.
- Undo also covers renames, category changes and adds (today it does not).
- One function call is one change, even when it moves several items.
- Only this computer can reach the app.
- Open screens pick up outside changes within 5 seconds.

**Not included:** the agent or model itself, sign-in, MCP.
