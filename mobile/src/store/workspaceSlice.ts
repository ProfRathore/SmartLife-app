import { createSlice, createAsyncThunk, type PayloadAction } from '@reduxjs/toolkit';
import { mobileApi } from '../services/apiClient';
import { enqueueOfflineMutation, saveWorkspaceSnapshotLocally } from '../db/sqlite';
import { computeHabitStreaks, todayIsoDate } from '../utils/format';
import { bootstrapSession, loginUser, registerUser, logoutUser } from './authSlice';
import type {
  ActivityLogEntry,
  CalendarEvent,
  FocusSession,
  HabitItem,
  NoteItem,
  SavingsGoal,
  TaskItem,
  TaskStatus,
  UserPreferences,
  WorkspaceSnapshot,
} from '../types/models';

export interface WorkspaceState {
  snapshot: WorkspaceSnapshot | null;
  syncing: boolean;
  lastError: string | null;
  globalSearchQuery: string;
}

const initialState: WorkspaceState = {
  snapshot: null,
  syncing: false,
  lastError: null,
  globalSearchQuery: '',
};

export const refreshWorkspace = createAsyncThunk<WorkspaceSnapshot>(
  'workspace/refresh',
  async () => {
    const snap = await mobileApi.fetchWorkspace();
    await saveWorkspaceSnapshotLocally(snap.user.id, snap);
    return snap;
  }
);

export const createTaskOfflineSafe = createAsyncThunk<
  TaskItem,
  Partial<TaskItem> & { title: string },
  { state: { workspace: WorkspaceState } }
>('workspace/createTask', async (payload, { getState }) => {
  try {
    return await mobileApi.createTask(payload);
  } catch {
    const now = new Date().toISOString();
    const localTask: TaskItem = {
      id: `local_task_${Date.now()}`,
      title: payload.title,
      description: payload.description || '',
      category: payload.category || 'General',
      tags: payload.tags || [],
      priority: payload.priority || 'medium',
      status: payload.status || 'pending',
      startDate: null,
      dueDate: payload.dueDate ?? null,
      reminderAt: payload.reminderAt ?? null,
      recurrence: payload.recurrence || 'none',
      dependsOnTaskId: payload.dependsOnTaskId ?? null,
      attachmentUri: null,
      subtasks: [],
      createdAt: now,
      updatedAt: now,
    };
    await enqueueOfflineMutation({
      id: `mut_${Date.now()}`,
      method: 'POST',
      endpoint: '/tasks/',
      body: payload as Record<string, unknown>,
      entityType: 'task',
      retries: 0,
      queuedAt: now,
    });
    const current = getState().workspace.snapshot;
    if (current) {
      await saveWorkspaceSnapshotLocally(current.user.id, {
        ...current,
        tasks: [localTask, ...current.tasks],
      });
    }
    return localTask;
  }
});

export const updateTaskStatusOfflineSafe = createAsyncThunk<
  { id: string; status: TaskStatus },
  { id: string; status: TaskStatus }
>('workspace/updateTaskStatus', async ({ id, status }) => {
  try {
    await mobileApi.updateTask(id, { status });
  } catch {
    await enqueueOfflineMutation({
      id: `mut_${Date.now()}`,
      method: 'PATCH',
      endpoint: `/tasks/${id}/`,
      body: { status },
      entityType: 'task',
      retries: 0,
      queuedAt: new Date().toISOString(),
    });
  }
  return { id, status };
});

export const toggleHabitOfflineSafe = createAsyncThunk<
  { habitId: string; date: string },
  { habitId: string; date?: string }
>('workspace/toggleHabit', async ({ habitId, date }) => {
  const targetDate = date || todayIsoDate();
  try {
    await mobileApi.toggleHabitDate(habitId, targetDate);
  } catch {
    await enqueueOfflineMutation({
      id: `mut_${Date.now()}`,
      method: 'POST',
      endpoint: `/habits/${habitId}/toggle/`,
      body: { date: targetDate },
      entityType: 'habit',
      retries: 0,
      queuedAt: new Date().toISOString(),
    });
  }
  return { habitId, date: targetDate };
});

export const createNoteOfflineSafe = createAsyncThunk<
  NoteItem,
  { title: string; content: string; folder: string; tags: string[] }
>('workspace/createNote', async (payload) => {
  try {
    return await mobileApi.createNote(payload);
  } catch {
    const now = new Date().toISOString();
    const localNote: NoteItem = {
      id: `local_note_${Date.now()}`,
      title: payload.title,
      content: payload.content,
      folder: payload.folder,
      tags: payload.tags,
      favorite: false,
      archived: false,
      attachmentUri: null,
      createdAt: now,
      updatedAt: now,
    };
    await enqueueOfflineMutation({
      id: `mut_${Date.now()}`,
      method: 'POST',
      endpoint: '/notes/',
      body: payload,
      entityType: 'note',
      retries: 0,
      queuedAt: now,
    });
    return localNote;
  }
});

const workspaceSlice = createSlice({
  name: 'workspace',
  initialState,
  reducers: {
    setGlobalSearchQuery(state, action: PayloadAction<string>) {
      state.globalSearchQuery = action.payload;
    },
    hydrateOfflineSnapshot(state, action: PayloadAction<WorkspaceSnapshot>) {
      state.snapshot = action.payload;
    },
    addLocalEvent(state, action: PayloadAction<CalendarEvent>) {
      if (state.snapshot) {
        state.snapshot.events.unshift(action.payload);
      }
    },
    addLocalGoal(state, action: PayloadAction<SavingsGoal>) {
      if (state.snapshot) {
        state.snapshot.savingsGoals.unshift(action.payload);
      }
    },
    updateGoalBalance(state, action: PayloadAction<{ id: string; currentCents: number }>) {
      if (!state.snapshot) return;
      const goal = state.snapshot.savingsGoals.find((g) => g.id === action.payload.id);
      if (goal) goal.currentCents = action.payload.currentCents;
    },
    recordFocusSessionLocally(state, action: PayloadAction<FocusSession>) {
      if (!state.snapshot) return;
      state.snapshot.focusSessions.unshift(action.payload);
      const log: ActivityLogEntry = {
        id: `act_${Date.now()}`,
        action: 'focus_complete',
        entityType: 'focus',
        summary: `Completed ${action.payload.durationMinutes}m focus: ${action.payload.label}`,
        createdAt: action.payload.completedAt,
      };
      state.snapshot.activityLogs.unshift(log);
    },
    patchPreferencesLocally(state, action: PayloadAction<Partial<UserPreferences>>) {
      if (state.snapshot) {
        state.snapshot.preferences = { ...state.snapshot.preferences, ...action.payload };
      }
    },
    toggleHabitInState(state, action: PayloadAction<HabitItem>) {
      if (!state.snapshot) return;
      state.snapshot.habits.unshift(action.payload);
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(bootstrapSession.fulfilled, (state, action) => {
        if (action.payload.snapshot) {
          state.snapshot = action.payload.snapshot;
        }
      })
      .addCase(loginUser.fulfilled, (state, action) => {
        state.snapshot = action.payload.snapshot;
      })
      .addCase(registerUser.fulfilled, (state, action) => {
        state.snapshot = action.payload.snapshot;
      })
      .addCase(logoutUser.fulfilled, (state) => {
        state.snapshot = null;
      })
      .addCase(refreshWorkspace.pending, (state) => {
        state.syncing = true;
        state.lastError = null;
      })
      .addCase(refreshWorkspace.fulfilled, (state, action) => {
        state.syncing = false;
        state.snapshot = action.payload;
      })
      .addCase(refreshWorkspace.rejected, (state, action) => {
        state.syncing = false;
        state.lastError = action.error.message || 'Refresh failed';
      })
      .addCase(createTaskOfflineSafe.fulfilled, (state, action) => {
        if (state.snapshot) {
          state.snapshot.tasks.unshift(action.payload);
        }
      })
      .addCase(updateTaskStatusOfflineSafe.fulfilled, (state, action) => {
        if (!state.snapshot) return;
        const target = state.snapshot.tasks.find((t) => t.id === action.payload.id);
        if (target) {
          target.status = action.payload.status;
          target.updatedAt = new Date().toISOString();
        }
      })
      .addCase(toggleHabitOfflineSafe.fulfilled, (state, action) => {
        if (!state.snapshot) return;
        const habit = state.snapshot.habits.find((h) => h.id === action.payload.habitId);
        if (!habit) return;
        const idx = habit.completedDates.indexOf(action.payload.date);
        if (idx >= 0) {
          habit.completedDates.splice(idx, 1);
        } else {
          habit.completedDates.push(action.payload.date);
        }
        const streaks = computeHabitStreaks(habit.completedDates);
        habit.currentStreak = streaks.currentStreak;
        habit.bestStreak = streaks.bestStreak;
      })
      .addCase(createNoteOfflineSafe.fulfilled, (state, action) => {
        if (state.snapshot) {
          state.snapshot.notes.unshift(action.payload);
        }
      });
  },
});

export const {
  setGlobalSearchQuery,
  hydrateOfflineSnapshot,
  addLocalEvent,
  addLocalGoal,
  updateGoalBalance,
  recordFocusSessionLocally,
  patchPreferencesLocally,
  toggleHabitInState,
} = workspaceSlice.actions;
export default workspaceSlice.reducer;
