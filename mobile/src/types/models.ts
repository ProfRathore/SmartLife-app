export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent';
export type TaskStatus = 'pending' | 'in_progress' | 'completed' | 'archived';
export type RecurrenceRule = 'none' | 'daily' | 'weekly' | 'monthly';
export type CurrencyCode = 'USD' | 'EUR' | 'GBP' | 'INR' | 'CAD';

export interface UserProfile {
  id: string;
  email: string;
  fullName: string;
  roleTitle: string;
  emailVerified: boolean;
  createdAt: string;
}

export interface UserPreferences {
  theme: 'light' | 'dark';
  currency: CurrencyCode;
  timezone: string;
  language: string;
  notifyTasks: boolean;
  notifyBudgetAlerts: boolean;
  notifyHabitReminders: boolean;
  weeklyDigest: boolean;
  biometricLockEnabled: boolean;
  dashboardWidgets: string[];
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
  dependsOnTaskId: string | null;
  attachmentUri: string | null;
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

export interface NoteVersion {
  id: string;
  noteId: string;
  title: string;
  content: string;
  savedAt: string;
}

export interface NoteItem {
  id: string;
  title: string;
  content: string;
  folder: string;
  tags: string[];
  favorite: boolean;
  archived: boolean;
  attachmentUri: string | null;
  versions?: NoteVersion[];
  createdAt: string;
  updatedAt: string;
}

export interface HabitItem {
  id: string;
  name: string;
  category: string;
  targetPerWeek: number;
  reminderTime: string | null;
  createdAt: string;
  completedDates: string[];
  currentStreak: number;
  bestStreak: number;
}

export interface FinanceAccount {
  id: string;
  name: string;
  accountType: 'checking' | 'savings' | 'credit' | 'cash';
  balanceCents: number;
  currency: CurrencyCode;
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
  month: string;
  limitCents: number;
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

export interface FocusSession {
  id: string;
  taskId: string | null;
  label: string;
  durationMinutes: number;
  completedAt: string;
}

export interface AchievementBadge {
  id: string;
  code: string;
  title: string;
  description: string;
  unlocked: boolean;
  progress: number;
  target: number;
}

export interface ActivityLogEntry {
  id: string;
  action: string;
  entityType: string;
  summary: string;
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

export interface OfflineMutation {
  id: string;
  method: 'POST' | 'PATCH' | 'DELETE';
  endpoint: string;
  body?: Record<string, unknown>;
  entityType: 'task' | 'note' | 'habit' | 'event' | 'finance' | 'focus' | 'settings';
  retries: number;
  queuedAt: string;
  lastError?: string;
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
  focusSessions: FocusSession[];
  activityLogs: ActivityLogEntry[];
  notifications: NotificationItem[];
  conversations: AIConversation[];
  links: SmartLink[];
  syncedAt: string;
}
