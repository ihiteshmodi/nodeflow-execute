# NodeFlow Execute

Next.js (App Router, TypeScript) app for running pipelines and routines, with Pomodoro sessions logged to Obsidian.

## Setup

```bash
npm install
```

The Obsidian vault lives in this repo at `vault/Productivity/` (git-ignored). Pomodoro sessions are appended to `vault/Productivity/pomodoro-log.md`, in the same format the companion app writes. No environment variable is needed.

## Scripts

- `npm run dev` - start the dev server
- `npm test` - run the Vitest suite
- `npm run build` - production build

## Pomodoro logging API

`POST /api/pomodoro/sessions` appends one line to `vault/Productivity/pomodoro-log.md`, in the same format the companion writes.

```json
{
  "itemType": "routine_chain",
  "label": "Apply Kojic Acid Serum",
  "plannedMinutes": 25,
  "elapsedSeconds": 1500,
  "completed": true,
  "startedAt": "2026-12-22T09:00:00",
  "notes": "optional"
}
```

- `itemType`: `pipeline`, `routine_chain`, or `routine_stages`. The category is `Pipeline` for pipelines and `Routine` for routines.
- Responds `201` with the written line, `400` for invalid input (nothing is written), and `500` if the vault cannot be written.
