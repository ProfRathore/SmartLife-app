# SmartLife Architecture

## System Topology

```
+-------------------------------------------------------------+
| Browser / React 19 Client (Vite + Tailwind CSS v4)          |
|  - In-Memory Bearer Token (src/services/api.ts)             |
|  - Offline Snapshot Cache & Mutation Outbox (offlineSync)   |
|  - Views: Overview, Tasks, Calendar, Notes, Finance,        |
|           Habits, Smart Links, Analytics, AI, Settings      |
+------------------------------+------------------------------+
                               | HTTP JSON + Bearer Token (/api/*)
+------------------------------v------------------------------+
| Express 4 Server (server.ts + server/routes.ts)             |
|  - Zod Input Validation + Sliding-Window Rate Limiter       |
|  - Session Middleware (requireAuth -> req.user)             |
|  - Server-Side Gemini Client (server/ai.ts)                 |
+------------------------------+------------------------------+
                               | Parameterized SQL (node:sqlite)
+------------------------------v------------------------------+
| SQLite Database (data/smartlife.db, WAL + foreign_keys=ON)  |
+-------------------------------------------------------------+
```

## Directory Layout

- `server.ts`: Express server entry point mounting `/api` routes and Vite dev middleware (or static `dist/` in production) on port `3000`.
- `server/db.ts`: SQLite WAL initialization, schema DDL, indexes, and starter workspace seeding (`seedStarterWorkspace`).
- `server/auth.ts`: `crypto.scryptSync` password hashing, `crypto.timingSafeEqual` verification, HMAC-SHA256 session tokens, `requireAuth` middleware, and per-IP rate limiting.
- `server/workspace.ts`: Strongly typed data loaders (`getUserTasks`, `getUserSavingsGoals`, `getWorkspaceSnapshot`, `computeStreaks`).
- `server/routes.ts`: All validated REST endpoints scoped strictly by `user_id = req.user.id`.
- `server/ai.ts`: Server-side `@google/genai` assistant integration reading `process.env.GEMINI_API_KEY`.
- `src/services/api.ts`: Typed fetch client holding session token strictly in memory.
- `src/services/offlineSync.ts`: Local snapshot persistence and mutation queue for offline resilience.
- `src/components/`: Feature views (`OverviewView`, `TasksView`, `CalendarView`, `NotesView`, `FinanceView`, `HabitsView`, `LinksView`, `AnalyticsView`, `AssistantView`, `SettingsView`, `AuthScreen`).

## Security Safeguards

1. **In-Memory Session Tokens**: Bearer tokens are never written to `localStorage` or `sessionStorage`, mitigating token exfiltration via persistent storage inspection.
2. **Strict Tenant Isolation**: Every query and mutation binds `req.user.id` from the authenticated session in parameterized SQL statements (`?` placeholders).
3. **XSS-Safe Markdown & URLs**: Notes render Markdown through a structured React element renderer without `dangerouslySetInnerHTML`, and Smart Links validate URLs to permit only `http:` and `https:` protocols.
4. **Server-Side AI Secret Isolation**: `GEMINI_API_KEY` is accessed strictly inside `server/ai.ts` and never exposed to client bundles.
