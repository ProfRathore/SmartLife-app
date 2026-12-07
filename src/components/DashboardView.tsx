import React from 'react';
import { ArrowUpRight, Bookmark, Calendar, Check, CheckSquare, Flame, Globe, Plus, Sparkles, Wallet } from 'lucide-react';
import { motion } from 'motion/react';
import { DashboardBlooperStrip } from './BlooperReel';
import { FocusTimerCard } from './FocusTimerCard';
import type {
  CalendarEvent,
  HabitItem,
  SmartLink,
  TaskItem,
  TransactionItem,
  BudgetItem,
  UserPreferences,
  UserProfile,
} from '../types/smartlife';
import { currentMonthIso, formatCurrency, formatDateShort, formatTimeShort, isOverdue, todayIsoDate } from '../utils/format';

interface DashboardViewProps {
  user: UserProfile;
  preferences: UserPreferences;
  tasks: TaskItem[];
  events: CalendarEvent[];
  transactions: TransactionItem[];
  budgets: BudgetItem[];
  habits: HabitItem[];
  links: SmartLink[];
  onNavigate: (tab: string) => void;
  onToggleTaskStatus: (task: TaskItem) => void;
  onToggleHabitToday: (habitId: string) => void;
  onAskAiDailyPlan: () => void;
  onOpenBloopers: () => void;
  onOpenLink: (linkId: string) => void;
  onFocusComplete: (label: string, durationMinutes: number, taskId: string | null) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  user,
  preferences,
  tasks,
  events,
  transactions,
  budgets,
  habits,
  links,
  onNavigate,
  onToggleTaskStatus,
  onToggleHabitToday,
  onAskAiDailyPlan,
  onOpenBloopers,
  onOpenLink,
  onFocusComplete,
}) => {
  const today = todayIsoDate();
  const thisMonth = currentMonthIso();

  const activeTasks = tasks.filter((t) => t.status === 'pending' || t.status === 'in_progress');
  const completedTasks = tasks.filter((t) => t.status === 'completed');
  const overdueCount = activeTasks.filter((t) => isOverdue(t.dueDate, t.status)).length;

  const upcomingEvents = events
    .filter((e) => e.endTime >= new Date().toISOString())
    .slice(0, 4);

  const monthExpensesCents = transactions
    .filter((tx) => tx.type === 'expense' && tx.occurredOn.startsWith(thisMonth))
    .reduce((acc, tx) => acc + tx.amountCents, 0);

  const monthBudgetTotalCents = budgets
    .filter((b) => b.month === thisMonth)
    .reduce((acc, b) => acc + b.limitCents, 0);

  const habitsCompletedToday = habits.filter((h) => h.completedDates.includes(today)).length;
  const topStreak = habits.reduce((max, h) => Math.max(max, h.currentStreak), 0);

  const totalTasksPool = activeTasks.length + completedTasks.length;
  const completionPct = totalTasksPool > 0 ? Math.round((completedTasks.length / totalTasksPool) * 100) : 0;

  return (
    <div className="space-y-8">
      {/* Hero Summary Row */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}
          </p>
          <h1 className="text-2xl md:text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-100 mt-1 text-balance">
            Good day, {user.fullName.split(' ')[0]}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            {activeTasks.length} active tasks · {overdueCount > 0 ? `${overdueCount} overdue` : 'No overdue tasks'} · {habitsCompletedToday}/{habits.length} habits checked in today
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onAskAiDailyPlan}
            className="px-4 py-2 rounded-lg sl-btn-primary text-sm font-medium flex items-center gap-2 whitespace-nowrap shrink-0"
          >
            <Sparkles className="w-4 h-4" />
            <span>Generate Daily Plan</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('tasks')}
            className="px-4 py-2 rounded-lg border sl-surface hover:bg-slate-50 dark:hover:bg-slate-800 text-sm font-medium text-slate-800 dark:text-slate-200 transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>New Task</span>
          </button>
        </div>
      </div>

      {/* 4-Column Chromatic KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, delay: 0.02 }}
          whileHover={{ y: -2 }}
          className="sl-surface border rounded-xl sl-card-pad transition-shadow hover:shadow-md hover:shadow-slate-900/5"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Task Completion</span>
            <span
              className="w-7 h-7 rounded-lg flex items-center justify-center"
              style={{ backgroundColor: 'color-mix(in srgb, var(--sl-chart-1) 14%, transparent)', color: 'var(--sl-chart-1)' }}
            >
              <CheckSquare className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-3 flex items-baseline justify-between">
            <span className="text-2xl font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {completionPct}%
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {completedTasks.length} of {totalTasksPool} done
            </span>
          </div>
          <div className="mt-3 h-1.5 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${completionPct}%` }}
              transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
              className="h-full rounded-full"
              style={{ backgroundColor: 'var(--sl-chart-1)' }}
            />
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, delay: 0.06 }}
          whileHover={{ y: -2 }}
          className="sl-surface border rounded-xl sl-card-pad transition-shadow hover:shadow-md hover:shadow-slate-900/5"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Upcoming Events</span>
            <span
              className="w-7 h-7 rounded-lg flex items-center justify-center"
              style={{ backgroundColor: 'color-mix(in srgb, var(--sl-chart-2) 14%, transparent)', color: 'var(--sl-chart-2)' }}
            >
              <Calendar className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-3 flex items-baseline justify-between">
            <span className="text-2xl font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {upcomingEvents.length}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {upcomingEvents[0] ? `Next ${formatTimeShort(upcomingEvents[0].startTime)}` : 'Clear schedule'}
            </span>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('calendar')}
            className="mt-3 text-xs font-medium sl-accent-text hover:underline inline-flex items-center gap-1"
          >
            <span>Open calendar</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, delay: 0.1 }}
          whileHover={{ y: -2 }}
          className="sl-surface border rounded-xl sl-card-pad transition-shadow hover:shadow-md hover:shadow-slate-900/5"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Monthly Spend</span>
            <span
              className="w-7 h-7 rounded-lg flex items-center justify-center"
              style={{ backgroundColor: 'color-mix(in srgb, var(--sl-chart-3) 14%, transparent)', color: 'var(--sl-chart-3)' }}
            >
              <Wallet className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-3 flex items-baseline justify-between">
            <span className="text-2xl font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {formatCurrency(monthExpensesCents, preferences.currency)}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
              {monthBudgetTotalCents > 0 ? `of ${formatCurrency(monthBudgetTotalCents, preferences.currency)}` : 'No cap'}
            </span>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('finance')}
            className="mt-3 text-xs font-medium sl-accent-text hover:underline inline-flex items-center gap-1"
          >
            <span>Inspect ledger</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, delay: 0.14 }}
          whileHover={{ y: -2 }}
          className="sl-surface border rounded-xl sl-card-pad transition-shadow hover:shadow-md hover:shadow-slate-900/5"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Habit Streaks</span>
            <span
              className="w-7 h-7 rounded-lg flex items-center justify-center"
              style={{ backgroundColor: 'color-mix(in srgb, var(--sl-chart-4) 14%, transparent)', color: 'var(--sl-chart-4)' }}
            >
              <Flame className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-3 flex items-baseline justify-between">
            <span className="text-2xl font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {topStreak}d
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {habitsCompletedToday}/{habits.length} done today
            </span>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('habits')}
            className="mt-3 text-xs font-medium sl-accent-text hover:underline inline-flex items-center gap-1"
          >
            <span>Check in habits</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </motion.div>
      </div>

      {/* Interactive Daily Blooper Strip */}
      <DashboardBlooperStrip
        tasks={tasks}
        habits={habits}
        transactions={transactions}
        onOpenReel={onOpenBloopers}
      />

      {/* Attractive Quick Links & Pinned Bookmarks Strip */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
            <Bookmark className="w-4 h-4 sl-accent-text" />
            <span>Quick Links & Pinned Resources</span>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('links')}
            className="text-xs font-medium sl-accent-text hover:underline inline-flex items-center gap-1"
          >
            <span>All links ({links.length})</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {links.slice(0, 4).map((link, idx) => {
            let host = link.url;
            let safeHref = '#';
            try {
              const u = new URL(link.url);
              if (u.protocol === 'http:' || u.protocol === 'https:') {
                safeHref = link.url;
                host = u.hostname.replace(/^www\./, '');
              }
            } catch {
              // fallback
            }
            return (
              <motion.a
                key={link.id}
                href={safeHref}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => onOpenLink(link.id)}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.22, delay: idx * 0.04 }}
                whileHover={{ y: -2 }}
                className="group sl-surface border hover:border-[var(--sl-accent-border)] rounded-xl p-4 flex items-center justify-between gap-3 transition-all hover:shadow-md hover:shadow-slate-900/5"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0 transition-colors"
                    style={{
                      backgroundColor: `color-mix(in srgb, var(--sl-chart-${(idx % 4) + 1}) 14%, transparent)`,
                      color: `var(--sl-chart-${(idx % 4) + 1})`,
                    }}
                  >
                    <Globe className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate group-hover:text-[var(--sl-accent-text)] transition-colors">
                      {link.title}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono truncate">
                      {host} · {link.clicks} opens
                    </div>
                  </div>
                </div>
                <ArrowUpRight className="w-4 h-4 text-slate-400 group-hover:text-[var(--sl-accent-text)] shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </motion.a>
            );
          })}
        </div>
      </section>

      {/* Main Content Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Priority Tasks */}
        <section className="lg:col-span-7 sl-surface border rounded-xl sl-card-pad">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">Priority Tasks</h2>
            <button
              type="button"
              onClick={() => onNavigate('tasks')}
              className="text-xs font-medium sl-accent-text hover:underline"
            >
              View all ({activeTasks.length})
            </button>
          </div>

          {activeTasks.length === 0 ? (
            <div className="py-10 text-center">
              <p className="text-sm text-slate-500 dark:text-slate-400">All tasks are completed or archived.</p>
              <button
                type="button"
                onClick={() => onNavigate('tasks')}
                className="mt-3 px-4 py-2 rounded-lg sl-btn-primary text-xs font-medium"
              >
                Create Task
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {activeTasks.slice(0, 5).map((task) => {
                const overdue = isOverdue(task.dueDate, task.status);
                return (
                  <div key={task.id} className="py-3.5 flex items-start gap-3">
                    <button
                      type="button"
                      onClick={() => onToggleTaskStatus(task)}
                      aria-label={`Mark ${task.title} as completed`}
                      className="mt-0.5 w-5 h-5 rounded border border-slate-300 dark:border-slate-600 hover:border-blue-600 flex items-center justify-center shrink-0 transition-colors"
                    >
                      {task.status === 'completed' && <Check className="w-3.5 h-3.5 text-blue-600" />}
                    </button>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">{task.title}</p>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <span>{task.category}</span>
                        <span aria-hidden="true">·</span>
                        <span className={task.priority === 'urgent' ? 'text-red-600 dark:text-red-400 font-medium' : ''}>
                          {task.priority.charAt(0).toUpperCase() + task.priority.slice(1)} priority
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className={overdue ? 'text-red-600 dark:text-red-400 font-medium tabular-nums' : 'tabular-nums'}>
                          {overdue ? `Overdue (${formatDateShort(task.dueDate)})` : `Due ${formatDateShort(task.dueDate)}`}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Upcoming Schedule & Quick Habits */}
        <div className="lg:col-span-5 space-y-6">
          <section className="sl-surface border rounded-xl sl-card-pad">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">Upcoming Schedule</h2>
              <button
                type="button"
                onClick={() => onNavigate('calendar')}
                className="text-xs font-medium sl-accent-text hover:underline"
              >
                Calendar
              </button>
            </div>
            {upcomingEvents.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400 py-4">No upcoming events scheduled.</p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {upcomingEvents.map((ev) => (
                  <div key={ev.id} className="py-3 flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">{ev.title}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                        {ev.category} {ev.location ? `· ${ev.location}` : ''}
                      </p>
                    </div>
                    <div className="text-right shrink-0 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
                      <div>{formatDateShort(ev.startTime)}</div>
                      <div className="text-slate-400">{formatTimeShort(ev.startTime)}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="sl-surface border rounded-xl sl-card-pad">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">Today’s Habits</h2>
              <button
                type="button"
                onClick={() => onNavigate('habits')}
                className="text-xs font-medium sl-accent-text hover:underline"
              >
                Manage
              </button>
            </div>
            {habits.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400 py-4">No habits configured yet.</p>
            ) : (
              <div className="space-y-2.5">
                {habits.map((h) => {
                  const doneToday = h.completedDates.includes(today);
                  return (
                    <button
                      key={h.id}
                      type="button"
                      onClick={() => onToggleHabitToday(h.id)}
                      className={`w-full px-3.5 py-2.5 rounded-lg border text-left flex items-center justify-between transition-colors ${
                        doneToday
                          ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900'
                          : 'bg-slate-50/60 dark:bg-slate-950/40 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`w-5 h-5 rounded flex items-center justify-center shrink-0 border ${
                            doneToday
                              ? 'bg-emerald-600 border-emerald-600 text-white'
                              : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900'
                          }`}
                        >
                          {doneToday && <Check className="w-3.5 h-3.5" />}
                        </span>
                        <span className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">{h.name}</span>
                      </div>
                      <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                        {h.currentStreak}d streak
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          <FocusTimerCard tasks={tasks} onSessionComplete={onFocusComplete} />
        </div>
      </div>
    </div>
  );
};
