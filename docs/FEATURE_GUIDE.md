# SmartLife Feature Guide

## Productivity & Planning Modules

- **Smart Dashboard**: Real-time daily summary, composite productivity score, task backlog preview, Pomodoro focus sprints, habit check-ins, and customizable quick actions.
- **Tasks (List + Kanban + Dependencies)**: Four-column Kanban board (`Pending`, `In Progress`, `Completed`, `Archived`), task priority levels, recurring tasks, subtasks, and prerequisite task dependency checks.
- **Calendar & Task Sync**: Day, Week, Month, and Agenda schedules with inline event editing and a toggleable Task Deadlines overlay.
- **Daily & Weekly Planner (Mobile)**: Time-blocking slots (`08:00`–`19:00`) allowing direct assignment of pending tasks into calendar blocks plus a 7-day weekly overview.
- **Pomodoro Focus Timer & Activity Log**: Persisted 25m / 5m / 45m focus sprints linked to tasks, logged to SQLite (`focus_sessions`) and recorded in `activity_logs` alongside Achievement Badges.

## Knowledge, Habits & Personal Finance

- **Markdown Notes & Version History**: Folder organization, favorites, inline tag editing, XSS-safe Markdown preview (`Write` / `Split` / `Preview`), autosave drafts (mobile), and revision rollback.
- **Habit Tracker**: Daily & 7-day rolling check-in grids, automatic consecutive streak tracking (`currentStreak`, `bestStreak`), and weekly goal completion rates.
- **Personal Finance & Savings Goals**: Multi-account integer-cent ledger, monthly category budgets, savings goals with instant `+25` / `+50` / `+100` / `+250` contributions, CSV transaction export, and monthly Markdown reports.
- **AI Productivity Assistant**: Backend-proxied Google Gemini integration (`/api/assistant/chat`) with live workspace context, daily plan synthesis, and note summarization.

## Resilience, Backup & Security

- **Offline-First Queue**: Cached local workspace snapshot paired with an outbox queue that replays offline mutations upon network reconnection.
- **JSON Export & Atomic Restore**: Portable full-workspace JSON export and validated transactional import (`POST /api/workspace/restore`).
- **Biometric App Lock (Android)**: `expo-local-authentication` gating protected workspace unlock with device PIN fallback.
