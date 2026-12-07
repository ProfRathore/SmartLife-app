import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { clearTokens, getAccessToken, getRefreshToken, saveTokens } from './secureStorage';
import type {
  AIMessage,
  CalendarEvent,
  FocusSession,
  HabitItem,
  NoteItem,
  NotificationItem,
  SavingsGoal,
  SmartLink,
  TaskItem,
  TransactionItem,
  UserPreferences,
  UserProfile,
  WorkspaceSnapshot,
} from '../types/models';

const DEFAULT_API_BASE_URL = process.env.EXPO_PUBLIC_API_URL || 'http://10.0.2.2:8000/api';

export const api = axios.create({
  baseURL: DEFAULT_API_BASE_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

let refreshPromise: Promise<string | null> | null = null;

api.interceptors.request.use(async (config: InternalAxiosRequestConfig) => {
  const token = await getAccessToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const original = error.config as (InternalAxiosRequestConfig & { _retry?: boolean }) | undefined;
    if (error.response?.status === 401 && original && !original._retry) {
      original._retry = true;
      if (!refreshPromise) {
        refreshPromise = (async () => {
          try {
            const refresh = await getRefreshToken();
            if (!refresh) return null;
            const res = await axios.post<{ access: string; refresh?: string }>(
              `${DEFAULT_API_BASE_URL}/auth/token/refresh/`,
              { refresh }
            );
            const nextAccess = res.data.access;
            const nextRefresh = res.data.refresh || refresh;
            await saveTokens(nextAccess, nextRefresh);
            return nextAccess;
          } catch {
            await clearTokens();
            return null;
          } finally {
            refreshPromise = null;
          }
        })();
      }
      const nextToken = await refreshPromise;
      if (nextToken) {
        original.headers.Authorization = `Bearer ${nextToken}`;
        return api(original);
      }
    }
    return Promise.reject(error);
  }
);

export const mobileApi = {
  async login(email: string, password: string) {
    const res = await api.post<{ access: string; refresh: string; snapshot: WorkspaceSnapshot }>(
      '/auth/login/',
      { email, password }
    );
    await saveTokens(res.data.access, res.data.refresh);
    return res.data;
  },

  async register(fullName: string, email: string, password: string) {
    const res = await api.post<{ access: string; refresh: string; snapshot: WorkspaceSnapshot }>(
      '/auth/register/',
      { full_name: fullName, email, password }
    );
    await saveTokens(res.data.access, res.data.refresh);
    return res.data;
  },

  async logout() {
    const refresh = await getRefreshToken();
    try {
      await api.post('/auth/logout/', { refresh });
    } finally {
      await clearTokens();
    }
  },

  async fetchWorkspace() {
    const res = await api.get<WorkspaceSnapshot>('/workspace/');
    return res.data;
  },

  async createTask(payload: Partial<TaskItem>) {
    const res = await api.post<TaskItem>('/tasks/', payload);
    return res.data;
  },

  async updateTask(id: string, payload: Partial<TaskItem>) {
    const res = await api.patch<TaskItem>(`/tasks/${id}/`, payload);
    return res.data;
  },

  async deleteTask(id: string) {
    await api.delete(`/tasks/${id}/`);
  },

  async createEvent(payload: Partial<CalendarEvent>) {
    const res = await api.post<CalendarEvent>('/events/', payload);
    return res.data;
  },

  async updateEvent(id: string, payload: Partial<CalendarEvent>) {
    const res = await api.patch<CalendarEvent>(`/events/${id}/`, payload);
    return res.data;
  },

  async deleteEvent(id: string) {
    await api.delete(`/events/${id}/`);
  },

  async createNote(payload: Partial<NoteItem>) {
    const res = await api.post<NoteItem>('/notes/', payload);
    return res.data;
  },

  async updateNote(id: string, payload: Partial<NoteItem>) {
    const res = await api.patch<NoteItem>(`/notes/${id}/`, payload);
    return res.data;
  },

  async deleteNote(id: string) {
    await api.delete(`/notes/${id}/`);
  },

  async createHabit(payload: Partial<HabitItem>) {
    const res = await api.post<HabitItem>('/habits/', payload);
    return res.data;
  },

  async toggleHabitDate(habitId: string, date: string) {
    const res = await api.post<HabitItem>(`/habits/${habitId}/toggle/`, { date });
    return res.data;
  },

  async createTransaction(payload: Partial<TransactionItem>) {
    const res = await api.post<{ transaction: TransactionItem }>('/transactions/', payload);
    return res.data;
  },

  async createSavingsGoal(payload: Partial<SavingsGoal>) {
    const res = await api.post<SavingsGoal>('/savings-goals/', payload);
    return res.data;
  },

  async contributeGoal(id: string, amountCents: number) {
    const res = await api.post<SavingsGoal>(`/savings-goals/${id}/contribute/`, { amount_cents: amountCents });
    return res.data;
  },

  async logFocusSession(payload: Omit<FocusSession, 'id'>) {
    const res = await api.post<FocusSession>('/focus-sessions/', payload);
    return res.data;
  },

  async createLink(payload: Partial<SmartLink>) {
    const res = await api.post<SmartLink>('/links/', payload);
    return res.data;
  },

  async sendAiMessage(conversationId: string | null, message: string, mode: 'chat' | 'daily_plan' | 'summarize_note' = 'chat') {
    const res = await api.post<{ conversationId: string; reply: AIMessage }>('/assistant/chat/', {
      conversation_id: conversationId,
      message,
      mode,
    });
    return res.data;
  },

  async markAllNotificationsRead() {
    const res = await api.patch<{ notifications: NotificationItem[] }>('/notifications/read-all/');
    return res.data;
  },

  async updatePreferences(prefs: Partial<UserPreferences>) {
    const res = await api.patch<UserPreferences>('/settings/preferences/', prefs);
    return res.data;
  },

  async updateProfile(profile: Partial<UserProfile>) {
    const res = await api.patch<UserProfile>('/settings/profile/', profile);
    return res.data;
  },

  async restoreWorkspace(payload: Record<string, unknown>) {
    const res = await api.post<{ imported: Record<string, number>; snapshot: WorkspaceSnapshot }>('/workspace/restore/', payload);
    return res.data;
  },
};
