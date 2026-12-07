import { buildMonthlySummaryMarkdown } from '../src/services/reportExport';
import type { WorkspaceSnapshot } from '../src/types/models';

const sampleSnapshot: WorkspaceSnapshot = {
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
    dashboardWidgets: [],
  },
  tasks: [
    {
      id: 't1',
      title: 'Finish tests',
      description: '',
      category: 'QA',
      tags: [],
      priority: 'high',
      status: 'completed',
      startDate: null,
      dueDate: null,
      reminderAt: null,
      recurrence: 'none',
      dependsOnTaskId: null,
      attachmentUri: null,
      subtasks: [],
      createdAt: '2026-12-07T00:00:00Z',
      updatedAt: '2026-12-07T00:00:00Z',
    },
  ],
  events: [],
  notes: [],
  accounts: [],
  transactions: [
    {
      id: 'tx1',
      accountId: 'a1',
      type: 'income',
      amountCents: 300000,
      category: 'Salary',
      description: 'Payroll',
      occurredOn: '2026-12-01',
      recurrence: 'none',
      createdAt: '2026-12-01T00:00:00Z',
    },
    {
      id: 'tx2',
      accountId: 'a1',
      type: 'expense',
      amountCents: 50000,
      category: 'Rent',
      description: 'Share',
      occurredOn: '2026-12-03',
      recurrence: 'none',
      createdAt: '2026-12-03T00:00:00Z',
    },
  ],
  budgets: [],
  savingsGoals: [],
  habits: [],
  focusSessions: [
    {
      id: 'f1',
      taskId: 't1',
      label: 'Sprint',
      durationMinutes: 45,
      completedAt: '2026-12-07T10:00:00Z',
    },
  ],
  activityLogs: [],
  notifications: [],
  conversations: [],
  links: [],
  syncedAt: '2026-12-07T00:00:00Z',
};

describe('Monthly Report Export Service', () => {
  it('generates structured Markdown summary with income, expense, net cashflow, and focus totals', () => {
    const md = buildMonthlySummaryMarkdown(sampleSnapshot, '2026-12');
    expect(md).toContain('SmartLife Workspace Summary (2026-12)');
    expect(md).toContain('Focus Minutes Logged: 45 minutes');
    expect(md).toContain('Month Income: $3,000.00');
    expect(md).toContain('Month Expenses: $500.00');
    expect(md).toContain('Net Cashflow: $2,500.00');
  });
});
