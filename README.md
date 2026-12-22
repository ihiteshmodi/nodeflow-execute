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

## Bringing in tasks from notes

```bash
npm run import -- "<folder of Markdown notes>"
# Added 3 tasks to the backlog.
```

The notes are only read. Each file becomes a category (`04_Home_Maintenance.md` → "Home Maintenance"). An open `- [ ]` item with indented items becomes a task with those steps in no order yet; one without becomes a loose step. Ticked items and files starting with `_` are skipped. Running it again adds only new items. A folder that does not exist prints `Folder not found: …` and changes nothing.

## Pages

- **Dashboard**: one box per picked-up task with four fixed places for its step map (the last finished step, the current one and two ahead), today's routines, due tasks and what you finished today. "+ step" adds a new step or one from the backlog; a step taken from another task is moved after a confirm. Picking up a loose step makes a one-step task.
- **Backlog**: two sections. **Steps** lists every action (add them here with dates and repeats, or tick loose ones to make a task); **Tasks** lists the named results built from them.
- **Analytics**: steps and tasks finished, untouched work, focus time, waiting time and routine consistency.
- **Settings**: timer lengths, vault folder and the hour a new routine day starts.

After you tick, park, move or delete something, an **Undo** bar takes back that last change.

## Scripts

- `npm run dev` - start the dev server
- `npm test` - run the Vitest suite
- `npm run build` - production build
- `npm run import -- "<folder>"` - copy notes into the backlog

The app has no sign-in. Run it on your own machine; `next dev` and `next start` also listen on your local network unless you pass `-H localhost`.

## Code layout

Features live under `src/modules/` (`tasks/` holds the backlog, dashboard, step map and note import). Each feature's scenarios and specs are under `tests/`.

## API

Write requests must send `Content-Type: application/json` (otherwise `415`).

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
