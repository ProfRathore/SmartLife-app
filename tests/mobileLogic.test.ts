import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildTransactionsCsv,
  computeAchievements,
  computeHabitStreaks,
  computeProductivityScore,
  dollarsToCents,
  formatCurrency,
  isTaskOverdue,
  todayIsoDate,
} from '../mobile/src/utils/format.ts';
import {
  loginFormSchema,
  registerFormSchema,
  savingsGoalFormSchema,
  smartLinkFormSchema,
  taskFormSchema,
  transactionFormSchema,
} from '../mobile/src/validation/schemas.ts';
import { filterWorkspaceSnapshot } from '../mobile/src/hooks/useSmartLifeHooks.ts';
import { parseSmartLifeDeepLink } from '../mobile/src/services/deepLinkHandler.ts';
import { buildMonthlySummaryMarkdown } from '../mobile/src/services/reportExport.ts';

test('mobile format helpers compute cents, currency, streaks, and CSV accurately', () => {
  assert.equal(dollarsToCents('49.99'), 4999);
  assert.equal(dollarsToCents('-10'), 0);
  assert.equal(formatCurrency(4999, 'USD'), '$49.99');

  const today = todayIsoDate();
  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  assert.deepEqual(computeHabitStreaks([yesterday, today]), { currentStreak: 2, bestStreak: 2 });
  assert.equal(isTaskOverdue(yesterday, 'pending'), true);
  assert.equal(isTaskOverdue(yesterday, 'completed'), false);

  const csv = buildTransactionsCsv([
    {
      id: 'tx1',
      accountId: 'acc1',
      type: 'expense',
      amountCents: 1250,
      category: 'Coffee & "Snacks"',
      description: 'Espresso',
      occurredOn: today,
      recurrence: 'none',
      createdAt: today,
    },
  ]);
  assert.ok(csv.includes('-12.50'));
  assert.ok(csv.includes('"Coffee & ""Snacks"""'));
});

test('mobile productivity score and achievement badges track milestones', () => {
  const today = todayIsoDate();
  const tasks = Array.from({ length: 10 }, (_, idx) => ({
    id: `t${idx}`,
    title: `Task ${idx}`,
    description: '',
    category: 'Work',
    tags: [],
    priority: 'medium' as const,
    status: 'completed' as const,
    startDate: null,
    dueDate: null,
    reminderAt: null,
    recurrence: 'none' as const,
    dependsOnTaskId: null,
    attachmentUri: null,
    subtasks: [],
    createdAt: today,
    updatedAt: today,
  }));
  const habits = [
    {
      id: 'h1',
      name: 'Read',
      category: 'Learning',
      targetPerWeek: 7,
      reminderTime: null,
      createdAt: today,
      completedDates: [today],
      currentStreak: 7,
      bestStreak: 7,
    },
  ];
  const focus = [
    { id: 'f1', taskId: null, label: 'Sprint', durationMinutes: 120, completedAt: `${today}T10:00:00Z` },
  ];

  const score = computeProductivityScore(tasks, habits, focus);
  assert.ok(score >= 85 && score <= 100);

  const badges = computeAchievements(tasks, habits, focus);
  assert.equal(badges.every((b) => b.unlocked), true);
});

test('mobile Zod form schemas reject invalid payloads and unsafe SmartLink URLs', () => {
  assert.equal(loginFormSchema.safeParse({ email: 'bad-email', password: '' }).success, false);
  assert.equal(registerFormSchema.safeParse({ fullName: 'A', email: 'a@b.com', password: 'short' }).success, false);
  assert.equal(taskFormSchema.safeParse({ title: '' }).success, false);
  assert.equal(
    transactionFormSchema.safeParse({
      accountId: 'acc_1',
      type: 'expense',
      amountDollars: '25.50',
      category: 'Food',
      occurredOn: '2026-12-07',
    }).success,
    true
  );
  assert.equal(
    savingsGoalFormSchema.safeParse({ name: 'Laptop', targetDollars: '1500.00', category: 'Tech' }).success,
    true
  );
  assert.equal(
    smartLinkFormSchema.safeParse({ title: 'XSS', url: 'javascript:alert(1)' }).success,
    false
  );
  assert.equal(
    smartLinkFormSchema.safeParse({ title: 'Safe Docs', url: 'https://developer.android.com' }).success,
    true
  );
});

test('mobile deep-link router, global search filter, and monthly summary report work accurately', () => {
  assert.deepEqual(parseSmartLifeDeepLink('smartlife://tasks/task_42'), {
    screen: 'TaskDetail',
    params: { taskId: 'task_42' },
  });
  assert.deepEqual(parseSmartLifeDeepLink('https://smartlife.app/finance/reports'), {
    screen: 'BudgetReports',
  });
  assert.equal(parseSmartLifeDeepLink('https://phishing.test/tasks/1'), null);
  assert.equal(parseSmartLifeDeepLink('smartlife://notes/../../etc/passwd'), null);

  const today = todayIsoDate();
  const month = today.slice(0, 7);
  const snapshot = {
    user: {
      id: 'u1',
      email: 'sam@smartlife.app',
      fullName: 'Sam Rivera',
      roleTitle: 'Product Lead',
      emailVerified: true,
      createdAt: today,
    },
    preferences: {
      theme: 'light' as const,
      currency: 'USD' as const,
      timezone: 'UTC',
      language: 'English (US)',
      notifyTasks: true,
      notifyBudgetAlerts: true,
      notifyHabitReminders: true,
      weeklyDigest: true,
      biometricLockEnabled: false,
      dashboardWidgets: ['tasks'],
    },
    tasks: [
      {
        id: 't1',
        title: 'Prepare Android APK build',
        description: '',
        category: 'Release',
        tags: ['eas'],
        priority: 'high' as const,
        status: 'completed' as const,
        startDate: null,
        dueDate: today,
        reminderAt: null,
        recurrence: 'none' as const,
        dependsOnTaskId: null,
        attachmentUri: null,
        subtasks: [],
        createdAt: today,
        updatedAt: today,
      },
    ],
    events: [],
    notes: [],
    accounts: [],
    transactions: [
      {
        id: 'tx1',
        accountId: 'a1',
        type: 'income' as const,
        amountCents: 300000,
        category: 'Salary',
        description: 'Monthly payroll',
        occurredOn: today,
        recurrence: 'monthly' as const,
        createdAt: today,
      },
      {
        id: 'tx2',
        accountId: 'a1',
        type: 'expense' as const,
        amountCents: 50000,
        category: 'Rent',
        description: 'Apartment',
        occurredOn: today,
        recurrence: 'monthly' as const,
        createdAt: today,
      },
    ],
    budgets: [],
    savingsGoals: [
      {
        id: 'g1',
        name: 'Emergency Reserve',
        targetCents: 500000,
        currentCents: 100000,
        targetDate: null,
        category: 'Safety',
        createdAt: today,
      },
    ],
    habits: [],
    focusSessions: [
      {
        id: 'f1',
        taskId: 't1',
        label: 'Android Release Prep',
        durationMinutes: 40,
        completedAt: `${today}T12:00:00Z`,
      },
    ],
    activityLogs: [],
    notifications: [],
    conversations: [],
    links: [],
    syncedAt: today,
  };

  const hits = filterWorkspaceSnapshot(snapshot, 'android');
  assert.equal(hits.length, 2);
  assert.deepEqual(
    hits.map((h) => h.kind),
    ['task', 'focus']
  );

  const md = buildMonthlySummaryMarkdown(snapshot, month);
  assert.ok(md.includes(`# SmartLife Workspace Summary (${month})`));
  assert.ok(md.includes('Sam Rivera'));
  assert.ok(md.includes('$3,000.00'));
  assert.ok(md.includes('$2,500.00'));
});
