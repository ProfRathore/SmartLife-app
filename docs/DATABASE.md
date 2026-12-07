# SmartLife Database Schema

SmartLife persists application state in SQLite (`data/smartlife.db`) via Node 22's built-in `node:sqlite` (`DatabaseSync`) with `PRAGMA foreign_keys = ON` and `PRAGMA journal_mode = WAL`.

## Core Tables

| Table | Primary Key | Foreign Keys (`ON DELETE CASCADE`) | Key Columns & Purpose |
| --- | --- | --- | --- |
| `users` | `id` | — | `email` (UNIQUE), `password_hash`, `full_name`, `role_title`, `email_verified`, `created_at` |
| `user_preferences` | `user_id` | `users(id)` | `theme`, `currency`, `timezone`, `language`, notification booleans |
| `user_sessions` | `id` | `users(id)` | `token_hash` (UNIQUE), `device_label`, `expires_at`, `revoked` |
| `password_resets` | `id` | `users(id)` | `code_hash`, `expires_at`, `used` |
| `tasks` | `id` | `users(id)` | `title`, `category`, `tags_json`, `priority`, `status`, `due_date`, `recurrence` |
| `subtasks` | `id` | `tasks(id)`, `users(id)` | `title`, `completed` |
| `calendar_events` | `id` | `users(id)` | `title`, `category`, `location`, `start_time`, `end_time`, `all_day`, `recurrence`, `reminder_minutes` |
| `notes` | `id` | `users(id)` | `title`, `content`, `folder`, `tags_json`, `favorite`, `archived` |
| `finance_accounts` | `id` | `users(id)` | `name`, `account_type`, `balance_cents`, `currency` |
| `transactions` | `id` | `users(id)`, `finance_accounts(id)` | `type` (`income`/`expense`), `amount_cents`, `category`, `occurred_on`, `recurrence` |
| `budgets` | `id` | `users(id)` | `category`, `month`, `limit_cents`, `UNIQUE(user_id, category, month)` |
| `savings_goals` | `id` | `users(id)` | `name`, `target_cents`, `current_cents`, `target_date`, `category` |
| `habits` | `id` | `users(id)` | `name`, `category`, `target_per_week`, `reminder_time` |
| `habit_logs` | `id` | `habits(id)`, `users(id)` | `completed_on` (`YYYY-MM-DD`), `UNIQUE(habit_id, completed_on)` |
| `ai_conversations` | `id` | `users(id)` | `title`, `created_at`, `updated_at` |
| `ai_messages` | `id` | `ai_conversations(id)`, `users(id)` | `role`, `content`, `action_type` |
| `notifications` | `id` | `users(id)` | `title`, `body`, `category`, `read` |
| `smart_links` | `id` | `users(id)` | `title`, `url`, `category`, `pinned`, `clicks` |
| `focus_sessions` | `id` | `users(id)`, `tasks(id)` | `label`, `duration_minutes`, `completed_at` |
| `activity_logs` | `id` | `users(id)` | `action`, `entity_type`, `summary`, `created_at` |

## Integer-Cent Financial Accounting

All monetary balances, transaction amounts, budget limits, and savings goals are stored as signed/unsigned **integer cents** (`balance_cents`, `amount_cents`, `limit_cents`, `target_cents`, `current_cents`) to avoid IEEE-754 floating-point rounding drift. Account balance mutations on transaction creation and deletion execute inside explicit SQL `BEGIN ... COMMIT` / `ROLLBACK` transactions.
