# NodeFlow Execute

Next.js (App Router, TypeScript) app for turning a backlog into finished work: a task backlog, step maps for the tasks you picked up, daily routines, and a top-bar Pomodoro that logs to Obsidian.

## Setup

```bash
npm install
npm run dev
```

Open http://localhost:3000. No environment variable is needed, and there is no database to install: `npm run dev` starts the screens, the server and the database together.

App data is kept in an [LMDB](https://github.com/kriszyp/lmdb-js) database inside the app, in `data/db/`. The first time the app runs, it copies an existing `data/state.json` into the database and leaves that file untouched as a backup; it is not read again. Pomodoro sessions are appended to `vault/Productivity/pomodoro-log.md`, in the same line format the companion app writes; the folder can be changed in Settings. Both `data/` and `vault/` are git-ignored.

To try things out on a copy of your data, set `NODEFLOW_DATA_DIR` to a folder holding a copy of `data/state.json`:

```bash
NODEFLOW_DATA_DIR=/tmp/nodeflow-copy npm run dev
```

## Using it from an agent

One address holds everything a small agent needs, so it never has to read the code:

```bash
curl http://localhost:3000/api/agent          # every function: what it does, its inputs, an example
curl -X POST http://localhost:3000/api/agent -H 'Content-Type: application/json' \
  -d '{"name": "put_under", "arguments": {"task": "Garden work", "items": ["Fix fence", "Paint shed"]}}'
# {"ok":true,"message":"Put \"Fix fence\", \"Paint shed\" under \"Garden work\""}
```

`GET` returns `tools` in the tool-calling format that local model runners (Ollama, LM Studio) accept, with `rules` and `examples` to put in the model's instructions. Give the model those tools, and `POST` each tool call it makes as `{"name", "arguments"}`.

- Tasks, steps and routines are named, not numbered. A wrong or repeated name changes nothing; the reply lists the closest `choices`.
- A failed call answers `400` with `{"ok": false, "error": "…"}` and saves nothing, even when only one of several names was wrong.
- The agent deletes without asking. One call is one change; **Undo** takes back the newest one, and can be repeated.
- It cannot change settings, create or edit routines, or use the timer.

All functions are defined in [`src/modules/agent/agent-actions/catalog.ts`](src/modules/agent/agent-actions/catalog.ts).

## Bringing in tasks from notes

```bash
npm run import -- "<folder of Markdown notes>"
# Added 3 tasks to the backlog.
```

The notes are only read. Each file becomes a category (`04_Home_Maintenance.md` → "Home Maintenance"). An open `- [ ]` item with indented items becomes a task with those steps in no order yet; one without becomes a loose step. Ticked items and files starting with `_` are skipped. Running it again adds only new items. A folder that does not exist prints `Folder not found: …` and changes nothing.

## Pages

- **Dashboard**: one box per picked-up task, in the order you set with the **Reorder** button next to "In progress" (each row there also has a ★ to star or unstar it; starred tasks, at most three, always stay above the rest, and each part is ordered separately), with four fixed places for its step map. It shows stuck (waiting or blocked) steps where they are, only the step you finished last, and what is next; "✓ n" marks finished steps tucked away, and the arrows show the whole row. Then today's routines, due tasks and what you finished today. "+ step", and the "+" in front of any card that is not done, add a new step or one from the backlog (search by title, category or task name; title matches come first); a step taken from another task is moved after a confirm. Drop a card on another, or use its arrows, to swap them. Any step can be marked done, whatever its order. A loose step you switch on has no box: it shows in Quick wins, and is never counted as a task.
- **Size**: − and + beside "In progress" make the left side of the dashboard smaller or bigger (70% to 150%); the size is remembered.
- **Search**: beside "In progress", it lists what is on the dashboard and narrows it by task name, category or step name. Tick tasks in the list for Focus moment; the ticks stay while you search again. Quick wins are listed without a tick box. It is hidden while focus is on.
- **Focus moment**: tick the box on the task cards you want, then press the button beside them (tick none for all). The switch next to it picks the kind, and can be flipped while focus is on. **Blur** blurs everything on the left except the waiting, blocked and do-now cards of those tasks; the card after them is slightly blurred. **Filter** blurs nothing: it shows only those tasks and Quick wins, and hides **Pick up a task**. It stays on until **Exit focus** or Esc. Ticks stay until you remove them, or press **Clear selection**.
- **Dashboard session**: to work through several tasks, press ⇄ beside the clock and choose **Clear: work on Dashboard**. Its log line lists every step and quick win ticked during the session, with the time of each. Routine ticks are not listed.
- **Waiting and Blocked**: waiting means an agent or a person is on it; blocked means something got in the way (give a reason). Set either from a backlog row or the task window. A blocked step turns its card and box red, and "n Blocked" in the top bar shows only those tasks.
- **Won't do**: for what is no longer needed; shown in lemon yellow. Set it from the status drop-down, for one step, a loose step, or a whole task (every step still open in it). A task leaves the dashboard once every step is done or won't do. A repeating item is only skipped this time. Analytics does not count it as work done. Set it to **Open** to take it back; the Backlog lists it when **Won't do** is ticked in the status filter.
- **Order and locks**: the order of steps is a guide. A step is locked only when its **Needs earlier steps done** switch is on, until every step before it is done. When you type a new step, a box with the same name sits under **Add new**; it stays as you last left it.
- **Task window**: clicking a task or step, on either page, opens one centred window: title, notes, links and steps on the left; status, category, pool, time, date and repeat, dashboard switch and delete on the right. Drag steps by their grip (or use the up and down keys) to reorder them; side-by-side steps stay side by side and done steps do not move. Typing is saved when you leave a box or close the window. **Move to task** searches your tasks and makes the open step the last step of the one you pick, or creates the task you typed. Date and repeat wait behind **Schedule**; they mean "show this from that day", not a deadline.
- **Comments**: dated notes to yourself on any task or step, at the bottom of its window. Enter adds one (Shift+Enter for a new line); each can be edited or deleted. Rows and cards show how many there are, and backlog search finds their words.
- **Tasks inside tasks**: a whole task can be one card of another, one level deep. Add it from the "+" box. The stacked card shows its progress and opens underneath; it is done when its last step is, and its Done button ticks everything inside. It can also be picked up on its own.
- **Time estimates**: give a step 2 min, 5 min, 30 min, 1 h or your own number, one at a time or many at once by ticking them in the backlog. **Quick wins**, the last box on the dashboard, holds the steps that are in no task, quickest first; untimed ones follow. **On dashboard** (the start) shows the ones you switched on; **All** shows every one in Focus.
- **Routines**: the pencil on a card renames it, reorders its items or deletes it. The arrows button in the heading changes the order of the routines, by dragging or with up and down arrows. A schedule can be daily, alternate days, M/W/F, any weekdays or every N days. An optional routine is a reminder that does not count against consistency.
- **Backlog**: one line of filters (search, pool, **Steps** or **Tasks**, category, status, sort, and in a task or not) over categories that fold. Status takes several ticks at once (it starts on everything not done) and has its own **Clear**; **On Dashboard** keeps only what is on the dashboard; **Clear all** drops every filter except the pool and the sort order. Each row has its status, an **On Dashboard** switch and a ••• menu to move or delete it; tick rows to set a time on many or make a task. **+ New Task / Step** asks which you want, and has an optional **Description** box for either. A **Task** shows under Tasks and can hold steps, now or later: type each and press Enter, or pick one that already exists (it moves into the new task). A **Step** is one small thing in no task; open it and press **Make it a task** to change your mind. A task with no steps is finished with **Mark done** in its window.
- **Focus and Extra Time**: two groups above the categories, used by the backlog and "Pick up a task". A category belongs to one; a single item can be moved on its own. The last view is remembered.
- **Analytics**: steps and tasks finished, untouched work, focus time, waiting time and routine consistency.
- **Settings**: timer lengths, vault folder and the hour a new routine day starts.

**Undo** and **Redo** in the top bar (⌘Z / Ctrl+Z, ⇧⌘Z / Ctrl+Y) cover the last 50 changes to tasks, steps, routines and groups. Timer sessions and Settings are not included.

## Scripts

- `npm run dev` - start the dev server
- `npm test` - run the Vitest suite
- `npm run build` - production build
- `npm run import -- "<folder>"` - copy notes into the backlog

The app has no sign-in, so `npm run dev` and `npm start` accept connections from this computer only.

## Code layout

Features live under `src/modules/` (`tasks/` holds the backlog, dashboard, step map and note import; `agent/` the agent functions; `state/` the database). Each feature's scenarios and specs are under `tests/`.

## API

Write requests must send `Content-Type: application/json` (otherwise `415`).

- `GET /api/agent` lists the agent functions. `POST /api/agent` runs one (see above).
- `GET /api/state` returns the app state. `POST /api/actions` applies one action.
- `GET /api/pomodoro/sessions` returns the logged sessions. `POST /api/pomodoro/sessions` appends one:

```json
{
  "itemType": "task",
  "taskName": "Build App",
  "label": "Frontend UI",
  "plannedMinutes": 25,
  "elapsedSeconds": 1500,
  "completed": true,
  "startedAt": "2026-12-22T09:00:00",
  "notes": "optional"
}
```

- `itemType`: `task`, `routine_chain`, `routine_stages`, `quick_task` or `free`. The group written to the log is the `taskName` for task steps, `Routine` for routines, `Quick Task` for the quick timer, and for `free` work the optional `category` (`Uncategorized` if empty).
- Responds `201` with the written line, `400` for invalid input (nothing is written), and `500` if the vault cannot be written.
