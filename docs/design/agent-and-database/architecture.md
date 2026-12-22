# Database and agent access: architecture

## Requirements that drive it

- One command starts everything; nothing to install besides `npm install`.
- One owner, one computer, a few hundred records.
- The app and the notes import are separate processes that may write at the same time.
- A small local model must be able to use the functions without knowing ids or code.

## Components

| Component | Responsibility | Layer | Build/buy | Why |
|---|---|---|---|---|
| LMDB (`lmdb` package) | Store one record per task and routine | Infrastructure | Buy | Runs inside the app, safe with several processes, all-or-nothing writes |
| Database repository | Read state; write only changed records, in one transaction | Adapter | Build | Keeps the existing `StateRepository` contract |
| One-time move | Copy `data/state.json` into an empty database | Adapter | Build | Keeps current data; the file stays as a backup |
| Function catalogue | Name, sentence, inputs and example of each function | Application | Build | The one place an agent reads |
| Function runner | Turn names into ids, then into existing actions | Application | Build | Rules stay in the existing actions |
| `GET /api/agent`, `POST /api/agent` | List functions; run one | Delivery | Build | Any script or model runner can call it |

```
screens ──> /api/state, /api/actions ──┐
agent   ──> /api/agent ── names→ids ───┼──> state service ──> task rules
import  ───────────────────────────────┘          │
                                             LMDB in data/db/
```

## Decisions

- Client and server stay one Next.js app. The database is a folder, `data/db/`, not a service.
- Each change reads, applies and writes inside one database transaction, so two processes cannot overwrite each other.
- The agent deletes without a confirm step (owner's choice). Undo covers the last call only.
- `next dev` and `next start` listen on `localhost` only, because there is no sign-in and the agent can delete.
- Model runners take the function list in the common tool-calling format (name, description, JSON-schema parameters).

## Route classification

All routes are reachable from this computer only and have no sign-in (owner's choice). `POST /api/agent` and `POST /api/actions` can change and delete data; both require a JSON content type, which stops other websites from writing.

## Risks

- A browser page cannot inspect the database directly; use the app or `GET /api/state`.
- There is no sign-in, so any program on this computer can call the agent address and the screen actions, including delete.
- A model mistake that deletes something can only be taken back while it is the last change.

## Test strategy (draft)

- Outer loop: one spec per scenario in the two feature files, run through the function runner against a real database in a temporary folder.
- Inner loop: use-case tests for new actions (category rename, grouped changes, undo).
- Storage: the database repository is tested against a real database in a temporary folder. There is no in-memory stand-in, so there is nothing to drift from it.
- Smoke: `npm run dev`, then call `/api/agent` with `curl` and watch the screen update.
