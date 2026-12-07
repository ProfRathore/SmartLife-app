import React, { useEffect, useRef, useState } from 'react';
import { Download, LogOut, Shield, Trash2, Upload } from 'lucide-react';
import { apiRequest } from '../services/api';
import type { UserPreferences, UserProfile, UserSessionInfo } from '../types/smartlife';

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
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-100">Profile & Settings</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
          Personalize theme, currency, language, notifications, active sessions, and backup restore.
        </p>
      </div>

      {/* Profile */}
      <form
        onSubmit={handleSaveProfile}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5"
      >
        <div className="flex items-center gap-4">
          <img
            src={user.avatarUrl}
            alt={user.fullName}
            referrerPolicy="no-referrer"
            className="w-16 h-16 rounded-full object-cover border border-slate-200 dark:border-slate-700"
          />
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">{user.fullName}</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">{user.email}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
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

        <div className="flex items-center justify-between">
          <span className="text-xs text-emerald-600 dark:text-emerald-400">{savedNotice || ''}</span>
          <button
            type="submit"
            className="px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium"
          >
            Save Profile
          </button>
        </div>
      </form>

      {/* Appearance & Regional Preferences */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">Appearance & Localization</h2>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Theme</label>
            <select
              value={preferences.theme}
              onChange={(e) => onUpdatePreferences({ theme: e.target.value as 'light' | 'dark' })}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            >
              <option value="light">Light Mode</option>
              <option value="dark">Dark Mode</option>
            </select>
          </div>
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
              <option value="America/Los_Angeles">Pacific (America/Los_Angeles)</option>
              <option value="America/New_York">Eastern (America/New_York)</option>
              <option value="Europe/London">London (Europe/London)</option>
              <option value="Asia/Kolkata">India (Asia/Kolkata)</option>
              <option value="UTC">UTC</option>
            </select>
          </div>
        </div>

        <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
          <div className="text-xs font-medium text-slate-500">Notification Preferences</div>
          {(
            [
              ['notifyTasks', 'Task reminders and overdue alerts'],
              ['notifyBudgetAlerts', 'Monthly budget threshold warnings (80%+)'],
              ['notifyHabitReminders', 'Daily habit check-in reminders'],
              ['weeklyDigest', 'Weekly productivity & finance summary'],
            ] as const
          ).map(([key, label]) => (
            <label key={key} className="flex items-center gap-2.5 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={preferences[key]}
                onChange={(e) => onUpdatePreferences({ [key]: e.target.checked })}
                className="w-4 h-4 rounded border-slate-300 text-blue-600"
              />
              <span>{label}</span>
            </label>
          ))}
        </div>
      </section>

      {/* Active Sessions */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Shield className="w-4 h-4 text-blue-600" />
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">Active Sessions</h2>
        </div>

        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {sessions.map((s) => (
            <div key={s.id} className="py-3 flex items-center justify-between gap-4">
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
                  className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                >
                  Revoke
                </button>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Backup, Restore & Account Danger Zone */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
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
              className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium inline-flex items-center gap-1.5"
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
              className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium inline-flex items-center gap-1.5"
            >
              <Upload className="w-4 h-4" />
              <span>Restore JSON</span>
            </button>

            <button
              type="button"
              onClick={onLogout}
              className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium inline-flex items-center gap-1.5"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign out</span>
            </button>

            {!confirmDelete ? (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="px-3.5 py-2 rounded-lg border border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 text-xs font-medium inline-flex items-center gap-1.5"
              >
                <Trash2 className="w-4 h-4" />
                <span>Delete Account</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onDeleteAccount}
                className="px-3.5 py-2 rounded-lg bg-red-600 text-white text-xs font-medium"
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
