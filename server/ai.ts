import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import {
  getUserAccounts,
  getUserBudgets,
  getUserEvents,
  getUserHabits,
  getUserNotes,
  getUserPreferences,
  getUserTasks,
  getUserTransactions,
} from './workspace.ts';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY is not configured. Add your Gemini API key in Settings > Secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export type AssistantActionType =
  | 'chat'
  | 'daily_schedule'
  | 'summarize_note'
  | 'prioritize_tasks'
  | 'productivity_qa'
  | 'overdue_audit'
  | 'weekly_summary'
  | 'routine_improvements';

function buildUserContextSummary(userId: string, noteId?: string): string {
  const prefs = getUserPreferences(userId);
  const tasks = getUserTasks(userId).filter((t) => t.status !== 'archived');
  const events = getUserEvents(userId);
  const notes = getUserNotes(userId).filter((n) => !n.archived);
  const habits = getUserHabits(userId);
  const accounts = getUserAccounts(userId);
  const transactions = getUserTransactions(userId).slice(0, 20);
  const budgets = getUserBudgets(userId);

  const today = new Date().toISOString().slice(0, 10);
  const selectedNote = noteId ? notes.find((n) => n.id === noteId) : undefined;

  return JSON.stringify(
    {
      currentDate: today,
      preferences: { currency: prefs.currency, timezone: prefs.timezone },
      tasks: tasks.map((t) => ({
        title: t.title,
        category: t.category,
        priority: t.priority,
        status: t.status,
        dueDate: t.dueDate,
        subtasksRemaining: t.subtasks.filter((s) => !s.completed).length,
      })),
      upcomingEvents: events.slice(0, 15).map((e) => ({
        title: e.title,
        category: e.category,
        startTime: e.startTime,
        endTime: e.endTime,
        location: e.location,
      })),
      habits: habits.map((h) => ({
        name: h.name,
        category: h.category,
        targetPerWeek: h.targetPerWeek,
        currentStreak: h.currentStreak,
        bestStreak: h.bestStreak,
        recentCompletions: h.completedDates.slice(-7),
      })),
      financeOverview: {
        accounts: accounts.map((a) => ({
          name: a.name,
          type: a.accountType,
          balance: (a.balanceCents / 100).toFixed(2),
        })),
        recentTransactions: transactions.map((tx) => ({
          type: tx.type,
          category: tx.category,
          amount: (tx.amountCents / 100).toFixed(2),
          date: tx.occurredOn,
          description: tx.description,
        })),
        budgets: budgets.map((b) => ({
          category: b.category,
          month: b.month,
          limit: (b.limitCents / 100).toFixed(2),
        })),
      },
      selectedNote: selectedNote
        ? { title: selectedNote.title, folder: selectedNote.folder, content: selectedNote.content }
        : undefined,
      noteTitles: notes.slice(0, 10).map((n) => ({ id: n.id, title: n.title, folder: n.folder })),
    },
    null,
    2
  );
}

const ACTION_PROMPTS: Record<AssistantActionType, string> = {
  chat: '',
  daily_schedule:
    'Generate a realistic, time-blocked daily schedule for today based on my pending/in-progress tasks and existing calendar events. Avoid double-booking existing calendar events, include short breaks, and highlight the top 3 priorities.',
  summarize_note:
    'Summarize the selected note (or my most recent important notes if none is selected) into concise key takeaways, decisions, and concrete next actions.',
  prioritize_tasks:
    'Review my active tasks and suggest an optimal priority order using urgency, due dates, and dependencies. Flag any tasks whose priority level should be raised or lowered.',
  productivity_qa:
    'Give me an honest diagnostic of my current productivity load across tasks, habits, and finances based on my workspace data.',
  overdue_audit:
    'Identify all overdue or at-risk tasks relative to today’s date, explain potential blockers, and recommend a concrete recovery plan.',
  weekly_summary:
    'Generate a structured weekly productivity summary covering task progress, habit consistency, upcoming schedule commitments, and spending trends.',
  routine_improvements:
    'Analyze my habit streaks, event cadence, and task workload to suggest 3 practical improvements to my daily routine.',
};

export async function generateAssistantReply(params: {
  userId: string;
  userMessage: string;
  actionType?: AssistantActionType;
  noteId?: string;
  history: Array<{ role: 'user' | 'assistant'; content: string }>;
}): Promise<string> {
  const ai = getGeminiClient();
  const actionType = params.actionType || 'chat';
  const contextJson = buildUserContextSummary(params.userId, params.noteId);

  const effectivePrompt =
    params.userMessage.trim() || ACTION_PROMPTS[actionType] || 'Provide an overview of my current workspace.';

  const historyText = params.history
    .slice(-8)
    .map((m) => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content}`)
    .join('\n\n');

  const fullPrompt = [
    'WORKSPACE DATA (strictly scoped to authenticated user):',
    contextJson,
    historyText ? `RECENT CONVERSATION:\n${historyText}` : '',
    `USER REQUEST (${actionType}):\n${effectivePrompt}`,
  ]
    .filter(Boolean)
    .join('\n\n');

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: fullPrompt,
    config: {
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      systemInstruction:
        'You are the SmartLife Personal Productivity Assistant. Answer clearly and concisely using only the authenticated user workspace data provided. Never fabricate tasks, transactions, dates, or metrics that are not present in the workspace data. Format responses with clean Markdown headings and bullet lists. Keep recommendations actionable and grounded.',
    },
  });

  const text = response.text?.trim();
  if (!text) {
    throw new Error('The AI assistant returned an empty response. Please try again.');
  }
  return text;
}
