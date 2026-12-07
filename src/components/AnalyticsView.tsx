import React, { useMemo } from 'react';
import { Download } from 'lucide-react';
import { motion } from 'motion/react';
import type { HabitItem, TaskItem, TransactionItem, UserPreferences } from '../types/smartlife';
import { currentMonthIso, formatCurrency, pastNDaysIso } from '../utils/format';

interface AnalyticsViewProps {
  preferences: UserPreferences;
  tasks: TaskItem[];
  transactions: TransactionItem[];
  habits: HabitItem[];
  onExportWorkspace: () => void;
}

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({
  preferences,
  tasks,
  transactions,
  habits,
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
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="text-xs text-slate-500">Completed Tasks</div>
          <div className="mt-2 text-2xl font-semibold font-mono tabular-nums">{taskCounts.completed}</div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="text-xs text-slate-500">Active Workload</div>
          <div className="mt-2 text-2xl font-semibold font-mono tabular-nums">
            {taskCounts.pending + taskCounts.inProgress}
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="text-xs text-slate-500">7-Day Habit Rate</div>
          <div className="mt-2 text-2xl font-semibold font-mono tabular-nums">{avgHabitRate}%</div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="text-xs text-slate-500">Month Spending</div>
          <div className="mt-2 text-2xl font-semibold font-mono tabular-nums">
            {formatCurrency(expenseCategories.total, preferences.currency)}
          </div>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* 7-Day Habit Consistency SVG Bar Chart */}
        <section className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">7-Day Habit Consistency</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 mb-6">
            Percentage of tracked habits completed each day
          </p>

          <svg viewBox="0 0 420 190" className="w-full h-52 overflow-visible" role="img" aria-label="7-Day Habit Consistency Bar Chart">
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
                    className="fill-blue-600 dark:fill-blue-500"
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
        <section className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">Monthly Spending Breakdown</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 mb-6">
            Expenses grouped by category for {thisMonth}
          </p>

          {expenseCategories.rows.length === 0 ? (
            <div className="py-16 text-center text-sm text-slate-500">No expenses logged this month.</div>
          ) : (
            <div className="space-y-4">
              {expenseCategories.rows.map((row) => (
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
                      className="h-full bg-slate-800 dark:bg-blue-500 rounded-full"
                    />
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
