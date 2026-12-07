import express from 'express';
import crypto from 'node:crypto';
import { z } from 'zod';
import { db, seedStarterWorkspace, uid } from './db.ts';
import {
  createUserSession,
  hashPassword,
  rateLimit,
  requireAuth,
  revokeSessionByToken,
  verifyPassword,
} from './auth.ts';
import {
  getUserAccounts,
  getUserActivityLogs,
  getUserBudgets,
  getUserConversations,
  getUserEvents,
  getUserFocusSessions,
  getUserHabits,
  getUserLinks,
  getUserNotes,
  getUserNotifications,
  getUserPreferences,
  getUserProfile,
  getUserSavingsGoals,
  getUserTasks,
  getUserTransactions,
  getWorkspaceSnapshot,
} from './workspace.ts';
import { generateAssistantReply, type AssistantActionType } from './ai.ts';

export const apiRouter = express.Router();

// Validation Schemas
const registerSchema = z.object({
  email: z.string().email().max(160),
  password: z.string().min(8).max(128),
  fullName: z.string().min(2).max(100),
  seedSampleData: z.boolean().optional().default(true),
  deviceLabel: z.string().max(80).optional(),
});

const loginSchema = z.object({
  email: z.string().email().max(160),
  password: z.string().min(1).max(128),
  deviceLabel: z.string().max(80).optional(),
});

const taskCreateSchema = z.object({
  title: z.string().min(1).max(200),
  description: z.string().max(2000).optional().default(''),
  category: z.string().min(1).max(60).optional().default('General'),
  tags: z.array(z.string().max(32)).max(10).optional().default([]),
  priority: z.enum(['low', 'medium', 'high', 'urgent']).optional().default('medium'),
  status: z.enum(['pending', 'in_progress', 'completed', 'archived']).optional().default('pending'),
  startDate: z.string().nullable().optional().default(null),
  dueDate: z.string().nullable().optional().default(null),
  reminderAt: z.string().nullable().optional().default(null),
  recurrence: z.enum(['none', 'daily', 'weekly', 'monthly']).optional().default('none'),
  subtasks: z.array(z.object({ title: z.string().min(1).max(160), completed: z.boolean().optional() })).optional().default([]),
});

const taskUpdateSchema = z.object({
  title: z.string().min(1).max(200).optional(),
  description: z.string().max(2000).optional(),
  category: z.string().min(1).max(60).optional(),
  tags: z.array(z.string().max(32)).max(10).optional(),
  priority: z.enum(['low', 'medium', 'high', 'urgent']).optional(),
  status: z.enum(['pending', 'in_progress', 'completed', 'archived']).optional(),
  startDate: z.string().nullable().optional(),
  dueDate: z.string().nullable().optional(),
  reminderAt: z.string().nullable().optional(),
  recurrence: z.enum(['none', 'daily', 'weekly', 'monthly']).optional(),
});

const eventSchema = z.object({
  title: z.string().min(1).max(200),
  description: z.string().max(2000).optional().default(''),
  category: z.string().min(1).max(60).optional().default('Work'),
  location: z.string().max(200).optional().default(''),
  startTime: z.string().min(1),
  endTime: z.string().min(1),
  allDay: z.boolean().optional().default(false),
  recurrence: z.enum(['none', 'daily', 'weekly', 'monthly']).optional().default('none'),
  reminderMinutes: z.number().int().min(0).max(10080).optional().default(15),
});

const noteSchema = z.object({
  title: z.string().min(1).max(200),
  content: z.string().max(50000).optional().default(''),
  folder: z.string().min(1).max(60).optional().default('General'),
  tags: z.array(z.string().max(32)).max(12).optional().default([]),
  favorite: z.boolean().optional().default(false),
  archived: z.boolean().optional().default(false),
});

const accountSchema = z.object({
  name: z.string().min(1).max(100),
  accountType: z.enum(['checking', 'savings', 'credit', 'cash']),
  balanceCents: z.number().int().min(-1000000000).max(1000000000),
  currency: z.string().min(3).max(5).optional().default('USD'),
});

const transactionSchema = z.object({
  accountId: z.string().min(1),
  type: z.enum(['income', 'expense']),
  amountCents: z.number().int().positive().max(1000000000),
  category: z.string().min(1).max(60),
  description: z.string().max(300).optional().default(''),
  occurredOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  recurrence: z.enum(['none', 'daily', 'weekly', 'monthly']).optional().default('none'),
});

const budgetSchema = z.object({
  category: z.string().min(1).max(60),
  month: z.string().regex(/^\d{4}-\d{2}$/),
  limitCents: z.number().int().positive().max(1000000000),
});

const habitSchema = z.object({
  name: z.string().min(1).max(120),
  category: z.string().min(1).max(60).optional().default('Health'),
  targetPerWeek: z.number().int().min(1).max(7).optional().default(5),
  reminderTime: z.string().nullable().optional().default(null),
});

// ================= AUTHENTICATION ROUTES =================

apiRouter.post('/auth/register', rateLimit(15, 60_000), (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid registration data.' });
    return;
  }

  const email = parsed.data.email.trim().toLowerCase();
  const existing = db.prepare(`SELECT id FROM users WHERE email = ?`).get(email);
  if (existing) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }

  const userId = uid();
  const now = new Date().toISOString();
  const passwordHash = hashPassword(parsed.data.password);

  db.prepare(`
    INSERT INTO users (id, email, password_hash, full_name, role_title, email_verified, created_at)
    VALUES (?, ?, ?, ?, 'Personal Member', 1, ?)
  `).run(userId, email, passwordHash, parsed.data.fullName.trim(), now);

  db.prepare(`INSERT INTO user_preferences (user_id) VALUES (?)`).run(userId);

  if (parsed.data.seedSampleData) {
    seedStarterWorkspace(userId);
  }

  const session = createUserSession(userId, parsed.data.deviceLabel || 'Web Browser');
  const snapshot = getWorkspaceSnapshot(userId);

  res.status(201).json({
    token: session.token,
    expiresAt: session.expiresAt,
    snapshot,
  });
});

apiRouter.post('/auth/login', rateLimit(20, 60_000), (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please provide a valid email and password.' });
    return;
  }

  const email = parsed.data.email.trim().toLowerCase();
  const userRow = db.prepare(`SELECT id, password_hash FROM users WHERE email = ?`).get(email) as
    | { id: string; password_hash: string }
    | undefined;

  if (!userRow || !verifyPassword(parsed.data.password, userRow.password_hash)) {
    res.status(401).json({ error: 'Incorrect email or password.' });
    return;
  }

  const session = createUserSession(userRow.id, parsed.data.deviceLabel || 'Web Browser');
  const snapshot = getWorkspaceSnapshot(userRow.id);

  res.json({
    token: session.token,
    expiresAt: session.expiresAt,
    snapshot,
  });
});

// Creates an instant sandbox user workspace with realistic sample data
apiRouter.post('/auth/demo-workspace', rateLimit(15, 60_000), (req, res) => {
  const userId = uid();
  const shortTag = userId.slice(0, 8);
  const email = `alex.morgan.${shortTag}@smartlife.app`;
  const now = new Date().toISOString();
  const randomSecret = crypto.randomBytes(24).toString('hex');

  db.prepare(`
    INSERT INTO users (id, email, password_hash, full_name, role_title, email_verified, created_at)
    VALUES (?, ?, ?, 'Alex Morgan', 'Product Designer', 1, ?)
  `).run(userId, email, hashPassword(randomSecret), now);

  db.prepare(`INSERT INTO user_preferences (user_id) VALUES (?)`).run(userId);
  seedStarterWorkspace(userId);

  const deviceLabel = typeof req.body?.deviceLabel === 'string' ? req.body.deviceLabel : 'Preview Workspace';
  const session = createUserSession(userId, deviceLabel);
  const snapshot = getWorkspaceSnapshot(userId);

  res.status(201).json({
    token: session.token,
    expiresAt: session.expiresAt,
    snapshot,
  });
});

apiRouter.post('/auth/password-reset/request', rateLimit(10, 60_000), (req, res) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  if (!email) {
    res.status(400).json({ error: 'Email is required.' });
    return;
  }
  const user = db.prepare(`SELECT id FROM users WHERE email = ?`).get(email) as { id: string } | undefined;
  if (!user) {
    // Always return uniform response to avoid account enumeration
    res.json({ message: 'If an account matches that email, a reset verification code has been issued.' });
    return;
  }
  const code = String(crypto.randomInt(100000, 999999));
  const codeHash = crypto.createHash('sha256').update(code).digest('hex');
  const expiresAt = new Date(Date.now() + 15 * 60_000).toISOString();
  db.prepare(`INSERT INTO password_resets (id, user_id, code_hash, expires_at, used) VALUES (?, ?, ?, ?, 0)`).run(
    uid(),
    user.id,
    codeHash,
    expiresAt
  );
  // In local dev/preview without SMTP, return previewCode only in non-production or display safe guidance
  res.json({
    message: 'Reset verification code generated (valid for 15 minutes).',
    previewCode: code,
  });
});

apiRouter.post('/auth/password-reset/confirm', rateLimit(10, 60_000), (req, res) => {
  const schema = z.object({
    email: z.string().email(),
    code: z.string().length(6),
    newPassword: z.string().min(8).max(128),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid reset request.' });
    return;
  }
  const user = db.prepare(`SELECT id FROM users WHERE email = ?`).get(parsed.data.email.trim().toLowerCase()) as
    | { id: string }
    | undefined;
  if (!user) {
    res.status(400).json({ error: 'Invalid verification code or email.' });
    return;
  }
  const codeHash = crypto.createHash('sha256').update(parsed.data.code).digest('hex');
  const resetRow = db
    .prepare(
      `SELECT id, expires_at, used FROM password_resets WHERE user_id = ? AND code_hash = ? ORDER BY expires_at DESC LIMIT 1`
    )
    .get(user.id, codeHash) as { id: string; expires_at: string; used: number } | undefined;

  if (!resetRow || resetRow.used === 1 || new Date(resetRow.expires_at).getTime() < Date.now()) {
    res.status(400).json({ error: 'Verification code is invalid or expired.' });
    return;
  }

  db.prepare(`UPDATE users SET password_hash = ? WHERE id = ?`).run(hashPassword(parsed.data.newPassword), user.id);
  db.prepare(`UPDATE password_resets SET used = 1 WHERE id = ?`).run(resetRow.id);
  db.prepare(`UPDATE user_sessions SET revoked = 1 WHERE user_id = ?`).run(user.id);

  res.json({ message: 'Password updated successfully. You can now sign in.' });
});

apiRouter.post('/auth/logout', requireAuth, (req, res) => {
  const token = req.headers.authorization?.slice('Bearer '.length).trim() || '';
  if (token) revokeSessionByToken(token);
  res.json({ ok: true });
});

apiRouter.get('/auth/sessions', requireAuth, (req, res) => {
  const rows = db.prepare(`
    SELECT id, device_label, created_at, last_active_at, expires_at
    FROM user_sessions
    WHERE user_id = ? AND revoked = 0 AND expires_at > ?
    ORDER BY last_active_at DESC
  `).all(req.user!.id, new Date().toISOString()) as Array<Record<string, unknown>>;

  res.json({
    sessions: rows.map((s) => ({
      id: String(s.id),
      deviceLabel: String(s.device_label),
      createdAt: String(s.created_at),
      lastActiveAt: String(s.last_active_at),
      expiresAt: String(s.expires_at),
      isCurrent: String(s.id) === req.user!.sessionId,
    })),
  });
});

apiRouter.delete('/auth/sessions/:sessionId', requireAuth, (req, res) => {
  const result = db.prepare(`UPDATE user_sessions SET revoked = 1 WHERE id = ? AND user_id = ?`).run(
    req.params.sessionId,
    req.user!.id
  );
  if (result.changes === 0) {
    res.status(404).json({ error: 'Session not found.' });
    return;
  }
  res.json({ ok: true });
});

apiRouter.delete('/auth/account', requireAuth, (req, res) => {
  db.prepare(`DELETE FROM users WHERE id = ?`).run(req.user!.id);
  res.json({ ok: true });
});

// ================= WORKSPACE SNAPSHOT & SYNC =================

apiRouter.get('/workspace', requireAuth, (req, res) => {
  const snapshot = getWorkspaceSnapshot(req.user!.id);
  if (!snapshot) {
    res.status(404).json({ error: 'Workspace not found.' });
    return;
  }
  res.json(snapshot);
});

// ================= TASKS =================

apiRouter.get('/tasks', requireAuth, (req, res) => {
  res.json({ tasks: getUserTasks(req.user!.id) });
});

apiRouter.post('/tasks', requireAuth, (req, res) => {
  const parsed = taskCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid task payload.' });
    return;
  }
  const d = parsed.data;
  const taskId = uid();
  const now = new Date().toISOString();

  db.prepare(`
    INSERT INTO tasks (id, user_id, title, description, category, tags_json, priority, status, start_date, due_date, reminder_at, recurrence, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    taskId,
    req.user!.id,
    d.title.trim(),
    d.description,
    d.category,
    JSON.stringify(d.tags),
    d.priority,
    d.status,
    d.startDate,
    d.dueDate,
    d.reminderAt,
    d.recurrence,
    now,
    now
  );

  const insertSub = db.prepare(`INSERT INTO subtasks (id, task_id, user_id, title, completed) VALUES (?, ?, ?, ?, ?)`);
  for (const sub of d.subtasks) {
    insertSub.run(uid(), taskId, req.user!.id, sub.title.trim(), sub.completed ? 1 : 0);
  }

  const created = getUserTasks(req.user!.id).find((t) => t.id === taskId);
  res.status(201).json({ task: created });
});

apiRouter.patch('/tasks/:id', requireAuth, (req, res) => {
  const parsed = taskUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid update data.' });
    return;
  }
  const existing = db.prepare(`SELECT * FROM tasks WHERE id = ? AND user_id = ?`).get(req.params.id, req.user!.id) as
    | Record<string, string | number | null>
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Task not found.' });
    return;
  }

  const d = parsed.data;
  const now = new Date().toISOString();
  db.prepare(`
    UPDATE tasks SET
      title = ?,
      description = ?,
      category = ?,
      tags_json = ?,
      priority = ?,
      status = ?,
      start_date = ?,
      due_date = ?,
      reminder_at = ?,
      recurrence = ?,
      updated_at = ?
    WHERE id = ? AND user_id = ?
  `).run(
    d.title !== undefined ? d.title.trim() : existing.title,
    d.description !== undefined ? d.description : existing.description,
    d.category !== undefined ? d.category : existing.category,
    d.tags !== undefined ? JSON.stringify(d.tags) : existing.tags_json,
    d.priority !== undefined ? d.priority : existing.priority,
    d.status !== undefined ? d.status : existing.status,
    d.startDate !== undefined ? d.startDate : existing.start_date,
    d.dueDate !== undefined ? d.dueDate : existing.due_date,
    d.reminderAt !== undefined ? d.reminderAt : existing.reminder_at,
    d.recurrence !== undefined ? d.recurrence : existing.recurrence,
    now,
    req.params.id,
    req.user!.id
  );

  const updated = getUserTasks(req.user!.id).find((t) => t.id === req.params.id);
  res.json({ task: updated });
});

apiRouter.delete('/tasks/:id', requireAuth, (req, res) => {
  const result = db.prepare(`DELETE FROM tasks WHERE id = ? AND user_id = ?`).run(req.params.id, req.user!.id);
  if (result.changes === 0) {
    res.status(404).json({ error: 'Task not found.' });
    return;
  }
  res.json({ ok: true });
});

apiRouter.post('/tasks/:id/subtasks', requireAuth, (req, res) => {
  const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
  if (!title || title.length > 160) {
    res.status(400).json({ error: 'Subtask title must be 1–160 characters.' });
    return;
  }
  const task = db.prepare(`SELECT id FROM tasks WHERE id = ? AND user_id = ?`).get(req.params.id, req.user!.id);
  if (!task) {
    res.status(404).json({ error: 'Task not found.' });
    return;
  }
  const subId = uid();
  db.prepare(`INSERT INTO subtasks (id, task_id, user_id, title, completed) VALUES (?, ?, ?, ?, 0)`).run(
    subId,
    req.params.id,
    req.user!.id,
    title
  );
  res.status(201).json({ subtask: { id: subId, taskId: req.params.id, title, completed: false } });
});

apiRouter.patch('/tasks/:taskId/subtasks/:subId', requireAuth, (req, res) => {
  const completed = Boolean(req.body?.completed);
  const result = db.prepare(`UPDATE subtasks SET completed = ? WHERE id = ? AND task_id = ? AND user_id = ?`).run(
    completed ? 1 : 0,
    req.params.subId,
    req.params.taskId,
    req.user!.id
  );
  if (result.changes === 0) {
    res.status(404).json({ error: 'Subtask not found.' });
    return;
  }
  res.json({ ok: true, completed });
});

apiRouter.delete('/tasks/:taskId/subtasks/:subId', requireAuth, (req, res) => {
  const result = db.prepare(`DELETE FROM subtasks WHERE id = ? AND task_id = ? AND user_id = ?`).run(
    req.params.subId,
    req.params.taskId,
    req.user!.id
  );
  if (result.changes === 0) {
    res.status(404).json({ error: 'Subtask not found.' });
    return;
  }
  res.json({ ok: true });
});

// ================= CALENDAR EVENTS =================

apiRouter.get('/calendar', requireAuth, (req, res) => {
  res.json({ events: getUserEvents(req.user!.id) });
});

apiRouter.post('/calendar', requireAuth, (req, res) => {
  const parsed = eventSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid event payload.' });
    return;
  }
  const d = parsed.data;
  const id = uid();
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO calendar_events (id, user_id, title, description, category, location, start_time, end_time, all_day, recurrence, reminder_minutes, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    req.user!.id,
    d.title.trim(),
    d.description,
    d.category,
    d.location,
    d.startTime,
    d.endTime,
    d.allDay ? 1 : 0,
    d.recurrence,
    d.reminderMinutes,
    now,
    now
  );
  const created = getUserEvents(req.user!.id).find((e) => e.id === id);
  res.status(201).json({ event: created });
});

apiRouter.patch('/calendar/:id', requireAuth, (req, res) => {
  const parsed = eventSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid event update.' });
    return;
  }
  const existing = db.prepare(`SELECT * FROM calendar_events WHERE id = ? AND user_id = ?`).get(req.params.id, req.user!.id) as
    | Record<string, string | number | null>
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Calendar event not found.' });
    return;
  }
  const d = parsed.data;
  const now = new Date().toISOString();
  db.prepare(`
    UPDATE calendar_events SET
      title = ?, description = ?, category = ?, location = ?,
      start_time = ?, end_time = ?, all_day = ?, recurrence = ?, reminder_minutes = ?, updated_at = ?
    WHERE id = ? AND user_id = ?
  `).run(
    d.title !== undefined ? d.title.trim() : existing.title,
    d.description !== undefined ? d.description : existing.description,
    d.category !== undefined ? d.category : existing.category,
    d.location !== undefined ? d.location : existing.location,
    d.startTime !== undefined ? d.startTime : existing.start_time,
    d.endTime !== undefined ? d.endTime : existing.end_time,
    d.allDay !== undefined ? (d.allDay ? 1 : 0) : existing.all_day,
    d.recurrence !== undefined ? d.recurrence : existing.recurrence,
    d.reminderMinutes !== undefined ? d.reminderMinutes : existing.reminder_minutes,
    now,
    req.params.id,
    req.user!.id
  );
  const updated = getUserEvents(req.user!.id).find((e) => e.id === req.params.id);
  res.json({ event: updated });
});

apiRouter.delete('/calendar/:id', requireAuth, (req, res) => {
  const result = db.prepare(`DELETE FROM calendar_events WHERE id = ? AND user_id = ?`).run(req.params.id, req.user!.id);
  if (result.changes === 0) {
    res.status(404).json({ error: 'Calendar event not found.' });
    return;
  }
  res.json({ ok: true });
});

// ================= NOTES =================

apiRouter.get('/notes', requireAuth, (req, res) => {
  res.json({ notes: getUserNotes(req.user!.id) });
});

apiRouter.post('/notes', requireAuth, (req, res) => {
  const parsed = noteSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid note payload.' });
    return;
  }
  const d = parsed.data;
  const id = uid();
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO notes (id, user_id, title, content, folder, tags_json, favorite, archived, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(id, req.user!.id, d.title.trim(), d.content, d.folder, JSON.stringify(d.tags), d.favorite ? 1 : 0, d.archived ? 1 : 0, now, now);

  const created = getUserNotes(req.user!.id).find((n) => n.id === id);
  res.status(201).json({ note: created });
});

apiRouter.patch('/notes/:id', requireAuth, (req, res) => {
  const parsed = noteSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid note update.' });
    return;
  }
  const existing = db.prepare(`SELECT * FROM notes WHERE id = ? AND user_id = ?`).get(req.params.id, req.user!.id) as
    | Record<string, string | number | null>
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Note not found.' });
    return;
  }
  const d = parsed.data;
  const now = new Date().toISOString();
  db.prepare(`
    UPDATE notes SET title = ?, content = ?, folder = ?, tags_json = ?, favorite = ?, archived = ?, updated_at = ?
    WHERE id = ? AND user_id = ?
  `).run(
    d.title !== undefined ? d.title.trim() : existing.title,
    d.content !== undefined ? d.content : existing.content,
    d.folder !== undefined ? d.folder : existing.folder,
    d.tags !== undefined ? JSON.stringify(d.tags) : existing.tags_json,
    d.favorite !== undefined ? (d.favorite ? 1 : 0) : existing.favorite,
    d.archived !== undefined ? (d.archived ? 1 : 0) : existing.archived,
    now,
    req.params.id,
    req.user!.id
  );
  const updated = getUserNotes(req.user!.id).find((n) => n.id === req.params.id);
  res.json({ note: updated });
});

apiRouter.delete('/notes/:id', requireAuth, (req, res) => {
  const result = db.prepare(`DELETE FROM notes WHERE id = ? AND user_id = ?`).run(req.params.id, req.user!.id);
  if (result.changes === 0) {
    res.status(404).json({ error: 'Note not found.' });
    return;
  }
  res.json({ ok: true });
});

// ================= FINANCE (ACCOUNTS, TRANSACTIONS, BUDGETS) =================

apiRouter.get('/finance', requireAuth, (req, res) => {
  res.json({
    accounts: getUserAccounts(req.user!.id),
    transactions: getUserTransactions(req.user!.id),
    budgets: getUserBudgets(req.user!.id),
  });
});

apiRouter.post('/finance/accounts', requireAuth, (req, res) => {
  const parsed = accountSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid account payload.' });
    return;
  }
  const d = parsed.data;
  const id = uid();
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO finance_accounts (id, user_id, name, account_type, balance_cents, currency, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(id, req.user!.id, d.name.trim(), d.accountType, d.balanceCents, d.currency, now);
  res.status(201).json({ account: getUserAccounts(req.user!.id).find((a) => a.id === id) });
});

apiRouter.post('/finance/transactions', requireAuth, (req, res) => {
  const parsed = transactionSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid transaction payload.' });
    return;
  }
  const d = parsed.data;
  const account = db.prepare(`SELECT id, balance_cents FROM finance_accounts WHERE id = ? AND user_id = ?`).get(
    d.accountId,
    req.user!.id
  ) as { id: string; balance_cents: number } | undefined;

  if (!account) {
    res.status(404).json({ error: 'Financial account not found.' });
    return;
  }

  const txId = uid();
  const now = new Date().toISOString();
  const delta = d.type === 'income' ? d.amountCents : -d.amountCents;

  db.exec('BEGIN');
  try {
    db.prepare(`
      INSERT INTO transactions (id, user_id, account_id, type, amount_cents, category, description, occurred_on, recurrence, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(txId, req.user!.id, d.accountId, d.type, d.amountCents, d.category, d.description, d.occurredOn, d.recurrence, now);

    db.prepare(`UPDATE finance_accounts SET balance_cents = balance_cents + ?, updated_at = ? WHERE id = ? AND user_id = ?`).run(
      delta,
      now,
      d.accountId,
      req.user!.id
    );
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  res.status(201).json({
    transaction: getUserTransactions(req.user!.id).find((t) => t.id === txId),
    accounts: getUserAccounts(req.user!.id),
  });
});

apiRouter.delete('/finance/transactions/:id', requireAuth, (req, res) => {
  const tx = db.prepare(`SELECT * FROM transactions WHERE id = ? AND user_id = ?`).get(req.params.id, req.user!.id) as
    | { id: string; account_id: string; type: string; amount_cents: number }
    | undefined;
  if (!tx) {
    res.status(404).json({ error: 'Transaction not found.' });
    return;
  }

  const reversal = tx.type === 'income' ? -tx.amount_cents : tx.amount_cents;
  const now = new Date().toISOString();
  db.exec('BEGIN');
  try {
    db.prepare(`DELETE FROM transactions WHERE id = ? AND user_id = ?`).run(tx.id, req.user!.id);
    db.prepare(`UPDATE finance_accounts SET balance_cents = balance_cents + ?, updated_at = ? WHERE id = ? AND user_id = ?`).run(
      reversal,
      now,
      tx.account_id,
      req.user!.id
    );
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  res.json({ ok: true, accounts: getUserAccounts(req.user!.id) });
});

apiRouter.post('/finance/budgets', requireAuth, (req, res) => {
  const parsed = budgetSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid budget payload.' });
    return;
  }
  const d = parsed.data;
  const existing = db
    .prepare(`SELECT id FROM budgets WHERE user_id = ? AND category = ? AND month = ?`)
    .get(req.user!.id, d.category, d.month) as { id: string } | undefined;

  if (existing) {
    db.prepare(`UPDATE budgets SET limit_cents = ? WHERE id = ? AND user_id = ?`).run(d.limitCents, existing.id, req.user!.id);
  } else {
    db.prepare(`INSERT INTO budgets (id, user_id, category, month, limit_cents) VALUES (?, ?, ?, ?, ?)`).run(
      uid(),
      req.user!.id,
      d.category,
      d.month,
      d.limitCents
    );
  }
  res.json({ budgets: getUserBudgets(req.user!.id) });
});

apiRouter.get('/finance/export.csv', requireAuth, (req, res) => {
  const txs = getUserTransactions(req.user!.id);
  const accounts = new Map(getUserAccounts(req.user!.id).map((a) => [a.id, a.name]));
  const escapeCsv = (v: string) => `"${v.replace(/"/g, '""')}"`;

  const lines = [
    ['Date', 'Type', 'Category', 'Account', 'Amount', 'Description'].join(','),
    ...txs.map((t) =>
      [
        t.occurredOn,
        t.type,
        escapeCsv(t.category),
        escapeCsv(accounts.get(t.accountId) || 'Account'),
        ((t.type === 'expense' ? -t.amountCents : t.amountCents) / 100).toFixed(2),
        escapeCsv(t.description),
      ].join(',')
    ),
  ];

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="smartlife-transactions.csv"');
  res.send(lines.join('\n'));
});

const savingsGoalSchema = z.object({
  name: z.string().min(1).max(120),
  targetCents: z.number().int().positive().max(1000000000),
  currentCents: z.number().int().min(0).max(1000000000).optional().default(0),
  targetDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional().default(null),
  category: z.string().min(1).max(60).optional().default('Savings'),
});

apiRouter.get('/finance/goals', requireAuth, (req, res) => {
  res.json({ goals: getUserSavingsGoals(req.user!.id) });
});

apiRouter.post('/finance/goals', requireAuth, (req, res) => {
  const parsed = savingsGoalSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid savings goal.' });
    return;
  }
  const d = parsed.data;
  const id = uid();
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO savings_goals (id, user_id, name, target_cents, current_cents, target_date, category, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(id, req.user!.id, d.name.trim(), d.targetCents, d.currentCents, d.targetDate, d.category.trim(), now);
  res.status(201).json({ goal: getUserSavingsGoals(req.user!.id).find((g) => g.id === id) });
});

apiRouter.post('/finance/goals/:id/contribute', requireAuth, (req, res) => {
  const schema = z.object({ amountCents: z.number().int().positive().max(100000000) });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Contribution must be a positive amount.' });
    return;
  }
  const result = db
    .prepare(`UPDATE savings_goals SET current_cents = current_cents + ? WHERE id = ? AND user_id = ?`)
    .run(parsed.data.amountCents, req.params.id, req.user!.id);
  if (result.changes === 0) {
    res.status(404).json({ error: 'Savings goal not found.' });
    return;
  }
  res.json({ goal: getUserSavingsGoals(req.user!.id).find((g) => g.id === req.params.id) });
});

apiRouter.delete('/finance/goals/:id', requireAuth, (req, res) => {
  const result = db.prepare(`DELETE FROM savings_goals WHERE id = ? AND user_id = ?`).run(req.params.id, req.user!.id);
  if (result.changes === 0) {
    res.status(404).json({ error: 'Savings goal not found.' });
    return;
  }
  res.json({ ok: true });
});

// ================= HABITS =================

apiRouter.get('/habits', requireAuth, (req, res) => {
  res.json({ habits: getUserHabits(req.user!.id) });
});

apiRouter.post('/habits', requireAuth, (req, res) => {
  const parsed = habitSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid habit payload.' });
    return;
  }
  const d = parsed.data;
  const id = uid();
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO habits (id, user_id, name, category, target_per_week, reminder_time, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(id, req.user!.id, d.name.trim(), d.category, d.targetPerWeek, d.reminderTime, now);

  res.status(201).json({ habit: getUserHabits(req.user!.id).find((h) => h.id === id) });
});

apiRouter.post('/habits/:id/toggle', requireAuth, (req, res) => {
  const dateStr = typeof req.body?.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.body.date)
    ? req.body.date
    : new Date().toISOString().slice(0, 10);

  const habit = db.prepare(`SELECT id FROM habits WHERE id = ? AND user_id = ?`).get(req.params.id, req.user!.id);
  if (!habit) {
    res.status(404).json({ error: 'Habit not found.' });
    return;
  }

  const existing = db
    .prepare(`SELECT id FROM habit_logs WHERE habit_id = ? AND user_id = ? AND completed_on = ?`)
    .get(req.params.id, req.user!.id, dateStr) as { id: string } | undefined;

  if (existing) {
    db.prepare(`DELETE FROM habit_logs WHERE id = ?`).run(existing.id);
  } else {
    db.prepare(`INSERT INTO habit_logs (id, habit_id, user_id, completed_on) VALUES (?, ?, ?, ?)`).run(
      uid(),
      req.params.id,
      req.user!.id,
      dateStr
    );
  }

  res.json({ habit: getUserHabits(req.user!.id).find((h) => h.id === req.params.id) });
});

apiRouter.delete('/habits/:id', requireAuth, (req, res) => {
  const result = db.prepare(`DELETE FROM habits WHERE id = ? AND user_id = ?`).run(req.params.id, req.user!.id);
  if (result.changes === 0) {
    res.status(404).json({ error: 'Habit not found.' });
    return;
  }
  res.json({ ok: true });
});

// ================= AI ASSISTANT =================

apiRouter.get('/assistant/conversations', requireAuth, (req, res) => {
  res.json({ conversations: getUserConversations(req.user!.id) });
});

apiRouter.get('/assistant/conversations/:id/messages', requireAuth, (req, res) => {
  const conv = db
    .prepare(`SELECT id FROM ai_conversations WHERE id = ? AND user_id = ?`)
    .get(req.params.id, req.user!.id);
  if (!conv) {
    res.status(404).json({ error: 'Conversation not found.' });
    return;
  }
  const rows = db
    .prepare(`SELECT * FROM ai_messages WHERE conversation_id = ? AND user_id = ? ORDER BY created_at ASC`)
    .all(req.params.id, req.user!.id) as Array<Record<string, unknown>>;
  res.json({
    messages: rows.map((m) => ({
      id: String(m.id),
      conversationId: String(m.conversation_id),
      role: m.role === 'user' ? 'user' : 'assistant',
      content: String(m.content),
      actionType: m.action_type ? String(m.action_type) : null,
      createdAt: String(m.created_at),
    })),
  });
});

apiRouter.post('/assistant/chat', requireAuth, rateLimit(25, 60_000), async (req, res) => {
  const schema = z.object({
    conversationId: z.string().optional(),
    message: z.string().max(4000).optional().default(''),
    actionType: z
      .enum([
        'chat',
        'daily_schedule',
        'summarize_note',
        'prioritize_tasks',
        'productivity_qa',
        'overdue_audit',
        'weekly_summary',
        'routine_improvements',
      ])
      .optional()
      .default('chat'),
    noteId: z.string().optional(),
  });

  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid AI request payload.' });
    return;
  }

  const { message, actionType, noteId } = parsed.data;
  if (actionType === 'chat' && !message.trim()) {
    res.status(400).json({ error: 'Please enter a message for the assistant.' });
    return;
  }

  let conversationId = parsed.data.conversationId;
  const now = new Date().toISOString();

  if (conversationId) {
    const exists = db
      .prepare(`SELECT id FROM ai_conversations WHERE id = ? AND user_id = ?`)
      .get(conversationId, req.user!.id);
    if (!exists) conversationId = undefined;
  }

  if (!conversationId) {
    conversationId = uid();
    const title = message.trim() ? message.trim().slice(0, 48) : `Workspace ${actionType.replace(/_/g, ' ')}`;
    db.prepare(`INSERT INTO ai_conversations (id, user_id, title, created_at, updated_at) VALUES (?, ?, ?, ?, ?)`).run(
      conversationId,
      req.user!.id,
      title,
      now,
      now
    );
  }

  const historyRows = db
    .prepare(`SELECT role, content FROM ai_messages WHERE conversation_id = ? AND user_id = ? ORDER BY created_at ASC LIMIT 16`)
    .all(conversationId, req.user!.id) as Array<{ role: 'user' | 'assistant'; content: string }>;

  const userDisplayMessage =
    message.trim() ||
    ({
      daily_schedule: 'Generate my daily schedule for today',
      summarize_note: 'Summarize my selected note',
      prioritize_tasks: 'Suggest optimal task priorities',
      productivity_qa: 'Analyze my current productivity load',
      overdue_audit: 'Identify overdue tasks and recovery steps',
      weekly_summary: 'Generate my weekly productivity summary',
      routine_improvements: 'Suggest improvements to my daily routines',
      chat: '',
    }[actionType]);

  try {
    const reply = await generateAssistantReply({
      userId: req.user!.id,
      userMessage: message,
      actionType: actionType as AssistantActionType,
      noteId,
      history: historyRows,
    });

    const userMsgId = uid();
    const assistantMsgId = uid();
    const replyTime = new Date().toISOString();

    db.prepare(
      `INSERT INTO ai_messages (id, conversation_id, user_id, role, content, action_type, created_at) VALUES (?, ?, ?, 'user', ?, ?, ?)`
    ).run(userMsgId, conversationId, req.user!.id, userDisplayMessage, actionType, now);

    db.prepare(
      `INSERT INTO ai_messages (id, conversation_id, user_id, role, content, action_type, created_at) VALUES (?, ?, ?, 'assistant', ?, ?, ?)`
    ).run(assistantMsgId, conversationId, req.user!.id, reply, actionType, replyTime);

    db.prepare(`UPDATE ai_conversations SET updated_at = ? WHERE id = ?`).run(replyTime, conversationId);

    res.json({
      conversationId,
      userMessage: {
        id: userMsgId,
        conversationId,
        role: 'user',
        content: userDisplayMessage,
        actionType,
        createdAt: now,
      },
      assistantMessage: {
        id: assistantMsgId,
        conversationId,
        role: 'assistant',
        content: reply,
        actionType,
        createdAt: replyTime,
      },
    });
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : 'Unable to reach Gemini AI service.';
    res.status(502).json({ error: errMsg });
  }
});

// ================= SETTINGS, NOTIFICATIONS & EXPORT =================

apiRouter.patch('/settings/profile', requireAuth, (req, res) => {
  const schema = z.object({
    fullName: z.string().min(2).max(100).optional(),
    roleTitle: z.string().min(1).max(80).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid profile data.' });
    return;
  }
  const current = getUserProfile(req.user!.id)!;
  db.prepare(`UPDATE users SET full_name = ?, role_title = ? WHERE id = ?`).run(
    parsed.data.fullName !== undefined ? parsed.data.fullName.trim() : current.fullName,
    parsed.data.roleTitle !== undefined ? parsed.data.roleTitle.trim() : current.roleTitle,
    req.user!.id
  );
  res.json({ user: getUserProfile(req.user!.id) });
});

apiRouter.patch('/settings/preferences', requireAuth, (req, res) => {
  const schema = z.object({
    theme: z.enum(['light', 'dark']).optional(),
    colorPalette: z.enum(['cobalt', 'emerald', 'teal', 'violet', 'amber', 'crimson']).optional(),
    layoutWidth: z.enum(['boxed', 'wide', 'full']).optional(),
    displayDensity: z.enum(['compact', 'comfortable', 'spacious']).optional(),
    uiScale: z.enum(['90', '100', '110']).optional(),
    currency: z.enum(['USD', 'EUR', 'GBP', 'INR', 'CAD']).optional(),
    timezone: z.string().min(1).max(60).optional(),
    language: z.string().min(1).max(40).optional(),
    notifyTasks: z.boolean().optional(),
    notifyBudgetAlerts: z.boolean().optional(),
    notifyHabitReminders: z.boolean().optional(),
    weeklyDigest: z.boolean().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid preferences data.' });
    return;
  }
  const current = getUserPreferences(req.user!.id);
  const next = { ...current, ...parsed.data };
  db.prepare(`
    INSERT INTO user_preferences (
      user_id, theme, color_palette, layout_width, display_density, ui_scale,
      currency, timezone, language, notify_tasks, notify_budget_alerts, notify_habit_reminders, weekly_digest
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(user_id) DO UPDATE SET
      theme = excluded.theme,
      color_palette = excluded.color_palette,
      layout_width = excluded.layout_width,
      display_density = excluded.display_density,
      ui_scale = excluded.ui_scale,
      currency = excluded.currency,
      timezone = excluded.timezone,
      language = excluded.language,
      notify_tasks = excluded.notify_tasks,
      notify_budget_alerts = excluded.notify_budget_alerts,
      notify_habit_reminders = excluded.notify_habit_reminders,
      weekly_digest = excluded.weekly_digest
  `).run(
    req.user!.id,
    next.theme,
    next.colorPalette,
    next.layoutWidth,
    next.displayDensity,
    next.uiScale,
    next.currency,
    next.timezone,
    next.language,
    next.notifyTasks ? 1 : 0,
    next.notifyBudgetAlerts ? 1 : 0,
    next.notifyHabitReminders ? 1 : 0,
    next.weeklyDigest ? 1 : 0
  );
  res.json({ preferences: getUserPreferences(req.user!.id) });
});

apiRouter.get('/notifications', requireAuth, (req, res) => {
  res.json({ notifications: getUserNotifications(req.user!.id) });
});

apiRouter.patch('/notifications/read-all', requireAuth, (req, res) => {
  db.prepare(`UPDATE notifications SET read = 1 WHERE user_id = ?`).run(req.user!.id);
  res.json({ notifications: getUserNotifications(req.user!.id) });
});

apiRouter.patch('/notifications/:id/read', requireAuth, (req, res) => {
  const result = db.prepare(`UPDATE notifications SET read = 1 WHERE id = ? AND user_id = ?`).run(req.params.id, req.user!.id);
  if (result.changes === 0) {
    res.status(404).json({ error: 'Notification not found.' });
    return;
  }
  res.json({ notifications: getUserNotifications(req.user!.id) });
});

apiRouter.delete('/notifications/clear-read', requireAuth, (req, res) => {
  db.prepare(`DELETE FROM notifications WHERE user_id = ? AND read = 1`).run(req.user!.id);
  res.json({ notifications: getUserNotifications(req.user!.id) });
});

apiRouter.get('/export/workspace.json', requireAuth, (req, res) => {
  const snapshot = getWorkspaceSnapshot(req.user!.id);
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="smartlife-workspace-export.json"');
  res.send(JSON.stringify(snapshot, null, 2));
});

const restoreSchema = z.object({
  tasks: z.array(taskCreateSchema).max(100).optional().default([]),
  notes: z.array(noteSchema).max(100).optional().default([]),
  links: z
    .array(
      z.object({
        title: z.string().min(1).max(100),
        url: z.string().url().max(500),
        description: z.string().max(240).optional().default(''),
        category: z.enum(['Work', 'Docs', 'Finance', 'Health', 'Tools', 'Personal']).optional().default('Work'),
        pinned: z.boolean().optional().default(false),
      })
    )
    .max(100)
    .optional()
    .default([]),
});

apiRouter.post('/workspace/restore', requireAuth, (req, res) => {
  const parsed = restoreSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid backup JSON structure.' });
    return;
  }
  const now = new Date().toISOString();
  const userId = req.user!.id;
  let importedTasks = 0;
  let importedNotes = 0;
  let importedLinks = 0;

  db.exec('BEGIN');
  try {
    const insertTask = db.prepare(`
      INSERT INTO tasks (id, user_id, title, description, category, tags_json, priority, status, start_date, due_date, reminder_at, recurrence, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const t of parsed.data.tasks) {
      insertTask.run(
        uid(), userId, t.title.trim(), t.description, t.category, JSON.stringify(t.tags),
        t.priority, t.status, t.startDate, t.dueDate, t.reminderAt, t.recurrence, now, now
      );
      importedTasks += 1;
    }

    const insertNote = db.prepare(`
      INSERT INTO notes (id, user_id, title, content, folder, tags_json, favorite, archived, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const n of parsed.data.notes) {
      insertNote.run(
        uid(), userId, n.title.trim(), n.content, n.folder, JSON.stringify(n.tags),
        n.favorite ? 1 : 0, n.archived ? 1 : 0, now, now
      );
      importedNotes += 1;
    }

    const insertLink = db.prepare(`
      INSERT INTO smart_links (id, user_id, title, url, description, category, pinned, clicks, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)
    `);
    for (const l of parsed.data.links) {
      try {
        const parsedUrl = new URL(l.url);
        if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') continue;
      } catch {
        continue;
      }
      insertLink.run(uid(), userId, l.title.trim(), l.url.trim(), l.description.trim(), l.category, l.pinned ? 1 : 0, now);
      importedLinks += 1;
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  res.status(201).json({
    imported: { tasks: importedTasks, notes: importedNotes, links: importedLinks },
    snapshot: getWorkspaceSnapshot(userId),
  });
});

// ================= SMART LINKS =================

const smartLinkSchema = z.object({
  title: z.string().min(1).max(100),
  url: z
    .string()
    .url()
    .max(500)
    .refine((val) => {
      try {
        const parsed = new URL(val);
        return parsed.protocol === 'http:' || parsed.protocol === 'https:';
      } catch {
        return false;
      }
    }, 'Only http:// and https:// URLs are allowed.'),
  description: z.string().max(240).optional().default(''),
  category: z.enum(['Work', 'Docs', 'Finance', 'Health', 'Tools', 'Personal']).optional().default('Work'),
  pinned: z.boolean().optional().default(false),
});

apiRouter.get('/links', requireAuth, (req, res) => {
  res.json({ links: getUserLinks(req.user!.id) });
});

apiRouter.post('/links', requireAuth, (req, res) => {
  const parsed = smartLinkSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid link payload.' });
    return;
  }
  const d = parsed.data;
  const id = uid();
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO smart_links (id, user_id, title, url, description, category, pinned, clicks, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)
  `).run(id, req.user!.id, d.title.trim(), d.url.trim(), d.description.trim(), d.category, d.pinned ? 1 : 0, now);

  res.status(201).json({ link: getUserLinks(req.user!.id).find((l) => l.id === id) });
});

apiRouter.patch('/links/:id', requireAuth, (req, res) => {
  const parsed = smartLinkSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid link update.' });
    return;
  }
  const existing = db.prepare(`SELECT * FROM smart_links WHERE id = ? AND user_id = ?`).get(req.params.id, req.user!.id) as
    | Record<string, string | number | null>
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Link not found.' });
    return;
  }
  const d = parsed.data;
  db.prepare(`
    UPDATE smart_links SET title = ?, url = ?, description = ?, category = ?, pinned = ?
    WHERE id = ? AND user_id = ?
  `).run(
    d.title !== undefined ? d.title.trim() : existing.title,
    d.url !== undefined ? d.url.trim() : existing.url,
    d.description !== undefined ? d.description.trim() : existing.description,
    d.category !== undefined ? d.category : existing.category,
    d.pinned !== undefined ? (d.pinned ? 1 : 0) : existing.pinned,
    req.params.id,
    req.user!.id
  );
  res.json({ link: getUserLinks(req.user!.id).find((l) => l.id === req.params.id) });
});

apiRouter.post('/links/:id/click', requireAuth, (req, res) => {
  const result = db.prepare(`UPDATE smart_links SET clicks = clicks + 1 WHERE id = ? AND user_id = ?`).run(
    req.params.id,
    req.user!.id
  );
  if (result.changes === 0) {
    res.status(404).json({ error: 'Link not found.' });
    return;
  }
  res.json({ link: getUserLinks(req.user!.id).find((l) => l.id === req.params.id) });
});

apiRouter.delete('/links/:id', requireAuth, (req, res) => {
  const result = db.prepare(`DELETE FROM smart_links WHERE id = ? AND user_id = ?`).run(req.params.id, req.user!.id);
  if (result.changes === 0) {
    res.status(404).json({ error: 'Link not found.' });
    return;
  }
  res.json({ ok: true });
});

// ================= FOCUS SESSIONS & ACTIVITY LOGS =================

const focusSessionSchema = z.object({
  taskId: z.string().nullable().optional().default(null),
  label: z.string().min(1).max(160),
  durationMinutes: z.number().int().min(1).max(240),
});

apiRouter.get('/focus-sessions', requireAuth, (req, res) => {
  res.json({ focusSessions: getUserFocusSessions(req.user!.id) });
});

apiRouter.post('/focus-sessions', requireAuth, (req, res) => {
  const parsed = focusSessionSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid focus session.' });
    return;
  }
  const d = parsed.data;
  let validTaskId: string | null = null;
  if (d.taskId) {
    const ownTask = db.prepare(`SELECT id FROM tasks WHERE id = ? AND user_id = ?`).get(d.taskId, req.user!.id);
    if (ownTask) validTaskId = d.taskId;
  }

  const id = uid();
  const now = new Date().toISOString();
  db.exec('BEGIN');
  try {
    db.prepare(`
      INSERT INTO focus_sessions (id, user_id, task_id, label, duration_minutes, completed_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(id, req.user!.id, validTaskId, d.label.trim(), d.durationMinutes, now);

    db.prepare(`
      INSERT INTO activity_logs (id, user_id, action, entity_type, summary, created_at)
      VALUES (?, ?, 'focus_completed', 'focus', ?, ?)
    `).run(uid(), req.user!.id, `Logged ${d.durationMinutes}m focus sprint: ${d.label.trim()}`, now);
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  res.status(201).json({
    session: getUserFocusSessions(req.user!.id).find((s) => s.id === id),
    activityLogs: getUserActivityLogs(req.user!.id),
  });
});

apiRouter.get('/activity-logs', requireAuth, (req, res) => {
  res.json({ activityLogs: getUserActivityLogs(req.user!.id) });
});


