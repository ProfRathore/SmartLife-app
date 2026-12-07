# Testing & External Mobile / Django Deployment Guide

## Automated Test Suite

SmartLife uses Node 22's built-in `node:test` runner executed via `tsx` against TypeScript test files in `tests/`:

```bash
npm test
```

- `tests/unit.test.ts`: Verifies `scrypt` password hashing/timing-safe checks, consecutive habit streak computation, integer-cent currency formatting, overdue detection, and rolling date generation.
- `tests/api.test.ts`: Spins up the Express `apiRouter` on an ephemeral localhost port and verifies unauthenticated rejections, registration, cross-user tenant isolation, Task/Subtask lifecycle, Calendar event creation & inline editing, Finance integer-cent ledger & Savings Goals contributions, Smart Links `javascript:` scheme rejection, and atomic JSON workspace backup restoration. All test accounts are cleaned up automatically in the suite teardown hook.

### Static Type-Checking & Build Verification

```bash
npm run lint   # TypeScript type-check (tsc --noEmit)
npm run build  # Vite production bundle
```

---

## External Android (React Native) + Django / MySQL Migration Path

In the browser preview runtime, SmartLife runs as a self-contained Express + SQLite + React 19 application because Android SDKs (`adb`, Gradle, Java) and MySQL are outside the web container. To target native Android with Django REST Framework + MySQL externally:

1. **Reuse Domain Types & Validation Contracts**:
   - Mirror `src/types/smartlife.ts` interfaces and REST payloads defined in [API.md](API.md) inside Django REST Framework serializers (`tasks`, `calendar_events`, `notes`, `finance_accounts`, `transactions`, `budgets`, `savings_goals`, `habits`, `smart_links`).
2. **Database Mapping (SQLite -> MySQL 8)**:
   - Translate integer-cent columns (`balance_cents`, `amount_cents`, `limit_cents`, `target_cents`, `current_cents`) to `BIGINT` in MySQL and preserve `UNIQUE` constraints on `(user_id, category, month)` and `(habit_id, completed_on)`.
3. **Mobile Client & Offline Storage**:
   - Replace `src/services/offlineSync.ts` `localStorage` cache with `expo-sqlite` tables storing the snapshot and pending outbox mutations, replaying against the Django `/api/*` endpoints when `@react-native-community/netinfo` reports connectivity.
4. **Secure Native Token Storage**:
   - Store JWT access/refresh tokens in `expo-secure-store` (Keychain / Keystore) rather than async unencrypted storage.
