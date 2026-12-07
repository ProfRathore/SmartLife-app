import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Download,
  LogOut,
  Maximize2,
  Monitor,
  Palette,
  Shield,
  SlidersHorizontal,
  Trash2,
  Upload,
} from 'lucide-react';
import { apiRequest } from '../services/api';
import type { UserPreferences, UserProfile, UserSessionInfo } from '../types/smartlife';
import {
  COLOR_PALETTES,
  DENSITY_OPTIONS,
  LAYOUT_WIDTH_OPTIONS,
  UI_SCALE_OPTIONS,
} from '../utils/appearance';

interface SettingsViewProps {
  user: UserProfile;
  preferences: UserPreferences;
  onUpdateProfile: (updates: { fullName: string; roleTitle: string }) => Promise<void>;
  onUpdatePreferences: (updates: Partial<UserPreferences>) => Promise<void>;
  onExportWorkspace: () => void;
  onRestoreBackup: (jsonText: string) => Promise<{ tasks: number; notes: number; links: number }>;
  onDeleteAccount: () => Promise<void>;
  onLogout: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  user,
  preferences,
  onUpdateProfile,
  onUpdatePreferences,
  onExportWorkspace,
  onRestoreBackup,
  onDeleteAccount,
  onLogout,
}) => {
  const [fullName, setFullName] = useState(user.fullName);
  const [roleTitle, setRoleTitle] = useState(user.roleTitle);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [restoreNotice, setRestoreNotice] = useState<string | null>(null);
  const [restoreError, setRestoreError] = useState<string | null>(null);
  const [sessions, setSessions] = useState<UserSessionInfo[]>([]);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    apiRequest<{ sessions: UserSessionInfo[] }>('/api/auth/sessions')
      .then((res) => setSessions(res.sessions))
      .catch(() => {});
  }, []);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    await onUpdateProfile({ fullName, roleTitle });
    setSavedNotice('Profile saved.');
    window.setTimeout(() => setSavedNotice(null), 2500);
  };

  const handleRevokeSession = async (sessionId: string) => {
    await apiRequest(`/api/auth/sessions/${sessionId}`, { method: 'DELETE' });
    setSessions((prev) => prev.filter((s) => s.id !== sessionId));
  };

  const handleFileImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setRestoreNotice(null);
    setRestoreError(null);
    try {
      const text = await file.text();
      const counts = await onRestoreBackup(text);
      setRestoreNotice(`Imported ${counts.tasks} tasks, ${counts.notes} notes, and ${counts.links} links.`);
    } catch (err) {
      setRestoreError(err instanceof Error ? err.message : 'Unable to restore backup file.');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <div className="space-y-6 w-full">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-100">
            Profile, Color & Resolution Settings
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Tune multi-tone color palettes, viewport page fit width, display scaling, localization, and active sessions.
          </p>
        </div>

        <button
          type="button"
          onClick={() =>
            onUpdatePreferences({
              theme: 'light',
              colorPalette: 'cobalt',
              layoutWidth: 'wide',
              displayDensity: 'comfortable',
              uiScale: '100',
            })
          }
          className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap self-start sm:self-auto"
        >
          Reset Display Defaults
        </button>
      </div>

      {/* Color Studio & Resolution / Page Fit */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <section className="xl:col-span-7 sl-surface border rounded-xl sl-card-pad space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Palette className="w-4 h-4 sl-accent-text" />
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Advanced Chromatic Color Studio
              </h2>
            </div>

            <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 p-0.5 gap-1 self-start">
              {(['light', 'dark'] as const).map((mode) => {
                const active = preferences.theme === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => onUpdatePreferences({ theme: mode })}
                    className={`px-3 py-1 rounded-md text-xs font-medium capitalize transition-colors whitespace-nowrap ${
                      active
                        ? 'sl-btn-primary'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {mode} Mode
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {COLOR_PALETTES.map((pal) => {
              const active = preferences.colorPalette === pal.id;
              return (
                <button
                  key={pal.id}
                  type="button"
                  onClick={() => onUpdatePreferences({ colorPalette: pal.id })}
                  className={`p-3.5 rounded-xl border text-left transition-all ${
                    active
                      ? 'sl-accent-soft ring-1 ring-[var(--sl-accent)]'
                      : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-2.5">
                    <div className="flex items-center gap-1.5">
                      <span className="w-4 h-4 rounded-md" style={{ backgroundColor: pal.primary }} />
                      <span className="w-4 h-4 rounded-md" style={{ backgroundColor: pal.secondary }} />
                      <span className="w-4 h-4 rounded-md" style={{ backgroundColor: pal.tertiary }} />
                    </div>
                    {active && <Check className="w-4 h-4 sl-accent-text shrink-0" />}
                  </div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">{pal.name}</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                    {pal.subtitle}
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        <section className="xl:col-span-5 sl-surface border rounded-xl sl-card-pad space-y-5">
          <div className="flex items-center gap-2">
            <Maximize2 className="w-4 h-4 sl-accent-text" />
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Resolution & Page Fit Settings
            </h2>
          </div>

          <div className="space-y-4">
            <div>
              <div className="text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
                Page Container Width (Viewport Fit)
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 xl:grid-cols-1 gap-2">
                {LAYOUT_WIDTH_OPTIONS.map((opt) => {
                  const active = preferences.layoutWidth === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onUpdatePreferences({ layoutWidth: opt.id })}
                      className={`px-3.5 py-2.5 rounded-lg border text-left flex items-center justify-between gap-3 transition-colors ${
                        active
                          ? 'sl-accent-soft'
                          : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">{opt.label}</div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{opt.detail}</div>
                      </div>
                      <Monitor className="w-4 h-4 shrink-0 opacity-70" />
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <div className="flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  <span>Spacing Density</span>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {DENSITY_OPTIONS.map((opt) => {
                    const active = preferences.displayDensity === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onUpdatePreferences({ displayDensity: opt.id })}
                        title={opt.detail}
                        className={`px-2 py-2 rounded-lg border text-xs font-medium whitespace-nowrap ${
                          active
                            ? 'sl-btn-primary border-transparent'
                            : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
                  Resolution Scale (Desktop / HiDPI)
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {UI_SCALE_OPTIONS.map((opt) => {
                    const active = preferences.uiScale === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onUpdatePreferences({ uiScale: opt.id })}
                        title={opt.detail}
                        className={`px-2 py-2 rounded-lg border text-xs font-mono font-medium whitespace-nowrap ${
                          active
                            ? 'sl-btn-primary border-transparent'
                            : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {opt.id}%
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Profile & Regional */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <form
          onSubmit={handleSaveProfile}
          className="xl:col-span-6 sl-surface border rounded-xl sl-card-pad space-y-5"
        >
          <div className="flex items-center gap-4">
            <img
              src={user.avatarUrl}
              alt={user.fullName}
              referrerPolicy="no-referrer"
              className="w-16 h-16 rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0"
            />
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 truncate">{user.fullName}</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{user.email}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Full name</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Role / Title</label>
              <input
                type="text"
                required
                value={roleTitle}
                onChange={(e) => setRoleTitle(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
          </div>

          <div className="flex items-center justify-between gap-3">
            <span className="text-xs text-emerald-600 dark:text-emerald-400">{savedNotice || ''}</span>
            <button type="submit" className="px-5 py-2 rounded-lg sl-btn-primary text-sm font-medium whitespace-nowrap">
              Save Profile
            </button>
          </div>
        </form>

        <section className="xl:col-span-6 sl-surface border rounded-xl sl-card-pad space-y-5">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">Localization & Alerts</h2>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Currency</label>
              <select
                value={preferences.currency}
                onChange={(e) => onUpdatePreferences({ currency: e.target.value as UserPreferences['currency'] })}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                <option value="USD">USD ($)</option>
                <option value="EUR">EUR (€)</option>
                <option value="GBP">GBP (£)</option>
                <option value="INR">INR (₹)</option>
                <option value="CAD">CAD (CA$)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Language</label>
              <select
                value={preferences.language}
                onChange={(e) => onUpdatePreferences({ language: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                <option value="English (US)">English (US)</option>
                <option value="English (UK)">English (UK)</option>
                <option value="Español">Español</option>
                <option value="Français">Français</option>
                <option value="Deutsch">Deutsch</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Time Zone</label>
              <select
                value={preferences.timezone}
                onChange={(e) => onUpdatePreferences({ timezone: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                <option value="America/Los_Angeles">Pacific (LA)</option>
                <option value="America/New_York">Eastern (NY)</option>
                <option value="Europe/London">London</option>
                <option value="Asia/Kolkata">India (IST)</option>
                <option value="UTC">UTC</option>
              </select>
            </div>
          </div>

          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {(
              [
                ['notifyTasks', 'Task & overdue alerts'],
                ['notifyBudgetAlerts', 'Budget threshold warnings'],
                ['notifyHabitReminders', 'Daily habit check-ins'],
                ['weeklyDigest', 'Weekly productivity digest'],
              ] as const
            ).map(([key, label]) => (
              <label key={key} className="flex items-center gap-2.5 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={preferences[key]}
                  onChange={(e) => onUpdatePreferences({ [key]: e.target.checked })}
                  className="w-4 h-4 rounded border-slate-300 accent-[var(--sl-accent)]"
                />
                <span>{label}</span>
              </label>
            ))}
          </div>
        </section>
      </div>

      {/* Active Sessions */}
      <section className="sl-surface border rounded-xl sl-card-pad space-y-4">
        <div className="flex items-center gap-2">
          <Shield className="w-4 h-4 sl-accent-text" />
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">Active Sessions</h2>
        </div>

        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {sessions.map((s) => (
            <div key={s.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-4">
              <div>
                <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  {s.deviceLabel} {s.isCurrent ? '· Current session' : ''}
                </div>
                <div className="text-xs text-slate-500 font-mono tabular-nums">
                  Last active: {new Date(s.lastActiveAt).toLocaleString()}
                </div>
              </div>
              {!s.isCurrent && (
                <button
                  type="button"
                  onClick={() => handleRevokeSession(s.id)}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 self-start sm:self-auto"
                >
                  Revoke
                </button>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Backup, Restore & Account Danger Zone */}
      <section className="sl-surface border rounded-xl sl-card-pad space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">Backup, Restore & Account</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Export your complete workspace as JSON, import tasks/notes/links from a backup file, or sign out.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onExportWorkspace}
              className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              <span>Export JSON</span>
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleFileImport}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Upload className="w-4 h-4" />
              <span>Restore JSON</span>
            </button>

            <button
              type="button"
              onClick={onLogout}
              className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign out</span>
            </button>

            {!confirmDelete ? (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="px-3.5 py-2 rounded-lg border border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Trash2 className="w-4 h-4" />
                <span>Delete Account</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onDeleteAccount}
                className="px-3.5 py-2 rounded-lg bg-red-600 text-white text-xs font-medium whitespace-nowrap"
              >
                Confirm Permanent Delete
              </button>
            )}
          </div>
        </div>

        {restoreNotice && (
          <div className="text-xs text-emerald-600 dark:text-emerald-400">{restoreNotice}</div>
        )}
        {restoreError && (
          <div className="text-xs text-red-600 dark:text-red-400">{restoreError}</div>
        )}
      </section>
    </div>
  );
};
