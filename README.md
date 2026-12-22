# NodeFlow Execute

Next.js (App Router, TypeScript) app for turning a backlog into finished work: a task backlog, step maps for the tasks you picked up, daily routines, and a top-bar Pomodoro that logs to Obsidian.

## Setup

```bash
npm install
npm run dev
```

Open http://localhost:3000. No environment variable is needed.

App data is stored in `data/state.json`. Pomodoro sessions are appended to `vault/Productivity/pomodoro-log.md`, in the same line format the companion app writes; the folder can be changed in Settings. Both `data/` and `vault/` are git-ignored.

## Bringing in tasks from notes

```bash
npm run import -- "<folder of Markdown notes>"
# Added 3 tasks to the backlog.
```

The notes are only read. Each file becomes a category (`04_Home_Maintenance.md` → "Home Maintenance"), each open `- [ ]` item a task, and its indented items steps with no order yet. Ticked items and files starting with `_` are skipped. Running it again adds only new items. A folder that does not exist prints `Folder not found: …` and changes nothing.

## Pages

- **Dashboard**: one box per picked-up task with its step map (the last finished step, the current one and two ahead), today's routines, due tasks and what you finished today.
- **Backlog**: every task not picked up, by category; add tasks (with dates and repeats), or combine several into one.
- **Analytics**: untouched work, focus time, waiting time and routine consistency.
- **Settings**: timer lengths, vault folder and the hour a new routine day starts.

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
