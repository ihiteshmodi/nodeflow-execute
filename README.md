# NodeFlow Execute

Next.js (App Router, TypeScript) app for turning a backlog into finished work: step pipelines with AI-agent hand-offs, daily routines, a top-bar Pomodoro that logs to Obsidian, and one-off quick tasks.

## Setup

```bash
npm install
npm run dev
```

Open http://localhost:3000. No environment variable is needed.

App data is stored in `data/state.json`. Pomodoro sessions are appended to `vault/Productivity/pomodoro-log.md`, in the same line format the companion app writes; the folder can be changed in Settings. Both `data/` and `vault/` are git-ignored.

## Pages

- **Dashboard**: up to three priority pipelines, today's routines, delayed work, agent review and the quick-task drawer.
- **Pipelines**: search and filter pipelines, and build pipelines and routines.
- **Analytics**: delays, focus time, agent wait time and routine consistency.
- **Settings**: timer lengths, vault folder and the hour a new routine day starts.

## Scripts

- `npm run dev` - start the dev server
- `npm test` - run the Vitest suite
- `npm run build` - production build

The app has no sign-in. Run it on your own machine; `next dev` and `next start` also listen on your local network unless you pass `-H localhost`.

## API

Write requests must send `Content-Type: application/json` (otherwise `415`).

- `GET /api/state` returns the app state. `POST /api/actions` applies one action.
- `GET /api/pomodoro/sessions` returns the logged sessions. `POST /api/pomodoro/sessions` appends one:

```json
{
  "itemType": "pipeline",
  "pipelineName": "Build App",
  "label": "Frontend UI",
  "plannedMinutes": 25,
  "elapsedSeconds": 1500,
  "completed": true,
  "startedAt": "2026-12-22T09:00:00",
  "notes": "optional"
}
```

- `itemType`: `pipeline`, `routine_chain`, `routine_stages` or `quick_task`. The group written to the log is the `pipelineName` for pipeline steps, `Routine` for routines and `Quick Task` for quick tasks.
- Responds `201` with the written line, `400` for invalid input (nothing is written), and `500` if the vault cannot be written.
