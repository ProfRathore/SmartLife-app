import * as SQLite from 'expo-sqlite';
import type { OfflineMutation, WorkspaceSnapshot } from '../types/models';

let dbInstance: SQLite.SQLiteDatabase | null = null;

export async function getMobileDb(): Promise<SQLite.SQLiteDatabase> {
  if (dbInstance) return dbInstance;
  dbInstance = await SQLite.openDatabaseAsync('smartlife_mobile.db');
  await dbInstance.execAsync(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS workspace_cache (
      user_id TEXT PRIMARY KEY NOT NULL,
      snapshot_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sync_outbox (
      id TEXT PRIMARY KEY NOT NULL,
      method TEXT NOT NULL,
      endpoint TEXT NOT NULL,
      body_json TEXT,
      entity_type TEXT NOT NULL,
      retries INTEGER NOT NULL DEFAULT 0,
      queued_at TEXT NOT NULL,
      last_error TEXT
    );
  `);
  return dbInstance;
}

export async function saveWorkspaceSnapshotLocally(userId: string, snapshot: WorkspaceSnapshot): Promise<void> {
  const db = await getMobileDb();
  await db.runAsync(
    `INSERT INTO workspace_cache (user_id, snapshot_json, updated_at)
     VALUES (?, ?, ?)
     ON CONFLICT(user_id) DO UPDATE SET snapshot_json = excluded.snapshot_json, updated_at = excluded.updated_at`,
    [userId, JSON.stringify(snapshot), new Date().toISOString()]
  );
}

export async function loadWorkspaceSnapshotLocally(userId: string): Promise<WorkspaceSnapshot | null> {
  const db = await getMobileDb();
  const row = await db.getFirstAsync<{ snapshot_json: string }>(
    `SELECT snapshot_json FROM workspace_cache WHERE user_id = ?`,
    [userId]
  );
  if (!row) return null;
  try {
    return JSON.parse(row.snapshot_json) as WorkspaceSnapshot;
  } catch {
    return null;
  }
}

export async function enqueueOfflineMutation(mutation: OfflineMutation): Promise<void> {
  const db = await getMobileDb();
  await db.runAsync(
    `INSERT INTO sync_outbox (id, method, endpoint, body_json, entity_type, retries, queued_at, last_error)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      mutation.id,
      mutation.method,
      mutation.endpoint,
      mutation.body ? JSON.stringify(mutation.body) : null,
      mutation.entityType,
      mutation.retries,
      mutation.queuedAt,
      mutation.lastError ?? null,
    ]
  );
}

export async function listOfflineMutations(): Promise<OfflineMutation[]> {
  const db = await getMobileDb();
  const rows = await db.getAllAsync<{
    id: string;
    method: 'POST' | 'PATCH' | 'DELETE';
    endpoint: string;
    body_json: string | null;
    entity_type: OfflineMutation['entityType'];
    retries: number;
    queued_at: string;
    last_error: string | null;
  }>(`SELECT * FROM sync_outbox ORDER BY queued_at ASC`);

  return rows.map((r) => ({
    id: r.id,
    method: r.method,
    endpoint: r.endpoint,
    body: r.body_json ? (JSON.parse(r.body_json) as Record<string, unknown>) : undefined,
    entityType: r.entity_type,
    retries: r.retries,
    queuedAt: r.queued_at,
    lastError: r.last_error ?? undefined,
  }));
}

export async function removeOfflineMutation(id: string): Promise<void> {
  const db = await getMobileDb();
  await db.runAsync(`DELETE FROM sync_outbox WHERE id = ?`, [id]);
}

export async function recordMutationRetry(id: string, errorMessage: string): Promise<void> {
  const db = await getMobileDb();
  await db.runAsync(
    `UPDATE sync_outbox SET retries = retries + 1, last_error = ? WHERE id = ?`,
    [errorMessage.slice(0, 240), id]
  );
}

export async function clearOfflineStorage(): Promise<void> {
  const db = await getMobileDb();
  await db.execAsync(`DELETE FROM sync_outbox; DELETE FROM workspace_cache;`);
}
