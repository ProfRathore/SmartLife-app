import NetInfo from '@react-native-community/netinfo';
import { api } from './apiClient';
import {
  listOfflineMutations,
  recordMutationRetry,
  removeOfflineMutation,
} from '../db/sqlite';

const MAX_RETRIES = 5;

export interface SyncFlushResult {
  flushed: number;
  remaining: number;
  failed: number;
}

export async function flushOfflineOutbox(): Promise<SyncFlushResult> {
  const state = await NetInfo.fetch();
  if (!state.isConnected) {
    const pending = await listOfflineMutations();
    return { flushed: 0, remaining: pending.length, failed: 0 };
  }

  const queue = await listOfflineMutations();
  let flushed = 0;
  let failed = 0;

  for (const item of queue) {
    if (item.retries >= MAX_RETRIES) {
      failed += 1;
      continue;
    }

    try {
      await api.request({
        method: item.method,
        url: item.endpoint,
        data: item.body,
      });
      await removeOfflineMutation(item.id);
      flushed += 1;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Network sync error';
      await recordMutationRetry(item.id, msg);
      failed += 1;
    }
  }

  const after = await listOfflineMutations();
  return { flushed, remaining: after.length, failed };
}

export function subscribeNetworkSync(onReconnect: () => void): () => void {
  let wasOffline = false;
  return NetInfo.addEventListener((state) => {
    const online = Boolean(state.isConnected && state.isInternetReachable !== false);
    if (online && wasOffline) {
      onReconnect();
    }
    wasOffline = !online;
  });
}
