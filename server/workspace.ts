import { db } from './db.ts';
import type {
  ActivityLogItem,
  AIConversation,
  BudgetItem,
  CalendarEvent,
  FinanceAccount,
  FocusSessionRecord,
  HabitItem,
  NoteItem,
  NotificationItem,
  SavingsGoal,
  SmartLink,
  SubTask,
  TaskItem,
  TransactionItem,
  UserPreferences,
  UserProfile,
  WorkspaceSnapshot,
} from '../src/types/smartlife.ts';

export function computeStreaks(dates: string[]): { currentStreak: number; bestStreak: number } {
  if (dates.length === 0) return { currentStreak: 0, bestStreak: 0 };
  const sorted = Array.from(new Set(dates)).sort(); // ascending YYYY-MM-DD
  const dateSet = new Set(sorted);

  // Best streak
  let best = 0;
  let run = 0;
  let prevMs: number | null = null;
  for (const dStr of sorted) {
    const ms = new Date(`${dStr}T00:00:00Z`).getTime();
    if (prevMs !== null && ms - prevMs === 86400000) {
      run += 1;
    } else {
      run = 1;
    }
    if (run > best) best = run;
    prevMs = ms;
  }

  // Current streak (counting back from today or yesterday)
  const today = new Date();
  const todayStr = today.toISOString().slice(0, 10);
  const yest = new Date(today.getTime() - 86400000);
  const yestStr = yest.toISOString().slice(0, 10);

  let current = 0;
  let cursorMs: number | null = null;
  if (dateSet.has(todayStr)) {
    cursorMs = new Date(`${todayStr}T00:00:00Z`).getTime();
  } else if (dateSet.has(yestStr)) {
    cursorMs = new Date(`${yestStr}T00:00:00Z`).getTime();
  }

  while (cursorMs !== null) {
    const iso = new Date(cursorMs).toISOString().slice(0, 10);
    if (dateSet.has(iso)) {
      current += 1;
      cursorMs -= 86400000;
    } else {
      break;
    }
  }

  return { currentStreak: current, bestStreak: best };
}

export function getUserProfile(userId: string): UserProfile | null {
  const row = db.prepare(`
    SELECT id, email, full_name, avatar_url, role_title, email_verified, created_at
    FROM users WHERE id = ?
  `).get(userId) as Record<string, unknown> | undefined;

  if (!row) return null;
  return {
    id: String(row.id),
    email: String(row.email),
    fullName: String(row.full_name),
    avatarUrl: String(row.avatar_url),
    roleTitle: String(row.role_title),
    emailVerified: Boolean(row.email_verified),
    createdAt: String(row.created_at),
  };
}

const VALID_PALETTES = new Set(['cobalt', 'emerald', 'teal', 'violet', 'amber', 'crimson']);
const VALID_WIDTHS = new Set(['boxed', 'wide', 'full']);
const VALID_DENSITIES = new Set(['compact', 'comfortable', 'spacious']);
const VALID_SCALES = new Set(['90', '100', '110']);

export function getUserPreferences(userId: string): UserPreferences {
  const row = db.prepare(`SELECT * FROM user_preferences WHERE user_id = ?`).get(userId) as Record<string, unknown> | undefined;
  if (!row) {
    return {
      theme: 'light',
      colorPalette: 'cobalt',
      layoutWidth: 'wide',
      displayDensity: 'comfortable',
      uiScale: '100',
      currency: 'USD',
      timezone: 'America/Los_Angeles',
      language: 'English (US)',
      notifyTasks: true,
      notifyBudgetAlerts: true,
      notifyHabitReminders: true,
      weeklyDigest: true,
    };
  }
  const paletteRaw = String(row.color_palette || 'cobalt');
  const widthRaw = String(row.layout_width || 'wide');
  const densityRaw = String(row.display_density || 'comfortable');
  const scaleRaw = String(row.ui_scale || '100');

  return {
    theme: row.theme === 'dark' ? 'dark' : 'light',
    colorPalette: (VALID_PALETTES.has(paletteRaw) ? paletteRaw : 'cobalt') as UserPreferences['colorPalette'],
    layoutWidth: (VALID_WIDTHS.has(widthRaw) ? widthRaw : 'wide') as UserPreferences['layoutWidth'],
    displayDensity: (VALID_DENSITIES.has(densityRaw) ? densityRaw : 'comfortable') as UserPreferences['displayDensity'],
    uiScale: (VALID_SCALES.has(scaleRaw) ? scaleRaw : '100') as UserPreferences['uiScale'],
    currency: (String(row.currency) as UserPreferences['currency']) || 'USD',
    timezone: String(row.timezone),
    language: String(row.language),
    notifyTasks: Boolean(row.notify_tasks),
    notifyBudgetAlerts: Boolean(row.notify_budget_alerts),
    notifyHabitReminders: Boolean(row.notify_habit_reminders),
    weeklyDigest: Boolean(row.weekly_digest),
  };
}

export function getUserTasks(userId: string): TaskItem[] {
  const taskRows = db.prepare(`
    SELECT * FROM tasks WHERE user_id = ? ORDER BY
      CASE status WHEN 'in_progress' THEN 0 WHEN 'pending' THEN 1 WHEN 'completed' THEN 2 ELSE 3 END,
      COALESCE(due_date, '9999-12-31') ASC,
      updated_at DESC
  `).all(userId) as Array<Record<string, unknown>>;

  const subRows = db.prepare(`SELECT * FROM subtasks WHERE user_id = ?`).all(userId) as Array<Record<string, unknown>>;
  const subMap = new Map<string, SubTask[]>();
  for (const s of subRows) {
    const taskId = String(s.task_id);
    const list = subMap.get(taskId) || [];
    list.push({
      id: String(s.id),
      taskId,
      title: String(s.title),
      completed: Boolean(s.completed),
    });
    subMap.set(taskId, list);
  }

  return taskRows.map((t) => ({
    id: String(t.id),
    title: String(t.title),
    description: String(t.description || ''),
    category: String(t.category || 'General'),
    tags: safeParseJsonArray(t.tags_json),
    priority: (String(t.priority) as TaskItem['priority']) || 'medium',
    status: (String(t.status) as TaskItem['status']) || 'pending',
    startDate: t.start_date ? String(t.start_date) : null,
    dueDate: t.due_date ? String(t.due_date) : null,
    reminderAt: t.reminder_at ? String(t.reminder_at) : null,
    recurrence: (String(t.recurrence) as TaskItem['recurrence']) || 'none',
    subtasks: subMap.get(String(t.id)) || [],
    createdAt: String(t.created_at),
    updatedAt: String(t.updated_at),
  }));
}

export function getUserEvents(userId: string): CalendarEvent[] {
  const rows = db.prepare(`
    SELECT * FROM calendar_events WHERE user_id = ? ORDER BY start_time ASC
  `).all(userId) as Array<Record<string, unknown>>;

  return rows.map((e) => ({
    id: String(e.id),
    title: String(e.title),
    description: String(e.description || ''),
    category: String(e.category || 'Work'),
    location: String(e.location || ''),
    startTime: String(e.start_time),
    endTime: String(e.end_time),
    allDay: Boolean(e.all_day),
    recurrence: (String(e.recurrence) as CalendarEvent['recurrence']) || 'none',
    reminderMinutes: Number(e.reminder_minutes ?? 15),
    createdAt: String(e.created_at),
    updatedAt: String(e.updated_at),
  }));
}

export function getUserNotes(userId: string): NoteItem[] {
  const rows = db.prepare(`
    SELECT * FROM notes WHERE user_id = ? ORDER BY favorite DESC, updated_at DESC
  `).all(userId) as Array<Record<string, unknown>>;

  return rows.map((n) => ({
    id: String(n.id),
    title: String(n.title),
    content: String(n.content || ''),
    folder: String(n.folder || 'General'),
    tags: safeParseJsonArray(n.tags_json),
    favorite: Boolean(n.favorite),
    archived: Boolean(n.archived),
    createdAt: String(n.created_at),
    updatedAt: String(n.updated_at),
  }));
}

export function getUserAccounts(userId: string): FinanceAccount[] {
  const rows = db.prepare(`SELECT * FROM finance_accounts WHERE user_id = ? ORDER BY name ASC`).all(userId) as Array<Record<string, unknown>>;
  return rows.map((a) => ({
    id: String(a.id),
    name: String(a.name),
    accountType: (String(a.account_type) as FinanceAccount['accountType']) || 'checking',
    balanceCents: Number(a.balance_cents),
    currency: String(a.currency || 'USD'),
    updatedAt: String(a.updated_at),
  }));
}

export function getUserTransactions(userId: string): TransactionItem[] {
  const rows = db.prepare(`
    SELECT * FROM transactions WHERE user_id = ? ORDER BY occurred_on DESC, created_at DESC
  `).all(userId) as Array<Record<string, unknown>>;
  return rows.map((tx) => ({
    id: String(tx.id),
    accountId: String(tx.account_id),
    type: tx.type === 'income' ? 'income' : 'expense',
    amountCents: Number(tx.amount_cents),
    category: String(tx.category),
    description: String(tx.description || ''),
    occurredOn: String(tx.occurred_on),
    recurrence: (String(tx.recurrence) as TransactionItem['recurrence']) || 'none',
    createdAt: String(tx.created_at),
  }));
}

export function getUserBudgets(userId: string): BudgetItem[] {
  const rows = db.prepare(`SELECT * FROM budgets WHERE user_id = ? ORDER BY month DESC, category ASC`).all(userId) as Array<Record<string, unknown>>;
  return rows.map((b) => ({
    id: String(b.id),
    category: String(b.category),
    month: String(b.month),
    limitCents: Number(b.limit_cents),
  }));
}

export function getUserHabits(userId: string): HabitItem[] {
  const rows = db.prepare(`SELECT * FROM habits WHERE user_id = ? ORDER BY created_at ASC`).all(userId) as Array<Record<string, unknown>>;
  const logs = db.prepare(`SELECT habit_id, completed_on FROM habit_logs WHERE user_id = ?`).all(userId) as Array<Record<string, unknown>>;

  const logMap = new Map<string, string[]>();
  for (const l of logs) {
    const hId = String(l.habit_id);
    const list = logMap.get(hId) || [];
    list.push(String(l.completed_on));
    logMap.set(hId, list);
  }

  return rows.map((h) => {
    const completedDates = (logMap.get(String(h.id)) || []).sort();
    const { currentStreak, bestStreak } = computeStreaks(completedDates);
    return {
      id: String(h.id),
      name: String(h.name),
      category: String(h.category || 'Health'),
      targetPerWeek: Number(h.target_per_week ?? 5),
      reminderTime: h.reminder_time ? String(h.reminder_time) : null,
      createdAt: String(h.created_at),
      completedDates,
      currentStreak,
      bestStreak,
    };
  });
}

export function getUserNotifications(userId: string): NotificationItem[] {
  const rows = db.prepare(`SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 50`).all(userId) as Array<Record<string, unknown>>;
  return rows.map((n) => ({
    id: String(n.id),
    title: String(n.title),
    body: String(n.body),
    category: (String(n.category) as NotificationItem['category']) || 'system',
    read: Boolean(n.read),
    createdAt: String(n.created_at),
  }));
}

export function getUserConversations(userId: string): AIConversation[] {
  const rows = db.prepare(`SELECT * FROM ai_conversations WHERE user_id = ? ORDER BY updated_at DESC`).all(userId) as Array<Record<string, unknown>>;
  return rows.map((c) => ({
    id: String(c.id),
    title: String(c.title),
    createdAt: String(c.created_at),
    updatedAt: String(c.updated_at),
  }));
}

export function getUserLinks(userId: string): SmartLink[] {
  const rows = db
    .prepare(`SELECT * FROM smart_links WHERE user_id = ? ORDER BY pinned DESC, clicks DESC, created_at DESC`)
    .all(userId) as Array<Record<string, unknown>>;
  return rows.map((l) => ({
    id: String(l.id),
    title: String(l.title),
    url: String(l.url),
    description: String(l.description || ''),
    category: (String(l.category) as SmartLink['category']) || 'Work',
    pinned: Boolean(l.pinned),
    clicks: Number(l.clicks ?? 0),
    createdAt: String(l.created_at),
  }));
}

export function getUserSavingsGoals(userId: string): SavingsGoal[] {
  const rows = db
    .prepare(`SELECT * FROM savings_goals WHERE user_id = ? ORDER BY created_at DESC`)
    .all(userId) as Array<Record<string, unknown>>;
  return rows.map((g) => ({
    id: String(g.id),
    name: String(g.name),
    targetCents: Number(g.target_cents),
    currentCents: Number(g.current_cents ?? 0),
    targetDate: g.target_date ? String(g.target_date) : null,
    category: String(g.category || 'Savings'),
    createdAt: String(g.created_at),
  }));
}

export function getUserFocusSessions(userId: string): FocusSessionRecord[] {
  const rows = db
    .prepare(`SELECT * FROM focus_sessions WHERE user_id = ? ORDER BY completed_at DESC LIMIT 40`)
    .all(userId) as Array<Record<string, unknown>>;
  return rows.map((f) => ({
    id: String(f.id),
    taskId: f.task_id ? String(f.task_id) : null,
    label: String(f.label),
    durationMinutes: Number(f.duration_minutes),
    completedAt: String(f.completed_at),
  }));
}

export function getUserActivityLogs(userId: string): ActivityLogItem[] {
  const rows = db
    .prepare(`SELECT * FROM activity_logs WHERE user_id = ? ORDER BY created_at DESC LIMIT 40`)
    .all(userId) as Array<Record<string, unknown>>;
  return rows.map((a) => ({
    id: String(a.id),
    action: String(a.action),
    entityType: String(a.entity_type),
    summary: String(a.summary),
    createdAt: String(a.created_at),
  }));
}

export function getWorkspaceSnapshot(userId: string): WorkspaceSnapshot | null {
  const user = getUserProfile(userId);
  if (!user) return null;
  return {
    user,
    preferences: getUserPreferences(userId),
    tasks: getUserTasks(userId),
    events: getUserEvents(userId),
    notes: getUserNotes(userId),
    accounts: getUserAccounts(userId),
    transactions: getUserTransactions(userId),
    budgets: getUserBudgets(userId),
    savingsGoals: getUserSavingsGoals(userId),
    habits: getUserHabits(userId),
    focusSessions: getUserFocusSessions(userId),
    activityLogs: getUserActivityLogs(userId),
    notifications: getUserNotifications(userId),
    conversations: getUserConversations(userId),
    links: getUserLinks(userId),
    syncedAt: new Date().toISOString(),
  };
}

function safeParseJsonArray(raw: unknown): string[] {
  if (typeof raw !== 'string') return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}
