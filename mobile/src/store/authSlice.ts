import { createSlice, createAsyncThunk, type PayloadAction } from '@reduxjs/toolkit';
import { mobileApi } from '../services/apiClient';
import {
  clearTokens,
  getAccessToken,
  getBiometricLockPreference,
  setBiometricLockPreference,
} from '../services/secureStorage';
import { promptBiometricUnlock } from '../services/biometrics';
import { clearOfflineStorage } from '../db/sqlite';
import type { UserProfile, WorkspaceSnapshot } from '../types/models';

export interface AuthState {
  status: 'booting' | 'unauthenticated' | 'locked' | 'authenticated';
  user: UserProfile | null;
  biometricEnabled: boolean;
  error: string | null;
  loading: boolean;
}

const initialState: AuthState = {
  status: 'booting',
  user: null,
  biometricEnabled: false,
  error: null,
  loading: false,
};

export const bootstrapSession = createAsyncThunk<{
  status: AuthState['status'];
  biometricEnabled: boolean;
  snapshot?: WorkspaceSnapshot;
}>('auth/bootstrap', async () => {
  const token = await getAccessToken();
  const biometricEnabled = await getBiometricLockPreference();
  if (!token) {
    return { status: 'unauthenticated', biometricEnabled };
  }
  if (biometricEnabled) {
    const unlocked = await promptBiometricUnlock();
    if (!unlocked) {
      return { status: 'locked', biometricEnabled };
    }
  }
  const snapshot = await mobileApi.fetchWorkspace();
  return { status: 'authenticated', biometricEnabled, snapshot };
});

export const loginUser = createAsyncThunk(
  'auth/login',
  async (payload: { email: string; password: string }) => {
    return mobileApi.login(payload.email, payload.password);
  }
);

export const registerUser = createAsyncThunk(
  'auth/register',
  async (payload: { fullName: string; email: string; password: string }) => {
    return mobileApi.register(payload.fullName, payload.email, payload.password);
  }
);

export const logoutUser = createAsyncThunk('auth/logout', async () => {
  await mobileApi.logout();
  await clearOfflineStorage();
});

export const toggleBiometricLock = createAsyncThunk(
  'auth/toggleBiometric',
  async (enabled: boolean) => {
    await setBiometricLockPreference(enabled);
    return enabled;
  }
);

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setAuthUser(state, action: PayloadAction<UserProfile>) {
      state.user = action.payload;
      state.status = 'authenticated';
    },
    unlockApp(state) {
      if (state.status === 'locked') {
        state.status = 'authenticated';
      }
    },
    clearAuthError(state) {
      state.error = null;
    },
    forceSignOut(state) {
      state.status = 'unauthenticated';
      state.user = null;
      void clearTokens();
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(bootstrapSession.fulfilled, (state, action) => {
        state.status = action.payload.status;
        state.biometricEnabled = action.payload.biometricEnabled;
        if (action.payload.snapshot) {
          state.user = action.payload.snapshot.user;
        }
      })
      .addCase(bootstrapSession.rejected, (state) => {
        state.status = 'unauthenticated';
      })
      .addCase(loginUser.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(loginUser.fulfilled, (state, action) => {
        state.loading = false;
        state.user = action.payload.snapshot.user;
        state.status = 'authenticated';
      })
      .addCase(loginUser.rejected, (state, action) => {
        state.loading = false;
        state.error = action.error.message || 'Unable to sign in';
      })
      .addCase(registerUser.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(registerUser.fulfilled, (state, action) => {
        state.loading = false;
        state.user = action.payload.snapshot.user;
        state.status = 'authenticated';
      })
      .addCase(registerUser.rejected, (state, action) => {
        state.loading = false;
        state.error = action.error.message || 'Unable to register account';
      })
      .addCase(logoutUser.fulfilled, (state) => {
        state.status = 'unauthenticated';
        state.user = null;
      })
      .addCase(toggleBiometricLock.fulfilled, (state, action) => {
        state.biometricEnabled = action.payload;
      });
  },
});

export const { setAuthUser, unlockApp, clearAuthError, forceSignOut } = authSlice.actions;
export default authSlice.reducer;
