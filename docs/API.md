# SmartLife REST API Reference

All endpoints are mounted under `/api`. Protected routes require an `Authorization: Bearer <token>` header.

## Authentication & Sessions

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/api/auth/register` | Public | Create user account, optional starter seed, return token + snapshot |
| `POST` | `/api/auth/login` | Public | Verify credentials and create device session |
| `POST` | `/api/auth/demo-workspace` | Public | Provision isolated sandbox user with sample workspace |
| `POST` | `/api/auth/password-reset/request` | Public | Issue 6-digit password reset code |
| `POST` | `/api/auth/password-reset/confirm` | Public | Verify reset code, update password, revoke active sessions |
| `POST` | `/api/auth/logout` | Bearer | Revoke current session token |
| `GET` | `/api/auth/sessions` | Bearer | List active sessions for authenticated user |
| `DELETE` | `/api/auth/sessions/:sessionId` | Bearer | Revoke specific session |
| `DELETE` | `/api/auth/account` | Bearer | Permanently delete user account and cascade data |

## Workspace & Backup

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Health check timestamp |
| `GET` | `/api/workspace` | Bearer | Fetch complete authenticated `WorkspaceSnapshot` |
| `GET` | `/api/export/workspace.json` | Bearer | Download full workspace JSON export |
| `POST` | `/api/workspace/restore` | Bearer | Validate & atomically import tasks, notes, and safe URLs |

## Tasks & Subtasks

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/tasks` | Bearer | List user tasks with subtasks |
| `POST` | `/api/tasks` | Bearer | Create task and initial subtasks |
| `PATCH` | `/api/tasks/:id` | Bearer | Update title, status (`pending`/`in_progress`/`completed`/`archived`), priority, dates, tags |
| `DELETE` | `/api/tasks/:id` | Bearer | Delete task and cascaded subtasks |
| `POST` | `/api/tasks/:id/subtasks` | Bearer | Add subtask to task |
| `PATCH` | `/api/tasks/:taskId/subtasks/:subId` | Bearer | Toggle subtask completion |
| `DELETE` | `/api/tasks/:taskId/subtasks/:subId` | Bearer | Delete subtask |

## Calendar & Notes

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/calendar` | Bearer | List user calendar events |
| `POST` | `/api/calendar` | Bearer | Create calendar event |
| `PATCH` | `/api/calendar/:id` | Bearer | Edit event details, times, location, or recurrence |
| `DELETE` | `/api/calendar/:id` | Bearer | Delete calendar event |
| `GET` | `/api/notes` | Bearer | List user notes |
| `POST` | `/api/notes` | Bearer | Create Markdown note |
| `PATCH` | `/api/notes/:id` | Bearer | Update note content, folder, tags, favorite, or archive state |
| `DELETE` | `/api/notes/:id` | Bearer | Delete note |

## Finance, Savings Goals & Habits

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/finance` | Bearer | List accounts, transactions, and budgets |
| `POST` | `/api/finance/accounts` | Bearer | Create checking/savings/credit/cash account |
| `POST` | `/api/finance/transactions` | Bearer | Record income/expense in integer cents and update account balance atomically |
| `DELETE` | `/api/finance/transactions/:id` | Bearer | Delete transaction and reverse balance delta atomically |
| `POST` | `/api/finance/budgets` | Bearer | Upsert monthly category budget limit |
| `GET` | `/api/finance/export.csv` | Bearer | Download CSV transaction ledger |
| `GET` | `/api/finance/goals` | Bearer | List savings goals |
| `POST` | `/api/finance/goals` | Bearer | Create savings goal |
| `POST` | `/api/finance/goals/:id/contribute` | Bearer | Add integer-cent contribution to savings goal |
| `DELETE` | `/api/finance/goals/:id` | Bearer | Delete savings goal |
| `GET` | `/api/habits` | Bearer | List habits with computed `currentStreak` & `bestStreak` |
| `POST` | `/api/habits` | Bearer | Create habit |
| `POST` | `/api/habits/:id/toggle` | Bearer | Toggle completion log for `YYYY-MM-DD` date |
| `DELETE` | `/api/habits/:id` | Bearer | Delete habit |

## Smart Links, AI Assistant, Notifications & Settings

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/links` | Bearer | List pinned & sorted quick links |
| `POST` | `/api/links` | Bearer | Create link (`http://` or `https://` validated) |
| `PATCH` | `/api/links/:id` | Bearer | Update or pin/unpin link |
| `POST` | `/api/links/:id/click` | Bearer | Increment click counter |
| `DELETE` | `/api/links/:id` | Bearer | Delete link |
| `GET` | `/api/assistant/conversations` | Bearer | List AI conversations |
| `GET` | `/api/assistant/conversations/:id/messages` | Bearer | Fetch messages in conversation |
| `POST` | `/api/assistant/chat` | Bearer | Send message to server-side Gemini assistant |
| `GET` | `/api/notifications` | Bearer | List user notifications |
| `PATCH` | `/api/notifications/read-all` | Bearer | Mark all notifications read |
| `PATCH` | `/api/notifications/:id/read` | Bearer | Mark single notification read |
| `DELETE` | `/api/notifications/clear-read` | Bearer | Delete all read notifications |
| `PATCH` | `/api/settings/profile` | Bearer | Update user full name and role title |
| `PATCH` | `/api/settings/preferences` | Bearer | Update theme, currency, timezone, language, and notification flags |
| `GET` | `/api/focus-sessions` | Bearer | List persisted Pomodoro focus sprints |
| `POST` | `/api/focus-sessions` | Bearer | Persist focus sprint and append activity log entry atomically |
| `GET` | `/api/activity-logs` | Bearer | List chronological user activity history |
