import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowUpRight,
  BarChart3,
  Bell,
  Bookmark,
  Calendar,
  CheckSquare,
  Clapperboard,
  Cloud,
  CloudOff,
  FileText,
  Flame,
  Home,
  Menu,
  Moon,
  RefreshCw,
  Search,
  Settings,
  Sparkles,
  Sun,
  Wallet,
  X,
} from 'lucide-react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { AuthScreen } from './components/AuthScreen';
import { BlooperReelModal, type BlooperItem } from './components/BlooperReel';
import { CommandPalette } from './components/CommandPalette';
import { DashboardView } from './components/DashboardView';
import { TasksView } from './components/TasksView';
import { CalendarView } from './components/CalendarView';
import { NotesView } from './components/NotesView';
import { FinanceView } from './components/FinanceView';
import { HabitsView } from './components/HabitsView';
import { SmartLinksView } from './components/SmartLinksView';
import { AssistantView } from './components/AssistantView';
import { AnalyticsView } from './components/AnalyticsView';
import { SettingsView } from './components/SettingsView';
import {
  apiRequest,
  cacheWorkspace,
  loadOfflineQueue,
  saveOfflineQueue,
  setAuthToken,
} from './services/api';
import type {
  AIConversation,
  CalendarEvent,
  FinanceAccount,
  HabitItem,
  NoteItem,
  OfflineMutation,
  RecurrenceRule,
  SavingsGoal,
  SmartLink,
  TaskItem,
  TaskPriority,
  UserPreferences,
  WorkspaceSnapshot,
} from './types/smartlife';
import { todayIsoDate } from './utils/format';

type NavTab = 'home' | 'tasks' | 'calendar' | 'finance' | 'notes' | 'habits' | 'links' | 'assistant' | 'analytics' | 'settings';

const NAV_ITEMS: Array<{ id: NavTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'tasks', label: 'Tasks', icon: CheckSquare },
  { id: 'calendar', label: 'Calendar', icon: Calendar },
  { id: 'finance', label: 'Finance', icon: Wallet },
  { id: 'notes', label: 'Notes', icon: FileText },
  { id: 'habits', label: 'Habits', icon: Flame },
  { id: 'links', label: 'Smart Links', icon: Bookmark },
  { id: 'assistant', label: 'AI Assistant', icon: Sparkles },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'settings', label: 'Profile & Settings', icon: Settings },
];

const VALID_TABS = new Set<NavTab>(NAV_ITEMS.map((item) => item.id));

function readTabFromHash(): NavTab {
  const hash = window.location.hash.replace(/^#/, '').trim() as NavTab;
  return VALID_TABS.has(hash) ? hash : 'home';
}

export default function App() {
  const [snapshot, setSnapshot] = useState<WorkspaceSnapshot | null>(null);
  const [activeTab, setActiveTab] = useState<NavTab>(() => readTabFromHash());
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);

  const [browserOnline, setBrowserOnline] = useState(() => navigator.onLine);
  const [simulatedOffline, setSimulatedOffline] = useState(false);
  const isOffline = !browserOnline || simulatedOffline;

  const [outbox, setOutbox] = useState<OfflineMutation[]>([]);
  const [syncing, setSyncing] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [blooperOpen, setBlooperOpen] = useState(false);
  const [customBloopers, setCustomBloopers] = useState<BlooperItem[]>([]);
  const [aiInitialAction, setAiInitialAction] = useState<{ actionType: string; noteId?: string } | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 3200);
  }, []);

  // Sync theme with <html> class
  useEffect(() => {
    const isDark = snapshot?.preferences.theme === 'dark';
    document.documentElement.classList.toggle('dark', Boolean(isDark));
  }, [snapshot?.preferences.theme]);

  // URL hash deep linking
  useEffect(() => {
    const onHashChange = () => {
      setActiveTab(readTabFromHash());
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigateTab = useCallback((tab: string) => {
    const next = VALID_TABS.has(tab as NavTab) ? (tab as NavTab) : 'home';
    setActiveTab(next);
    if (window.location.hash !== `#${next}`) {
      window.location.hash = `#${next}`;
    }
  }, []);

  // Global Cmd/Ctrl + K shortcut for Command Palette
  useEffect(() => {
    if (!snapshot) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [snapshot]);

  // Listen for browser connectivity changes
  useEffect(() => {
    const onOnline = () => setBrowserOnline(true);
    const onOffline = () => setBrowserOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Cache snapshot locally for offline access
  useEffect(() => {
    if (snapshot) {
      cacheWorkspace(snapshot.user.id, snapshot);
    }
  }, [snapshot]);

  const flushOutbox = useCallback(async () => {
    if (!snapshot || isOffline || outbox.length === 0 || syncing) return;
    setSyncing(true);
    try {
      const remaining: OfflineMutation[] = [];
      for (let i = 0; i < outbox.length; i++) {
        const item = outbox[i];
        try {
          await apiRequest(item.endpoint, {
            method: item.method,
            body: item.body ? JSON.stringify(item.body) : undefined,
          });
        } catch {
          remaining.push(item);
        }
      }
      setOutbox(remaining);
      saveOfflineQueue(snapshot.user.id, remaining);
      const fresh = await apiRequest<WorkspaceSnapshot>('/api/workspace');
      setSnapshot(fresh);
      showToast(`Synchronized ${outbox.length - remaining.length} offline change(s).`);
    } finally {
      setSyncing(false);
    }
  }, [snapshot, isOffline, outbox, syncing, showToast]);

  useEffect(() => {
    if (!isOffline && outbox.length > 0 && snapshot) {
      flushOutbox();
    }
  }, [isOffline, outbox.length, snapshot?.user.id]);

  const queueMutation = useCallback(
    (mutation: Omit<OfflineMutation, 'id' | 'queuedAt'>) => {
      if (!snapshot) return;
      const item: OfflineMutation = {
        ...mutation,
        id: crypto.randomUUID(),
        queuedAt: new Date().toISOString(),
      };
      const next = [...outbox, item];
      setOutbox(next);
      saveOfflineQueue(snapshot.user.id, next);
    },
    [snapshot, outbox]
  );

  const handleAuthenticated = (token: string, initialSnapshot: WorkspaceSnapshot) => {
    setAuthToken(token);
    setSnapshot({
      ...initialSnapshot,
      links: initialSnapshot.links ?? [],
      savingsGoals: initialSnapshot.savingsGoals ?? [],
    });
    setOutbox(loadOfflineQueue(initialSnapshot.user.id));
    navigateTab(readTabFromHash());
  };

  const handleLogout = async () => {
    try {
      if (!isOffline) await apiRequest('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    setAuthToken(null);
    setSnapshot(null);
    setOutbox([]);
    document.documentElement.classList.remove('dark');
  };

  if (!snapshot) {
    return <AuthScreen onAuthenticated={handleAuthenticated} />;
  }

  // ============== TASK HANDLERS ==============
  const handleCreateTask = async (payload: {
    title: string;
    description: string;
    category: string;
    tags: string[];
    priority: TaskPriority;
    dueDate: string | null;
    recurrence: RecurrenceRule;
  }) => {
    if (isOffline) {
      const temp: TaskItem = {
        id: `offline_${crypto.randomUUID()}`,
        ...payload,
        status: 'pending',
        startDate: null,
        reminderAt: null,
        subtasks: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      setSnapshot((prev) => (prev ? { ...prev, tasks: [temp, ...prev.tasks] } : prev));
      queueMutation({ method: 'POST', endpoint: '/api/tasks', body: payload, label: `Create task: ${payload.title}` });
      showToast('Saved offline. Will sync when online.');
      return;
    }
    const res = await apiRequest<{ task: TaskItem }>('/api/tasks', { method: 'POST', body: JSON.stringify(payload) });
    setSnapshot((prev) => (prev ? { ...prev, tasks: [res.task, ...prev.tasks] } : prev));
  };

  const handleUpdateTask = async (id: string, updates: Partial<TaskItem>) => {
    setSnapshot((prev) =>
      prev
        ? {
            ...prev,
            tasks: prev.tasks.map((t) => (t.id === id ? { ...t, ...updates, updatedAt: new Date().toISOString() } : t)),
          }
        : prev
    );
    if (updates.status === 'completed') {
      const quips = [
        'Task crushed! Zero procrastination detected (for now).',
        'Checked off! Cue triumphant coffee sip.',
        'Done and dusted—that felt suspiciously productive.',
      ];
      showToast(quips[Math.floor(Math.random() * quips.length)]);
    }
    if (isOffline) {
      queueMutation({ method: 'PATCH', endpoint: `/api/tasks/${id}`, body: updates, label: 'Update task' });
      return;
    }
    await apiRequest(`/api/tasks/${id}`, { method: 'PATCH', body: JSON.stringify(updates) });
  };

  const handleDeleteTask = async (id: string) => {
    setSnapshot((prev) => (prev ? { ...prev, tasks: prev.tasks.filter((t) => t.id !== id) } : prev));
    if (isOffline) {
      queueMutation({ method: 'DELETE', endpoint: `/api/tasks/${id}`, label: 'Delete task' });
      return;
    }
    await apiRequest(`/api/tasks/${id}`, { method: 'DELETE' });
  };

  const handleAddSubtask = async (taskId: string, title: string) => {
    const res = await apiRequest<{ subtask: { id: string; taskId: string; title: string; completed: boolean } }>(
      `/api/tasks/${taskId}/subtasks`,
      { method: 'POST', body: JSON.stringify({ title }) }
    );
    setSnapshot((prev) =>
      prev
        ? {
            ...prev,
            tasks: prev.tasks.map((t) =>
              t.id === taskId ? { ...t, subtasks: [...t.subtasks, res.subtask] } : t
            ),
          }
        : prev
    );
  };

  const handleToggleSubtask = async (taskId: string, subId: string, completed: boolean) => {
    setSnapshot((prev) =>
      prev
        ? {
            ...prev,
            tasks: prev.tasks.map((t) =>
              t.id === taskId
                ? { ...t, subtasks: t.subtasks.map((s) => (s.id === subId ? { ...s, completed } : s)) }
                : t
            ),
          }
        : prev
    );
    await apiRequest(`/api/tasks/${taskId}/subtasks/${subId}`, {
      method: 'PATCH',
      body: JSON.stringify({ completed }),
    });
  };

  // ============== CALENDAR HANDLERS ==============
  const handleCreateEvent = async (payload: {
    title: string;
    description: string;
    category: string;
    location: string;
    startTime: string;
    endTime: string;
    recurrence: RecurrenceRule;
    reminderMinutes: number;
  }) => {
    if (isOffline) {
      const temp: CalendarEvent = {
        id: `offline_${crypto.randomUUID()}`,
        ...payload,
        allDay: false,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      setSnapshot((prev) => (prev ? { ...prev, events: [...prev.events, temp] } : prev));
      queueMutation({ method: 'POST', endpoint: '/api/calendar', body: payload, label: `Schedule event: ${payload.title}` });
      showToast('Event queued offline.');
      return;
    }
    const res = await apiRequest<{ event: CalendarEvent }>('/api/calendar', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setSnapshot((prev) => (prev ? { ...prev, events: [...prev.events, res.event] } : prev));
  };

  const handleUpdateEvent = async (id: string, updates: Partial<CalendarEvent>) => {
    setSnapshot((prev) =>
      prev
        ? {
            ...prev,
            events: prev.events.map((e) => (e.id === id ? { ...e, ...updates, updatedAt: new Date().toISOString() } : e)),
          }
        : prev
    );
    if (isOffline) {
      queueMutation({ method: 'PATCH', endpoint: `/api/calendar/${id}`, body: updates, label: 'Update event' });
      return;
    }
    const res = await apiRequest<{ event: CalendarEvent }>(`/api/calendar/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(updates),
    });
    setSnapshot((prev) =>
      prev ? { ...prev, events: prev.events.map((e) => (e.id === id ? res.event : e)) } : prev
    );
  };

  const handleDeleteEvent = async (id: string) => {
    setSnapshot((prev) => (prev ? { ...prev, events: prev.events.filter((e) => e.id !== id) } : prev));
    if (isOffline) {
      queueMutation({ method: 'DELETE', endpoint: `/api/calendar/${id}`, label: 'Delete event' });
      return;
    }
    await apiRequest(`/api/calendar/${id}`, { method: 'DELETE' });
  };

  // ============== NOTES HANDLERS ==============
  const handleCreateNote = async (payload: {
    title: string;
    content: string;
    folder: string;
    tags: string[];
  }): Promise<NoteItem> => {
    if (isOffline) {
      const temp: NoteItem = {
        id: `offline_${crypto.randomUUID()}`,
        ...payload,
        favorite: false,
        archived: false,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      setSnapshot((prev) => (prev ? { ...prev, notes: [temp, ...prev.notes] } : prev));
      queueMutation({ method: 'POST', endpoint: '/api/notes', body: payload, label: 'Create note' });
      return temp;
    }
    const res = await apiRequest<{ note: NoteItem }>('/api/notes', { method: 'POST', body: JSON.stringify(payload) });
    setSnapshot((prev) => (prev ? { ...prev, notes: [res.note, ...prev.notes] } : prev));
    return res.note;
  };

  const handleUpdateNote = async (id: string, updates: Partial<NoteItem>) => {
    setSnapshot((prev) =>
      prev
        ? {
            ...prev,
            notes: prev.notes.map((n) => (n.id === id ? { ...n, ...updates, updatedAt: new Date().toISOString() } : n)),
          }
        : prev
    );
    if (isOffline) {
      queueMutation({ method: 'PATCH', endpoint: `/api/notes/${id}`, body: updates, label: 'Update note' });
      return;
    }
    await apiRequest(`/api/notes/${id}`, { method: 'PATCH', body: JSON.stringify(updates) });
  };

  const handleDeleteNote = async (id: string) => {
    setSnapshot((prev) => (prev ? { ...prev, notes: prev.notes.filter((n) => n.id !== id) } : prev));
    if (isOffline) {
      queueMutation({ method: 'DELETE', endpoint: `/api/notes/${id}`, label: 'Delete note' });
      return;
    }
    await apiRequest(`/api/notes/${id}`, { method: 'DELETE' });
  };

  // ============== FINANCE HANDLERS ==============
  const handleCreateAccount = async (payload: {
    name: string;
    accountType: FinanceAccount['accountType'];
    balanceCents: number;
  }) => {
    const res = await apiRequest<{ account: FinanceAccount }>('/api/finance/accounts', {
      method: 'POST',
      body: JSON.stringify({ ...payload, currency: snapshot.preferences.currency }),
    });
    setSnapshot((prev) => (prev ? { ...prev, accounts: [...prev.accounts, res.account] } : prev));
  };

  const handleCreateTransaction = async (payload: {
    accountId: string;
    type: 'income' | 'expense';
    amountCents: number;
    category: string;
    description: string;
    occurredOn: string;
    recurrence: RecurrenceRule;
  }) => {
    if (isOffline) {
      queueMutation({ method: 'POST', endpoint: '/api/finance/transactions', body: payload, label: 'Log transaction' });
      showToast('Transaction queued for offline sync.');
      return;
    }
    const res = await apiRequest<{ transaction: WorkspaceSnapshot['transactions'][number]; accounts: FinanceAccount[] }>(
      '/api/finance/transactions',
      { method: 'POST', body: JSON.stringify(payload) }
    );
    setSnapshot((prev) =>
      prev ? { ...prev, transactions: [res.transaction, ...prev.transactions], accounts: res.accounts } : prev
    );
  };

  const handleDeleteTransaction = async (id: string) => {
    const res = await apiRequest<{ accounts: FinanceAccount[] }>(`/api/finance/transactions/${id}`, {
      method: 'DELETE',
    });
    setSnapshot((prev) =>
      prev
        ? {
            ...prev,
            transactions: prev.transactions.filter((t) => t.id !== id),
            accounts: res.accounts,
          }
        : prev
    );
  };

  const handleSetBudget = async (payload: { category: string; month: string; limitCents: number }) => {
    const res = await apiRequest<{ budgets: WorkspaceSnapshot['budgets'] }>('/api/finance/budgets', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setSnapshot((prev) => (prev ? { ...prev, budgets: res.budgets } : prev));
  };

  const handleDownloadCsv = async () => {
    const csvText = await apiRequest<string>('/api/finance/export.csv');
    const blob = new Blob([csvText], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'smartlife-transactions.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCreateSavingsGoal = async (payload: {
    name: string;
    targetCents: number;
    currentCents: number;
    targetDate: string | null;
    category: string;
  }) => {
    const res = await apiRequest<{ goal: SavingsGoal }>('/api/finance/goals', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setSnapshot((prev) =>
      prev ? { ...prev, savingsGoals: [res.goal, ...(prev.savingsGoals ?? [])] } : prev
    );
    showToast(`Created savings goal: ${res.goal.name}`);
  };

  const handleContributeGoal = async (goalId: string, amountCents: number) => {
    const res = await apiRequest<{ goal: SavingsGoal }>(`/api/finance/goals/${goalId}/contribute`, {
      method: 'POST',
      body: JSON.stringify({ amountCents }),
    });
    setSnapshot((prev) =>
      prev
        ? {
            ...prev,
            savingsGoals: (prev.savingsGoals ?? []).map((g) => (g.id === goalId ? res.goal : g)),
          }
        : prev
    );
    showToast('Added contribution to savings goal.');
  };

  const handleDeleteSavingsGoal = async (goalId: string) => {
    setSnapshot((prev) =>
      prev ? { ...prev, savingsGoals: (prev.savingsGoals ?? []).filter((g) => g.id !== goalId) } : prev
    );
    await apiRequest(`/api/finance/goals/${goalId}`, { method: 'DELETE' });
  };

  // ============== HABIT HANDLERS ==============
  const handleCreateHabit = async (payload: {
    name: string;
    category: string;
    targetPerWeek: number;
    reminderTime: string | null;
  }) => {
    const res = await apiRequest<{ habit: HabitItem }>('/api/habits', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setSnapshot((prev) => (prev ? { ...prev, habits: [...prev.habits, res.habit] } : prev));
  };

  const handleToggleHabitDate = async (habitId: string, date: string) => {
    if (isOffline) {
      setSnapshot((prev) =>
        prev
          ? {
              ...prev,
              habits: prev.habits.map((h) => {
                if (h.id !== habitId) return h;
                const exists = h.completedDates.includes(date);
                const nextDates = exists ? h.completedDates.filter((d) => d !== date) : [...h.completedDates, date];
                return { ...h, completedDates: nextDates };
              }),
            }
          : prev
      );
      queueMutation({ method: 'POST', endpoint: `/api/habits/${habitId}/toggle`, body: { date }, label: 'Habit check-in' });
      return;
    }
    const res = await apiRequest<{ habit: HabitItem }>(`/api/habits/${habitId}/toggle`, {
      method: 'POST',
      body: JSON.stringify({ date }),
    });
    setSnapshot((prev) =>
      prev ? { ...prev, habits: prev.habits.map((h) => (h.id === habitId ? res.habit : h)) } : prev
    );
  };

  const handleDeleteHabit = async (habitId: string) => {
    setSnapshot((prev) => (prev ? { ...prev, habits: prev.habits.filter((h) => h.id !== habitId) } : prev));
    await apiRequest(`/api/habits/${habitId}`, { method: 'DELETE' });
  };

  // ============== SETTINGS & EXPORT ==============
  const handleUpdateProfile = async (updates: { fullName: string; roleTitle: string }) => {
    const res = await apiRequest<{ user: WorkspaceSnapshot['user'] }>('/api/settings/profile', {
      method: 'PATCH',
      body: JSON.stringify(updates),
    });
    setSnapshot((prev) => (prev ? { ...prev, user: res.user } : prev));
  };

  const handleUpdatePreferences = async (updates: Partial<UserPreferences>) => {
    setSnapshot((prev) => (prev ? { ...prev, preferences: { ...prev.preferences, ...updates } } : prev));
    if (!isOffline) {
      const res = await apiRequest<{ preferences: UserPreferences }>('/api/settings/preferences', {
        method: 'PATCH',
        body: JSON.stringify(updates),
      });
      setSnapshot((prev) => (prev ? { ...prev, preferences: res.preferences } : prev));
    }
  };

  const handleExportWorkspace = async () => {
    const data = isOffline ? snapshot : await apiRequest<WorkspaceSnapshot>('/api/export/workspace.json');
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'smartlife-workspace-export.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleRestoreBackup = async (jsonText: string) => {
    const parsed = JSON.parse(jsonText) as Record<string, unknown>;
    const payload = {
      tasks: Array.isArray(parsed.tasks) ? parsed.tasks : [],
      notes: Array.isArray(parsed.notes) ? parsed.notes : [],
      links: Array.isArray(parsed.links) ? parsed.links : [],
    };
    const res = await apiRequest<{
      imported: { tasks: number; notes: number; links: number };
      snapshot: WorkspaceSnapshot;
    }>('/api/workspace/restore', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setSnapshot(res.snapshot);
    showToast(`Restored ${res.imported.tasks} tasks, ${res.imported.notes} notes, ${res.imported.links} links.`);
    return res.imported;
  };

  const handleDeleteAccount = async () => {
    await apiRequest('/api/auth/account', { method: 'DELETE' });
    setAuthToken(null);
    setSnapshot(null);
  };

  const handleMarkNotificationsRead = async () => {
    setSnapshot((prev) =>
      prev ? { ...prev, notifications: prev.notifications.map((n) => ({ ...n, read: true })) } : prev
    );
    if (!isOffline) {
      await apiRequest('/api/notifications/read-all', { method: 'PATCH' });
    }
  };

  const handleMarkOneNotificationRead = async (id: string) => {
    setSnapshot((prev) =>
      prev
        ? {
            ...prev,
            notifications: prev.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
          }
        : prev
    );
    if (!isOffline) {
      await apiRequest(`/api/notifications/${id}/read`, { method: 'PATCH' });
    }
  };

  const handleClearReadNotifications = async () => {
    setSnapshot((prev) =>
      prev ? { ...prev, notifications: prev.notifications.filter((n) => !n.read) } : prev
    );
    if (!isOffline) {
      await apiRequest('/api/notifications/clear-read', { method: 'DELETE' });
    }
  };

  const unreadCount = snapshot.notifications.filter((n) => !n.read).length;

  // ============== SMART LINKS HANDLERS ==============
  const handleCreateLink = async (payload: {
    title: string;
    url: string;
    description: string;
    category: SmartLink['category'];
    pinned: boolean;
  }) => {
    if (isOffline) {
      const temp: SmartLink = {
        id: `offline_${crypto.randomUUID()}`,
        ...payload,
        clicks: 0,
        createdAt: new Date().toISOString(),
      };
      setSnapshot((prev) => (prev ? { ...prev, links: [temp, ...(prev.links ?? [])] } : prev));
      queueMutation({ method: 'POST', endpoint: '/api/links', body: payload, label: `Add link: ${payload.title}` });
      showToast('Smart link queued offline.');
      return;
    }
    const res = await apiRequest<{ link: SmartLink }>('/api/links', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setSnapshot((prev) => (prev ? { ...prev, links: [res.link, ...(prev.links ?? [])] } : prev));
    showToast(`Saved link: ${res.link.title}`);
  };

  const handleTogglePinLink = async (link: SmartLink) => {
    const nextPinned = !link.pinned;
    setSnapshot((prev) =>
      prev
        ? {
            ...prev,
            links: (prev.links ?? []).map((l) => (l.id === link.id ? { ...l, pinned: nextPinned } : l)),
          }
        : prev
    );
    if (isOffline) {
      queueMutation({
        method: 'PATCH',
        endpoint: `/api/links/${link.id}`,
        body: { pinned: nextPinned },
        label: `Update link pin: ${link.title}`,
      });
      return;
    }
    const res = await apiRequest<{ link: SmartLink }>(`/api/links/${link.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ pinned: nextPinned }),
    });
    setSnapshot((prev) =>
      prev
        ? {
            ...prev,
            links: (prev.links ?? []).map((l) => (l.id === link.id ? res.link : l)),
          }
        : prev
    );
  };

  const handleRecordLinkClick = async (linkId: string) => {
    setSnapshot((prev) =>
      prev
        ? {
            ...prev,
            links: (prev.links ?? []).map((l) => (l.id === linkId ? { ...l, clicks: l.clicks + 1 } : l)),
          }
        : prev
    );
    if (isOffline) return;
    try {
      await apiRequest(`/api/links/${linkId}/click`, { method: 'POST' });
    } catch {
      // ignore non-critical click counter errors
    }
  };

  const handleOpenLinkFromPalette = (linkId: string, url: string) => {
    void handleRecordLinkClick(linkId);
    try {
      const parsed = new URL(url);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.target = '_blank';
        anchor.rel = 'noopener noreferrer';
        anchor.click();
      }
    } catch {
      // ignore invalid URL
    }
  };

  const handleDeleteLink = async (id: string) => {
    setSnapshot((prev) =>
      prev ? { ...prev, links: (prev.links ?? []).filter((l) => l.id !== id) } : prev
    );
    if (isOffline) {
      queueMutation({ method: 'DELETE', endpoint: `/api/links/${id}`, label: 'Delete link' });
      return;
    }
    await apiRequest(`/api/links/${id}`, { method: 'DELETE' });
  };

  // ============== AI ASSISTANT WORKSPACE ACTIONS ==============
  const handleCreateTaskFromAi = async (title: string, description: string) => {
    await handleCreateTask({
      title,
      description,
      category: 'Work',
      tags: ['ai-plan'],
      priority: 'high',
      dueDate: todayIsoDate(),
      recurrence: 'none',
    });
    showToast('AI follow-up saved to Tasks.');
  };

  const handleScheduleFocusFromAi = async (title: string) => {
    const start = new Date();
    start.setMinutes(0, 0, 0);
    start.setHours(start.getHours() + 1);
    const end = new Date(start.getTime() + 60 * 60 * 1000);
    await handleCreateEvent({
      title,
      description: 'Deep work block generated from SmartLife AI.',
      category: 'Focus',
      location: 'Workspace',
      startTime: start.toISOString(),
      endTime: end.toISOString(),
      recurrence: 'none',
      reminderMinutes: 10,
    });
    showToast('Scheduled 1-hour focus session on Calendar.');
  };

  const handleAddCustomBlooper = (title: string, scene: string) => {
    const entry: BlooperItem = {
      id: `custom-${crypto.randomUUID()}`,
      title,
      scene,
      takeLabel: 'Custom Take · You',
      source: 'custom',
    };
    setCustomBloopers((prev) => [entry, ...prev]);
    showToast('Added your outtake to the Blooper Reel!');
  };

  const links = snapshot.links ?? [];
  const activeTaskCount = snapshot.tasks.filter((t) => t.status === 'pending' || t.status === 'in_progress').length;
  const remainingHabitCount = snapshot.habits.filter((h) => !h.completedDates.includes(todayIsoDate())).length;

  const navCountFor = (tabId: NavTab): number | null => {
    if (tabId === 'tasks' && activeTaskCount > 0) return activeTaskCount;
    if (tabId === 'habits' && remainingHabitCount > 0) return remainingHabitCount;
    if (tabId === 'links' && links.length > 0) return links.length;
    return null;
  };

  return (
    <MotionConfig reducedMotion="user">
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 z-30">
        <div className="h-16 px-6 flex items-center justify-between border-b border-slate-100 dark:border-slate-800">
          <a
            href="#home"
            onClick={(e) => {
              e.preventDefault();
              navigateTab('home');
            }}
            className="text-lg font-bold tracking-tight font-display text-slate-900 dark:text-white whitespace-nowrap hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
          >
            SmartLife
          </a>
          <button
            type="button"
            onClick={() => setCommandOpen(true)}
            title="Quick Jump (Cmd/Ctrl + K)"
            className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 text-[11px] font-mono text-slate-500 dark:text-slate-400 hover:border-blue-400 hover:text-blue-600 transition-colors"
          >
            ⌘K
          </button>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            const badgeCount = navCountFor(item.id);
            return (
              <a
                key={item.id}
                href={`#${item.id}`}
                onClick={(e) => {
                  e.preventDefault();
                  navigateTab(item.id);
                }}
                className={`relative w-full px-3 py-2.5 rounded-lg text-sm font-medium flex items-center justify-between gap-2 transition-colors whitespace-nowrap ${
                  active
                    ? 'text-blue-700 dark:text-blue-300'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="activeNavIndicator"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-lg bg-blue-50 dark:bg-blue-950/60 -z-0"
                  />
                )}
                <span className="flex items-center gap-3 min-w-0 relative z-10">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {badgeCount !== null && (
                  <span className="relative z-10 text-[11px] font-mono tabular-nums text-slate-400 dark:text-slate-500">
                    {badgeCount}
                  </span>
                )}
              </a>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-100 dark:border-slate-800">
          <button
            type="button"
            onClick={() => navigateTab('settings')}
            className="w-full flex items-center gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50 p-2 rounded-lg transition-colors"
          >
            <img
              src={snapshot.user.avatarUrl}
              alt={snapshot.user.fullName}
              referrerPolicy="no-referrer"
              className="w-9 h-9 rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0"
            />
            <div className="min-w-0">
              <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                {snapshot.user.fullName}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {snapshot.user.roleTitle}
              </div>
            </div>
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-950/50" onClick={() => setMobileMenuOpen(false)} />
          <aside className="relative w-64 max-w-[80vw] bg-white dark:bg-slate-900 h-full flex flex-col border-r border-slate-200 dark:border-slate-800 z-10">
            <div className="h-16 px-5 flex items-center justify-between border-b border-slate-100 dark:border-slate-800">
              <span className="text-lg font-bold font-display">SmartLife</span>
              <button
                type="button"
                aria-label="Close navigation"
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                const badgeCount = navCountFor(item.id);
                return (
                  <a
                    key={item.id}
                    href={`#${item.id}`}
                    onClick={(e) => {
                      e.preventDefault();
                      navigateTab(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full px-3 py-2.5 rounded-lg text-sm font-medium flex items-center justify-between gap-2 ${
                      active
                        ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {badgeCount !== null && (
                      <span className="text-[11px] font-mono tabular-nums text-slate-400">{badgeCount}</span>
                    )}
                  </a>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="h-16 sticky top-0 z-20 bg-white/95 dark:bg-slate-900/95 backdrop-blur border-b border-slate-200 dark:border-slate-800 px-4 md:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="Open navigation menu"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="text-sm font-medium text-slate-600 dark:text-slate-300 truncate">
              <a
                href="#home"
                onClick={(e) => {
                  e.preventDefault();
                  navigateTab('home');
                }}
                className="hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
              >
                SmartLife
              </a>{' '}
              /{' '}
              <span className="text-slate-900 dark:text-white font-semibold">
                {NAV_ITEMS.find((n) => n.id === activeTab)?.label}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {/* Command Palette Launcher */}
            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/60 hover:border-blue-400 dark:hover:border-blue-500 text-slate-600 dark:text-slate-300 text-xs font-medium inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors"
            >
              <Search className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Jump & Search</span>
              <kbd className="hidden sm:inline font-mono text-[10px] text-slate-400">⌘K</kbd>
            </button>

            {/* Blooper Reel Trigger */}
            <motion.button
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.96 }}
              type="button"
              onClick={() => setBlooperOpen(true)}
              className="px-3 py-1.5 rounded-lg border border-amber-300/80 dark:border-amber-800/80 bg-amber-50/70 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Clapperboard className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Bloopers</span>
            </motion.button>

            {/* Offline Simulator & Sync Trigger */}
            <button
              type="button"
              onClick={() => setSimulatedOffline((v) => !v)}
              title={isOffline ? 'Switch back to Online & Sync' : 'Test Offline Mode'}
              className={`px-3 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                isOffline
                  ? 'border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300'
                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              {isOffline ? <CloudOff className="w-3.5 h-3.5" /> : <Cloud className="w-3.5 h-3.5" />}
              <span>{isOffline ? `Offline (${outbox.length} queued)` : 'Synced'}</span>
            </button>

            {outbox.length > 0 && !isOffline && (
              <button
                type="button"
                onClick={flushOutbox}
                disabled={syncing}
                className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
                <span>Sync ({outbox.length})</span>
              </button>
            )}

            <button
              type="button"
              aria-label="Toggle dark mode"
              onClick={() =>
                handleUpdatePreferences({
                  theme: snapshot.preferences.theme === 'dark' ? 'light' : 'dark',
                })
              }
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              {snapshot.preferences.theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <div className="relative">
              <button
                type="button"
                aria-label="Notifications"
                onClick={() => setNotificationsOpen((v) => !v)}
                className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 relative"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 min-w-4 h-4 px-1 rounded-full bg-blue-600 text-white text-[10px] font-mono flex items-center justify-center">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notificationsOpen && (
                <div className="absolute right-0 mt-2 w-80 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-lg p-4 z-40">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">Notifications</span>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={handleMarkNotificationsRead}
                        className="text-xs text-blue-600 dark:text-blue-400 hover:underline"
                      >
                        Mark all read
                      </button>
                      <button
                        type="button"
                        onClick={handleClearReadNotifications}
                        className="text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                      >
                        Clear read
                      </button>
                    </div>
                  </div>
                  <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-64 overflow-y-auto">
                    {snapshot.notifications.length === 0 ? (
                      <p className="py-6 text-center text-xs text-slate-500">No notifications.</p>
                    ) : (
                      snapshot.notifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => !n.read && handleMarkOneNotificationRead(n.id)}
                          className={`w-full text-left py-2.5 transition-opacity ${n.read ? 'opacity-60' : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'}`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-medium text-slate-900 dark:text-slate-100">{n.title}</span>
                            {!n.read && <span className="text-[10px] font-mono text-blue-600 dark:text-blue-400">New</span>}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{n.body}</div>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Toast */}
        <AnimatePresence>
          {toast && (
            <motion.div
              initial={{ opacity: 0, y: 16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.96 }}
              transition={{ duration: 0.18 }}
              className="fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-slate-800 text-white text-xs font-medium shadow-lg border border-slate-700"
            >
              {toast}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Command Palette Modal */}
        <CommandPalette
          open={commandOpen}
          onClose={() => setCommandOpen(false)}
          snapshot={{ ...snapshot, links }}
          onNavigate={navigateTab}
          onOpenLink={handleOpenLinkFromPalette}
          onOpenBloopers={() => setBlooperOpen(true)}
          onToggleTheme={() =>
            handleUpdatePreferences({
              theme: snapshot.preferences.theme === 'dark' ? 'light' : 'dark',
            })
          }
          onAskAiPlan={() => {
            setAiInitialAction({ actionType: 'daily_schedule' });
            navigateTab('assistant');
          }}
        />

        {/* Blooper Reel Modal */}
        <BlooperReelModal
          open={blooperOpen}
          onClose={() => setBlooperOpen(false)}
          tasks={snapshot.tasks}
          habits={snapshot.habits}
          transactions={snapshot.transactions}
          customBloopers={customBloopers}
          onAddCustomBlooper={handleAddCustomBlooper}
        />

        {/* Viewport */}
        <main className="flex-1 p-4 md:p-8 max-w-7xl w-full mx-auto flex flex-col justify-between gap-10">
          <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
          >
          {activeTab === 'home' && (
            <DashboardView
              user={snapshot.user}
              preferences={snapshot.preferences}
              tasks={snapshot.tasks}
              events={snapshot.events}
              transactions={snapshot.transactions}
              budgets={snapshot.budgets}
              habits={snapshot.habits}
              links={links}
              onNavigate={navigateTab}
              onToggleTaskStatus={(task) =>
                handleUpdateTask(task.id, { status: task.status === 'completed' ? 'pending' : 'completed' })
              }
              onToggleHabitToday={(habitId) => handleToggleHabitDate(habitId, todayIsoDate())}
              onAskAiDailyPlan={() => {
                setAiInitialAction({ actionType: 'daily_schedule' });
                navigateTab('assistant');
              }}
              onOpenBloopers={() => setBlooperOpen(true)}
              onOpenLink={handleRecordLinkClick}
              onFocusComplete={showToast}
            />
          )}

          {activeTab === 'tasks' && (
            <TasksView
              tasks={snapshot.tasks}
              onCreateTask={handleCreateTask}
              onUpdateTask={handleUpdateTask}
              onDeleteTask={handleDeleteTask}
              onAddSubtask={handleAddSubtask}
              onToggleSubtask={handleToggleSubtask}
            />
          )}

          {activeTab === 'calendar' && (
            <CalendarView
              events={snapshot.events}
              tasks={snapshot.tasks}
              onCreateEvent={handleCreateEvent}
              onUpdateEvent={handleUpdateEvent}
              onDeleteEvent={handleDeleteEvent}
            />
          )}

          {activeTab === 'notes' && (
            <NotesView
              notes={snapshot.notes}
              onCreateNote={handleCreateNote}
              onUpdateNote={handleUpdateNote}
              onDeleteNote={handleDeleteNote}
              onSummarizeWithAi={(noteId) => {
                setAiInitialAction({ actionType: 'summarize_note', noteId });
                navigateTab('assistant');
              }}
            />
          )}

          {activeTab === 'finance' && (
            <FinanceView
              preferences={snapshot.preferences}
              accounts={snapshot.accounts}
              transactions={snapshot.transactions}
              budgets={snapshot.budgets}
              savingsGoals={snapshot.savingsGoals ?? []}
              onCreateAccount={handleCreateAccount}
              onCreateTransaction={handleCreateTransaction}
              onDeleteTransaction={handleDeleteTransaction}
              onSetBudget={handleSetBudget}
              onCreateSavingsGoal={handleCreateSavingsGoal}
              onContributeGoal={handleContributeGoal}
              onDeleteSavingsGoal={handleDeleteSavingsGoal}
              onDownloadCsv={handleDownloadCsv}
            />
          )}

          {activeTab === 'habits' && (
            <HabitsView
              habits={snapshot.habits}
              onCreateHabit={handleCreateHabit}
              onToggleHabitDate={handleToggleHabitDate}
              onDeleteHabit={handleDeleteHabit}
            />
          )}

          {activeTab === 'links' && (
            <SmartLinksView
              links={links}
              onCreateLink={handleCreateLink}
              onTogglePin={handleTogglePinLink}
              onRecordClick={handleRecordLinkClick}
              onDeleteLink={handleDeleteLink}
            />
          )}

          {activeTab === 'assistant' && (
            <AssistantView
              conversations={snapshot.conversations}
              notes={snapshot.notes}
              initialAction={aiInitialAction}
              onConsumeInitialAction={() => setAiInitialAction(null)}
              onConversationsUpdated={(conversations: AIConversation[]) =>
                setSnapshot((prev) => (prev ? { ...prev, conversations } : prev))
              }
              onCreateTaskFromAi={handleCreateTaskFromAi}
              onScheduleFocusFromAi={handleScheduleFocusFromAi}
            />
          )}

          {activeTab === 'analytics' && (
            <AnalyticsView
              preferences={snapshot.preferences}
              tasks={snapshot.tasks}
              transactions={snapshot.transactions}
              habits={snapshot.habits}
              onExportWorkspace={handleExportWorkspace}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsView
              user={snapshot.user}
              preferences={snapshot.preferences}
              onUpdateProfile={handleUpdateProfile}
              onUpdatePreferences={handleUpdatePreferences}
              onExportWorkspace={handleExportWorkspace}
              onRestoreBackup={handleRestoreBackup}
              onDeleteAccount={handleDeleteAccount}
              onLogout={handleLogout}
            />
          )}
          </motion.div>
          </AnimatePresence>

          {/* Persistent Quick Navigation Footer with Deep Links */}
          <footer className="pt-6 border-t border-slate-200 dark:border-slate-800/80 flex flex-col md:flex-row md:items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              {NAV_ITEMS.map((item) => (
                <a
                  key={item.id}
                  href={`#${item.id}`}
                  onClick={(e) => {
                    e.preventDefault();
                    navigateTab(item.id);
                  }}
                  className={`inline-flex items-center gap-1 transition-colors hover:text-blue-600 dark:hover:text-blue-400 ${
                    activeTab === item.id ? 'text-blue-600 dark:text-blue-400 font-medium' : ''
                  }`}
                >
                  <span>{item.label}</span>
                  <ArrowUpRight className="w-3 h-3 opacity-60" />
                </a>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              className="font-mono text-[11px] text-slate-500 hover:text-blue-600 dark:hover:text-blue-400 transition-colors self-start md:self-auto"
            >
              Press ⌘K to jump anywhere
            </button>
          </footer>
        </main>
      </div>
    </div>
    </MotionConfig>
  );
}
