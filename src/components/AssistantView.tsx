import React, { useEffect, useState } from 'react';
import { CalendarClock, CalendarPlus, CheckSquare, FileText, Flame, ListChecks, MessageSquarePlus, Send, Sparkles, TrendingUp } from 'lucide-react';
import { apiRequest } from '../services/api';
import type { AIConversation, AIMessage, NoteItem } from '../types/smartlife';
import { formatTimeShort } from '../utils/format';

interface AssistantViewProps {
  conversations: AIConversation[];
  notes: NoteItem[];
  initialAction?: { actionType: string; noteId?: string } | null;
  onConsumeInitialAction: () => void;
  onConversationsUpdated: (conversations: AIConversation[]) => void;
  onCreateTaskFromAi: (title: string, description: string) => Promise<void>;
  onScheduleFocusFromAi: (title: string) => Promise<void>;
}

const QUICK_ACTIONS = [
  { id: 'daily_schedule', label: 'Generate Daily Schedule', icon: CalendarClock },
  { id: 'prioritize_tasks', label: 'Suggest Task Priorities', icon: ListChecks },
  { id: 'overdue_audit', label: 'Overdue Task Audit', icon: ListChecks },
  { id: 'summarize_note', label: 'Summarize Selected Note', icon: FileText },
  { id: 'weekly_summary', label: 'Weekly Productivity Summary', icon: TrendingUp },
  { id: 'routine_improvements', label: 'Improve Daily Routines', icon: Flame },
  { id: 'productivity_qa', label: 'Workspace Health Check', icon: Sparkles },
] as const;

export const AssistantView: React.FC<AssistantViewProps> = ({
  conversations,
  notes,
  initialAction,
  onConsumeInitialAction,
  onConversationsUpdated,
  onCreateTaskFromAi,
  onScheduleFocusFromAi,
}) => {
  const [activeConvId, setActiveConvId] = useState<string | null>(() => conversations[0]?.id || null);
  const [messages, setMessages] = useState<AIMessage[]>([]);
  const [selectedNoteId, setSelectedNoteId] = useState<string>(() => notes[0]?.id || '');
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!activeConvId) {
      setMessages([]);
      return;
    }
    let cancelled = false;
    apiRequest<{ messages: AIMessage[] }>(`/api/assistant/conversations/${activeConvId}/messages`)
      .then((res) => {
        if (!cancelled) setMessages(res.messages);
      })
      .catch(() => {
        // ignore load error
      });
    return () => {
      cancelled = true;
    };
  }, [activeConvId]);

  const sendPrompt = async (actionType: string, messageText: string, noteIdOverride?: string) => {
    setError(null);
    setSending(true);
    try {
      const res = await apiRequest<{
        conversationId: string;
        userMessage: AIMessage;
        assistantMessage: AIMessage;
      }>('/api/assistant/chat', {
        method: 'POST',
        body: JSON.stringify({
          conversationId: activeConvId || undefined,
          message: messageText,
          actionType,
          noteId: noteIdOverride || (actionType === 'summarize_note' ? selectedNoteId : undefined),
        }),
      });

      if (res.conversationId !== activeConvId) {
        setActiveConvId(res.conversationId);
        const listRes = await apiRequest<{ conversations: AIConversation[] }>('/api/assistant/conversations');
        onConversationsUpdated(listRes.conversations);
      }

      setMessages((prev) => [...prev, res.userMessage, res.assistantMessage]);
      if (actionType === 'chat') setInput('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to communicate with Gemini AI assistant.');
    } finally {
      setSending(false);
    }
  };

  useEffect(() => {
    if (initialAction) {
      if (initialAction.noteId) setSelectedNoteId(initialAction.noteId);
      sendPrompt(initialAction.actionType, '', initialAction.noteId);
      onConsumeInitialAction();
    }
  }, [initialAction]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-100">AI Personal Assistant</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Grounded strictly in your private tasks, schedule, notes, habits, and budgets via server-side Gemini.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setActiveConvId(null);
            setMessages([]);
            setError(null);
          }}
          className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <MessageSquarePlus className="w-4 h-4" />
          <span>New Conversation</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Workflows & Conversation History */}
        <div className="lg:col-span-4 space-y-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Productivity Actions</h2>

            {notes.length > 0 && (
              <div>
                <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">Note for summarization</label>
                <select
                  value={selectedNoteId}
                  onChange={(e) => setSelectedNoteId(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                >
                  {notes.filter((n) => !n.archived).map((n) => (
                    <option key={n.id} value={n.id}>{n.title}</option>
                  ))}
                </select>
              </div>
            )}

            <div className="space-y-1.5 pt-1">
              {QUICK_ACTIONS.map((act) => {
                const Icon = act.icon;
                return (
                  <button
                    key={act.id}
                    type="button"
                    disabled={sending}
                    onClick={() => sendPrompt(act.id, '')}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 hover:border-blue-500 dark:hover:border-blue-500 hover:bg-blue-50/40 dark:hover:bg-blue-950/30 text-left text-xs font-medium text-slate-800 dark:text-slate-200 flex items-center gap-2.5 transition-colors disabled:opacity-50"
                  >
                    <Icon className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                    <span className="truncate">{act.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3">Saved Conversations</h2>
            <div className="space-y-1">
              {conversations.length === 0 ? (
                <p className="text-xs text-slate-500">No conversations yet.</p>
              ) : (
                conversations.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setActiveConvId(c.id)}
                    className={`w-full px-3 py-2 rounded-lg text-left text-xs transition-colors truncate ${
                      c.id === activeConvId
                        ? 'bg-blue-600 text-white font-medium'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    {c.title}
                  </button>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Right: Chat Stream */}
        <div className="lg:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl flex flex-col min-h-[540px] max-h-[680px]">
          <div className="flex-1 overflow-y-auto p-6 space-y-4">
            {messages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center py-16">
                <Sparkles className="w-7 h-7 text-blue-600 dark:text-blue-400 mb-3" />
                <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                  Start a conversation or select a productivity action
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-md">
                  Ask questions like “What should I focus on first today?” or “How am I tracking against my Groceries budget?”
                </p>
              </div>
            ) : (
              messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[85%] rounded-xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                      msg.role === 'user'
                        ? 'bg-blue-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100'
                    }`}
                  >
                    {msg.content}
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-3">
                    <span className="text-[11px] text-slate-400 font-mono tabular-nums">
                      {msg.role === 'user' ? 'You' : 'SmartLife AI'} · {formatTimeShort(msg.createdAt)}
                    </span>
                    {msg.role === 'assistant' && msg.actionType !== 'welcome' && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            onCreateTaskFromAi(
                              `AI Follow-up: ${msg.content.split('\n')[0].replace(/[#*`]/g, '').slice(0, 64) || 'Action Plan'}`,
                              msg.content.slice(0, 500)
                            )
                          }
                          className="text-[11px] font-medium text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-1"
                        >
                          <CheckSquare className="w-3 h-3" />
                          <span>Save as Task</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onScheduleFocusFromAi('AI Guided Focus Session')}
                          className="text-[11px] font-medium text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-1"
                        >
                          <CalendarPlus className="w-3 h-3" />
                          <span>Schedule 1h Focus</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))
            )}

            {sending && (
              <div className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                Analyzing your workspace data...
              </div>
            )}
          </div>

          {error && (
            <div className="mx-6 mb-3 px-4 py-2.5 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
              {error}
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!input.trim() || sending) return;
              sendPrompt('chat', input.trim());
            }}
            className="p-4 border-t border-slate-100 dark:border-slate-800 flex items-center gap-3"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about your tasks, schedule, notes, habits, or budget..."
              className="flex-1 px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              className="px-4 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Send className="w-4 h-4" />
              <span>Send</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
