# Personal Life OS

An all-in-one, single-owner personal productivity and life management workspace inspired by Notion and Linear. Built as a strictly typed Next.js modular monolith anchored to `Asia/Kolkata` (`IST`), backed by Supabase PostgreSQL and sized to run comfortably inside a 1 GB RAM Docker container (Oracle Cloud `VM.Standard.E2.1.Micro`).

---

## Modules (13 Active Across Phases 0–5)

- **Overview**
  - **Home (`/`)**: Command center with IST greeting, live health badge, KPIs, today's schedule, interactive tasks/habits, Finance & Vitality snapshots, Daily Operations strip, and Reflection & Telemetry Pulse.
- **Execution**
  - **Daily Planner (`/planner`)**: 24-hour IST time-blocking timeline with overlap handling, live current-time line, unscheduled task sidebar, and bidirectional completion sync.
  - **Tasks (`/tasks`)**: Projects, 1-level subtasks, priorities, views (`Today`, `Upcoming`, `Overdue`, `All Pending`, `Completed`), recurring task auto-spawn (`DAILY` / `WEEKDAYS` / `WEEKLY` / `MONTHLY`), and `Cmd/Ctrl + K` quick capture.
  - **Habits (`/habits`)**: Binary and multi-count daily/weekly/monthly habits, IST streak & consistency tracking, 7-day interactive matrix, and 90-day consistency heatmaps.
  - **Goals (`/goals`)**: Weekly/monthly/quarterly/yearly horizons, interactive milestones, linked tasks/habits/workouts auto-progress calculation, and reflections.
  - **Calendar (`/calendar`)**: Unified IST Month, Week, and Day views aggregating time blocks, task/milestone deadlines, and habit completion indicators.
- **Life & Health**
  - **Finance (`/finance`)**: INR (`₹`, stored as integer paise) income/expense ledger, monthly category caps, recurring subscriptions (`Log & Advance Cycle`), and savings goals linked to Horizons.
  - **Fitness (`/fitness`)**: Steps, hydration (`+250 ml`), sleep duration/quality, body weight + 30-day sparkline, and structured workouts synced with Planner, Habits, and Goals.
  - **Meals & Groceries (`/meals`)**: Weekly Mon–Sun meal planner, recipe library with 1-click ingredient export, categorized grocery checklist, and INR checkout directly into Finance.
  - **Routines (`/routines`)**: Morning, Night, Skincare, and custom step checklists with 7-day consistency dots and 100% completion cascades to Habits & Planner.
- **Reflection & Insights**
  - **Journal & Notes (`/journal`)**: Guided daily/weekly reflection templates, Mood & Energy (`1–5`) check-ins, pinned notes, tags, markdown preview, and full-text search.
  - **Analytics (`/analytics`)**: Cross-module 7d/30d/90d telemetry (Life Balance Score, Execution Velocity, 30-Day Consistency Heatmap, Vitality & Mood Correlation, INR Cashflow, Goal Horizon Progress).
  - **Settings (`/settings`)**: Owner profile, Light/Dark/System theme switcher, IST timezone indicator, full JSON backup export (`/api/export`), and sign-out.

---

## Tech Stack

- **Framework:** Next.js 15 (App Router, `output: "standalone"`) + TypeScript (`strict: true`)
- **Styling & UI:** Tailwind CSS v4, `lucide-react`, `next-themes`
- **Database & ORM:** PostgreSQL (Supabase) with Drizzle ORM (`prepare: false, max: 5` pooler compatibility)
- **Authentication:** Better Auth (`better-auth` + `@better-auth/drizzle-adapter`), single-owner `ALLOWED_OWNER_EMAIL` registration lock
- **Validation:** Zod
- **Deployment:** Multi-stage Alpine `Dockerfile`, `docker-compose.yml` (`512m` app + `64m` Caddy reverse proxy), GitHub Actions (`linux/amd64` $\rightarrow$ `ghcr.io`)

---

## Local Setup

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure environment variables:**
   Copy `.env.example` to `.env` (without quotes around values) and fill in your Supabase pooler URLs, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, and `ALLOWED_OWNER_EMAIL`:
   ```bash
   cp .env.example .env
   ```

3. **Push schema to PostgreSQL (uses `DIRECT_URL`):**
   ```bash
   set -a && source .env && set +a && npx drizzle-kit push
   ```

4. **Run locally:**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000), claim your single-owner account at `/register`, and verify database connectivity via `/api/health`.

5. **Typecheck, Lint & Standalone Build:**
   ```bash
   npm run typecheck && npm run lint && npm run build
   ```

---

## Production Deployment (Docker + Caddy)

Pushes to `main` trigger [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) to build and publish `ghcr.io/h-adarsh/personal-life-os:latest` for `linux/amd64`. On the target VM (`docker-compose.yml` + `Caddyfile`):

```bash
docker compose pull && docker compose up -d
```
