# Phase 1: SmartLife Repository Audit & Android Migration Plan

## 1. Existing Repository Audit

### 1.1 Runtime & Environment Inventory
- **Container Toolchain**: Node.js `v22.23.5`, `npm`, `bun`, `python3` (`3.11.2`, without `pip`), and `git` (uninitialized repository).
- **Unavailable Toolchain in Preview Container**: Java JDK, Gradle, Android SDK/ADB, MySQL Server, Docker, and Python `pip`.
- **Live Preview Contract**: Port `3000` runs `tsx server.ts` serving the Vite + React 19 SPA and `/api/*` Express routes. Preserving `/src`, `/server`, and `/server.ts` guarantees zero downtime for the running preview while `/mobile` and `/backend` implement the native Android and Django + MySQL targets cleanly side-by-side.

### 1.2 Existing Web Frontend (`/src`)
- **Stack**: React `19.0.1`, TypeScript, Tailwind CSS v4, `lucide-react`, `motion/react`, Vite `8.3.0`.
- **Entry & State**: `src/main.tsx` -> `src/App.tsx` (1,375 lines holding auth/workspace state, notifications, modal dialogs, and tab switching).
- **Modules Audited (14 views)**:
  - `AuthScreen.tsx`: Login, registration, password reset, preview sandbox launcher.
  - `DashboardView.tsx` + `FocusTimerCard.tsx` + `BlooperReel.tsx`: Daily KPI strip, Pomodoro timer, quick habit/task toggles, fun blooper reel.
  - `TasksView.tsx`: List & 4-column Kanban board, Edit modal, subtasks, priority/category filters.
  - `CalendarView.tsx`: Day/Week/Month/Agenda views, inline editing, task deadline sync.
  - `NotesView.tsx`: Folders, Markdown formatting toolbar, Write/Split/Preview modes, tags, `.md` export.
  - `HabitsView.tsx`: Weekly rolling tracker, streak calculation, habit creation.
  - `FinanceView.tsx`: Multi-account balances, integer-cent ledger, budgets, savings goals, CSV export.
  - `AssistantView.tsx`: Gemini conversational assistant with action creation.
  - `AnalyticsView.tsx`: Task status distribution, 7-day habit chart, spending categories.
  - `SmartLinksView.tsx`: Categorized, pinned quick links with `http(s)` validation and click counters.
  - `CommandPalette.tsx`: Keyboard command launcher & global search.
  - `SettingsView.tsx`: Profile, theme, currency, language, notifications, session management, JSON export/restore, account deletion.
- **Browser-Only APIs Requiring Replacement in React Native**:
  - `react-dom/client` (`createRoot`), `window`, `document`, `localStorage`, HTML elements (`div`, `button`, `input`, `svg`), CSS Tailwind classes, `URL.createObjectURL` file downloads.

### 1.3 Existing Express + SQLite Backend (`/server`)
- `server.ts` + `server/db.ts` + `server/auth.ts` + `server/workspace.ts` + `server/routes.ts` + `server/ai.ts`.
- Uses `node:sqlite` (`DatabaseSync`, WAL mode, `foreign_keys = ON`) with 17 relational tables and `scrypt` + HMAC session tokens.
- Serves as the live backend for the web runtime and contract blueprint for `/backend` (Django REST Framework + MySQL).

### 1.4 Gaps Identified for Full Android & Django Parity
1. Native Android React Native project (`mobile/`) using React Navigation, Redux Toolkit, React Native Paper, `expo-sqlite`, `expo-secure-store`, `expo-notifications`, `expo-local-authentication` (biometric/app lock), `axios`, `react-hook-form`, and `zod`.
2. Relational Django REST Framework + MySQL backend (`backend/`) mirroring and expanding all APIs with JWT auth, ViewSets, serializers, permissions, pagination, filtering, Pomodoro focus sessions, achievements, and activity logs.
3. Unified source-line measurement script (`scripts/count-lines.mjs`) separating React Native, Backend, Web, Tests, Docs, and Config without counting `node_modules`, build artifacts, lockfiles, or binary images.

---

## 2. Migration Plan

1. **Workspace Isolation**: Keep `/src`, `/server`, `/server.ts`, `/tests` intact for port `3000`; exclude `/mobile` and `/backend` from root `tsconfig.json` while giving `/mobile` its own strict `tsconfig.json`.
2. **React Native Android Layer (`/mobile`)**:
   - Configure Expo (`app.json`) with Android package `com.smartlife.app`, permissions (`INTERNET`, `POST_NOTIFICATIONS`, `SCHEDULE_EXACT_ALARM`, `USE_BIOMETRIC`, `USE_FINGERPRINT`), adaptive icon metadata, and `eas.json`.
   - Build Redux Toolkit store (`authSlice`, `workspaceSlice`, `offlineSlice`, `focusSlice`, `uiSlice`), Zod validation schemas, SecureStore JWT/refresh token interceptor via Axios, SQLite offline schema & sync queue, Android `BackHandler` integration, and native mobile screens across all 11+ modules.
3. **Django + MySQL Backend (`/backend`)**:
   - Create `smartlife_backend/` (`settings.py`, `urls.py`, `wsgi.py`) configured for MySQL (`django.db.backends.mysql`) + DRF + SimpleJWT.
   - Implement `workspace` app (`models.py`, `serializers.py`, `permissions.py`, `filters.py`, `views.py`, `ai_service.py`, `urls.py`, `tests.py`) covering Auth, Tasks (with dependencies & Kanban), Calendar, Notes (version history), Habits (streaks & achievements), Finance (accounts, transactions, budgets, savings goals), Focus Sessions, Activity Logs, Notifications, Analytics, AI Assistant, and Backup Restore.
4. **Verification & Honesty Gate**:
   - Run root `npm test`, `npm run lint`, `npm run build` for the live web platform.
   - Run `python3 -m py_compile` on all Django `.py` files.
   - Run `node scripts/count-lines.mjs` and report exact measured line counts per category plus exact external steps required to build the Android `.apk`/`.aab` and run MySQL/Django migrations.
