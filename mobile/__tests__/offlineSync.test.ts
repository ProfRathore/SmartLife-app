import NetInfo from '@react-native-community/netinfo';
import { api } from '../src/services/apiClient';
import { flushOfflineOutbox } from '../src/services/syncEngine';
import * as sqlite from '../src/db/sqlite';

jest.mock('@react-native-community/netinfo', () => ({
  fetch: jest.fn(),
  addEventListener: jest.fn(() => jest.fn()),
}));

jest.mock('../src/db/sqlite', () => ({
  listOfflineMutations: jest.fn(),
  removeOfflineMutation: jest.fn(),
  recordMutationRetry: jest.fn(),
}));

jest.mock('../src/services/apiClient', () => ({
  api: {
    request: jest.fn(),
  },
}));

describe('Offline Sync Engine', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('skips flush when device is offline and reports queued items', async () => {
    (NetInfo.fetch as jest.Mock).mockResolvedValue({ isConnected: false });
    (sqlite.listOfflineMutations as jest.Mock).mockResolvedValue([
      { id: 'm1', method: 'POST', endpoint: '/tasks/', entityType: 'task', retries: 0, queuedAt: '2026-12-07T00:00:00Z' },
    ]);

    const res = await flushOfflineOutbox();
    expect(res).toEqual({ flushed: 0, remaining: 1, failed: 0 });
    expect(api.request).not.toHaveBeenCalled();
  });

  it('replays queued mutations online and records retry on failure', async () => {
    (NetInfo.fetch as jest.Mock).mockResolvedValue({ isConnected: true });
    (sqlite.listOfflineMutations as jest.Mock)
      .mockResolvedValueOnce([
        { id: 'm1', method: 'POST', endpoint: '/tasks/', body: { title: 'Task 1' }, entityType: 'task', retries: 0, queuedAt: '2026-12-07T00:00:00Z' },
        { id: 'm2', method: 'PATCH', endpoint: '/notes/1/', body: { title: 'Note 1' }, entityType: 'note', retries: 1, queuedAt: '2026-12-07T00:01:00Z' },
      ])
      .mockResolvedValueOnce([
        { id: 'm2', method: 'PATCH', endpoint: '/notes/1/', entityType: 'note', retries: 2, queuedAt: '2026-12-07T00:01:00Z' },
      ]);

    (api.request as jest.Mock)
      .mockResolvedValueOnce({ status: 201 })
      .mockRejectedValueOnce(new Error('503 Service Unavailable'));

    const res = await flushOfflineOutbox();
    expect(sqlite.removeOfflineMutation).toHaveBeenCalledWith('m1');
    expect(sqlite.recordMutationRetry).toHaveBeenCalledWith('m2', '503 Service Unavailable');
    expect(res).toEqual({ flushed: 1, remaining: 1, failed: 1 });
  });
});
