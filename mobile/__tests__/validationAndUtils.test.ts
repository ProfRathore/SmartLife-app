import {
  buildTransactionsCsv,
  computeAchievements,
  computeHabitStreaks,
  computeProductivityScore,
  dollarsToCents,
  formatCurrency,
  isTaskOverdue,
  pastNDaysIso,
  todayIsoDate,
} from '../src/utils/format';
import {
  eventFormSchema,
  habitFormSchema,
  loginFormSchema,
  noteFormSchema,
  registerFormSchema,
  savingsGoalFormSchema,
  smartLinkFormSchema,
  taskFormSchema,
  transactionFormSchema,
} from '../src/validation/schemas';

describe('Mobile Formatting & Analytics Utilities', () => {
  it('converts dollar strings cleanly to integer cents', () => {
    expect(dollarsToCents('125.45')).toBe(12545);
    expect(dollarsToCents('0')).toBe(0);
    expect(dollarsToCents('-5')).toBe(0);
  });

  it('formats multi-currency integer cents consistently', () => {
    expect(formatCurrency(123450, 'USD')).toBe('$1,234.50');
    expect(formatCurrency(-995, 'EUR')).toBe('-€9.95');
    expect(formatCurrency(50000, 'INR')).toBe('₹500.00');
  });

  it('calculates habit streaks accurately across active days', () => {
    const today = todayIsoDate();
    const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
    expect(computeHabitStreaks([])).toEqual({ currentStreak: 0, bestStreak: 0 });
    expect(computeHabitStreaks([yesterday, today])).toEqual({ currentStreak: 2, bestStreak: 2 });
  });

  it('evaluates task overdue state and rolling ISO windows', () => {
    const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
    expect(isTaskOverdue(yesterday, 'pending')).toBe(true);
    expect(isTaskOverdue(yesterday, 'completed')).toBe(false);
    expect(pastNDaysIso(7)).toHaveLength(7);
  });

  it('computes productivity score, achievements, and escaped CSV', () => {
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
    const score = computeProductivityScore(tasks, [], []);
    expect(score).toBeGreaterThanOrEqual(50);

    const badges = computeAchievements(tasks, [], []);
    expect(badges[0].unlocked).toBe(true);

    const csv = buildTransactionsCsv([
      {
        id: '1',
        accountId: 'a1',
        type: 'expense',
        amountCents: 1575,
        category: 'Food "Dining"',
        description: 'Lunch',
        occurredOn: today,
        recurrence: 'none',
        createdAt: today,
      },
    ]);
    expect(csv).toContain('-15.75');
    expect(csv).toContain('"Food ""Dining"""');
  });
});

describe('Mobile Zod Validation Schemas', () => {
  it('validates login, register, task, event, note, habit, finance, and safe link forms', () => {
    expect(loginFormSchema.safeParse({ email: 'bad', password: '' }).success).toBe(false);
    expect(registerFormSchema.safeParse({ fullName: 'Alex Morgan', email: 'alex@example.com', password: 'Password!23' }).success).toBe(true);
    expect(taskFormSchema.safeParse({ title: 'Ship Android build', priority: 'high' }).success).toBe(true);
    expect(
      eventFormSchema.safeParse({
        title: 'Standup',
        startTime: '2026-12-08T09:00:00Z',
        endTime: '2026-12-08T09:30:00Z',
      }).success
    ).toBe(true);
    expect(noteFormSchema.safeParse({ title: 'Sprint Notes', content: '# Action Items' }).success).toBe(true);
    expect(habitFormSchema.safeParse({ name: 'Hydrate', targetPerWeek: 7 }).success).toBe(true);
    expect(
      transactionFormSchema.safeParse({
        accountId: 'acc_1',
        type: 'income',
        amountDollars: '2500.00',
        category: 'Salary',
        occurredOn: '2026-12-07',
      }).success
    ).toBe(true);
    expect(savingsGoalFormSchema.safeParse({ name: 'Emergency', targetDollars: '5000.00' }).success).toBe(true);
    expect(smartLinkFormSchema.safeParse({ title: 'Unsafe', url: 'javascript:alert(1)' }).success).toBe(false);
    expect(smartLinkFormSchema.safeParse({ title: 'Expo Docs', url: 'https://docs.expo.dev' }).success).toBe(true);
  });
});
