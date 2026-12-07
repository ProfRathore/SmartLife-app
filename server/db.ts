import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const DATA_DIR = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const DB_PATH = path.join(DATA_DIR, 'smartlife.db');
export const db = new DatabaseSync(DB_PATH);

db.exec(`
  PRAGMA foreign_keys = ON;
  PRAGMA journal_mode = WAL;

  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    full_name TEXT NOT NULL,
    avatar_url TEXT NOT NULL DEFAULT '/src/assets/images/avatar_smartlife_user_1796671799129.jpg',
    role_title TEXT NOT NULL DEFAULT 'Product Designer',
    email_verified INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS user_preferences (
    user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    theme TEXT NOT NULL DEFAULT 'light',
    color_palette TEXT NOT NULL DEFAULT 'cobalt',
    layout_width TEXT NOT NULL DEFAULT 'wide',
    display_density TEXT NOT NULL DEFAULT 'comfortable',
    ui_scale TEXT NOT NULL DEFAULT '100',
    currency TEXT NOT NULL DEFAULT 'USD',
    timezone TEXT NOT NULL DEFAULT 'America/Los_Angeles',
    language TEXT NOT NULL DEFAULT 'English (US)',
    notify_tasks INTEGER NOT NULL DEFAULT 1,
    notify_budget_alerts INTEGER NOT NULL DEFAULT 1,
    notify_habit_reminders INTEGER NOT NULL DEFAULT 1,
    weekly_digest INTEGER NOT NULL DEFAULT 1
  );

  CREATE TABLE IF NOT EXISTS user_sessions (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash TEXT UNIQUE NOT NULL,
    device_label TEXT NOT NULL,
    created_at TEXT NOT NULL,
    last_active_at TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    revoked INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS password_resets (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    code_hash TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    used INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS tasks (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    category TEXT NOT NULL DEFAULT 'General',
    tags_json TEXT NOT NULL DEFAULT '[]',
    priority TEXT NOT NULL DEFAULT 'medium',
    status TEXT NOT NULL DEFAULT 'pending',
    start_date TEXT,
    due_date TEXT,
    reminder_at TEXT,
    recurrence TEXT NOT NULL DEFAULT 'none',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_tasks_user ON tasks(user_id, status, due_date);

  CREATE TABLE IF NOT EXISTS subtasks (
    id TEXT PRIMARY KEY,
    task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    completed INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS calendar_events (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    category TEXT NOT NULL DEFAULT 'Work',
    location TEXT NOT NULL DEFAULT '',
    start_time TEXT NOT NULL,
    end_time TEXT NOT NULL,
    all_day INTEGER NOT NULL DEFAULT 0,
    recurrence TEXT NOT NULL DEFAULT 'none',
    reminder_minutes INTEGER NOT NULL DEFAULT 15,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_events_user ON calendar_events(user_id, start_time);

  CREATE TABLE IF NOT EXISTS notes (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    content TEXT NOT NULL DEFAULT '',
    folder TEXT NOT NULL DEFAULT 'General',
    tags_json TEXT NOT NULL DEFAULT '[]',
    favorite INTEGER NOT NULL DEFAULT 0,
    archived INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_notes_user ON notes(user_id, archived, updated_at);

  CREATE TABLE IF NOT EXISTS finance_accounts (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    account_type TEXT NOT NULL DEFAULT 'checking',
    balance_cents INTEGER NOT NULL DEFAULT 0,
    currency TEXT NOT NULL DEFAULT 'USD',
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS transactions (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    account_id TEXT NOT NULL REFERENCES finance_accounts(id) ON DELETE CASCADE,
    type TEXT NOT NULL,
    amount_cents INTEGER NOT NULL,
    category TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    occurred_on TEXT NOT NULL,
    recurrence TEXT NOT NULL DEFAULT 'none',
    created_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_tx_user ON transactions(user_id, occurred_on);

  CREATE TABLE IF NOT EXISTS budgets (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    category TEXT NOT NULL,
    month TEXT NOT NULL,
    limit_cents INTEGER NOT NULL,
    UNIQUE(user_id, category, month)
  );

  CREATE TABLE IF NOT EXISTS habits (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'Health',
    target_per_week INTEGER NOT NULL DEFAULT 5,
    reminder_time TEXT,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS habit_logs (
    id TEXT PRIMARY KEY,
    habit_id TEXT NOT NULL REFERENCES habits(id) ON DELETE CASCADE,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    completed_on TEXT NOT NULL,
    UNIQUE(habit_id, completed_on)
  );
  CREATE INDEX IF NOT EXISTS idx_habit_logs_user ON habit_logs(user_id, completed_on);

  CREATE TABLE IF NOT EXISTS ai_conversations (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS ai_messages (
    id TEXT PRIMARY KEY,
    conversation_id TEXT NOT NULL REFERENCES ai_conversations(id) ON DELETE CASCADE,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role TEXT NOT NULL,
    content TEXT NOT NULL,
    action_type TEXT,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS notifications (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    body TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'system',
    read INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS smart_links (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    url TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    category TEXT NOT NULL DEFAULT 'Work',
    pinned INTEGER NOT NULL DEFAULT 0,
    clicks INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_smart_links_user ON smart_links(user_id, pinned, clicks);

  CREATE TABLE IF NOT EXISTS savings_goals (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    target_cents INTEGER NOT NULL,
    current_cents INTEGER NOT NULL DEFAULT 0,
    target_date TEXT,
    category TEXT NOT NULL DEFAULT 'Savings',
    created_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_savings_goals_user ON savings_goals(user_id, created_at);

  CREATE TABLE IF NOT EXISTS focus_sessions (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    task_id TEXT REFERENCES tasks(id) ON DELETE SET NULL,
    label TEXT NOT NULL,
    duration_minutes INTEGER NOT NULL,
    completed_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_focus_sessions_user ON focus_sessions(user_id, completed_at);

  CREATE TABLE IF NOT EXISTS activity_logs (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    action TEXT NOT NULL,
    entity_type TEXT NOT NULL,
    summary TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_activity_logs_user ON activity_logs(user_id, created_at);
`);

const prefColumns = new Set(
  (db.prepare(`PRAGMA table_info(user_preferences)`).all() as Array<{ name: string }>).map((c) => c.name)
);
if (!prefColumns.has('color_palette')) {
  db.exec(`ALTER TABLE user_preferences ADD COLUMN color_palette TEXT NOT NULL DEFAULT 'cobalt'`);
}
if (!prefColumns.has('layout_width')) {
  db.exec(`ALTER TABLE user_preferences ADD COLUMN layout_width TEXT NOT NULL DEFAULT 'wide'`);
}
if (!prefColumns.has('display_density')) {
  db.exec(`ALTER TABLE user_preferences ADD COLUMN display_density TEXT NOT NULL DEFAULT 'comfortable'`);
}
if (!prefColumns.has('ui_scale')) {
  db.exec(`ALTER TABLE user_preferences ADD COLUMN ui_scale TEXT NOT NULL DEFAULT '100'`);
}

export function uid(): string {
  return crypto.randomUUID();
}

function isoDateOffset(daysOffset: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  return d.toISOString().slice(0, 10);
}

function isoDateTimeOffset(daysOffset: number, hour: number, minute = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
}

export function seedStarterWorkspace(userId: string): void {
  const now = new Date().toISOString();
  const currentMonth = now.slice(0, 7);

  // Tasks + Subtasks
  const taskSeeds = [
    {
      id: uid(),
      title: 'Finalize Q4 product roadmap & milestone metrics',
      description: 'Review engineering velocity, align mobile release dates, and publish summary brief for stakeholders.',
      category: 'Work',
      tags: ['Roadmap', 'Q4'],
      priority: 'urgent',
      status: 'in_progress',
      startDate: isoDateOffset(-1),
      dueDate: isoDateOffset(0),
      recurrence: 'none',
      subtasks: [
        { title: 'Audit sprint capacity across Android & API squads', completed: true },
        { title: 'Confirm release readiness checklist', completed: false },
      ],
    },
    {
      id: uid(),
      title: 'Reconcile monthly household budget & utility bills',
      description: 'Compare actual spend against category caps and export CSV summary.',
      category: 'Finance',
      tags: ['Budget', 'Monthly'],
      priority: 'high',
      status: 'pending',
      startDate: isoDateOffset(0),
      dueDate: isoDateOffset(1),
      recurrence: 'monthly',
      subtasks: [
        { title: 'Verify electricity & fiber internet auto-debit', completed: true },
        { title: 'Update grocery cap for holiday week', completed: false },
      ],
    },
    {
      id: uid(),
      title: 'Submit tax-deductible receipt archive',
      description: 'Upload scanned PDFs for home office equipment and software subscriptions.',
      category: 'Admin',
      tags: ['Taxes'],
      priority: 'high',
      status: 'pending',
      startDate: isoDateOffset(-5),
      dueDate: isoDateOffset(-2), // Intentionally overdue so AI overdue audit catches it
      recurrence: 'none',
      subtasks: [],
    },
    {
      id: uid(),
      title: 'Prepare 5K morning tempo run gear',
      description: 'Charge GPS watch and lay out running shoes.',
      category: 'Health',
      tags: ['Fitness'],
      priority: 'medium',
      status: 'completed',
      startDate: isoDateOffset(-1),
      dueDate: isoDateOffset(-1),
      recurrence: 'daily',
      subtasks: [],
    },
    {
      id: uid(),
      title: 'Draft architecture review for offline sync conflict handler',
      description: 'Document last-write-wins strategy and SQLite queue flushing behavior.',
      category: 'Engineering',
      tags: ['Architecture', 'Offline'],
      priority: 'medium',
      status: 'pending',
      startDate: isoDateOffset(0),
      dueDate: isoDateOffset(3),
      recurrence: 'none',
      subtasks: [
        { title: 'Benchmark batch payload size', completed: false },
      ],
    },
    {
      id: uid(),
      title: 'Book annual dental & wellness checkup',
      description: 'Prefer morning slot before 10:00 AM.',
      category: 'Personal',
      tags: ['Health'],
      priority: 'low',
      status: 'pending',
      startDate: isoDateOffset(1),
      dueDate: isoDateOffset(6),
      recurrence: 'none',
      subtasks: [],
    },
  ];

  const insertTask = db.prepare(`
    INSERT INTO tasks (id, user_id, title, description, category, tags_json, priority, status, start_date, due_date, reminder_at, recurrence, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const insertSub = db.prepare(`
    INSERT INTO subtasks (id, task_id, user_id, title, completed) VALUES (?, ?, ?, ?, ?)
  `);

  for (const t of taskSeeds) {
    insertTask.run(
      t.id, userId, t.title, t.description, t.category,
      JSON.stringify(t.tags), t.priority, t.status,
      t.startDate, t.dueDate, null, t.recurrence, now, now
    );
    for (const s of t.subtasks) {
      insertSub.run(uid(), t.id, userId, s.title, s.completed ? 1 : 0);
    }
  }

  // Calendar Events
  const insertEvent = db.prepare(`
    INSERT INTO calendar_events (id, user_id, title, description, category, location, start_time, end_time, all_day, recurrence, reminder_minutes, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const eventSeeds = [
    {
      title: 'Product Design & Engineering Sync',
      description: 'Weekly milestone review and blocker triage.',
      category: 'Work',
      location: 'Studio Room B / Meet',
      start: isoDateTimeOffset(0, 9, 30),
      end: isoDateTimeOffset(0, 10, 30),
      recurrence: 'weekly',
    },
    {
      title: 'Deep Focus Block: Financial Audit',
      description: 'No notifications. Review monthly ledger and investments.',
      category: 'Focus',
      location: 'Home Office',
      start: isoDateTimeOffset(0, 14, 0),
      end: isoDateTimeOffset(0, 15, 30),
      recurrence: 'none',
    },
    {
      title: 'Evening Mobility & Strength Session',
      description: '45-minute kettlebell and core routine.',
      category: 'Health',
      location: 'City Athletic Club',
      start: isoDateTimeOffset(0, 18, 0),
      end: isoDateTimeOffset(0, 19, 0),
      recurrence: 'weekly',
    },
    {
      title: 'Quarterly Portfolio & Tax Planning',
      description: 'Call with advisor to review retirement contributions.',
      category: 'Finance',
      location: 'Phone Call',
      start: isoDateTimeOffset(1, 11, 0),
      end: isoDateTimeOffset(1, 11, 45),
      recurrence: 'none',
    },
    {
      title: 'Weekend Farmers Market & Meal Prep',
      description: 'Pick up fresh produce for the week.',
      category: 'Personal',
      location: 'Downtown Market',
      start: isoDateTimeOffset(3, 9, 0),
      end: isoDateTimeOffset(3, 10, 30),
      recurrence: 'weekly',
    },
  ];
  for (const e of eventSeeds) {
    insertEvent.run(uid(), userId, e.title, e.description, e.category, e.location, e.start, e.end, 0, e.recurrence, 15, now, now);
  }

  // Notes
  const insertNote = db.prepare(`
    INSERT INTO notes (id, user_id, title, content, folder, tags_json, favorite, archived, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const noteSeeds = [
    {
      title: 'Q4 Product Strategy & Architecture Notes',
      folder: 'Work',
      tags: ['Strategy', 'Mobile'],
      favorite: 1,
      content: `# Q4 Objectives & Key Results\n\n1. **Offline-First Reliability**: Ensure every task, expense, and note edits smoothly without connectivity and resolves sync conflicts automatically.\n2. **Sub-200ms Interaction Budget**: Keep navigation transitions crisp and responsive across mobile and desktop.\n3. **Financial Precision**: Store all monetary values in integer cents or decimal types to prevent rounding drift.\n\n## Action Items\n- Finalize weekly habit streak analytics chart.\n- Schedule security & ownership audit across all private API routes.\n- Publish updated API documentation for v1 endpoints.`,
    },
    {
      title: 'Weekly Meal Prep & Grocery Staples',
      folder: 'Personal',
      tags: ['Health', 'Nutrition'],
      favorite: 0,
      content: `## Protein & Produce\n- Wild salmon fillets (2 lbs)\n- Organic spinach, bell peppers, and avocados\n- Steel-cut oats, chia seeds, blueberries\n- Extra virgin olive oil & roasted almonds\n\n## Prep Sequence\nRoast sweet potatoes and chickpeas on Sunday afternoon for 4 quick weekday lunches.`,
    },
    {
      title: '2027 Emergency Fund & Savings Plan',
      folder: 'Finance',
      tags: ['Savings', 'Goals'],
      favorite: 1,
      content: `Target: Maintain 6 months of core living expenses in High-Yield Savings.\n\n- Monthly automated transfer: $950 on the 1st of each month.\n- Cap dining out & entertainment at $450/month.\n- Review recurring subscriptions every 90 days and cancel unused tools.`,
    },
  ];
  for (const n of noteSeeds) {
    insertNote.run(uid(), userId, n.title, n.content, n.folder, JSON.stringify(n.tags), n.favorite, 0, now, now);
  }

  // Finance Accounts, Transactions & Budgets (exact integer cents)
  const checkingId = uid();
  const savingsId = uid();
  const cardId = uid();

  const insertAccount = db.prepare(`
    INSERT INTO finance_accounts (id, user_id, name, account_type, balance_cents, currency, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  insertAccount.run(checkingId, userId, 'Primary Checking', 'checking', 542850, 'USD', now);
  insertAccount.run(savingsId, userId, 'High-Yield Savings', 'savings', 1845000, 'USD', now);
  insertAccount.run(cardId, userId, 'Rewards Credit Card', 'credit', -68420, 'USD', now);

  const insertTx = db.prepare(`
    INSERT INTO transactions (id, user_id, account_id, type, amount_cents, category, description, occurred_on, recurrence, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const txSeeds = [
    { accountId: checkingId, type: 'income', amount: 425000, cat: 'Salary', desc: 'Bi-weekly Payroll Deposit', days: -12 },
    { accountId: checkingId, type: 'income', amount: 425000, cat: 'Salary', desc: 'Bi-weekly Payroll Deposit', days: -1 },
    { accountId: checkingId, type: 'expense', amount: 185000, cat: 'Housing', desc: 'Monthly Apartment Rent', days: -10 },
    { accountId: cardId, type: 'expense', amount: 14280, cat: 'Groceries', desc: 'Whole Foods Market', days: -6 },
    { accountId: cardId, type: 'expense', amount: 6450, cat: 'Dining', desc: 'Bistro Lunch with Team', days: -5 },
    { accountId: checkingId, type: 'expense', amount: 11840, cat: 'Utilities', desc: 'Electric & Fiber Internet', days: -4 },
    { accountId: cardId, type: 'expense', amount: 8900, cat: 'Transport', desc: 'Metro Pass & Fuel', days: -3 },
    { accountId: cardId, type: 'expense', amount: 21500, cat: 'Groceries', desc: 'Weekly Groceries & Produce', days: -2 },
    { accountId: cardId, type: 'expense', amount: 5450, cat: 'Health', desc: 'Athletic Club Membership', days: -1 },
    { accountId: savingsId, type: 'income', amount: 65000, cat: 'Freelance', desc: 'UI Architecture Consultation', days: -7 },
  ];
  for (const tx of txSeeds) {
    insertTx.run(uid(), userId, tx.accountId, tx.type, tx.amount, tx.cat, tx.desc, isoDateOffset(tx.days), 'none', now);
  }

  const insertBudget = db.prepare(`
    INSERT INTO budgets (id, user_id, category, month, limit_cents) VALUES (?, ?, ?, ?, ?)
  `);
  const budgetSeeds = [
    { cat: 'Housing', limit: 190000 },
    { cat: 'Groceries', limit: 55000 },
    { cat: 'Dining', limit: 30000 },
    { cat: 'Utilities', limit: 22000 },
    { cat: 'Transport', limit: 20000 },
    { cat: 'Health', limit: 18000 },
  ];
  for (const b of budgetSeeds) {
    insertBudget.run(uid(), userId, b.cat, currentMonth, b.limit);
  }

  // Habits + Logs (past 10 days)
  const insertHabit = db.prepare(`
    INSERT INTO habits (id, user_id, name, category, target_per_week, reminder_time, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  const insertHabitLog = db.prepare(`
    INSERT OR IGNORE INTO habit_logs (id, habit_id, user_id, completed_on) VALUES (?, ?, ?, ?)
  `);
  const habitSeeds = [
    { name: 'Morning 30m Deep Work', category: 'Focus', target: 5, time: '08:00', offsets: [-9, -8, -7, -6, -4, -3, -2, -1, 0] },
    { name: 'Hydrate 2.5L Water', category: 'Health', target: 7, time: '10:00', offsets: [-8, -7, -6, -5, -4, -3, -2, -1] },
    { name: 'Strength or Run (40m)', category: 'Fitness', target: 4, time: '18:00', offsets: [-9, -7, -5, -3, -1] },
    { name: 'Evening Expense & Task Review', category: 'Mindfulness', target: 6, time: '20:30', offsets: [-6, -5, -4, -3, -2, -1, 0] },
  ];
  for (const h of habitSeeds) {
    const hId = uid();
    insertHabit.run(hId, userId, h.name, h.category, h.target, h.time, now);
    for (const off of h.offsets) {
      insertHabitLog.run(uid(), hId, userId, isoDateOffset(off));
    }
  }

  // Notifications
  const insertNotif = db.prepare(`
    INSERT INTO notifications (id, user_id, title, body, category, read, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  insertNotif.run(uid(), userId, 'Overdue Task Detected', '"Submit tax-deductible receipt archive" was due 2 days ago.', 'task', 0, now);
  insertNotif.run(uid(), userId, 'Groceries Budget at 65%', 'You have spent $357.80 of your $550.00 monthly Groceries limit.', 'finance', 0, now);
  insertNotif.run(uid(), userId, 'Upcoming Meeting', 'Product Design & Engineering Sync starts at 9:30 AM.', 'calendar', 1, now);

  // Initial AI Conversation
  const convId = uid();
  db.prepare(`
    INSERT INTO ai_conversations (id, user_id, title, created_at, updated_at) VALUES (?, ?, ?, ?, ?)
  `).run(convId, userId, 'Daily Planning & Productivity', now, now);
  db.prepare(`
    INSERT INTO ai_messages (id, conversation_id, user_id, role, content, action_type, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(
    uid(),
    convId,
    userId,
    'assistant',
    'Welcome to your SmartLife AI Assistant. I can analyze your live tasks, calendar schedule, notes, habits, and monthly budgets to build daily plans, summarize notes, flag overdue items, and suggest priority adjustments. Choose a quick action below or ask anything about your workspace.',
    'welcome',
    now
  );

  // Curated Smart Links
  const insertLink = db.prepare(`
    INSERT INTO smart_links (id, user_id, title, url, description, category, pinned, clicks, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const linkSeeds = [
    {
      title: 'GitHub Repositories',
      url: 'https://github.com',
      description: 'Review pull requests, sprint issues, and release milestones.',
      category: 'Work',
      pinned: 1,
      clicks: 14,
    },
    {
      title: 'Google Calendar',
      url: 'https://calendar.google.com',
      description: 'Cross-check team availability and external meeting invites.',
      category: 'Tools',
      pinned: 1,
      clicks: 9,
    },
    {
      title: 'MDN Web Docs',
      url: 'https://developer.mozilla.org',
      description: 'Authoritative frontend APIs, CSS layout specs, and Web standards.',
      category: 'Docs',
      pinned: 1,
      clicks: 11,
    },
    {
      title: 'IRS Tax & Deduction Guide',
      url: 'https://www.irs.gov',
      description: 'Verify quarterly estimated payment deadlines and deduction rules.',
      category: 'Finance',
      pinned: 0,
      clicks: 4,
    },
    {
      title: 'Strava Training Log',
      url: 'https://www.strava.com',
      description: 'Track weekly tempo runs, elevation gain, and pace splits.',
      category: 'Health',
      pinned: 0,
      clicks: 6,
    },
  ];
  for (const l of linkSeeds) {
    insertLink.run(uid(), userId, l.title, l.url, l.description, l.category, l.pinned, l.clicks, now);
  }

  // Starter Savings Goals
  const insertGoal = db.prepare(`
    INSERT INTO savings_goals (id, user_id, name, target_cents, current_cents, target_date, category, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertGoal.run(uid(), userId, 'Emergency Fund Reserve', 2500000, 1845000, isoDateOffset(180), 'Safety Net', now);
  insertGoal.run(uid(), userId, 'Workstation & Mobile Upgrade', 220000, 135000, isoDateOffset(75), 'Equipment', now);

  // Starter Focus Sessions & Activity Logs
  const insertFocus = db.prepare(`
    INSERT INTO focus_sessions (id, user_id, task_id, label, duration_minutes, completed_at)
    VALUES (?, ?, NULL, ?, ?, ?)
  `);
  insertFocus.run(uid(), userId, 'Roadmap Architecture Deep Work', 45, isoDateTimeOffset(-1, 10, 30));
  insertFocus.run(uid(), userId, 'Sprint Planning & Triage', 25, isoDateTimeOffset(0, 9, 15));

  const insertActivity = db.prepare(`
    INSERT INTO activity_logs (id, user_id, action, entity_type, summary, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  insertActivity.run(uid(), userId, 'workspace_seeded', 'system', 'Initialized starter workspace, goals, and habits', now);
  insertActivity.run(uid(), userId, 'focus_completed', 'focus', 'Logged 45m focus sprint: Roadmap Architecture Deep Work', isoDateTimeOffset(-1, 10, 30));
}
