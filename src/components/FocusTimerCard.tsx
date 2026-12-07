import React, { useEffect, useState } from 'react';
import { Pause, Play, RotateCcw, Timer } from 'lucide-react';
import { motion } from 'motion/react';
import type { TaskItem } from '../types/smartlife';

interface FocusTimerCardProps {
  tasks: TaskItem[];
  onSessionComplete: (label: string, durationMinutes: number, taskId: string | null) => void;
}

const MODES = [
  { id: 'focus', label: 'Focus', minutes: 25 },
  { id: 'short', label: 'Break', minutes: 5 },
  { id: 'deep', label: 'Deep 45m', minutes: 45 },
] as const;

export const FocusTimerCard: React.FC<FocusTimerCardProps> = ({ tasks, onSessionComplete }) => {
  const [modeId, setModeId] = useState<'focus' | 'short' | 'deep'>('focus');
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const [linkedTaskId, setLinkedTaskId] = useState('');

  const activeMode = MODES.find((m) => m.id === modeId) || MODES[0];
  const totalSeconds = activeMode.minutes * 60;
  const progress = (totalSeconds - secondsLeft) / totalSeconds;

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          const taskTitle = tasks.find((t) => t.id === linkedTaskId)?.title;
          onSessionComplete(
            taskTitle ? `${activeMode.label}: ${taskTitle}` : `${activeMode.label} Sprint`,
            activeMode.minutes,
            linkedTaskId || null
          );
          return totalSeconds;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, totalSeconds, activeMode.label, activeMode.minutes, linkedTaskId, tasks, onSessionComplete]);

  const switchMode = (nextId: 'focus' | 'short' | 'deep') => {
    const next = MODES.find((m) => m.id === nextId)!;
    setRunning(false);
    setModeId(nextId);
    setSecondsLeft(next.minutes * 60);
  };

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');

  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - progress);

  const activeTasks = tasks.filter((t) => t.status === 'pending' || t.status === 'in_progress');

  const logCurrentModeNow = () => {
    const taskTitle = tasks.find((t) => t.id === linkedTaskId)?.title;
    onSessionComplete(
      taskTitle ? `${activeMode.label}: ${taskTitle}` : `${activeMode.label} Sprint`,
      activeMode.minutes,
      linkedTaskId || null
    );
  };

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
          <Timer className="w-4 h-4 text-blue-600 dark:text-blue-400" />
          <span>Focus Timer</span>
        </div>
        <div className="flex items-center gap-1 p-0.5 bg-slate-100 dark:bg-slate-800 rounded-lg">
          {MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => switchMode(m.id)}
              className={`px-2 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap ${
                modeId === m.id
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex items-center gap-4">
        <div className="relative w-20 h-20 shrink-0 flex items-center justify-center">
          <svg className="w-20 h-20 -rotate-90" viewBox="0 0 80 80">
            <circle
              cx="40"
              cy="40"
              r={radius}
              fill="none"
              strokeWidth="6"
              className="stroke-slate-100 dark:stroke-slate-800"
            />
            <motion.circle
              cx="40"
              cy="40"
              r={radius}
              fill="none"
              strokeWidth="6"
              strokeLinecap="round"
              strokeDasharray={circumference}
              animate={{ strokeDashoffset }}
              transition={{ duration: 0.35 }}
              stroke="var(--sl-accent)"
            />
          </svg>
          <span className="absolute text-sm font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
            {mins}:{secs}
          </span>
        </div>

        <div className="flex-1 min-w-0 space-y-2.5">
          <select
            aria-label="Link task to focus timer"
            value={linkedTaskId}
            onChange={(e) => setLinkedTaskId(e.target.value)}
            className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 truncate"
          >
            <option value="">General focus session</option>
            {activeTasks.map((t) => (
              <option key={t.id} value={t.id}>
                {t.title}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-2">
            <motion.button
              whileTap={{ scale: 0.95 }}
              type="button"
              onClick={() => setRunning((r) => !r)}
              className="flex-1 py-1.5 px-3 rounded-lg sl-btn-primary text-xs font-medium inline-flex items-center justify-center gap-1.5"
            >
              {running ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>{running ? 'Pause' : 'Start'}</span>
            </motion.button>
            <button
              type="button"
              onClick={logCurrentModeNow}
              title="Log completed focus block"
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              Log +{activeMode.minutes}m
            </button>
            <button
              type="button"
              aria-label="Reset focus timer"
              onClick={() => {
                setRunning(false);
                setSecondsLeft(totalSeconds);
              }}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-900 dark:hover:text-white"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
