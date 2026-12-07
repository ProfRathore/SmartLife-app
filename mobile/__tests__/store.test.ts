import authReducer, { clearAuthError, unlockApp } from '../src/store/authSlice';
import offlineReducer, { incrementPending, setConnectivity } from '../src/store/offlineSlice';
import workspaceReducer, {
  addLocalGoal,
  hydrateOfflineSnapshot,
  patchPreferencesLocally,
  recordFocusSessionLocally,
  setGlobalSearchQuery,
  updateGoalBalance,
} from '../src/store/workspaceSlice';
import type { WorkspaceSnapshot } from '../src/types/models';

const mockSnapshot: WorkspaceSnapshot = {
  user: {
    id: 'u1',
    email: 'alex@smartlife.app',
    fullName: 'Alex Morgan',
    roleTitle: 'Engineer',
    emailVerified: true,
    createdAt: '2026-12-01T00:00:00Z',
  },
  preferences: {
    theme: 'light',
    currency: 'USD',
    timezone: 'UTC',
    language: 'English (US)',
    notifyTasks: true,
    notifyBudgetAlerts: true,
    notifyHabitReminders: true,
    weeklyDigest: true,
    biometricLockEnabled: false,
    dashboardWidgets: ['tasks', 'habits'],
  },
  tasks: [],
  events: [],
  notes: [],
  accounts: [],
  transactions: [],
  budgets: [],
  savingsGoals: [],
  habits: [],
  focusSessions: [],
  activityLogs: [],
  notifications: [],
  conversations: [],
  links: [],
  syncedAt: '2026-12-07T00:00:00Z',
};

describe('Mobile Redux Slices', () => {
  it('handles offline connectivity and pending mutation counters', () => {
    let state = offlineReducer(undefined, setConnectivity(false));
    expect(state.isConnected).toBe(false);
    state = offlineReducer(state, incrementPending());
    expect(state.pendingCount).toBe(1);
  });

  it('hydrates workspace snapshot and updates goals, focus sessions, and preferences', () => {
    let ws = workspaceReducer(undefined, hydrateOfflineSnapshot(mockSnapshot));
    ws = workspaceReducer(ws, setGlobalSearchQuery('roadmap'));
    expect(ws.globalSearchQuery).toBe('roadmap');

    ws = workspaceReducer(
      ws,
      addLocalGoal({
        id: 'g1',
        name: 'Emergency',
        targetCents: 100000,
        currentCents: 10000,
        targetDate: null,
        category: 'Savings',
        createdAt: '2026-12-07T00:00:00Z',
      })
    );
    ws = workspaceReducer(ws, updateGoalBalance({ id: 'g1', currentCents: 25000 }));
    expect(ws.snapshot?.savingsGoals[0].currentCents).toBe(25000);

    ws = workspaceReducer(
      ws,
      recordFocusSessionLocally({
        id: 'f1',
        taskId: null,
        label: 'Deep Work',
        durationMinutes: 25,
        completedAt: '2026-12-07T10:00:00Z',
      })
    );
    expect(ws.snapshot?.focusSessions).toHaveLength(1);
    expect(ws.snapshot?.activityLogs).toHaveLength(1);

    ws = workspaceReducer(ws, patchPreferencesLocally({ theme: 'dark' }));
    expect(ws.snapshot?.preferences.theme).toBe('dark');
  });

  it('clears auth errors and unlocks locked biometric session', () => {
    const unlocked = authReducer(
      {
        status: 'locked',
        user: mockSnapshot.user,
        biometricEnabled: true,
        error: 'Old error',
        loading: false,
      },
      unlockApp()
    );
    expect(unlocked.status).toBe('authenticated');

    const cleared = authReducer(unlocked, clearAuthError());
    expect(cleared.error).toBeNull();
  });
});
