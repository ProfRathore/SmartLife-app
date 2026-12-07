import { useEffect, useMemo, useRef, useState } from 'react';
import type { WorkspaceSnapshot } from '../types/models';

export function useDebouncedValue<T>(value: T, delayMs = 300): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);
  return debounced;
}

export function useAutoSaveDraft(
  dirty: boolean,
  onSave: () => Promise<void> | void,
  delayMs = 1500
): { saving: boolean; lastSavedAt: string | null } {
  const [saving, setSaving] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const saveRef = useRef(onSave);
  saveRef.current = onSave;

  useEffect(() => {
    if (!dirty) return undefined;
    const timer = setTimeout(async () => {
      setSaving(true);
      try {
        await saveRef.current();
        setLastSavedAt(new Date().toISOString());
      } finally {
        setSaving(false);
      }
    }, delayMs);
    return () => clearTimeout(timer);
  }, [dirty, delayMs]);

  return { saving, lastSavedAt };
}

export interface SearchHit {
  id: string;
  kind: 'task' | 'note' | 'event' | 'habit' | 'link' | 'transaction' | 'goal' | 'focus';
  title: string;
  subtitle: string;
  targetTab: string;
  entityId?: string;
}

export function filterWorkspaceSnapshot(
  snapshot: WorkspaceSnapshot | null,
  rawQuery: string,
  limit = 25
): SearchHit[] {
  const q = rawQuery.trim().toLowerCase();
  if (!snapshot || !q) return [];
  const hits: SearchHit[] = [];

  for (const t of snapshot.tasks) {
    if (
      t.title.toLowerCase().includes(q) ||
      t.category.toLowerCase().includes(q) ||
      t.tags.some((tag) => tag.toLowerCase().includes(q))
    ) {
      hits.push({
        id: `task_${t.id}`,
        kind: 'task',
        title: t.title,
        subtitle: `${t.category} · ${t.status.replace('_', ' ')}`,
        targetTab: 'Tasks',
        entityId: t.id,
      });
    }
  }

  for (const n of snapshot.notes) {
    if (
      n.title.toLowerCase().includes(q) ||
      n.content.toLowerCase().includes(q) ||
      n.tags.some((tag) => tag.toLowerCase().includes(q))
    ) {
      hits.push({
        id: `note_${n.id}`,
        kind: 'note',
        title: n.title,
        subtitle: `${n.folder} · ${n.tags.join(', ') || 'Note'}`,
        targetTab: 'Notes',
        entityId: n.id,
      });
    }
  }

  for (const e of snapshot.events) {
    if (e.title.toLowerCase().includes(q) || e.location.toLowerCase().includes(q)) {
      hits.push({
        id: `event_${e.id}`,
        kind: 'event',
        title: e.title,
        subtitle: `${e.startTime.slice(0, 10)} · ${e.category}`,
        targetTab: 'Calendar',
        entityId: e.id,
      });
    }
  }

  for (const h of snapshot.habits) {
    if (h.name.toLowerCase().includes(q) || h.category.toLowerCase().includes(q)) {
      hits.push({
        id: `habit_${h.id}`,
        kind: 'habit',
        title: h.name,
        subtitle: `${h.currentStreak}d streak · ${h.category}`,
        targetTab: 'Habits',
        entityId: h.id,
      });
    }
  }

  for (const l of snapshot.links) {
    if (l.title.toLowerCase().includes(q) || l.url.toLowerCase().includes(q)) {
      hits.push({
        id: `link_${l.id}`,
        kind: 'link',
        title: l.title,
        subtitle: l.url,
        targetTab: 'Links',
        entityId: l.id,
      });
    }
  }

  for (const tx of snapshot.transactions) {
    if (tx.category.toLowerCase().includes(q) || tx.description.toLowerCase().includes(q)) {
      hits.push({
        id: `tx_${tx.id}`,
        kind: 'transaction',
        title: `${tx.category}: ${tx.description || tx.type}`,
        subtitle: tx.occurredOn,
        targetTab: 'Finance',
        entityId: tx.id,
      });
    }
  }

  for (const g of snapshot.savingsGoals) {
    if (g.name.toLowerCase().includes(q) || g.category.toLowerCase().includes(q)) {
      hits.push({
        id: `goal_${g.id}`,
        kind: 'goal',
        title: g.name,
        subtitle: `Goal · ${g.category}`,
        targetTab: 'Finance',
        entityId: g.id,
      });
    }
  }

  for (const f of snapshot.focusSessions) {
    if (f.label.toLowerCase().includes(q)) {
      hits.push({
        id: `focus_${f.id}`,
        kind: 'focus',
        title: f.label,
        subtitle: `${f.durationMinutes}m focus`,
        targetTab: 'Focus',
        entityId: f.id,
      });
    }
  }

  return hits.slice(0, limit);
}

export function useGlobalWorkspaceSearch(snapshot: WorkspaceSnapshot | null, query: string): SearchHit[] {
  const debounced = useDebouncedValue(query, 180);
  return useMemo(() => filterWorkspaceSnapshot(snapshot, debounced), [snapshot, debounced]);
}
