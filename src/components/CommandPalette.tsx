import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  Bookmark,
  Calendar,
  CheckSquare,
  Clapperboard,
  ExternalLink,
  FileText,
  Flame,
  Home,
  Moon,
  Search,
  Settings,
  Sparkles,
  Wallet,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type { WorkspaceSnapshot } from '../types/smartlife';

interface CommandItem {
  id: string;
  title: string;
  subtitle: string;
  group: 'Navigation' | 'Quick Links' | 'Workspace Items' | 'Actions';
  icon: React.ComponentType<{ className?: string }>;
  externalUrl?: string;
  onSelect: () => void;
}

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  snapshot: WorkspaceSnapshot;
  onNavigate: (tab: string) => void;
  onOpenLink: (linkId: string, url: string) => void;
  onOpenBloopers: () => void;
  onToggleTheme: () => void;
  onAskAiPlan: () => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  open,
  onClose,
  snapshot,
  onNavigate,
  onOpenLink,
  onOpenBloopers,
  onToggleTheme,
  onAskAiPlan,
}) => {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);

  useEffect(() => {
    if (open) {
      setQuery('');
      setSelectedIndex(0);
    }
  }, [open]);

  const items = useMemo<CommandItem[]>(() => {
    const navItems: CommandItem[] = [
      { id: 'nav-home', title: 'Home Dashboard', subtitle: 'Overview, momentum & focus timer', group: 'Navigation', icon: Home, onSelect: () => onNavigate('home') },
      { id: 'nav-tasks', title: 'Tasks & Subtasks', subtitle: `${snapshot.tasks.filter((t) => t.status !== 'completed' && t.status !== 'archived').length} active tasks`, group: 'Navigation', icon: CheckSquare, onSelect: () => onNavigate('tasks') },
      { id: 'nav-calendar', title: 'Calendar & Events', subtitle: `${snapshot.events.length} scheduled events`, group: 'Navigation', icon: Calendar, onSelect: () => onNavigate('calendar') },
      { id: 'nav-finance', title: 'Personal Finance', subtitle: `${snapshot.accounts.length} accounts & monthly budgets`, group: 'Navigation', icon: Wallet, onSelect: () => onNavigate('finance') },
      { id: 'nav-notes', title: 'Notes & Documents', subtitle: `${snapshot.notes.filter((n) => !n.archived).length} active notes`, group: 'Navigation', icon: FileText, onSelect: () => onNavigate('notes') },
      { id: 'nav-habits', title: 'Habit Tracking', subtitle: `${snapshot.habits.length} daily habits`, group: 'Navigation', icon: Flame, onSelect: () => onNavigate('habits') },
      { id: 'nav-links', title: 'Smart Links Hub', subtitle: `${snapshot.links.length} curated bookmarks`, group: 'Navigation', icon: Bookmark, onSelect: () => onNavigate('links') },
      { id: 'nav-assistant', title: 'AI Personal Assistant', subtitle: 'Powered by server-side Gemini', group: 'Navigation', icon: Sparkles, onSelect: () => onNavigate('assistant') },
      { id: 'nav-analytics', title: 'Analytics & Reports', subtitle: 'Charts & JSON export', group: 'Navigation', icon: BarChart3, onSelect: () => onNavigate('analytics') },
      { id: 'nav-settings', title: 'Profile & Settings', subtitle: 'Theme, currency, sessions', group: 'Navigation', icon: Settings, onSelect: () => onNavigate('settings') },
    ];

    const actionItems: CommandItem[] = [
      { id: 'act-ai-plan', title: 'Generate AI Daily Schedule', subtitle: 'Build a time-blocked plan from your tasks & events', group: 'Actions', icon: Sparkles, onSelect: onAskAiPlan },
      { id: 'act-bloopers', title: 'Open Productivity Blooper Reel', subtitle: 'View live outtakes & add your own', group: 'Actions', icon: Clapperboard, onSelect: onOpenBloopers },
      { id: 'act-theme', title: `Switch to ${snapshot.preferences.theme === 'dark' ? 'Light' : 'Dark'} Theme`, subtitle: 'Toggle workspace appearance', group: 'Actions', icon: Moon, onSelect: onToggleTheme },
    ];

    const linkItems: CommandItem[] = snapshot.links.map((l) => ({
      id: `link-${l.id}`,
      title: l.title,
      subtitle: `${l.category} · ${l.url}`,
      group: 'Quick Links',
      icon: ExternalLink,
      externalUrl: l.url,
      onSelect: () => onOpenLink(l.id, l.url),
    }));

    const taskItems: CommandItem[] = snapshot.tasks.slice(0, 8).map((t) => ({
      id: `task-${t.id}`,
      title: t.title,
      subtitle: `Task · ${t.category} · ${t.priority}`,
      group: 'Workspace Items',
      icon: CheckSquare,
      onSelect: () => onNavigate('tasks'),
    }));

    const noteItems: CommandItem[] = snapshot.notes
      .filter((n) => !n.archived)
      .slice(0, 6)
      .map((n) => ({
        id: `note-${n.id}`,
        title: n.title,
        subtitle: `Note · ${n.folder}`,
        group: 'Workspace Items',
        icon: FileText,
        onSelect: () => onNavigate('notes'),
      }));

    return [...navItems, ...actionItems, ...linkItems, ...taskItems, ...noteItems];
  }, [snapshot, onNavigate, onOpenLink, onOpenBloopers, onToggleTheme, onAskAiPlan]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items.slice(0, 14);
    return items.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.subtitle.toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q)
    );
  }, [items, query]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((i) => (filtered.length ? (i + 1) % filtered.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((i) => (filtered.length ? (i - 1 + filtered.length) % filtered.length : 0));
      } else if (e.key === 'Enter' && filtered[selectedIndex]) {
        e.preventDefault();
        filtered[selectedIndex].onSelect();
        onClose();
      } else if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [open, filtered, selectedIndex, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-start justify-center pt-[10vh] p-4"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: -12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: -8 }}
            transition={{ type: 'spring', stiffness: 380, damping: 30 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden"
          >
            <div className="px-4 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center gap-3">
              <Search className="w-4 h-4 text-slate-400 shrink-0" />
              <input
                type="text"
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Jump to any module, link, task, note, or quick action..."
                className="flex-1 bg-transparent text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
              />
              <button
                type="button"
                onClick={onClose}
                aria-label="Close command palette"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="max-h-[60vh] overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/70">
              {filtered.length === 0 ? (
                <div className="p-10 text-center text-sm text-slate-500">
                  No commands, links, or workspace items match “{query}”.
                </div>
              ) : (
                filtered.map((item, idx) => {
                  const Icon = item.icon;
                  const active = idx === selectedIndex;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onMouseEnter={() => setSelectedIndex(idx)}
                      onClick={() => {
                        item.onSelect();
                        onClose();
                      }}
                      className={`w-full px-4 py-3 text-left flex items-center justify-between gap-3 transition-colors ${
                        active ? 'bg-blue-50 dark:bg-blue-950/50' : ''
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                            active
                              ? 'bg-blue-600 text-white'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          <Icon className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                            {item.title}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                            {item.group} · {item.subtitle}
                          </div>
                        </div>
                      </div>
                      <ArrowRight className={`w-4 h-4 shrink-0 ${active ? 'text-blue-600 dark:text-blue-400' : 'text-slate-300 dark:text-slate-600'}`} />
                    </button>
                  );
                })
              )}
            </div>

            <div className="px-4 py-2.5 bg-slate-50 dark:bg-slate-950 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-500 font-mono">
              <span>↑↓ Navigate · Enter Select · Esc Close</span>
              <span>{filtered.length} results</span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
