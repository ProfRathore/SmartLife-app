import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, Clapperboard, Lock, Mail, ShieldCheck, User } from 'lucide-react';
import { motion } from 'motion/react';
import { apiRequest } from '../services/api';
import type { WorkspaceSnapshot } from '../types/smartlife';

interface AuthScreenProps {
  onAuthenticated: (token: string, snapshot: WorkspaceSnapshot) => void;
}

type AuthMode = 'login' | 'register' | 'reset';

export const AuthScreen: React.FC<AuthScreenProps> = ({ onAuthenticated }) => {
  const [mode, setMode] = useState<AuthMode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [seedSampleData, setSeedSampleData] = useState(true);
  const [resetCode, setResetCode] = useState('');
  const [resetRequested, setResetRequested] = useState(false);
  const [previewResetCode, setPreviewResetCode] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setLoading(true);
    try {
      if (mode === 'login') {
        const res = await apiRequest<{ token: string; snapshot: WorkspaceSnapshot }>('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({ email, password, deviceLabel: navigator.platform || 'Web Browser' }),
        });
        onAuthenticated(res.token, res.snapshot);
      } else if (mode === 'register') {
        const res = await apiRequest<{ token: string; snapshot: WorkspaceSnapshot }>('/api/auth/register', {
          method: 'POST',
          body: JSON.stringify({
            email,
            password,
            fullName,
            seedSampleData,
            deviceLabel: navigator.platform || 'Web Browser',
          }),
        });
        onAuthenticated(res.token, res.snapshot);
      } else if (mode === 'reset') {
        if (!resetRequested) {
          const res = await apiRequest<{ message: string; previewCode?: string }>('/api/auth/password-reset/request', {
            method: 'POST',
            body: JSON.stringify({ email }),
          });
          setResetRequested(true);
          setPreviewResetCode(res.previewCode || null);
          setNotice(res.message);
        } else {
          const res = await apiRequest<{ message: string }>('/api/auth/password-reset/confirm', {
            method: 'POST',
            body: JSON.stringify({ email, code: resetCode, newPassword: password }),
          });
          setNotice(res.message);
          setMode('login');
          setResetRequested(false);
          setPreviewResetCode(null);
          setPassword('');
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleDemoWorkspace = async () => {
    setError(null);
    setLoading(true);
    try {
      const res = await apiRequest<{ token: string; snapshot: WorkspaceSnapshot }>('/api/auth/demo-workspace', {
        method: 'POST',
        body: JSON.stringify({ deviceLabel: 'SmartLife Preview Session' }),
      });
      onAuthenticated(res.token, res.snapshot);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to launch sample workspace.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex items-center justify-center p-4 md:p-8 relative overflow-hidden">
      {/* Subtle atmospheric radial glow */}
      <div className="pointer-events-none absolute -top-40 left-1/2 -translate-x-1/2 w-[780px] h-[420px] rounded-full bg-blue-500/10 dark:bg-blue-500/15 blur-3xl" />

      <motion.div
        initial={{ opacity: 0, y: 18, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
        className="relative w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xl shadow-slate-900/5"
      >
        {/* Left Value Summary */}
        <div className="lg:col-span-5 bg-gradient-to-br from-slate-900 via-slate-900 to-blue-950 dark:from-slate-950 dark:to-slate-900 text-white p-8 md:p-10 flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-slate-800">
          <div>
            <div className="text-xl font-bold tracking-tight font-display">SmartLife</div>
            <h1 className="mt-8 text-2xl md:text-3xl font-semibold tracking-tight leading-snug text-balance">
              One calm workspace for your schedule, finances, notes, and habits.
            </h1>
            <p className="mt-4 text-sm text-slate-300 leading-relaxed">
              Manage daily priorities, track budgets with exact precision, work offline with automatic sync, and ask your Gemini AI assistant about your own workspace data.
            </p>
          </div>

          <div className="mt-8 space-y-4 text-sm text-slate-200">
            <motion.div initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.12 }} className="flex items-start gap-3">
              <CheckCircle2 className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
              <span>Tasks, subtasks, recurring calendar events, and autosaving Markdown notes</span>
            </motion.div>
            <motion.div initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.2 }} className="flex items-start gap-3">
              <CheckCircle2 className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
              <span>Multi-account budgets, exact cent ledger math, and CSV/JSON exports</span>
            </motion.div>
            <motion.div initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.28 }} className="flex items-start gap-3">
              <ShieldCheck className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
              <span>Private user-isolated SQLite persistence with revocable session tokens</span>
            </motion.div>
          </div>

          <div className="mt-8 pt-5 border-t border-white/10 flex items-start gap-2.5 text-xs text-slate-300">
            <Clapperboard className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <span>
              Daily Blooper: “Opened SmartLife to log a $4 coffee, ended up reorganizing three folders instead.”
            </span>
          </div>
        </div>

        {/* Right Form */}
        <div className="lg:col-span-7 p-8 md:p-10 flex flex-col justify-center">
          <div className="flex items-center justify-between gap-4 mb-6">
            <div>
              <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
                {mode === 'login' && 'Sign in to your workspace'}
                {mode === 'register' && 'Create your SmartLife account'}
                {mode === 'reset' && 'Reset your password'}
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                {mode === 'login' && 'Access your tasks, calendar, finances, and AI assistant.'}
                {mode === 'register' && 'Your data is stored privately per account.'}
                {mode === 'reset' && 'Verify your email to set a new password.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg mb-6 w-fit">
            <button
              type="button"
              onClick={() => { setMode('login'); setError(null); setNotice(null); }}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                mode === 'login'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
              }`}
            >
              Sign in
            </button>
            <button
              type="button"
              onClick={() => { setMode('register'); setError(null); setNotice(null); }}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                mode === 'register'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
              }`}
            >
              Create account
            </button>
            <button
              type="button"
              onClick={() => { setMode('reset'); setResetRequested(false); setError(null); setNotice(null); }}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                mode === 'reset'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
              }`}
            >
              Reset password
            </button>
          </div>

          {error && (
            <div className="mb-4 px-4 py-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-sm text-red-700 dark:text-red-300">
              {error}
            </div>
          )}

          {notice && (
            <div className="mb-4 px-4 py-3 rounded-lg bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900 text-sm text-blue-800 dark:text-blue-200">
              <p>{notice}</p>
              {previewResetCode && (
                <p className="mt-1 font-mono text-xs">
                  Verification code: <strong className="select-all">{previewResetCode}</strong>
                </p>
              )}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Full name
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Alex Morgan"
                    className="w-full pl-9 pr-3 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Email address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full pl-9 pr-3 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
            </div>

            {mode === 'reset' && resetRequested && (
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  6-digit verification code
                </label>
                <input
                  type="text"
                  required
                  maxLength={6}
                  value={resetCode}
                  onChange={(e) => setResetCode(e.target.value)}
                  placeholder="123456"
                  className="w-full px-3 py-2.5 text-sm font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
            )}

            {(mode !== 'reset' || resetRequested) && (
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  {mode === 'reset' ? 'New password (min 8 characters)' : 'Password'}
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    minLength={mode === 'login' ? 1 : 8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter password"
                    className="w-full pl-9 pr-3 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
              </div>
            )}

            {mode === 'register' && (
              <label className="flex items-center gap-2.5 text-sm text-slate-600 dark:text-slate-300 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={seedSampleData}
                  onChange={(e) => setSeedSampleData(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                />
                <span>Include sample tasks, calendar events, notes, budgets, and habits</span>
              </label>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-medium transition-colors flex items-center justify-center gap-2"
            >
              <span>
                {loading
                  ? 'Please wait...'
                  : mode === 'login'
                  ? 'Sign in'
                  : mode === 'register'
                  ? 'Create account'
                  : resetRequested
                  ? 'Update password'
                  : 'Send verification code'}
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <div className="mt-6 pt-6 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Want to explore all 10 modules immediately?
            </div>
            <button
              type="button"
              onClick={handleDemoWorkspace}
              disabled={loading}
              className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-200 transition-colors whitespace-nowrap shrink-0"
            >
              Launch Sample Workspace
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
};
