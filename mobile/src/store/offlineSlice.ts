import { createSlice, createAsyncThunk, type PayloadAction } from '@reduxjs/toolkit';
import { flushOfflineOutbox } from '../services/syncEngine';
import { listOfflineMutations } from '../db/sqlite';

export interface OfflineState {
  isConnected: boolean;
  pendingCount: number;
  flushing: boolean;
  lastSyncedAt: string | null;
}

const initialState: OfflineState = {
  isConnected: true,
  pendingCount: 0,
  flushing: false,
  lastSyncedAt: null,
};

export const countPendingMutations = createAsyncThunk('offline/count', async () => {
  const list = await listOfflineMutations();
  return list.length;
});

export const runOutboxSync = createAsyncThunk('offline/flush', async () => {
  return flushOfflineOutbox();
});

const offlineSlice = createSlice({
  name: 'offline',
  initialState,
  reducers: {
    setConnectivity(state, action: PayloadAction<boolean>) {
      state.isConnected = action.payload;
    },
    incrementPending(state) {
      state.pendingCount += 1;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(countPendingMutations.fulfilled, (state, action) => {
        state.pendingCount = action.payload;
      })
      .addCase(runOutboxSync.pending, (state) => {
        state.flushing = true;
      })
      .addCase(runOutboxSync.fulfilled, (state, action) => {
        state.flushing = false;
        state.pendingCount = action.payload.remaining;
        if (action.payload.flushed > 0) {
          state.lastSyncedAt = new Date().toISOString();
        }
      })
      .addCase(runOutboxSync.rejected, (state) => {
        state.flushing = false;
      });
  },
});

export const { setConnectivity, incrementPending } = offlineSlice.actions;
export default offlineSlice.reducer;
