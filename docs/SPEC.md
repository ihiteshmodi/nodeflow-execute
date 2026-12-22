# NodeFlow Execute: Product and Technical Spec

This is the full specification for the app. A second document, [STATUS.md](./STATUS.md), lists what is built and what is not.

## 0. Working Rules (read first)

- Stack: Next.js 16 (App Router) + TypeScript, Tailwind CSS 4, `lucide-react` icons, Vitest 3. Local JSON state, plus an Obsidian vault inside the repo.
- Follow [AGENTS.md](../AGENTS.md): design by feature first, tests before code, and one commit per feature slice once tests, `npx tsc --noEmit`, and `npx eslint src` are all green.
- Commit messages: `feat:`, `fix:`, or `refactor:` for behavior and structure changes, plain text for everything else. Add the trailer `Co-authored-by: Copilot <223556219+Copilot@users.noreply.github.com>`.
- Never push or rewrite history without asking.
- Only comment code that needs clarification.
- The user calls one-off tasks **quick tasks** (never "quick loops").
- `vault/` and `data/` are git-ignored. Keep it that way.
- Do not change the companion app at `/Users/hitesh.modi/Downloads/POCs/hermes_agent/companion`. It is read-only reference material.

## 1. Purpose

NodeFlow Execute helps one person turn a backlog into finished work. It does four things:

1. Runs multi-step **pipelines** (projects split into ordered steps). Each step can be done by hand or handed to an AI agent.
2. Tracks recurring **routines** (skincare, water intake).
3. Runs a **Pomodoro** timer in the top bar that logs each session to Obsidian in the same format as the companion app.
4. Holds one-off **quick tasks** that never consume a dashboard slot.

Three roles must all win: the user gets time back, the developer keeps the code easy to change, and the work gets finished.

## 2. Visual Design System

- **Theme:** dark mode only.
- **Colors:**
  - App background `#121214`.
  - Cards and surfaces `#1A1B1F`, with a 1px `#2A2C33` border.
  - Primary text `#F4F4F5`. Muted text `#8E929B`.
- **Semantic accents:**
  - Emerald `#10B981`: Done, Start/Resume Pomodoro, `Verify & Unlock`.
  - Blue `#3B82F6`: Ready to Kick Off, Initiated (AI Agent) badge.
  - Amber `#F59E0B`: Waiting on Agent border glow, `→ Tomorrow`, Delayed warnings.
  - Red `#EF4444`: escalated delay (5+ days).
- **Type:** Inter or system UI. Use `font-variant-numeric: tabular-nums` on the timer and counters.
- **Glow:** `box-shadow` glow only on the currently active or needs-attention item.

## 3. Global Layout

### 3.1 Fixed top bar (`height: 64px`)

It never covers the content below it.

- **Left:** logo `NODEFLOW EXECUTE` and tabs: Dashboard (default), Pipelines, Analytics, Settings.
- **Center, Pomodoro widget (non-blocking):**
  - Countdown (`25:00`), emerald Start/Pause, and Reset/Skip icons.
  - Subtitle `Working on: [Active Node Title]` with a swap icon to attach any ready node.
  - Starting it **does not** block the page: no backdrop, no modal, no "Exit Focus" button.
  - On completion: play a soft chime, write the session to Obsidian, and optionally flash the node's `Mark Done` / `Mark Initiated` pill.
  - Quick-timer preset `2:00` sits next to it. It also writes to Obsidian, with the category `Quick Task`.
- **Right, live pills:**
  - Emerald `X Ready`: click filters to ready nodes.
  - Blue/amber `Y Waiting on Agent`: click opens the Review queue.
  - Amber `Z Delayed`: click scrolls to Needs Attention.
  - Amber `⚡ X Quick`: click opens the quick-task tray.

### 3.2 Dashboard (2 columns)

**Left, about 70%: Execution Pipelines**

- Header with `Execution Pipelines` and `+ New Pipeline`.
- **Frog slots:** at most 3 active priority pipelines.
  - One **Primary Frog** (`isPrimaryFrog: true`) at the top. It preloads into the Pomodoro.
  - Up to two **Secondary** priorities below it.
  - Only a **done** pipeline frees a slot. Initiated keeps its slot.
  - An open slot shows a dashed `+ Pull Next Priority` placeholder. Its popover is sorted by `Up Next` first, then by highest `daysIdle`. One click pulls the item in.
- **Node chain cards:** a title with a progress indicator. Steps run left to right, joined by SVG connectors. Connectors are solid when the step is done and dashed when it is locked.
  - `Done`: emerald border, checkmark, solid connector.
  - `Ready to Kick Off`: blue glow. Actions: start work (attach Pomodoro), `Mark Done`, `Mark Initiated`.
  - `Initiated (AI Agent)`: blue badge with elapsed time (`Initiated - AI Agent · 2h ago`), amber card border, buttons `View Output` and `Verify`.
  - `Locked / Pending`: muted gray, lock icon `Locked (Awaiting #2)`, dashed connector. Unlocks when its dependencies are done.
- **`→ Tomorrow` button** on every active or ready card. It shows `Delayed 1d` when `delayCount >= 1`.

**Right, about 30%: two stacked sections**

1. **Today's Routines** (with a `+` button).
   - **Chained routine** (e.g. Skincare). The cadence pill (`Daily | Alt | M/W/F`) is editable. Step N+1 unlocks only after step N is checked today. There are no countdowns between steps.
   - **Multi-stage routine** (e.g. Water 3.5L). A cumulative bar (`1.0L / 3.5L`) with clickable stage pills:
     - `[Morning Water · 1.0L]`
     - `[Sodium-Potassium Water · 1.0L]`
     - `[Afternoon/Refill Water · 1.5L]`
     - Stages reset daily at midnight (or the configured reset hour).
2. **Needs Attention tray:**
   - Lists any node or pipeline with `delayCount >= 1`. At `3+` consecutive delays it gets a prominent amber border.
   - Shows the title, an amber pill `Delayed X days straight`, `Last deferred: [date] · X consecutive delays`, and two buttons: `Kick Off Now` and `Reschedule / Reset`.
   - At a 3+ day threshold, show a dismissible amber callout near the card: `"Delayed for X days straight! This task needs attention."` with `Kick Off Now`.
3. **Quick Tasks tray** (collapsible, at the bottom of the sidebar, or a slide-out drawer from the `⚡ X Quick` pill). It never clutters the pipelines canvas and never takes a frog slot.
   - Single-line input `Add quick task...` with Enter to save. Optional date chip: `Today | Tomorrow | Pick Date`. Natural language is supported, e.g. `"Place order Fri"`.
   - **Due Now** (default): plain checkboxes. `Sweep All` checks every due item. Checked items move to a collapsed `Cleared today` count. No Pomodoro needed.
   - **Scheduled / Upcoming** (collapsed): tasks with `scheduledFor > today`. They appear in Due Now on the morning of that day, tagged `Scheduled for today`.
   - **Repeat options** (approved): Today, Tomorrow, Pick a specific date, Pick specific days of the week, Once a week on a chosen day, Once a month on a chosen date, Every other day, Every day, Weekdays only, Weekends only. Nothing is written to the phone.
   - **Stale guard:** a Due Now item untouched for 3+ days shows an amber dot with `Promote to Pipeline` or `Drop`.
   - Future-dated items do not increment `delayCount` and do not warn until `today > scheduledFor`.

### 3.3 Review Initiated Agent Task (modal)

Opened from `Verify` on an Initiated node, or from the `Waiting on Agent` pill.

- Header: robot icon, `Review Initiated Agent Task`, and an `X` close button.
- Context row: `[Pipeline] → [Step]` with a pill `Initiated Xh ago`.
- Body: `"Confirm the AI agent finished this step to unlock [Next Step Name]"`, plus an optional agent note box (e.g. `"Agent reports schema generated · Migrations verified"`).
- Primary (emerald): `Verify & Unlock Step X`. Marks the node done and unlocks the next one.
- Secondary (gray): `Keep In Flight`. Closes the modal and leaves the node Initiated.

### 3.4 Pipelines page (manager and builder)

- **List:** all pipelines with search and status filters: `Active`, `Waiting on Agent`, `Completed`, `Icebox`. Each card shows its `Up Next` tag and an `Idle Xd` amber pill when `daysIdle` is shown.
- **Node builder:** create or edit a pipeline. Add and reorder steps. Define dependencies, either linear or branching (e.g. `5. Testing` and `6. Deploy` run in parallel after `4. Frontend UI`). Link an optional Obsidian note path or agent prompt template to each step.
- **Routine builder:** create or edit a routine as either a **Chained** routine (with steps and per-step body/lips style sub-steps) or a **Stage** tracker (like the water tracker). Cadence options: `Daily`, `Alternate Days`, `M/W/F`, or custom days of the week.
- **Multi-level routine example (Kojic acid):**
  - Two parallel starters: `Apply Kojic on body` and `Apply Kojic on lips`.
  - Each starter has its own follow-up: `Apply moisturizer on body` and `Apply moisturizer on lips`.
  - The whole routine repeats on its cadence.

### 3.5 Analytics page

- **Delay and friction report:** most-delayed items, average days delayed before completion, and longest consecutive-delay streaks.
- **Pomodoro log:** focus sessions and minutes per day and week, broken down by pipeline and node. Read from the Obsidian log.
- **Agent throughput:** average time nodes spend in `Initiated` before verification.
- **Routine consistency:** a 7-day and 30-day completion heatmap for daily routines.

### 3.6 Settings page

- Routine cadences and reset hour.
- Obsidian vault path. Default: `vault/Productivity` inside the repo.
- Pomodoro durations (work, break, quick).

## 4. Domain Model

### 4.1 Task archetypes

1. **`pipeline`**: ordered `nodes` with state `'locked' | 'ready' | 'initiated' | 'done'`. Each node has `initiatedAt` (ISO string), optional `agentNote`, and `dependsOn` (node ids). `delayCount`, `daysIdle`, `isPrimaryFrog`, `upNext`, `status`, and `scheduledFor` also live on the pipeline.
2. **`routine_chain`**: recurring ordered steps. Step N+1 unlocks after step N is checked today. Fields: `cadence` (`daily`, `alternate`, `mwf`, `custom`). Supports parallel starters (multi-level).
3. **`routine_stages`**: recurring daily target with `targetTotal` (e.g. `3.5`), `unit` (`L`), and a `stages` array of `{label, value}` items.
4. **Quick task**: one-off item with `title`, `scheduledFor`, `repeat`, `checked`, and `lastTouched`.

### 4.2 Counters

- **`delayCount`** (active procrastination). `→ Tomorrow` increments it by 1 and sets `lastDeferredDate` to today. It resets to 0 when the **whole pipeline** completes. This was confirmed by the user.
- **`daysIdle`** (backlog neglect). Counts days an unpinned ready pipeline sits untouched. Paused when `status === 'icebox'` or `scheduledFor > today`. Hidden during active execution, and shown when picking a frog or browsing Pipelines.

### 4.3 Frog slots

- Max 1 Primary and 2 Secondary, so 3 total on the dashboard.
- `pinFrog` fills a slot. `releaseCompleted` frees slots only for done pipelines. `pickNextPriority` sorts by `Up Next`, then by `daysIdle`.

### 4.4 Time and dates

- Dates are `YYYY-MM-DD` strings. Arithmetic uses UTC to avoid timezone drift.
- "Today" is the user's local calendar day, computed once per request (`localDate`).
- Timestamps are ISO strings in JSON.

## 5. Persistence

- **App state:** `data/state.json`, git-ignored. Loaded by `fs-state-repository`. A missing file returns an empty state. Saves write a temp file and rename it.
- **All changes** go through one reducer: `POST /api/actions` → `stateService.act` → `applyAction` (pure) → save. Actions run one at a time, so rapid clicks cannot overwrite each other.
- **Action types:** `pipeline.create | defer | completeStep | initiateStep | resetDelay | setUpNext`, `frog.pin | pullNext`, `routine.create | checkNode | checkStage`, `quick.add | check | sweepAll`.
- A rejected action throws `ActionError`, which maps to HTTP 400. Stored state stays unchanged.

## 6. Obsidian Pomodoro Integration

- **Vault path:** `vault/Productivity/` inside the repo (git-ignored). The file is `pomodoro-log.md`.
- **Write format** must match the companion app exactly. One line per session:
  `- [x|space] YYYY-MM-DD HH:MM — N min planned, MM:SS elapsed — "label" — Category — completed|aborted[ — notes]`
  - Em dashes are required.
  - Quotes in the label become `'`. Whitespace collapses. An empty category becomes `Uncategorized`.
  - Timestamps are local time.
- **Categories:** pipeline node → its pipeline name. Quick timer → `Quick Task`.
- **Checking off a task** does not sync back to Obsidian. The check-off date is stored in app state instead.
- **Endpoint:** `POST /api/pomodoro/sessions`. Returns 201 on success, 400 on invalid input, 500 if the vault write fails.
- Reference: `/Users/hitesh.modi/Downloads/POCs/hermes_agent/companion/` (`vault.py`, `app.py`). Note that its `log_path()` calls an undefined `self.logs_dir`. This is a bug in the companion. Do not fix it there.

## 7. Rules for the Next Build Slices

Build in this order. Each slice gets tests first, then code, then a commit.

1. Quick task log category (`quick_task` item type in `log-pomodoro-session.ts`).
2. Top-bar Pomodoro, the status pills, and a Pomodoro state hook. Do not block the page.
3. Dashboard: frog slots, pipeline cards with SVG connectors, routines sidebar, Needs Attention, Review modal, quick-task tray.
4. Pipelines page: list, node builder, routine builder (with the 10 repeat options).
5. Settings page (needs a settings field in state).
6. Analytics page (reads state and the Obsidian log).
7. Final checks: `npm test`, `npx tsc --noEmit`, `npx eslint src`, `npm run build`, and a browser check of the dashboard.
