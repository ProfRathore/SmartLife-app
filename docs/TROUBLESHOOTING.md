# SmartLife Troubleshooting Guide

## 1. Web Workspace (`http://localhost:3000`)

- **API returns 401 after server restart**:
  Bearer session tokens are stored strictly in browser JS memory (`src/services/api.ts`) for security. Refreshing the tab or restarting the server requires signing in or creating a fresh workspace preview session.
- **SQLite `SQLITE_BUSY` during concurrent writes**:
  `server/db.ts` enables `PRAGMA journal_mode = WAL;` and wraps multi-table ledger/focus mutations inside `BEGIN ... COMMIT` transactions. Ensure only one Node server process opens `data/smartlife.db`.
- **AI Assistant returns `GEMINI_API_KEY` error**:
  Verify `GEMINI_API_KEY` is configured in the server runtime environment or `.env` (never expose API keys inside `VITE_*` browser variables).

## 2. React Native Android Client (`/mobile`)

- **Android Emulator cannot reach Django on `localhost:8000`**:
  Inside the Android Emulator, `127.0.0.1` refers to the emulator itself. Set `EXPO_PUBLIC_API_URL=http://10.0.2.2:8000/api` to route traffic to your host machine.
- **Offline Outbox mutations remain queued**:
  Check `Sync Offline Queue Now` in Settings. Mutations that fail `5` consecutive attempts (`MAX_RETRIES = 5` in `mobile/src/services/syncEngine.ts`) are retained with `lastError` for inspection so broken payloads do not loop infinitely.
- **Reanimated build cache issues**:
  Run `npx expo start -c` after editing `mobile/babel.config.js`.

## 3. Django & MySQL Backend (`/backend`)

- **`mysqlclient` installation fails on Linux/macOS**:
  Install system headers first (`sudo apt-get install python3-dev default-libmysqlclient-dev build-essential pkg-config`).
- **Database UTF-8 Emoji errors**:
  Ensure MySQL schema uses `CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci` as documented in `docs/ANDROID_AND_DJANGO_SETUP.md`.
