import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Loader2,
  Pin,
  PinOff,
  Plus,
  Save,
  Search,
  Trash2,
} from 'lucide-react';
import {
  createWorkspaceNote,
  deleteWorkspaceNote,
  updateWorkspaceNote,
} from '../../lib/workspaceService';
import type { NoteColorKey, WorkspaceFolder, WorkspaceNote } from '../../lib/workspaceTypes';
import {
  computeWorkspaceStats,
  countWordsAndChars,
  filterNotes,
  formatWorkspaceDate,
  NOTE_COLOR_MAP,
  NOTE_COLORS,
} from '../../lib/workspaceUtils';
import {
  ConfirmModal,
  DashboardModal,
  FirebaseDependencyBanner,
  WorkspaceSkeleton,
} from './DashboardModal';

interface MyNotesModuleProps {
  uid: string;
  folders: WorkspaceFolder[];
  notes: WorkspaceNote[];
  loading: boolean;
  syncError: string;
  onToast: (type: 'success' | 'error', text: string) => void;
}

type SaveStatus = 'idle' | 'dirty' | 'saving' | 'saved' | 'error';

export function MyNotesModule({
  uid,
  folders,
  notes,
  loading,
  syncError,
  onToast,
}: MyNotesModuleProps) {
  const [search, setSearch] = useState('');
  const [folderFilter, setFolderFilter] = useState<string | 'all' | 'unfiled'>('all');
  const [colorFilter, setColorFilter] = useState<NoteColorKey | 'all'>('all');

  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftContent, setDraftContent] = useState('');
  const [draftColor, setDraftColor] = useState<NoteColorKey>('ivory');
  const [draftFolderId, setDraftFolderId] = useState<string>('');
  const [draftPinned, setDraftPinned] = useState(false);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle');
  const [saveError, setSaveError] = useState('');

  // Pending note switch confirmation if save failed or unsaved changes exist
  const [pendingSwitchNote, setPendingSwitchNote] = useState<WorkspaceNote | null>(null);

  // Create Note Modal
  const [createOpen, setCreateOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newContent, setNewContent] = useState('');
  const [newColor, setNewColor] = useState<NoteColorKey>('ivory');
  const [newFolderId, setNewFolderId] = useState('');
  const [newPinned, setNewPinned] = useState(false);
  const [createBusy, setCreateBusy] = useState(false);
  const [createError, setCreateError] = useState('');

  // Delete Note Confirm Modal
  const [deletingNote, setDeletingNote] = useState<WorkspaceNote | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  const debounceTimerRef = useRef<number | null>(null);
  const savingPromiseRef = useRef<Promise<boolean> | null>(null);
  const queuedSaveRef = useRef(false);
  const latestDraftRef = useRef({
    noteId: '' as string,
    title: '',
    content: '',
    color: 'ivory' as NoteColorKey,
    folderId: '',
    isPinned: false,
  });

  useEffect(() => {
    latestDraftRef.current = {
      noteId: selectedNoteId || '',
      title: draftTitle,
      content: draftContent,
      color: draftColor,
      folderId: draftFolderId,
      isPinned: draftPinned,
    };
  }, [selectedNoteId, draftTitle, draftContent, draftColor, draftFolderId, draftPinned]);

  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) {
        window.clearTimeout(debounceTimerRef.current);
      }
    };
  }, []);

  const stats = useMemo(
    () => computeWorkspaceStats({ folders, files: [], notes, members: [] }),
    [folders, notes]
  );

  const visibleNotes = useMemo(
    () =>
      filterNotes(notes, {
        search,
        folderId: folderFilter,
        color: colorFilter,
      }),
    [notes, search, folderFilter, colorFilter]
  );

  const selectedNote = useMemo(
    () => notes.find((n) => n.id === selectedNoteId) || null,
    [notes, selectedNoteId]
  );

  const folderNameMap = useMemo(
    () => Object.fromEntries(folders.map((f) => [f.id, f.name])),
    [folders]
  );

  const loadNoteIntoEditor = useCallback((note: WorkspaceNote | null) => {
    if (debounceTimerRef.current) {
      window.clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    queuedSaveRef.current = false;
    if (!note) {
      setSelectedNoteId(null);
      setDraftTitle('');
      setDraftContent('');
      setDraftColor('ivory');
      setDraftFolderId('');
      setDraftPinned(false);
      setSaveStatus('idle');
      setSaveError('');
      return;
    }
    setSelectedNoteId(note.id);
    setDraftTitle(note.title);
    setDraftContent(note.content);
    setDraftColor(note.color);
    setDraftFolderId(note.folderId || '');
    setDraftPinned(note.isPinned);
    setSaveStatus('saved');
    setSaveError('');
  }, []);

  // Auto-select first note on initial load or clear if deleted
  useEffect(() => {
    if (notes.length === 0) {
      if (selectedNoteId !== null) loadNoteIntoEditor(null);
      return;
    }
    if (!selectedNoteId) {
      loadNoteIntoEditor(notes[0]);
      return;
    }
    const stillExists = notes.find((n) => n.id === selectedNoteId);
    if (!stillExists) {
      loadNoteIntoEditor(notes[0]);
    }
  }, [notes, selectedNoteId, loadNoteIntoEditor]);

  const hasUnsavedChanges = useMemo(() => {
    if (!selectedNote) return false;
    return (
      draftTitle !== selectedNote.title ||
      draftContent !== selectedNote.content ||
      draftColor !== selectedNote.color ||
      (draftFolderId || null) !== (selectedNote.folderId || null) ||
      draftPinned !== selectedNote.isPinned
    );
  }, [selectedNote, draftTitle, draftContent, draftColor, draftFolderId, draftPinned]);

  const persistCurrentEditor = useCallback(async (): Promise<boolean> => {
    if (debounceTimerRef.current) {
      window.clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    if (savingPromiseRef.current) {
      queuedSaveRef.current = true;
      return savingPromiseRef.current;
    }

    const runSave = async (): Promise<boolean> => {
      let ok = true;
      do {
        queuedSaveRef.current = false;
        const snapshot = latestDraftRef.current;
        if (!snapshot.noteId) return true;
        const cleanTitle = snapshot.title.trim();
        if (!cleanTitle) {
          setSaveStatus('error');
          setSaveError('Note title cannot be empty.');
          return false;
        }
        setSaveStatus('saving');
        setSaveError('');
        try {
          await updateWorkspaceNote(uid, snapshot.noteId, {
            title: cleanTitle,
            content: snapshot.content,
            color: snapshot.color,
            folderId: snapshot.folderId || null,
            isPinned: snapshot.isPinned,
          });
        } catch (err) {
          setSaveStatus('error');
          setSaveError(err instanceof Error ? err.message : 'Unable to save note.');
          ok = false;
          break;
        }
      } while (queuedSaveRef.current);

      if (ok) {
        setSaveStatus('saved');
      }
      return ok;
    };

    const promise = runSave().finally(() => {
      savingPromiseRef.current = null;
    });
    savingPromiseRef.current = promise;
    return promise;
  }, [uid]);

  // Debounced auto-save (1200ms) skipping no-op updates and preventing overlapping saves
  useEffect(() => {
    if (!selectedNote || !hasUnsavedChanges) return;
    setSaveStatus('dirty');
    if (debounceTimerRef.current) {
      window.clearTimeout(debounceTimerRef.current);
    }
    debounceTimerRef.current = window.setTimeout(() => {
      void persistCurrentEditor();
    }, 1200);

    return () => {
      if (debounceTimerRef.current) {
        window.clearTimeout(debounceTimerRef.current);
      }
    };
  }, [
    selectedNote,
    hasUnsavedChanges,
    draftTitle,
    draftContent,
    draftColor,
    draftFolderId,
    draftPinned,
    persistCurrentEditor,
  ]);

  const handleSelectNote = async (target: WorkspaceNote) => {
    if (target.id === selectedNoteId) return;
    if (hasUnsavedChanges) {
      const ok = await persistCurrentEditor();
      if (!ok) {
        setPendingSwitchNote(target);
        return;
      }
    }
    loadNoteIntoEditor(target);
  };

  const handleCreateNoteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (createBusy) return;
    setCreateError('');
    const clean = newTitle.trim();
    if (!clean) {
      setCreateError('Please enter a title for your note.');
      return;
    }
    setCreateBusy(true);
    try {
      const createdId = await createWorkspaceNote(uid, {
        title: clean,
        content: newContent,
        color: newColor,
        isPinned: newPinned,
        folderId: newFolderId || null,
      });
      onToast('success', `Note "${clean}" created.`);
      setCreateOpen(false);
      setNewTitle('');
      setNewContent('');
      setNewPinned(false);
      setSelectedNoteId(createdId);
      setDraftTitle(clean);
      setDraftContent(newContent);
      setDraftColor(newColor);
      setDraftFolderId(newFolderId);
      setDraftPinned(newPinned);
      setSaveStatus('saved');
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : 'Unable to create note.');
    } finally {
      setCreateBusy(false);
    }
  };

  const handleTogglePinFromCard = async (note: WorkspaceNote) => {
    try {
      await updateWorkspaceNote(uid, note.id, { isPinned: !note.isPinned });
      if (note.id === selectedNoteId) {
        setDraftPinned(!note.isPinned);
      }
      onToast('success', note.isPinned ? 'Note unpinned.' : 'Note pinned to top.');
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Unable to update pin state.');
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deletingNote || deleteBusy) return;
    setDeleteBusy(true);
    setDeleteError('');
    try {
      await deleteWorkspaceNote(uid, deletingNote.id);
      onToast('success', `Deleted note "${deletingNote.title}".`);
      if (deletingNote.id === selectedNoteId) {
        loadNoteIntoEditor(null);
      }
      setDeletingNote(null);
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Unable to delete note.');
    } finally {
      setDeleteBusy(false);
    }
  };

  const counts = useMemo(() => countWordsAndChars(draftContent), [draftContent]);
  const pinnedNotes = useMemo(() => visibleNotes.filter((n) => n.isPinned), [visibleNotes]);
  const unpinnedNotes = useMemo(() => visibleNotes.filter((n) => !n.isPinned), [visibleNotes]);
  const activeColorMeta = NOTE_COLOR_MAP[draftColor] || NOTE_COLOR_MAP.ivory;

  return (
    <div className="space-y-6">
      <FirebaseDependencyBanner message={syncError} />

      {/* Top Notes Summary & Controls */}
      <div className="bg-white border border-[#E5DFD3] p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-6">
          <div>
            <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#5B6676]">
              Total Notes
            </div>
            <div className="font-serif text-2xl font-semibold text-[#0B192C] tabular-nums">
              {stats.totalNotes}
            </div>
          </div>
          <div className="h-8 w-px bg-[#E5DFD3]" aria-hidden="true" />
          <div>
            <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#5B6676]">
              Pinned
            </div>
            <div className="font-serif text-2xl font-semibold text-[#0B192C] tabular-nums">
              {stats.pinnedNotes}
            </div>
          </div>
          <div className="h-8 w-px bg-[#E5DFD3]" aria-hidden="true" />
          <div>
            <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#5B6676]">
              Recently Edited
            </div>
            <div className="text-xs font-mono text-[#333D4B] mt-1">
              {notes[0] ? `${notes[0].title.slice(0, 28)}${notes[0].title.length > 28 ? '…' : ''}` : 'None yet'}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setCreateError('');
            setNewFolderId(
              folderFilter !== 'all' && folderFilter !== 'unfiled' ? folderFilter : ''
            );
            setCreateOpen(true);
          }}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] hover:bg-[#132845] cursor-pointer self-start lg:self-auto"
        >
          <Plus size={14} />
          <span>New Research Note</span>
        </button>
      </div>

      {/* Filter Bar */}
      <div className="bg-white border border-[#E5DFD3] p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#5B6676]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search notes by title or content..."
            aria-label="Search notes"
            className="w-full pl-8 pr-3 py-2 text-xs border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
          />
        </div>

        <select
          value={folderFilter}
          onChange={(e) => setFolderFilter(e.target.value)}
          aria-label="Filter notes by folder"
          className="px-3 py-2 text-xs border border-[#D8D0C1] bg-[#FAF8F3] text-[#0B192C]"
        >
          <option value="all">All Folders</option>
          <option value="unfiled">Unfiled Notes</option>
          {folders.map((folder) => (
            <option key={folder.id} value={folder.id}>
              {folder.name}
            </option>
          ))}
        </select>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setColorFilter('all')}
            className={`px-2.5 py-1.5 text-[11px] border cursor-pointer ${
              colorFilter === 'all'
                ? 'border-[#0B192C] bg-[#0B192C] text-[#FAF8F3]'
                : 'border-[#E5DFD3] text-[#5B6676]'
            }`}
          >
            All Colors
          </button>
          {NOTE_COLORS.map((c) => (
            <button
              key={c.key}
              type="button"
              onClick={() => setColorFilter(colorFilter === c.key ? 'all' : c.key)}
              title={`Filter by ${c.label}`}
              aria-label={`Filter notes by ${c.label}`}
              style={{ backgroundColor: c.swatchHex }}
              className={`w-6 h-6 border cursor-pointer ${
                colorFilter === c.key ? 'border-2 border-[#0B192C]' : 'border-[#C8C0B2]'
              }`}
            />
          ))}
        </div>
      </div>

      {/* Main Split Workspace: List + Editor */}
      {loading ? (
        <WorkspaceSkeleton rows={3} />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Notes Directory Cards */}
          <div className="lg:col-span-5 space-y-4">
            {visibleNotes.length === 0 ? (
              <div className="bg-white border border-[#E5DFD3] p-8 text-center space-y-3">
                <h3 className="font-serif text-xl font-semibold text-[#0B192C]">
                  {notes.length === 0 ? 'No Notes Created Yet' : 'No Matching Notes'}
                </h3>
                <p className="text-xs text-[#5B6676]">
                  {notes.length === 0
                    ? 'Capture legal research outlines, statutory comparisons, and case annotations synced automatically to Firestore.'
                    : 'Try clearing your search or color filter.'}
                </p>
                {notes.length === 0 && (
                  <button
                    type="button"
                    onClick={() => setCreateOpen(true)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] cursor-pointer"
                  >
                    <Plus size={13} />
                    <span>Create First Note</span>
                  </button>
                )}
              </div>
            ) : (
              <>
                {pinnedNotes.length > 0 && (
                  <div className="space-y-2.5">
                    <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#9C7932]">
                      Pinned Notes ({pinnedNotes.length})
                    </div>
                    {pinnedNotes.map((note) => {
                      const c = NOTE_COLOR_MAP[note.color] || NOTE_COLOR_MAP.ivory;
                      const active = note.id === selectedNoteId;
                      return (
                        <div
                          key={note.id}
                          className={`border transition-colors p-4 space-y-2 ${c.cardBgClass} ${
                            active ? 'border-[#0B192C] ring-1 ring-[#0B192C]' : c.borderClass
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => void handleSelectNote(note)}
                              className="text-left flex-1 min-w-0 cursor-pointer"
                            >
                              <h3 className="font-serif text-lg font-semibold text-[#0B192C] truncate">
                                {note.title}
                              </h3>
                              <p className="text-xs text-[#333D4B] line-clamp-2 mt-1">
                                {note.content || 'Empty note'}
                              </p>
                            </button>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => void handleTogglePinFromCard(note)}
                                aria-label={`Unpin ${note.title}`}
                                className="p-1 text-[#9C7932] hover:text-[#0B192C] cursor-pointer"
                              >
                                <PinOff size={14} />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setDeleteError('');
                                  setDeletingNote(note);
                                }}
                                aria-label={`Delete ${note.title}`}
                                className="p-1 text-[#991B1B] hover:bg-white/60 cursor-pointer"
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </div>
                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-[#5B6676] tabular-nums">
                            <span>
                              {note.folderId && folderNameMap[note.folderId]
                                ? folderNameMap[note.folderId]
                                : 'Unfiled'}
                            </span>
                            <span>Updated {formatWorkspaceDate(note.updatedAt)}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {unpinnedNotes.length > 0 && (
                  <div className="space-y-2.5">
                    {pinnedNotes.length > 0 && (
                      <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#5B6676]">
                        All Notes ({unpinnedNotes.length})
                      </div>
                    )}
                    {unpinnedNotes.map((note) => {
                      const c = NOTE_COLOR_MAP[note.color] || NOTE_COLOR_MAP.ivory;
                      const active = note.id === selectedNoteId;
                      return (
                        <div
                          key={note.id}
                          className={`border transition-colors p-4 space-y-2 ${c.cardBgClass} ${
                            active ? 'border-[#0B192C] ring-1 ring-[#0B192C]' : c.borderClass
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => void handleSelectNote(note)}
                              className="text-left flex-1 min-w-0 cursor-pointer"
                            >
                              <h3 className="font-serif text-lg font-semibold text-[#0B192C] truncate">
                                {note.title}
                              </h3>
                              <p className="text-xs text-[#333D4B] line-clamp-2 mt-1">
                                {note.content || 'Empty note'}
                              </p>
                            </button>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => void handleTogglePinFromCard(note)}
                                aria-label={`Pin ${note.title}`}
                                className="p-1 text-[#5B6676] hover:text-[#0B192C] cursor-pointer"
                              >
                                <Pin size={14} />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setDeleteError('');
                                  setDeletingNote(note);
                                }}
                                aria-label={`Delete ${note.title}`}
                                className="p-1 text-[#991B1B] hover:bg-white/60 cursor-pointer"
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </div>
                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-[#5B6676] tabular-nums">
                            <span>
                              {note.folderId && folderNameMap[note.folderId]
                                ? folderNameMap[note.folderId]
                                : 'Unfiled'}
                            </span>
                            <span>Updated {formatWorkspaceDate(note.updatedAt)}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </div>

          {/* Note Editor Pane */}
          <div className="lg:col-span-7">
            {!selectedNote ? (
              <div className="bg-white border border-[#E5DFD3] p-10 text-center space-y-2">
                <p className="font-serif text-2xl font-semibold text-[#0B192C]">
                  Select or Create a Note
                </p>
                <p className="text-xs text-[#5B6676]">
                  Choose a note card on the left or create a new research note to begin writing.
                </p>
              </div>
            ) : (
              <div className={`border ${activeColorMeta.cardBgClass} ${activeColorMeta.borderClass} p-5 sm:p-6 space-y-4`}>
                {/* Editor Toolbar */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5DFD3] pb-3">
                  <div className="flex items-center gap-2 text-xs">
                    {saveStatus === 'saving' && (
                      <span className="inline-flex items-center gap-1.5 text-[#0B192C] font-medium">
                        <Loader2 size={13} className="animate-spin" />
                        <span>Saving to Firestore...</span>
                      </span>
                    )}
                    {saveStatus === 'dirty' && (
                      <span className="text-[#9C7932] font-medium">Unsaved edits (auto-saving)</span>
                    )}
                    {saveStatus === 'saved' && (
                      <span className="inline-flex items-center gap-1 text-[#1E4D3B] font-medium">
                        <CheckCircle2 size={13} />
                        <span>Saved</span>
                      </span>
                    )}
                    {saveStatus === 'error' && (
                      <span className="text-[#991B1B] font-medium">{saveError || 'Save failed'}</span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setDraftPinned((v) => !v)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs border cursor-pointer ${
                        draftPinned
                          ? 'border-[#C8A45D] bg-[#0B192C] text-[#FAF8F3]'
                          : 'border-[#D8D0C1] bg-white text-[#333D4B]'
                      }`}
                    >
                      {draftPinned ? <PinOff size={13} /> : <Pin size={13} />}
                      <span>{draftPinned ? 'Pinned' : 'Pin Note'}</span>
                    </button>

                    <button
                      type="button"
                      disabled={saveStatus === 'saving'}
                      onClick={() => void persistCurrentEditor()}
                      className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] hover:bg-[#132845] disabled:opacity-60 cursor-pointer"
                    >
                      <Save size={13} />
                      <span>Save</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setDeleteError('');
                        setDeletingNote(selectedNote);
                      }}
                      aria-label="Delete current note"
                      className="p-1.5 border border-[#E2BFC4] bg-white text-[#991B1B] hover:bg-[#FEF2F2] cursor-pointer"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>

                {/* Title */}
                <div>
                  <label htmlFor="note-editor-title" className="sr-only">
                    Note Title
                  </label>
                  <input
                    id="note-editor-title"
                    value={draftTitle}
                    maxLength={200}
                    onChange={(e) => setDraftTitle(e.target.value)}
                    placeholder="Note title..."
                    className="w-full font-serif text-2xl font-semibold text-[#0B192C] bg-transparent border-b border-transparent focus:border-[#C8A45D] focus:outline-none pb-1"
                  />
                </div>

                {/* Folder & Color Controls */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <label htmlFor="note-editor-folder" className="text-xs text-[#5B6676]">
                      Folder:
                    </label>
                    <select
                      id="note-editor-folder"
                      value={draftFolderId}
                      onChange={(e) => setDraftFolderId(e.target.value)}
                      className="px-2.5 py-1 text-xs border border-[#D8D0C1] bg-white text-[#0B192C]"
                    >
                      <option value="">Unfiled</option>
                      {folders.map((folder) => (
                        <option key={folder.id} value={folder.id}>
                          {folder.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <span className="text-xs text-[#5B6676] mr-1">Color:</span>
                    {NOTE_COLORS.map((c) => (
                      <button
                        key={c.key}
                        type="button"
                        onClick={() => setDraftColor(c.key)}
                        title={c.label}
                        aria-label={`Set note color to ${c.label}`}
                        style={{ backgroundColor: c.swatchHex }}
                        className={`w-5 h-5 border cursor-pointer ${
                          draftColor === c.key
                            ? 'border-2 border-[#0B192C]'
                            : 'border-[#C8C0B2]'
                        }`}
                      />
                    ))}
                  </div>
                </div>

                {/* Content Editor */}
                <div>
                  <label htmlFor="note-editor-body" className="sr-only">
                    Note Content
                  </label>
                  <textarea
                    id="note-editor-body"
                    rows={12}
                    maxLength={100000}
                    value={draftContent}
                    onChange={(e) => setDraftContent(e.target.value)}
                    placeholder="Draft case commentary, statutory citations, arguments, or review notes..."
                    className="w-full p-3.5 text-sm leading-relaxed text-[#161B24] bg-white/80 border border-[#D8D0C1] focus:bg-white focus:outline-none focus:border-[#0B192C] resize-y"
                  />
                </div>

                {/* Footer Telemetry: Word count, Character count, Dates */}
                <div className="flex flex-wrap items-center justify-between gap-3 text-[11px] font-mono text-[#5B6676] tabular-nums pt-1 border-t border-[#E5DFD3]">
                  <div className="flex items-center gap-4">
                    <span>{counts.words} words</span>
                    <span>{counts.chars} characters</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-4">
                    <span>Created: {formatWorkspaceDate(selectedNote.createdAt)}</span>
                    <span>Last updated: {formatWorkspaceDate(selectedNote.updatedAt, true)}</span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* CREATE NOTE MODAL */}
      <DashboardModal
        open={createOpen}
        title="Create Research Note"
        subtitle="My Notes"
        onClose={() => setCreateOpen(false)}
        busy={createBusy}
      >
        <form onSubmit={handleCreateNoteSubmit} className="space-y-4">
          {createError && (
            <div className="p-3 bg-[#FEF2F2] border border-[#991B1B] text-xs text-[#991B1B]">
              {createError}
            </div>
          )}
          <div>
            <label htmlFor="new-note-title" className="block text-xs font-medium text-[#0B192C] mb-1">
              Note Title *
            </label>
            <input
              id="new-note-title"
              required
              maxLength={200}
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="e.g. Article 21 Proportionality Analysis"
              className="w-full px-3.5 py-2.5 text-sm border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="new-note-folder" className="block text-xs font-medium text-[#0B192C] mb-1">
                Folder
              </label>
              <select
                id="new-note-folder"
                value={newFolderId}
                onChange={(e) => setNewFolderId(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#D8D0C1] bg-[#FAF8F3]"
              >
                <option value="">Unfiled</option>
                {folders.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <span className="block text-xs font-medium text-[#0B192C] mb-2">Note Color</span>
              <div className="flex items-center gap-2 pt-0.5">
                {NOTE_COLORS.map((c) => (
                  <button
                    key={c.key}
                    type="button"
                    onClick={() => setNewColor(c.key)}
                    title={c.label}
                    aria-label={`Select ${c.label}`}
                    style={{ backgroundColor: c.swatchHex }}
                    className={`w-6 h-6 border cursor-pointer ${
                      newColor === c.key ? 'border-2 border-[#0B192C]' : 'border-[#C8C0B2]'
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>

          <div>
            <label htmlFor="new-note-content" className="block text-xs font-medium text-[#0B192C] mb-1">
              Initial Content
            </label>
            <textarea
              id="new-note-content"
              rows={5}
              maxLength={100000}
              value={newContent}
              onChange={(e) => setNewContent(e.target.value)}
              placeholder="Write your notes..."
              className="w-full px-3.5 py-2.5 text-sm border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
            />
          </div>

          <label className="flex items-center gap-2 text-xs font-medium text-[#0B192C]">
            <input
              type="checkbox"
              checked={newPinned}
              onChange={(e) => setNewPinned(e.target.checked)}
              className="accent-[#0B192C]"
            />
            <span>Pin this note to top</span>
          </label>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              disabled={createBusy}
              onClick={() => setCreateOpen(false)}
              className="px-4 py-2 text-xs border border-[#D8D0C1] text-[#333D4B] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={createBusy}
              className="px-5 py-2 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] cursor-pointer"
            >
              {createBusy ? 'Creating...' : 'Create Note'}
            </button>
          </div>
        </form>
      </DashboardModal>

      {/* UNSAVED CHANGES GUARD MODAL (if save errored when switching notes) */}
      <ConfirmModal
        open={pendingSwitchNote !== null}
        title="Unsaved Changes Could Not Be Saved"
        description="Your current note changes could not be saved to Firestore. Discard those unsaved edits and switch notes anyway?"
        confirmLabel="Discard & Switch"
        cancelLabel="Stay Here"
        tone="danger"
        onConfirm={() => {
          const target = pendingSwitchNote;
          setPendingSwitchNote(null);
          if (target) loadNoteIntoEditor(target);
        }}
        onCancel={() => setPendingSwitchNote(null)}
      />

      {/* DELETE NOTE CONFIRM MODAL */}
      <ConfirmModal
        open={deletingNote !== null}
        title="Delete Note"
        description={
          deletingNote
            ? `Permanently delete "${deletingNote.title}"? This action cannot be undone.`
            : ''
        }
        confirmLabel="Delete Note"
        busy={deleteBusy}
        error={deleteError}
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeletingNote(null)}
      />
    </div>
  );
}
