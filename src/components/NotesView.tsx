import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Archive, Download, Plus, Search, Sparkles, Star, Trash2 } from 'lucide-react';
import type { NoteItem } from '../types/smartlife';
import { formatDateShort } from '../utils/format';

interface NotesViewProps {
  notes: NoteItem[];
  onCreateNote: (payload: { title: string; content: string; folder: string; tags: string[] }) => Promise<NoteItem>;
  onUpdateNote: (id: string, updates: Partial<NoteItem>) => Promise<void>;
  onDeleteNote: (id: string) => Promise<void>;
  onSummarizeWithAi: (noteId: string) => void;
}

const FOLDERS = ['Work', 'Personal', 'Finance', 'General'];

export const NotesView: React.FC<NotesViewProps> = ({
  notes,
  onCreateNote,
  onUpdateNote,
  onDeleteNote,
  onSummarizeWithAi,
}) => {
  const [folderFilter, setFolderFilter] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(() => notes[0]?.id || null);

  const selectedNote = useMemo(() => notes.find((n) => n.id === selectedId) || null, [notes, selectedId]);

  const [draftTitle, setDraftTitle] = useState(selectedNote?.title || '');
  const [draftContent, setDraftContent] = useState(selectedNote?.content || '');
  const [draftFolder, setDraftFolder] = useState(selectedNote?.folder || 'General');
  const [saveState, setSaveState] = useState<'Saved' | 'Saving...'>('Saved');
  const saveTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (selectedNote) {
      setDraftTitle(selectedNote.title);
      setDraftContent(selectedNote.content);
      setDraftFolder(selectedNote.folder);
      setSaveState('Saved');
    }
  }, [selectedNote?.id]);

  const filteredNotes = useMemo(() => {
    return notes.filter((n) => {
      if (n.archived !== showArchived) return false;
      if (folderFilter !== 'All' && n.folder !== folderFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        if (!n.title.toLowerCase().includes(q) && !n.content.toLowerCase().includes(q)) return false;
      }
      return true;
    });
  }, [notes, folderFilter, searchQuery, showArchived]);

  const scheduleAutosave = (noteId: string, nextTitle: string, nextContent: string, nextFolder: string) => {
    setSaveState('Saving...');
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(async () => {
      await onUpdateNote(noteId, {
        title: nextTitle.trim() || 'Untitled Note',
        content: nextContent,
        folder: nextFolder,
      });
      setSaveState('Saved');
    }, 550);
  };

  const handleNewNote = async () => {
    const created = await onCreateNote({
      title: 'Untitled Note',
      content: '',
      folder: folderFilter === 'All' ? 'General' : folderFilter,
      tags: [],
    });
    setSelectedId(created.id);
    setShowArchived(false);
  };

  const handleExportMarkdown = () => {
    if (!selectedNote) return;
    const blob = new Blob([`# ${draftTitle}\n\n${draftContent}`], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${draftTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'note'}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-100">Notes & Documents</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Autosaving workspace notes organized by folders, favorites, and AI summarization.
          </p>
        </div>

        <button
          type="button"
          onClick={handleNewNote}
          className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>New Note</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 min-h-[540px]">
        {/* Left List */}
        <div className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl flex flex-col overflow-hidden">
          <div className="p-4 border-b border-slate-100 dark:border-slate-800 space-y-3">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search notes..."
                className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950"
              />
            </div>

            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1 overflow-x-auto">
                {['All', ...FOLDERS].map((folder) => (
                  <button
                    key={folder}
                    type="button"
                    onClick={() => setFolderFilter(folder)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md whitespace-nowrap shrink-0 ${
                      folderFilter === folder
                        ? 'bg-blue-600 text-white'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    {folder}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setShowArchived((v) => !v)}
                className={`text-xs px-2 py-1 rounded ${
                  showArchived ? 'bg-slate-200 dark:bg-slate-700 font-medium' : 'text-slate-500'
                }`}
              >
                {showArchived ? 'Archived' : 'Active'}
              </button>
            </div>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800 overflow-y-auto flex-1">
            {filteredNotes.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">No notes found in this view.</div>
            ) : (
              filteredNotes.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => setSelectedId(n.id)}
                  className={`w-full p-4 text-left transition-colors ${
                    selectedNote?.id === n.id
                      ? 'bg-blue-50/70 dark:bg-blue-950/30'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">{n.title}</span>
                    {n.favorite && <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500 shrink-0" />}
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">
                    {n.content.replace(/[#*`]/g, '').trim() || 'Empty note'}
                  </p>
                  <div className="mt-2 text-[11px] text-slate-400 tabular-nums">
                    {n.folder} · Updated {formatDateShort(n.updatedAt)}
                  </div>
                </button>
              ))
            )}
          </div>
        </div>

        {/* Right Editor */}
        <div className="lg:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl flex flex-col overflow-hidden">
          {!selectedNote ? (
            <div className="flex-1 flex flex-col items-center justify-center p-10 text-center">
              <p className="text-sm text-slate-500 dark:text-slate-400">Select a note or create a new one to begin editing.</p>
              <button
                type="button"
                onClick={handleNewNote}
                className="mt-3 px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-medium"
              >
                Create Note
              </button>
            </div>
          ) : (
            <>
              <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <select
                    aria-label="Note folder"
                    value={draftFolder}
                    onChange={(e) => {
                      setDraftFolder(e.target.value);
                      scheduleAutosave(selectedNote.id, draftTitle, draftContent, e.target.value);
                    }}
                    className="text-xs px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  >
                    {FOLDERS.map((f) => (
                      <option key={f} value={f}>{f}</option>
                    ))}
                  </select>
                  <span className="text-xs text-slate-400 font-mono">{saveState}</span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onSummarizeWithAi(selectedNote.id)}
                    className="px-3 py-1.5 rounded-lg border border-blue-200 dark:border-blue-900 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Summarize with AI</span>
                  </button>
                  <button
                    type="button"
                    aria-label="Toggle favorite"
                    onClick={() => onUpdateNote(selectedNote.id, { favorite: !selectedNote.favorite })}
                    className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <Star
                      className={`w-4 h-4 ${
                        selectedNote.favorite ? 'text-amber-500 fill-amber-500' : 'text-slate-400'
                      }`}
                    />
                  </button>
                  <button
                    type="button"
                    aria-label="Export Markdown"
                    onClick={handleExportMarkdown}
                    className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
                  >
                    <Download className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="Archive note"
                    onClick={() => onUpdateNote(selectedNote.id, { archived: !selectedNote.archived })}
                    className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
                  >
                    <Archive className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="Delete note"
                    onClick={() => {
                      const next = notes.find((n) => n.id !== selectedNote.id)?.id || null;
                      onDeleteNote(selectedNote.id);
                      setSelectedId(next);
                    }}
                    className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-red-600"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="p-6 flex-1 flex flex-col gap-4">
                <input
                  type="text"
                  value={draftTitle}
                  onChange={(e) => {
                    setDraftTitle(e.target.value);
                    scheduleAutosave(selectedNote.id, e.target.value, draftContent, draftFolder);
                  }}
                  placeholder="Note title"
                  className="text-xl font-semibold text-slate-900 dark:text-slate-100 bg-transparent focus:outline-none"
                />
                <textarea
                  value={draftContent}
                  onChange={(e) => {
                    setDraftContent(e.target.value);
                    scheduleAutosave(selectedNote.id, draftTitle, e.target.value, draftFolder);
                  }}
                  placeholder="Write your notes here (Markdown supported)..."
                  className="flex-1 w-full resize-none bg-transparent text-sm leading-relaxed text-slate-700 dark:text-slate-300 focus:outline-none min-h-[340px]"
                />
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
