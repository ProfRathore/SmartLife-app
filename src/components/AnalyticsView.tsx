import React, { useMemo } from 'react';
import { Award, Clock, Download, History } from 'lucide-react';
import { motion } from 'motion/react';
import type {
  ActivityLogItem,
  FocusSessionRecord,
  HabitItem,
  TaskItem,
  TransactionItem,
  UserPreferences,
} from '../types/smartlife';
import { currentMonthIso, formatCurrency, pastNDaysIso } from '../utils/format';

interface AnalyticsViewProps {
  preferences: UserPreferences;
  tasks: TaskItem[];
  transactions: TransactionItem[];
  habits: HabitItem[];
  focusSessions: FocusSessionRecord[];
  activityLogs: ActivityLogItem[];
  onExportWorkspace: () => void;
}

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({
  preferences,
  tasks,
  transactions,
  habits,
  focusSessions,
  activityLogs,
  onExportWorkspace,
}) => {
  const thisMonth = currentMonthIso();
  const last7Days = pastNDaysIso(7);

  // Task breakdown by status
  const taskCounts = useMemo(() => {
    const completed = tasks.filter((t) => t.status === 'completed').length;
    const inProgress = tasks.filter((t) => t.status === 'in_progress').length;
    const pending = tasks.filter((t) => t.status === 'pending').length;
    const archived = tasks.filter((t) => t.status === 'archived').length;
    return { completed, inProgress, pending, archived };
  }, [tasks]);

  // Habit check-ins over last 7 days
  const habitSeries = useMemo(() => {
    return last7Days.map((day) => {
      const done = habits.filter((h) => h.completedDates.includes(day)).length;
      const pct = habits.length > 0 ? Math.round((done / habits.length) * 100) : 0;
      const label = new Date(`${day}T12:00:00`).toLocaleDateString('en-US', { weekday: 'short' });
      return { day, label, done, pct };
    });
  }, [habits, last7Days]);

  // Expense breakdown by category for current month
  const expenseCategories = useMemo(() => {
    const map = new Map<string, number>();
    let total = 0;
    for (const tx of transactions) {
      if (tx.type === 'expense' && tx.occurredOn.startsWith(thisMonth)) {
        map.set(tx.category, (map.get(tx.category) || 0) + tx.amountCents);
        total += tx.amountCents;
      }
    }
    return {
      total,
      rows: Array.from(map.entries())
        .sort((a, b) => b[1] - a[1])
        .map(([category, cents]) => ({
          category,
          cents,
          pct: total > 0 ? Math.round((cents / total) * 100) : 0,
        })),
    };
  }, [transactions, thisMonth]);

  const avgHabitRate =
    habitSeries.length > 0
      ? Math.round(habitSeries.reduce((acc, s) => acc + s.pct, 0) / habitSeries.length)
      : 0;

  const totalFocusMinutes = useMemo(
    () => focusSessions.reduce((acc, s) => acc + s.durationMinutes, 0),
    [focusSessions]
  );
  const bestStreak = useMemo(
    () => habits.reduce((max, h) => Math.max(max, h.bestStreak), 0),
    [habits]
  );
  const achievements = useMemo(
    () => [
      {
        id: 'tasks-done',
        title: 'Execution Sprinter',
        description: 'Complete 5+ tasks in your workspace',
        progress: Math.min(5, taskCounts.completed),
        target: 5,
      },
      {
        id: 'habit-streak',
        title: 'Consistency Streak',
        description: 'Reach a 7-day habit streak',
        progress: Math.min(7, bestStreak),
        target: 7,
      },
      {
        id: 'focus-hours',
        title: 'Deep Focus Architect',
        description: 'Log 120 minutes of focused sprints',
        progress: Math.min(120, totalFocusMinutes),
        target: 120,
      },
    ],
    [taskCounts.completed, bestStreak, totalFocusMinutes]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-100">Analytics & Reports</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Task completion trends, 7-day habit consistency, and monthly spending breakdown.
          </p>
        </div>

        <button
          type="button"
          onClick={onExportWorkspace}
          className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <Download className="w-4 h-4" />
          <span>Download JSON Report</span>
        </button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Completed Tasks', value: String(taskCounts.completed), colorVar: '--sl-chart-1' },
          { label: 'Active Workload', value: String(taskCounts.pending + taskCounts.inProgress), colorVar: '--sl-chart-2' },
          { label: '7-Day Habit Rate', value: `${avgHabitRate}%`, colorVar: '--sl-chart-3' },
          { label: 'Month Spending', value: formatCurrency(expenseCategories.total, preferences.currency), colorVar: '--sl-chart-4' },
        ].map((metric) => (
          <div key={metric.label} className="sl-surface border rounded-xl sl-card-pad">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs text-slate-500 dark:text-slate-400">{metric.label}</div>
              <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: `var(${metric.colorVar})` }} />
            </div>
            <div className="mt-2 text-2xl font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {metric.value}
            </div>
          </div>
        ))}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* 7-Day Habit Consistency SVG Bar Chart */}
        <section className="lg:col-span-6 sl-surface border rounded-xl sl-card-pad">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">7-Day Habit Consistency</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 mb-6">
            Percentage of tracked habits completed each day
          </p>

          <svg viewBox="0 0 420 190" className="w-full h-52 overflow-visible" role="img" aria-label="7-Day Habit Consistency Bar Chart">
            <defs>
              <linearGradient id="slBarGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--sl-chart-1)" />
                <stop offset="100%" stopColor="var(--sl-chart-2)" />
              </linearGradient>
            </defs>
            {[0, 50, 100].map((tick) => {
              const y = 150 - (tick / 100) * 120;
              return (
                <g key={tick}>
                  <line x1="36" y1={y} x2="405" y2={y} className="stroke-slate-200 dark:stroke-slate-800" strokeWidth="1" />
                  <text x="28" y={y + 4} textAnchor="end" className="fill-slate-400 text-[10px] font-mono">
                    {tick}%
                  </text>
                </g>
              );
            })}
            {habitSeries.map((pt, idx) => {
              const barW = 30;
              const x = 52 + idx * 51;
              const barH = Math.max(4, (pt.pct / 100) * 120);
              const y = 150 - barH;
              return (
                <g key={pt.day}>
                  <motion.rect
                    x={x}
                    width={barW}
                    rx="6"
                    initial={{ y: 150, height: 0 }}
                    animate={{ y, height: barH }}
                    transition={{ duration: 0.45, delay: idx * 0.05, ease: [0.16, 1, 0.3, 1] }}
                    fill="url(#slBarGrad)"
                  />
                  <text x={x + barW / 2} y={y - 6} textAnchor="middle" className="fill-slate-600 dark:fill-slate-300 text-[10px] font-mono">
                    {pt.pct}%
                  </text>
                  <text x={x + barW / 2} y="170" textAnchor="middle" className="fill-slate-500 dark:fill-slate-400 text-[11px]">
                    {pt.label}
                  </text>
                </g>
              );
            })}
          </svg>
        </section>

        {/* Spending Breakdown */}
        <section className="lg:col-span-6 sl-surface border rounded-xl sl-card-pad">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">Monthly Spending Breakdown</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 mb-6">
            Expenses grouped by category for {thisMonth}
          </p>

          {expenseCategories.rows.length === 0 ? (
            <div className="py-16 text-center text-sm text-slate-500">No expenses logged this month.</div>
          ) : (
            <div className="space-y-4">
              {expenseCategories.rows.map((row, idx) => (
                <div key={row.category}>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="font-medium text-slate-800 dark:text-slate-200">{row.category}</span>
                    <span className="font-mono tabular-nums text-slate-600 dark:text-slate-300">
                      {formatCurrency(row.cents, preferences.currency)} ({row.pct}%)
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${row.pct}%` }}
                      transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
                      className="h-full rounded-full"
                      style={{ backgroundColor: `var(--sl-chart-${(idx % 4) + 1})` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Focus Sprints, Achievements & Activity History */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-6 sl-surface border rounded-xl sl-card-pad">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Award className="w-4 h-4" style={{ color: 'var(--sl-chart-3)' }} />
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">Achievements & Focus</h2>
            </div>
            <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400 inline-flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" /> {totalFocusMinutes}m logged
            </span>
          </div>
          <div className="space-y-4">
            {achievements.map((badge, idx) => {
              const pct = Math.round((badge.progress / badge.target) * 100);
              const unlocked = badge.progress >= badge.target;
              return (
                <div key={badge.id}>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-medium text-slate-800 dark:text-slate-200">
                      {badge.title} {unlocked ? '· Unlocked' : ''}
                    </span>
                    <span className="font-mono tabular-nums text-slate-500">
                      {badge.progress}/{badge.target}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mb-1.5">{badge.description}</p>
                  <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      style={{
                        width: `${pct}%`,
                        backgroundColor: unlocked ? 'var(--sl-chart-4)' : `var(--sl-chart-${(idx % 3) + 1})`,
                      }}
                      className="h-full rounded-full transition-all"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="lg:col-span-6 sl-surface border rounded-xl sl-card-pad">
          <div className="flex items-center gap-2 mb-4">
            <History className="w-4 h-4 sl-accent-text" />
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">Recent Activity History</h2>
          </div>
          {activityLogs.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500">No logged activity yet.</div>
          ) : (
            <div className="space-y-3 max-h-64 overflow-y-auto pr-1">
              {activityLogs.slice(0, 10).map((entry) => (
                <div
                  key={entry.id}
                  className="flex items-start justify-between gap-3 py-2 border-b border-slate-100 dark:border-slate-800 last:border-b-0"
                >
                  <div className="text-xs text-slate-800 dark:text-slate-200">{entry.summary}</div>
                  <div className="text-[11px] font-mono tabular-nums text-slate-400 shrink-0">
                    {entry.createdAt.slice(0, 10)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
