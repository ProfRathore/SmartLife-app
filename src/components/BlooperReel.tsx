import React, { useMemo, useState } from 'react';
import { Clapperboard, Laugh, Plus, RefreshCw, Sparkles, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type { HabitItem, TaskItem, TransactionItem } from '../types/smartlife';
import { currentMonthIso, isOverdue } from '../utils/format';

export interface BlooperItem {
  id: string;
  title: string;
  scene: string;
  takeLabel: string;
  source: 'workspace' | 'classic' | 'custom';
}

const CLASSIC_BLOOPERS: BlooperItem[] = [
  {
    id: 'classic-1',
    title: 'Productive Procrastination',
    scene: 'Opened SmartLife to check off one 2-minute email. Spent 38 minutes color-coding task categories instead.',
    takeLabel: 'Take 04 · Planning',
    source: 'classic',
  },
  {
    id: 'classic-2',
    title: 'The Optimistic Morning Self',
    scene: 'Scheduled "Deep Focus Block" for 6:00 AM. Past-you was very confident about current-you’s sleep schedule.',
    takeLabel: 'Take 09 · Calendar',
    source: 'classic',
  },
  {
    id: 'classic-3',
    title: 'Midnight Budget Plot Twist',
    scene: 'Stayed strictly under budget all week, then met a 11:42 PM food delivery craving with zero resistance.',
    takeLabel: 'Take 12 · Finance',
    source: 'classic',
  },
  {
    id: 'classic-4',
    title: 'The "Quick" Note',
    scene: 'Created a note titled "Quick 3-bullet summary" that somehow evolved into a 900-word manifesto.',
    takeLabel: 'Take 17 · Notes',
    source: 'classic',
  },
  {
    id: 'classic-5',
    title: 'Habit Streak Negotiations',
    scene: 'Counted walking from the desk to the fridge three times as "Cardio & Mobility".',
    takeLabel: 'Take 21 · Habits',
    source: 'classic',
  },
];

export function useWorkspaceBloopers(
  tasks: TaskItem[],
  habits: HabitItem[],
  transactions: TransactionItem[]
): BlooperItem[] {
  return useMemo(() => {
    const dynamic: BlooperItem[] = [];
    const overdueTasks = tasks.filter((t) => isOverdue(t.dueDate, t.status));
    if (overdueTasks.length > 0) {
      dynamic.push({
        id: 'dyn-overdue',
        title: 'Time-Traveling Deadline',
        scene: `"${overdueTasks[0].title}" was due earlier and is now officially aging like artisanal cheese.`,
        takeLabel: `Live Outtake · ${overdueTasks.length} overdue`,
        source: 'workspace',
      });
    }

    const zeroStreak = habits.find((h) => h.currentStreak === 0);
    if (zeroStreak) {
      dynamic.push({
        id: 'dyn-streak',
        title: 'Habit Taking a Sabbatical',
        scene: `"${zeroStreak.name}" is currently on a 0-day streak—call it a strategic rest day.`,
        takeLabel: 'Live Outtake · Habits',
        source: 'workspace',
      });
    }

    const thisMonth = currentMonthIso();
    const diningTx = transactions.filter(
      (tx) => tx.type === 'expense' && tx.occurredOn.startsWith(thisMonth) && tx.category === 'Dining'
    );
    if (diningTx.length > 0) {
      dynamic.push({
        id: 'dyn-dining',
        title: 'Culinary Research Expense',
        scene: `Logged ${diningTx.length} Dining transaction(s) this month—strictly for morale and team alignment.`,
        takeLabel: 'Live Outtake · Finance',
        source: 'workspace',
      });
    }

    return [...dynamic, ...CLASSIC_BLOOPERS];
  }, [tasks, habits, transactions]);
}

interface BlooperReelModalProps {
  open: boolean;
  onClose: () => void;
  tasks: TaskItem[];
  habits: HabitItem[];
  transactions: TransactionItem[];
  customBloopers: BlooperItem[];
  onAddCustomBlooper: (title: string, scene: string) => void;
}

export const BlooperReelModal: React.FC<BlooperReelModalProps> = ({
  open,
  onClose,
  tasks,
  habits,
  transactions,
  customBloopers,
  onAddCustomBlooper,
}) => {
  const workspaceBloopers = useWorkspaceBloopers(tasks, habits, transactions);
  const allBloopers = [...customBloopers, ...workspaceBloopers];
  const [featuredIndex, setFeaturedIndex] = useState(0);
  const [wobbleKey, setWobbleKey] = useState(0);
  const [newTitle, setNewTitle] = useState('');
  const [newScene, setNewScene] = useState('');
  const [showAdd, setShowAdd] = useState(false);

  const featured = allBloopers[featuredIndex % allBloopers.length];

  const handleNext = () => {
    setFeaturedIndex((prev) => (prev + 1) % allBloopers.length);
    setWobbleKey((k) => k + 1);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newScene.trim()) return;
    onAddCustomBlooper(newTitle.trim(), newScene.trim());
    setNewTitle('');
    setNewScene('');
    setShowAdd(false);
    setFeaturedIndex(0);
    setWobbleKey((k) => k + 1);
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={{ type: 'spring', stiffness: 340, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-2xl"
          >
            {/* Header */}
            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <motion.div
                  key={wobbleKey}
                  animate={{ rotate: [0, -14, 10, -6, 0] }}
                  transition={{ duration: 0.45 }}
                  className="w-9 h-9 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 flex items-center justify-center text-amber-600 dark:text-amber-400"
                >
                  <Clapperboard className="w-4 h-4" />
                </motion.div>
                <div>
                  <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                    Productivity Blooper Reel
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Behind-the-scenes outtakes from your daily grind
                  </p>
                </div>
              </div>

              <button
                type="button"
                aria-label="Close Blooper Reel"
                onClick={onClose}
                className="p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-5 max-h-[75vh] overflow-y-auto">
              {/* Spotlight Blooper Card */}
              <motion.div
                key={`${featured.id}-${wobbleKey}`}
                initial={{ opacity: 0, x: 16, rotate: -0.6 }}
                animate={{ opacity: 1, x: 0, rotate: 0 }}
                transition={{ type: 'spring', stiffness: 320, damping: 24 }}
                className="rounded-xl p-5 bg-gradient-to-br from-amber-50/90 via-white to-blue-50/70 dark:from-amber-950/30 dark:via-slate-900 dark:to-blue-950/30 border border-amber-200/80 dark:border-amber-900/60"
              >
                <div className="flex items-center justify-between gap-2 text-xs text-amber-700 dark:text-amber-300 font-mono">
                  <span>{featured.takeLabel}</span>
                  <span>
                    {(featuredIndex % allBloopers.length) + 1} / {allBloopers.length}
                  </span>
                </div>
                <h3 className="mt-2 text-lg font-semibold text-slate-900 dark:text-slate-100">
                  {featured.title}
                </h3>
                <p className="mt-1.5 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                  {featured.scene}
                </p>

                <div className="mt-4 flex flex-wrap items-center gap-2.5">
                  <motion.button
                    whileTap={{ scale: 0.96 }}
                    type="button"
                    onClick={handleNext}
                    className="px-3.5 py-2 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-xs font-medium inline-flex items-center gap-1.5 hover:opacity-90 transition-opacity"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Next Outtake</span>
                  </motion.button>
                  <button
                    type="button"
                    onClick={() => setShowAdd((v) => !v)}
                    className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{showAdd ? 'Cancel' : 'Log Your Own Blooper'}</span>
                  </button>
                </div>
              </motion.div>

              <AnimatePresence>
                {showAdd && (
                  <motion.form
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    onSubmit={handleSubmit}
                    className="overflow-hidden"
                  >
                    <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 space-y-3">
                      <input
                        type="text"
                        required
                        value={newTitle}
                        onChange={(e) => setNewTitle(e.target.value)}
                        placeholder="Blooper headline (e.g., Accidental 3-Hour Deep Dive)"
                        className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                      />
                      <textarea
                        rows={2}
                        required
                        value={newScene}
                        onChange={(e) => setNewScene(e.target.value)}
                        placeholder="What actually happened..."
                        className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                      />
                      <div className="flex justify-end">
                        <button
                          type="submit"
                          className="px-4 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-medium"
                        >
                          Add to Reel
                        </button>
                      </div>
                    </div>
                  </motion.form>
                )}
              </AnimatePresence>

              {/* All Takes List */}
              <div>
                <div className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2.5 flex items-center gap-1.5">
                  <Laugh className="w-3.5 h-3.5" />
                  <span>Full Outtake Roll</span>
                </div>
                <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl">
                  {allBloopers.map((item, idx) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setFeaturedIndex(idx);
                        setWobbleKey((k) => k + 1);
                      }}
                      className={`w-full px-4 py-3 text-left flex items-start justify-between gap-3 transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/50 ${
                        idx === featuredIndex % allBloopers.length ? 'bg-blue-50/40 dark:bg-blue-950/20' : ''
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-slate-900 dark:text-slate-100">{item.title}</div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">{item.scene}</div>
                      </div>
                      <span className="text-[11px] font-mono text-slate-400 shrink-0">{item.takeLabel}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export const DashboardBlooperStrip: React.FC<{
  tasks: TaskItem[];
  habits: HabitItem[];
  transactions: TransactionItem[];
  onOpenReel: () => void;
}> = ({ tasks, habits, transactions, onOpenReel }) => {
  const bloopers = useWorkspaceBloopers(tasks, habits, transactions);
  const [idx, setIdx] = useState(0);
  const current = bloopers[idx % bloopers.length];

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay: 0.15 }}
      className="bg-gradient-to-r from-amber-50/80 via-white to-slate-50 dark:from-amber-950/25 dark:via-slate-900 dark:to-slate-900 border border-amber-200/80 dark:border-amber-900/50 rounded-xl p-4 md:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
    >
      <div className="flex items-start gap-3.5 min-w-0">
        <motion.div
          whileHover={{ rotate: [-6, 8, -4, 0] }}
          className="w-9 h-9 rounded-lg bg-amber-100 dark:bg-amber-950/70 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0 mt-0.5"
        >
          <Clapperboard className="w-4 h-4" />
        </motion.div>
        <div className="min-w-0">
          <div className="text-xs font-mono text-amber-700 dark:text-amber-400">
            {current.takeLabel} · Daily Blooper
          </div>
          <AnimatePresence mode="wait">
            <motion.p
              key={current.id}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.18 }}
              className="text-sm text-slate-800 dark:text-slate-200 mt-0.5"
            >
              <strong className="font-semibold">{current.title}:</strong> {current.scene}
            </motion.p>
          </AnimatePresence>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <motion.button
          whileTap={{ scale: 0.95 }}
          type="button"
          onClick={() => setIdx((i) => (i + 1) % bloopers.length)}
          className="px-3 py-1.5 rounded-lg border border-amber-300/80 dark:border-amber-800 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Another Take</span>
        </motion.button>
        <motion.button
          whileTap={{ scale: 0.95 }}
          type="button"
          onClick={onOpenReel}
          className="px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>Blooper Reel</span>
        </motion.button>
      </div>
    </motion.div>
  );
};
