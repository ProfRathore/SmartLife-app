import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import express from 'express';
import { apiRouter } from '../server/routes.ts';

let server: http.Server;
let baseUrl = '';
const createdTokens: string[] = [];

async function apiJson<T = Record<string, unknown>>(
  path: string,
  options: { method?: string; token?: string; body?: unknown } = {}
): Promise<{ status: number; data: T }> {
  const headers: Record<string, string> = {};
  if (options.token) headers.Authorization = `Bearer ${options.token}`;
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';

  const res = await fetch(`${baseUrl}${path}`, {
    method: options.method || 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const data = (await res.json()) as T;
  return { status: res.status, data };
}

before(async () => {
  const app = express();
  app.use(express.json({ limit: '2mb' }));
  app.use('/api', apiRouter);

  server = http.createServer(app);
  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve());
  });
  const addr = server.address();
  if (!addr || typeof addr === 'string') {
    throw new Error('Failed to bind ephemeral test port');
  }
  baseUrl = `http://127.0.0.1:${addr.port}/api`;
});

after(async () => {
  // Clean up test accounts so tests never leave leftover rows in data/smartlife.db
  for (const token of createdTokens) {
    try {
      await fetch(`${baseUrl}/auth/account`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
    } catch {
      // ignore cleanup failures on already-deleted accounts
    }
  }
  await new Promise<void>((resolve, reject) => {
    server.close((err) => (err ? reject(err) : resolve()));
  });
});

describe('SmartLife API Integration Suite', () => {
  const uniqueSuffix = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;
  const primaryEmail = `test.primary.${uniqueSuffix}@example.com`;
  const secondaryEmail = `test.secondary.${uniqueSuffix}@example.com`;
  const password = 'StrongPassword!99';

  let primaryToken = '';
  let secondaryToken = '';
  let createdTaskId = '';
  let createdGoalId = '';
  let createdLinkId = '';

  it('rejects unauthenticated access to protected workspace routes', async () => {
    const res = await apiJson('/workspace');
    assert.equal(res.status, 401);
  });

  it('registers users, hashes credentials, and issues active sessions', async () => {
    const reg = await apiJson<{ token: string; snapshot: { user: { email: string }; savingsGoals: unknown[] } }>(
      '/auth/register',
      {
        method: 'POST',
        body: {
          email: primaryEmail,
          password,
          fullName: 'Integration Tester',
          seedSampleData: true,
        },
      }
    );
    assert.equal(reg.status, 201);
    assert.ok(reg.data.token.startsWith('sl_'));
    assert.equal(reg.data.snapshot.user.email, primaryEmail);
    assert.ok(Array.isArray(reg.data.snapshot.savingsGoals));
    primaryToken = reg.data.token;
    createdTokens.push(primaryToken);

    const reg2 = await apiJson<{ token: string }>('/auth/register', {
      method: 'POST',
      body: {
        email: secondaryEmail,
        password,
        fullName: 'Secondary Isolation User',
        seedSampleData: false,
      },
    });
    assert.equal(reg2.status, 201);
    secondaryToken = reg2.data.token;
    createdTokens.push(secondaryToken);
  });

  it('creates, updates, and isolates tasks & subtasks per user', async () => {
    const createRes = await apiJson<{ task: { id: string; status: string; subtasks: Array<{ id: string }> } }>('/tasks', {
      method: 'POST',
      token: primaryToken,
      body: {
        title: 'Write integration tests',
        category: 'Engineering',
        priority: 'high',
        status: 'pending',
        subtasks: [{ title: 'Verify auth isolation' }],
      },
    });
    assert.equal(createRes.status, 201);
    createdTaskId = createRes.data.task.id;
    assert.equal(createRes.data.task.subtasks.length, 1);

    // Secondary user must receive 404 when attempting to mutate primary user's task
    const crossTenant = await apiJson(`/tasks/${createdTaskId}`, {
      method: 'PATCH',
      token: secondaryToken,
      body: { status: 'completed' },
    });
    assert.equal(crossTenant.status, 404);

    // Primary user can transition Kanban status to in_progress
    const updateRes = await apiJson<{ task: { status: string } }>(`/tasks/${createdTaskId}`, {
      method: 'PATCH',
      token: primaryToken,
      body: { status: 'in_progress' },
    });
    assert.equal(updateRes.status, 200);
    assert.equal(updateRes.data.task.status, 'in_progress');
  });

  it('supports Calendar event creation and inline editing', async () => {
    const createRes = await apiJson<{ event: { id: string; title: string } }>('/calendar', {
      method: 'POST',
      token: primaryToken,
      body: {
        title: 'Architecture Review',
        category: 'Work',
        startTime: '2026-12-10T10:00:00.000Z',
        endTime: '2026-12-10T11:00:00.000Z',
      },
    });
    assert.equal(createRes.status, 201);
    const eventId = createRes.data.event.id;

    const patchRes = await apiJson<{ event: { title: string; location: string } }>(`/calendar/${eventId}`, {
      method: 'PATCH',
      token: primaryToken,
      body: { title: 'Architecture Sign-off', location: 'Room 4B' },
    });
    assert.equal(patchRes.status, 200);
    assert.equal(patchRes.data.event.title, 'Architecture Sign-off');
    assert.equal(patchRes.data.event.location, 'Room 4B');
  });

  it('tracks Finance integer-cent transactions and Savings Goals contributions', async () => {
    const acctRes = await apiJson<{ account: { id: string; balanceCents: number } }>('/finance/accounts', {
      method: 'POST',
      token: primaryToken,
      body: {
        name: 'Test Checking',
        accountType: 'checking',
        balanceCents: 100000,
        currency: 'USD',
      },
    });
    assert.equal(acctRes.status, 201);
    const accountId = acctRes.data.account.id;

    const txRes = await apiJson<{ accounts: Array<{ id: string; balanceCents: number }> }>('/finance/transactions', {
      method: 'POST',
      token: primaryToken,
      body: {
        accountId,
        type: 'expense',
        amountCents: 2550,
        category: 'Software',
        description: 'Domain renewal',
        occurredOn: '2026-12-07',
      },
    });
    assert.equal(txRes.status, 201);
    const updatedAcct = txRes.data.accounts.find((a) => a.id === accountId);
    assert.equal(updatedAcct?.balanceCents, 97450);

    const goalRes = await apiJson<{ goal: { id: string; currentCents: number; targetCents: number } }>(
      '/finance/goals',
      {
        method: 'POST',
        token: primaryToken,
        body: {
          name: 'Reserve Goal',
          targetCents: 50000,
          currentCents: 10000,
          category: 'Emergency',
        },
      }
    );
    assert.equal(goalRes.status, 201);
    createdGoalId = goalRes.data.goal.id;

    const contribRes = await apiJson<{ goal: { currentCents: number } }>(
      `/finance/goals/${createdGoalId}/contribute`,
      {
        method: 'POST',
        token: primaryToken,
        body: { amountCents: 5000 },
      }
    );
    assert.equal(contribRes.status, 200);
    assert.equal(contribRes.data.goal.currentCents, 15000);
  });

  it('validates Smart Links URLs and rejects unsafe javascript: schemes', async () => {
    const badRes = await apiJson('/links', {
      method: 'POST',
      token: primaryToken,
      body: {
        title: 'Unsafe Script',
        url: 'javascript:alert(1)',
        category: 'Tools',
      },
    });
    assert.equal(badRes.status, 400);

    const goodRes = await apiJson<{ link: { id: string; clicks: number } }>('/links', {
      method: 'POST',
      token: primaryToken,
      body: {
        title: 'Docs Portal',
        url: 'https://example.com/docs',
        category: 'Docs',
        pinned: true,
      },
    });
    assert.equal(goodRes.status, 201);
    createdLinkId = goodRes.data.link.id;

    const clickRes = await apiJson<{ link: { clicks: number } }>(`/links/${createdLinkId}/click`, {
      method: 'POST',
      token: primaryToken,
    });
    assert.equal(clickRes.status, 200);
    assert.equal(clickRes.data.link.clicks, 1);
  });

  it('restores validated workspace JSON backups atomically', async () => {
    const restoreRes = await apiJson<{ imported: { tasks: number; notes: number; links: number } }>(
      '/workspace/restore',
      {
        method: 'POST',
        token: secondaryToken,
        body: {
          tasks: [{ title: 'Restored Task', priority: 'medium', status: 'pending' }],
          notes: [{ title: 'Restored Note', content: '# Restored\n- Item', folder: 'Work' }],
          links: [
            { title: 'Valid Restored Link', url: 'https://example.org', category: 'Work' },
            { title: 'Skipped Bad Scheme', url: 'ftp://example.org/file', category: 'Work' },
          ],
        },
      }
    );
    assert.equal(restoreRes.status, 201);
    assert.equal(restoreRes.data.imported.tasks, 1);
    assert.equal(restoreRes.data.imported.notes, 1);
    assert.equal(restoreRes.data.imported.links, 1);
  });

  it('persists Pomodoro focus sessions and appends user activity logs', async () => {
    const focusRes = await apiJson<{
      session: { id: string; durationMinutes: number; label: string };
      activityLogs: Array<{ action: string; summary: string }>;
    }>('/focus-sessions', {
      method: 'POST',
      token: primaryToken,
      body: {
        taskId: createdTaskId,
        label: 'Test Execution Sprint',
        durationMinutes: 25,
      },
    });
    assert.equal(focusRes.status, 201);
    assert.equal(focusRes.data.session.durationMinutes, 25);
    assert.ok(focusRes.data.activityLogs.some((a) => a.summary.includes('Test Execution Sprint')));

    const logsRes = await apiJson<{ activityLogs: Array<{ action: string }> }>('/activity-logs', {
      token: primaryToken,
    });
    assert.equal(logsRes.status, 200);
    assert.ok(logsRes.data.activityLogs.length >= 1);
  });

  it('persists chromatic palette, page fit width, display density, and resolution scale', async () => {
    const patchRes = await apiJson<{
      preferences: {
        theme: string;
        colorPalette: string;
        layoutWidth: string;
        displayDensity: string;
        uiScale: string;
      };
    }>('/settings/preferences', {
      method: 'PATCH',
      token: primaryToken,
      body: {
        theme: 'dark',
        colorPalette: 'emerald',
        layoutWidth: 'full',
        displayDensity: 'compact',
        uiScale: '90',
      },
    });
    assert.equal(patchRes.status, 200);
    assert.equal(patchRes.data.preferences.colorPalette, 'emerald');
    assert.equal(patchRes.data.preferences.layoutWidth, 'full');
    assert.equal(patchRes.data.preferences.displayDensity, 'compact');
    assert.equal(patchRes.data.preferences.uiScale, '90');

    const badRes = await apiJson('/settings/preferences', {
      method: 'PATCH',
      token: primaryToken,
      body: { colorPalette: 'neon-invalid' },
    });
    assert.equal(badRes.status, 400);
  });
});
