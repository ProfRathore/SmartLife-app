# SmartLife — Personal Productivity & Lifestyle Workspace

SmartLife is a full-stack personal productivity, finance, scheduling, habit-tracking, and AI planning workspace built with **React 19, TypeScript, Tailwind CSS v4, Express, Node 22 SQLite (`node:sqlite`), and server-side Google Gemini (`@google/genai`)**.

> **Environment Architecture Note:** SmartLife runs directly as an integrated web platform on port `3000` (`server.ts`) backed by SQLite so all modules run live in this workspace. A roadmap for pairing or migrating the API to an external **React Native + Django REST Framework + MySQL** mobile setup is documented in [docs/TESTING_AND_MOBILE_GUIDE.md](docs/TESTING_AND_MOBILE_GUIDE.md).

---

## Core Modules & Features

1. **Authentication & Session Management**
   - Salted `scrypt` password hashing (`server/auth.ts`), bearer session tokens (stored strictly in client memory), multi-device session listing/revocation, password reset flow, and instant preview workspace provisioning.
2. **Smart Dashboard & Analytics**
   - Unified daily productivity score, pending/overdue tasks, upcoming schedule, habit streaks, financial net worth & spending analytics, recent activity feed, and customizable widget visibility.
3. **Task Management (List + Kanban)**
   - Segmented **List** and **Kanban Board** (`Pending`, `In Progress`, `Completed`, `Archived`) views, full Edit Task modal, category/priority/search filtering, due dates, recurrence, and interactive subtasks.
4. **Calendar & Task Deadline Sync**
   - **Day**, **Week**, **Month**, and **Agenda** views, inline event editing (`PATCH /api/calendar/:id`), recurrence, reminders, and a live **Task Deadlines** overlay toggle syncing task due dates onto calendar days.
5. **Notes & Markdown Workspace**
   - Rich Markdown formatting toolbar (Headings, Bold, Italic, Bullet List, Checklist, Inline Code), **Write / Split / Preview** modes with XSS-safe React rendering (zero `dangerouslySetInnerHTML`), folders, inline tag editing, favorites, and `.md` export.
6. **Habit Tracker**
   - Custom daily/weekly habits, 7-day rolling check-in grid, automatic consecutive current/best streak calculations, and weekly completion rates.
7. **Personal Finance & Savings Goals**
   - Checking/savings/credit/cash accounts, exact integer-cent income/expense ledger, monthly category budgets with threshold alerts, **Savings Goals** with progress tracking and instant contribution actions, and CSV transaction export.
8. **AI Productivity Assistant**
   - Server-side `@google/genai` integration (`/api/assistant/chat`) with live workspace context injection, automatic action extraction (`create_task`, `create_note`, `create_event`), and persistent conversation history.
9. **Smart Links & Quick Launchers**
   - Categorized, pinned quick-launch bookmarks with click tracking and strict `http://` / `https://` protocol enforcement.
10. **Offline Outbox Queue, Notifications & Backup Restore**
    - Automatic offline mutation queue (`src/services/offlineSync.ts`) that replays queued writes on reconnect, individual/bulk notification read controls, JSON workspace export, and validated JSON backup restore (`POST /api/workspace/restore`).

---

## Quick Start & Commands

```bash
# 1. Install dependencies
npm install

# 2. Start full-stack dev server (Express + Vite middleware on port 3000)
npm run dev

# 3. Run automated unit & API integration tests
npm test

# 4. Type-check and build production bundle
npm run lint
npm run build
# 5. Audit source line counts across web, mobile, backend, tests, and docs
node scripts/count-lines.mjs
```

### Repository Structure

- `src/`, `server/`, `server.ts`: Live web platform (React 19 + Express + SQLite WAL on port `3000`).
- `mobile/`: Native Android application (Expo + React Native + React Navigation + Redux Toolkit + React Native Paper + Expo SQLite + SecureStore).
- `backend/`: Django REST Framework + MySQL backend (`smartlife_backend/` + `workspace/`).
- `tests/`: Automated unit and API integration tests (`tsx --test tests/*.test.ts`).

### Environment Variables

Configure environment secrets via `.env` (never commit real secrets; see `.env.example`):

- `GEMINI_API_KEY`: Server-side API key used exclusively inside `server/ai.ts` and `backend/workspace/ai_service.py`.
- `SESSION_SECRET` / `DJANGO_SECRET_KEY`: Server-side signing secret.
- `APP_URL`: Public application URL in hosted environments.

---

## Documentation Index

- [Phase 1 Audit & Migration Plan](docs/MIGRATION_PLAN.md)
- [Android & Django/MySQL Setup Guide](docs/ANDROID_AND_DJANGO_SETUP.md)
- [Architecture & Offline Sync](docs/ARCHITECTURE.md)
- [User Feature & Screen Guide](docs/FEATURE_GUIDE.md)
- [REST API Reference](docs/API.md)
- [SQLite Database Schema](docs/DATABASE.md)
- [Testing & React Native / Django Roadmap](docs/TESTING_AND_MOBILE_GUIDE.md)
- [Troubleshooting & Runbook](docs/TROUBLESHOOTING.md)
