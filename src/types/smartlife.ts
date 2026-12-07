export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent';
export type TaskStatus = 'pending' | 'in_progress' | 'completed' | 'archived';
export type RecurrenceRule = 'none' | 'daily' | 'weekly' | 'monthly';

export interface UserProfile {
  id: string;
  email: string;
  fullName: string;
  avatarUrl: string;
  roleTitle: string;
  emailVerified: boolean;
  createdAt: string;
}

export type ColorPalette = 'cobalt' | 'emerald' | 'teal' | 'violet' | 'amber' | 'crimson';
export type LayoutWidth = 'boxed' | 'wide' | 'full';
export type DisplayDensity = 'compact' | 'comfortable' | 'spacious';
export type UiScale = '90' | '100' | '110';

export interface UserPreferences {
  theme: 'light' | 'dark';
  colorPalette: ColorPalette;
  layoutWidth: LayoutWidth;
  displayDensity: DisplayDensity;
  uiScale: UiScale;
  currency: 'USD' | 'EUR' | 'GBP' | 'INR' | 'CAD';
  timezone: string;
  language: string;
  notifyTasks: boolean;
  notifyBudgetAlerts: boolean;
  notifyHabitReminders: boolean;
  weeklyDigest: boolean;
}

export interface UserSessionInfo {
  id: string;
  deviceLabel: string;
  createdAt: string;
  lastActiveAt: string;
  expiresAt: string;
  isCurrent: boolean;
}

export interface SubTask {
  id: string;
  taskId: string;
  title: string;
  completed: boolean;
}

export interface TaskItem {
  id: string;
  title: string;
  description: string;
  category: string;
  tags: string[];
  priority: TaskPriority;
  status: TaskStatus;
  startDate: string | null;
  dueDate: string | null;
  reminderAt: string | null;
  recurrence: RecurrenceRule;
  subtasks: SubTask[];
  createdAt: string;
  updatedAt: string;
}

export interface CalendarEvent {
  id: string;
  title: string;
  description: string;
  category: string;
  location: string;
  startTime: string;
  endTime: string;
  allDay: boolean;
  recurrence: RecurrenceRule;
  reminderMinutes: number;
  createdAt: string;
  updatedAt: string;
}

export interface NoteItem {
  id: string;
  title: string;
  content: string;
  folder: string;
  tags: string[];
  favorite: boolean;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface FinanceAccount {
  id: string;
  name: string;
  accountType: 'checking' | 'savings' | 'credit' | 'cash';
  balanceCents: number;
  currency: string;
  updatedAt: string;
}

export interface TransactionItem {
  id: string;
  accountId: string;
  type: 'income' | 'expense';
  amountCents: number;
  category: string;
  description: string;
  occurredOn: string;
  recurrence: RecurrenceRule;
  createdAt: string;
}

export interface BudgetItem {
  id: string;
  category: string;
  month: string; // YYYY-MM
  limitCents: number;
}

export interface HabitItem {
  id: string;
  name: string;
  category: string;
  targetPerWeek: number;
  reminderTime: string | null;
  createdAt: string;
  completedDates: string[]; // YYYY-MM-DD
  currentStreak: number;
  bestStreak: number;
}

export interface AIConversation {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
}

export interface AIMessage {
  id: string;
  conversationId: string;
  role: 'user' | 'assistant';
  content: string;
  actionType?: string | null;
  createdAt: string;
}

export interface NotificationItem {
  id: string;
  title: string;
  body: string;
  category: 'task' | 'calendar' | 'finance' | 'habit' | 'system';
  read: boolean;
  createdAt: string;
}

export interface SmartLink {
  id: string;
  title: string;
  url: string;
  description: string;
  category: 'Work' | 'Docs' | 'Finance' | 'Health' | 'Tools' | 'Personal';
  pinned: boolean;
  clicks: number;
  createdAt: string;
}

export interface SavingsGoal {
  id: string;
  name: string;
  targetCents: number;
  currentCents: number;
  targetDate: string | null;
  category: string;
  createdAt: string;
}

export interface FocusSessionRecord {
  id: string;
  taskId: string | null;
  label: string;
  durationMinutes: number;
  completedAt: string;
}

export interface ActivityLogItem {
  id: string;
  action: string;
  entityType: string;
  summary: string;
  createdAt: string;
}

export interface WorkspaceSnapshot {
  user: UserProfile;
  preferences: UserPreferences;
  tasks: TaskItem[];
  events: CalendarEvent[];
  notes: NoteItem[];
  accounts: FinanceAccount[];
  transactions: TransactionItem[];
  budgets: BudgetItem[];
  savingsGoals: SavingsGoal[];
  habits: HabitItem[];
  focusSessions?: FocusSessionRecord[];
  activityLogs?: ActivityLogItem[];
  notifications: NotificationItem[];
  conversations: AIConversation[];
  links: SmartLink[];
  syncedAt: string;
}

export interface OfflineMutation {
  id: string;
  method: 'POST' | 'PATCH' | 'DELETE';
  endpoint: string;
  body?: unknown;
  queuedAt: string;
  label: string;
}
