import React, { useState } from 'react';
import { Check, Flame, Plus, Trash2, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type { HabitItem } from '../types/smartlife';
import { pastNDaysIso } from '../utils/format';

interface HabitsViewProps {
  habits: HabitItem[];
  onCreateHabit: (payload: { name: string; category: string; targetPerWeek: number; reminderTime: string | null }) => Promise<void>;
  onToggleHabitDate: (habitId: string, date: string) => Promise<void>;
  onDeleteHabit: (habitId: string) => Promise<void>;
}

export const HabitsView: React.FC<HabitsViewProps> = ({
  habits,
  onCreateHabit,
  onToggleHabitDate,
  onDeleteHabit,
}) => {
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Health');
  const [targetPerWeek, setTargetPerWeek] = useState(5);
  const [reminderTime, setReminderTime] = useState('08:30');

  const last7Days = pastNDaysIso(7);
  const today = last7Days[last7Days.length - 1];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    await onCreateHabit({
      name: name.trim(),
      category,
      targetPerWeek,
      reminderTime: reminderTime || null,
    });
    setName('');
    setShowForm(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-100">Habit Tracking</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Daily check-ins, active streaks, weekly targets, and 7-day consistency grid.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          {showForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
          <span>{showForm ? 'Close' : 'New Habit'}</span>
        </button>
      </div>

      <AnimatePresence>
      {showForm && (
        <motion.form
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={{ duration: 0.2 }}
          onSubmit={handleSubmit}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4"
        >
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Habit name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Read 20 pages before sleep"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                <option value="Health">Health</option>
                <option value="Fitness">Fitness</option>
                <option value="Focus">Focus</option>
                <option value="Mindfulness">Mindfulness</option>
                <option value="Learning">Learning</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Weekly goal (days)</label>
              <select
                value={targetPerWeek}
                onChange={(e) => setTargetPerWeek(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                {[1, 2, 3, 4, 5, 6, 7].map((n) => (
                  <option key={n} value={n}>{n} days / week</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Reminder time</label>
              <input
                type="time"
                value={reminderTime}
                onChange={(e) => setReminderTime(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
          </div>
          <div className="flex justify-end gap-3">
            <button type="button" onClick={() => setShowForm(false)} className="px-4 py-2 text-sm text-slate-500">Cancel</button>
            <button type="submit" className="px-5 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium">Create Habit</button>
          </div>
        </motion.form>
      )}
      </AnimatePresence>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        {habits.length === 0 ? (
          <div className="p-12 text-center text-sm text-slate-500">
            No habits created yet. Add your first daily routine above.
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {habits.map((h) => {
              const doneThisWeek = last7Days.filter((d) => h.completedDates.includes(d)).length;
              const weeklyPct = Math.min(100, Math.round((doneThisWeek / h.targetPerWeek) * 100));
              const doneToday = h.completedDates.includes(today);

              return (
                <div key={h.id} className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => onToggleHabitDate(h.id, today)}
                        className={`px-3 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                          doneToday
                            ? 'bg-emerald-600 border-emerald-600 text-white'
                            : 'border-slate-300 dark:border-slate-700 hover:border-blue-600 text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>{doneToday ? 'Checked in' : 'Check in'}</span>
                      </button>
                      <div>
                        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{h.name}</h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {h.category} · Goal {h.targetPerWeek}d/wk · {h.reminderTime ? `Reminder ${h.reminderTime}` : 'No reminder'}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* 7-day interactive grid */}
                  <div className="flex items-center gap-2">
                    {last7Days.map((d) => {
                      const active = h.completedDates.includes(d);
                      const label = new Date(`${d}T12:00:00`).toLocaleDateString('en-US', { weekday: 'narrow' });
                      return (
                        <motion.button
                          whileHover={{ scale: 1.07 }}
                          whileTap={{ scale: 0.9 }}
                          key={d}
                          type="button"
                          title={`Toggle ${d}`}
                          onClick={() => onToggleHabitDate(h.id, d)}
                          className={`w-9 h-9 rounded-lg border text-xs font-medium flex flex-col items-center justify-center transition-colors ${
                            active
                              ? 'bg-blue-600 border-blue-600 text-white shadow-sm'
                              : 'border-slate-200 dark:border-slate-700 text-slate-500 hover:border-slate-400'
                          }`}
                        >
                          <span>{label}</span>
                        </motion.button>
                      );
                    })}
                  </div>

                  {/* Streak & Weekly Goal */}
                  <div className="flex items-center gap-5 shrink-0">
                    <div className="text-right">
                      <div className="text-xs font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100 inline-flex items-center gap-1">
                        <Flame className="w-3.5 h-3.5 text-amber-500" />
                        <span>{h.currentStreak}d</span>
                      </div>
                      <div className="text-[11px] text-slate-400 font-mono tabular-nums">Best {h.bestStreak}d</div>
                    </div>

                    <div className="w-24">
                      <div className="flex justify-between text-[11px] font-mono tabular-nums text-slate-500 mb-1">
                        <span>{doneThisWeek}/{h.targetPerWeek}</span>
                        <span>{weeklyPct}%</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div className="h-full bg-emerald-600 rounded-full" style={{ width: `${weeklyPct}%` }} />
                      </div>
                    </div>

                    <button
                      type="button"
                      aria-label={`Delete ${h.name}`}
                      onClick={() => onDeleteHabit(h.id)}
                      className="p-1.5 text-slate-400 hover:text-red-600"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
