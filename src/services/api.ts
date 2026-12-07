import type { OfflineMutation, WorkspaceSnapshot } from '../types/smartlife';

// Bearer token held strictly in JS memory (never localStorage/sessionStorage)
let memoryToken: string | null = null;

export function setAuthToken(token: string | null): void {
  memoryToken = token;
}

export function getAuthToken(): string | null {
  return memoryToken;
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (memoryToken) {
    headers.set('Authorization', `Bearer ${memoryToken}`);
  }

  const res = await fetch(path, {
    ...options,
    headers,
  });

  if (!res.ok) {
    let msg = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      if (data && typeof data.error === 'string') {
        msg = data.error;
      }
    } catch {
      // ignore non-json
    }
    throw new ApiError(msg, res.status);
  }

  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    return (await res.json()) as T;
  }
  return (await res.text()) as unknown as T;
}

export function cacheWorkspace(userId: string, snapshot: WorkspaceSnapshot): void {
  try {
    localStorage.setItem(`smartlife_workspace_${userId}`, JSON.stringify(snapshot));
  } catch {
    // ignore quota errors
  }
}

export function loadCachedWorkspace(userId: string): WorkspaceSnapshot | null {
  try {
    const raw = localStorage.getItem(`smartlife_workspace_${userId}`);
    if (!raw) return null;
    return JSON.parse(raw) as WorkspaceSnapshot;
  } catch {
    return null;
  }
}

export function loadOfflineQueue(userId: string): OfflineMutation[] {
  try {
    const raw = localStorage.getItem(`smartlife_outbox_${userId}`);
    if (!raw) return [];
    return JSON.parse(raw) as OfflineMutation[];
  } catch {
    return [];
  }
}

export function saveOfflineQueue(userId: string, queue: OfflineMutation[]): void {
  try {
    localStorage.setItem(`smartlife_outbox_${userId}`, JSON.stringify(queue));
  } catch {
    // ignore
  }
}
