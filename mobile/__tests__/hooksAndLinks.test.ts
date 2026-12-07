import { filterWorkspaceSnapshot } from '../src/hooks/useSmartLifeHooks';
import { parseSmartLifeDeepLink } from '../src/services/deepLinkHandler';
import type { WorkspaceSnapshot } from '../src/types/models';

const sampleSnapshot: WorkspaceSnapshot = {
  user: {
    id: 'u1',
    email: 'jordan@smartlife.app',
    fullName: 'Jordan Lee',
    roleTitle: 'Mobile Architect',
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
  tasks: [
    {
      id: 'task_1',
      title: 'Audit Android Permissions',
      description: '',
      category: 'Engineering',
      tags: ['android', 'security'],
      priority: 'high',
      status: 'in_progress',
      startDate: null,
      dueDate: '2026-12-09',
      reminderAt: null,
      recurrence: 'none',
      dependsOnTaskId: null,
      attachmentUri: null,
      subtasks: [],
      createdAt: '2026-12-07T00:00:00Z',
      updatedAt: '2026-12-07T00:00:00Z',
    },
  ],
  events: [
    {
      id: 'evt_1',
      title: 'Android Release Review',
      description: '',
      category: 'Meeting',
      location: 'Room B',
      startTime: '2026-12-08T10:00:00Z',
      endTime: '2026-12-08T11:00:00Z',
      allDay: false,
      recurrence: 'none',
      reminderMinutes: 15,
      color: '#4F46E5',
    },
  ],
  notes: [
    {
      id: 'note_1',
      title: 'Android Build Notes',
      content: 'Use eas build --platform android for release bundles.',
      folder: 'Engineering',
      tags: ['expo', 'android'],
      pinned: true,
      favorite: true,
      attachmentUri: null,
      updatedAt: '2026-12-07T00:00:00Z',
      createdAt: '2026-12-07T00:00:00Z',
    },
  ],
  accounts: [],
  transactions: [
    {
      id: 'tx_1',
      accountId: 'acc_1',
      type: 'expense',
      amountCents: 2400,
      category: 'Cloud Hosting',
      description: 'Staging Android CI runner',
      occurredOn: '2026-12-07',
      recurrence: 'monthly',
      createdAt: '2026-12-07T00:00:00Z',
    },
  ],
  budgets: [],
  savingsGoals: [
    {
      id: 'goal_1',
      name: 'Android Test Device',
      targetCents: 90000,
      currentCents: 45000,
      targetDate: '2027-01-15',
      category: 'Hardware',
      createdAt: '2026-12-01T00:00:00Z',
    },
  ],
  habits: [
    {
      id: 'hab_1',
      name: 'Android Architecture Reading',
      category: 'Learning',
      targetPerWeek: 5,
      reminderTime: '20:00',
      createdAt: '2026-12-01T00:00:00Z',
      completedDates: ['2026-12-07'],
      currentStreak: 3,
      bestStreak: 5,
    },
  ],
  focusSessions: [
    {
      id: 'foc_1',
      taskId: 'task_1',
      label: 'Android Offline Queue Sprint',
      durationMinutes: 50,
      completedAt: '2026-12-07T09:00:00Z',
    },
  ],
  activityLogs: [],
  notifications: [],
  conversations: [],
  links: [
    {
      id: 'lnk_1',
      title: 'Android Developers Docs',
      url: 'https://developer.android.com',
      category: 'Reference',
      pinned: true,
      clicks: 4,
      createdAt: '2026-12-01T00:00:00Z',
    },
  ],
  syncedAt: '2026-12-07T00:00:00Z',
};

describe('Workspace Search & Android Deep Links', () => {
  it('searches across all eight workspace domains and respects empty/limit guards', () => {
    expect(filterWorkspaceSnapshot(sampleSnapshot, '   ')).toEqual([]);
    expect(filterWorkspaceSnapshot(null, 'android')).toEqual([]);

    const hits = filterWorkspaceSnapshot(sampleSnapshot, 'android');
    const kinds = new Set(hits.map((h) => h.kind));
    expect(kinds.has('task')).toBe(true);
    expect(kinds.has('event')).toBe(true);
    expect(kinds.has('note')).toBe(true);
    expect(kinds.has('transaction')).toBe(true);
    expect(kinds.has('goal')).toBe(true);
    expect(kinds.has('habit')).toBe(true);
    expect(kinds.has('focus')).toBe(true);
    expect(kinds.has('link')).toBe(true);

    expect(filterWorkspaceSnapshot(sampleSnapshot, 'android', 3)).toHaveLength(3);
  });

  it('parses valid smartlife:// and https://smartlife.app links while rejecting untrusted URLs', () => {
    expect(parseSmartLifeDeepLink('smartlife://tasks/task_123')).toEqual({
      screen: 'TaskDetail',
      params: { taskId: 'task_123' },
    });
    expect(parseSmartLifeDeepLink('https://smartlife.app/notes/note_abc-9')).toEqual({
      screen: 'NoteEditor',
      params: { noteId: 'note_abc-9' },
    });
    expect(parseSmartLifeDeepLink('smartlife://finance/reports')).toEqual({
      screen: 'BudgetReports',
    });
    expect(parseSmartLifeDeepLink('smartlife://settings/security')).toEqual({
      screen: 'SecurityPrivacy',
    });
    expect(parseSmartLifeDeepLink('smartlife://planner')).toEqual({
      screen: 'Planner',
    });
    expect(parseSmartLifeDeepLink('https://evil.example.com/tasks/1')).toBeNull();
    expect(parseSmartLifeDeepLink('javascript:alert(1)')).toBeNull();
    expect(parseSmartLifeDeepLink('smartlife://tasks/../secret')).toBeNull();
  });
});
