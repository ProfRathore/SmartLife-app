import type { AchievementBadge, CurrencyCode, FocusSession, HabitItem, TaskItem, TransactionItem } from '../types/models';

const CURRENCY_SYMBOLS: Record<CurrencyCode, string> = {
  USD: '$',
  EUR: '€',
  GBP: '£',
  INR: '₹',
  CAD: 'CA$',
};

export function formatCurrency(cents: number, currency: CurrencyCode = 'USD'): string {
  const negative = cents < 0;
  const abs = Math.abs(cents) / 100;
  const formatted = abs.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${negative ? '-' : ''}${CURRENCY_SYMBOLS[currency] || '$'}${formatted}`;
}

export function dollarsToCents(raw: string): number {
  const parsed = Number.parseFloat(raw);
  if (!Number.isFinite(parsed) || parsed < 0) return 0;
  return Math.round(parsed * 100);
}

export function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

export function currentMonthIso(): string {
  return new Date().toISOString().slice(0, 7);
}

export function isTaskOverdue(dueDate: string | null, status: string): boolean {
  if (!dueDate || status === 'completed' || status === 'archived') return false;
  return dueDate < todayIsoDate();
}

export function pastNDaysIso(days: number): string[] {
  const result: string[] = [];
  const base = new Date();
  for (let i = days - 1; i >= 0; i -= 1) {
    const d = new Date(base);
    d.setDate(base.getDate() - i);
    result.push(d.toISOString().slice(0, 10));
  }
  return result;
}

export function computeHabitStreaks(dates: string[]): { currentStreak: number; bestStreak: number } {
  if (dates.length === 0) return { currentStreak: 0, bestStreak: 0 };
  const sorted = Array.from(new Set(dates)).sort();
  const dateSet = new Set(sorted);

  let best = 0;
  let run = 0;
  let prevMs: number | null = null;
  for (const dStr of sorted) {
    const ms = new Date(`${dStr}T00:00:00Z`).getTime();
    run = prevMs !== null && ms - prevMs === 86400000 ? run + 1 : 1;
    if (run > best) best = run;
    prevMs = ms;
  }

  const today = todayIsoDate();
  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  let cursorMs: number | null = dateSet.has(today)
    ? new Date(`${today}T00:00:00Z`).getTime()
    : dateSet.has(yesterday)
      ? new Date(`${yesterday}T00:00:00Z`).getTime()
      : null;

  let current = 0;
  while (cursorMs !== null) {
    const iso = new Date(cursorMs).toISOString().slice(0, 10);
    if (!dateSet.has(iso)) break;
    current += 1;
    cursorMs -= 86400000;
  }

  return { currentStreak: current, bestStreak: best };
}

export function computeProductivityScore(
  tasks: TaskItem[],
  habits: HabitItem[],
  focusSessions: FocusSession[]
): number {
  const completedCount = tasks.filter((t) => t.status === 'completed').length;
  const activeCount = tasks.filter((t) => t.status === 'pending' || t.status === 'in_progress').length;
  const taskRatio = completedCount + activeCount > 0 ? completedCount / (completedCount + activeCount) : 0.5;

  const today = todayIsoDate();
  const habitToday = habits.length > 0 ? habits.filter((h) => h.completedDates.includes(today)).length / habits.length : 0.5;

  const focusBonus = Math.min(1, focusSessions.filter((s) => s.completedAt.startsWith(today)).length / 3);
  return Math.min(100, Math.round(taskRatio * 50 + habitToday * 35 + focusBonus * 15));
}

export function computeAchievements(
  tasks: TaskItem[],
  habits: HabitItem[],
  focusSessions: FocusSession[]
): AchievementBadge[] {
  const completedTasks = tasks.filter((t) => t.status === 'completed').length;
  const bestStreak = habits.reduce((max, h) => Math.max(max, h.bestStreak), 0);
  const totalFocusMinutes = focusSessions.reduce((sum, s) => sum + s.durationMinutes, 0);

  return [
    {
      id: 'ach_tasks_10',
      code: 'FINISHER_10',
      title: 'Execution Sprinter',
      description: 'Complete 10 tasks across your workspace',
      unlocked: completedTasks >= 10,
      progress: Math.min(10, completedTasks),
      target: 10,
    },
    {
      id: 'ach_streak_7',
      code: 'STREAK_7',
      title: '7-Day Consistency',
      description: 'Maintain a 7-day habit streak',
      unlocked: bestStreak >= 7,
      progress: Math.min(7, bestStreak),
      target: 7,
    },
    {
      id: 'ach_focus_120',
      code: 'DEEP_WORK_120',
      title: 'Deep Focus Architect',
      description: 'Log 120 minutes in Pomodoro focus sessions',
      unlocked: totalFocusMinutes >= 120,
      progress: Math.min(120, totalFocusMinutes),
      target: 120,
    },
  ];
}

export function buildTransactionsCsv(transactions: TransactionItem[]): string {
  const escapeCsv = (val: string) => `"${val.replace(/"/g, '""')}"`;
  const rows = [
    ['Date', 'Type', 'Category', 'Amount', 'Description'].join(','),
    ...transactions.map((tx) =>
      [
        tx.occurredOn,
        tx.type,
        escapeCsv(tx.category),
        ((tx.type === 'expense' ? -tx.amountCents : tx.amountCents) / 100).toFixed(2),
        escapeCsv(tx.description),
      ].join(',')
    ),
  ];
  return rows.join('\n');
}
