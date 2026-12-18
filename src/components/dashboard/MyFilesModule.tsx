import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRightLeft,
  Download,
  Eye,
  File as FileIcon,
  FileImage,
  FileSpreadsheet,
  FileText,
  Folder as FolderIcon,
  FolderOpen,
  FolderPlus,
  Pencil,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  createWorkspaceFolder,
  deleteWorkspaceFile,
  deleteWorkspaceFolder,
  moveWorkspaceFile,
  updateWorkspaceFolder,
  uploadWorkspaceFile,
} from '../../lib/workspaceService';
import type {
  WorkspaceFile,
  WorkspaceFileCategory,
  WorkspaceFolder,
  WorkspaceNote,
} from '../../lib/workspaceTypes';
import {
  computeWorkspaceStats,
  filterAndSortFiles,
  FOLDER_COLORS,
  formatFileSize,
  formatWorkspaceDate,
  isDuplicateFolderName,
  isPreviewableFile,
  validateUploadFile,
  WORKSPACE_FILE_ACCEPT,
  type FileSortOrder,
} from '../../lib/workspaceUtils';
import {
  ConfirmModal,
  DashboardModal,
  FirebaseDependencyBanner,
  WorkspaceSkeleton,
} from './DashboardModal';

interface MyFilesModuleProps {
  uid: string;
  folders: WorkspaceFolder[];
  files: WorkspaceFile[];
  notes: WorkspaceNote[];
  loading: boolean;
  syncError: string;
  onToast: (type: 'success' | 'error', text: string) => void;
}

function FileCategoryIcon({ category }: { category: WorkspaceFileCategory }) {
  if (category === 'Image') return <FileImage size={16} className="text-[#1D3A61] shrink-0" />;
  if (category === 'Spreadsheet') {
    return <FileSpreadsheet size={16} className="text-[#1E4D3B] shrink-0" />;
  }
  if (category === 'PDF' || category === 'Document') {
    return <FileText size={16} className="text-[#9C7932] shrink-0" />;
  }
  return <FileIcon size={16} className="text-[#5B6676] shrink-0" />;
}

export function MyFilesModule({
  uid,
  folders,
  files,
  notes,
  loading,
  syncError,
  onToast,
}: MyFilesModuleProps) {
  const [selectedFolder, setSelectedFolder] = useState<string | 'all' | 'unfiled'>('all');
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<WorkspaceFileCategory | 'all'>('all');
  const [sortOrder, setSortOrder] = useState<FileSortOrder>('newest');

  // Folder Create / Edit Modal
  const [folderModalMode, setFolderModalMode] = useState<'create' | 'rename' | null>(null);
  const [editingFolder, setEditingFolder] = useState<WorkspaceFolder | null>(null);
  const [folderName, setFolderName] = useState('');
  const [folderDescription, setFolderDescription] = useState('');
  const [folderColor, setFolderColor] = useState('navy');
  const [folderBusy, setFolderBusy] = useState(false);
  const [folderError, setFolderError] = useState('');

  // Folder Delete Confirm Modal
  const [deletingFolder, setDeletingFolder] = useState<WorkspaceFolder | null>(null);
  const [deleteFolderMode, setDeleteFolderMode] = useState<'unfile' | 'delete_all'>('unfile');
  const [deleteFolderBusy, setDeleteFolderBusy] = useState(false);
  const [deleteFolderError, setDeleteFolderError] = useState('');

  // File Upload Modal
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadDisplayName, setUploadDisplayName] = useState('');
  const [uploadTargetFolderId, setUploadTargetFolderId] = useState<string>('');
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [uploadBusy, setUploadBusy] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Move File Modal
  const [movingFile, setMovingFile] = useState<WorkspaceFile | null>(null);
  const [moveTargetFolderId, setMoveTargetFolderId] = useState<string>('');
  const [moveBusy, setMoveBusy] = useState(false);
  const [moveError, setMoveError] = useState('');

  // Delete File Confirm Modal
  const [deletingFile, setDeletingFile] = useState<WorkspaceFile | null>(null);
  const [deleteFileBusy, setDeleteFileBusy] = useState(false);
  const [deleteFileError, setDeleteFileError] = useState('');

  // File Preview Modal
  const [previewFile, setPreviewFile] = useState<WorkspaceFile | null>(null);
  const [previewText, setPreviewText] = useState<string | null>(null);
  const [previewTextLoading, setPreviewTextLoading] = useState(false);
  const [previewTextError, setPreviewTextError] = useState('');

  const stats = useMemo(
    () => computeWorkspaceStats({ folders, files, notes, members: [] }),
    [folders, files, notes]
  );

  const visibleFiles = useMemo(
    () =>
      filterAndSortFiles(files, {
        folderId: selectedFolder,
        search,
        fileType: typeFilter,
        sort: sortOrder,
      }),
    [files, selectedFolder, search, typeFilter, sortOrder]
  );

  const recentUploads = useMemo(() => files.slice(0, 4), [files]);

  const activeFolderObj = useMemo(
    () => folders.find((f) => f.id === selectedFolder) || null,
    [folders, selectedFolder]
  );

  const folderNameMap = useMemo(
    () => Object.fromEntries(folders.map((f) => [f.id, f.name])),
    [folders]
  );

  useEffect(() => {
    if (!previewFile) {
      setPreviewText(null);
      setPreviewTextError('');
      return;
    }
    if (previewFile.fileType === 'Text' || previewFile.fileType === 'Spreadsheet') {
      let active = true;
      setPreviewTextLoading(true);
      setPreviewTextError('');
      fetch(previewFile.downloadURL)
        .then(async (res) => {
          if (!res.ok) throw new Error('Unable to fetch text content for preview.');
          return res.text();
        })
        .then((txt) => {
          if (active) setPreviewText(txt.slice(0, 50000));
        })
        .catch((err) => {
          if (active) {
            setPreviewTextError(err instanceof Error ? err.message : 'Preview unavailable.');
          }
        })
        .finally(() => {
          if (active) setPreviewTextLoading(false);
        });
      return () => {
        active = false;
      };
    }
  }, [previewFile]);

  const openCreateFolder = () => {
    setFolderModalMode('create');
    setEditingFolder(null);
    setFolderName('');
    setFolderDescription('');
    setFolderColor('navy');
    setFolderError('');
  };

  const openRenameFolder = (folder: WorkspaceFolder) => {
    setFolderModalMode('rename');
    setEditingFolder(folder);
    setFolderName(folder.name);
    setFolderDescription(folder.description);
    setFolderColor(folder.color || 'navy');
    setFolderError('');
  };

  const handleFolderSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (folderBusy) return;
    setFolderError('');
    const clean = folderName.trim();
    if (!clean) {
      setFolderError('Folder name is required.');
      return;
    }
    if (isDuplicateFolderName(clean, folders, editingFolder?.id)) {
      setFolderError(`A folder named "${clean}" already exists.`);
      return;
    }
    setFolderBusy(true);
    try {
      if (folderModalMode === 'create') {
        await createWorkspaceFolder(uid, {
          name: clean,
          description: folderDescription,
          color: folderColor,
        });
        onToast('success', `Folder "${clean}" created.`);
      } else if (editingFolder) {
        await updateWorkspaceFolder(uid, editingFolder.id, {
          name: clean,
          description: folderDescription,
          color: folderColor,
        });
        onToast('success', `Folder "${clean}" updated.`);
      }
      setFolderModalMode(null);
    } catch (err) {
      setFolderError(err instanceof Error ? err.message : 'Unable to save folder.');
    } finally {
      setFolderBusy(false);
    }
  };

  const deletingFolderCounts = useMemo(() => {
    if (!deletingFolder) return { files: [] as WorkspaceFile[], notes: [] as WorkspaceNote[] };
    return {
      files: files.filter((f) => f.folderId === deletingFolder.id),
      notes: notes.filter((n) => n.folderId === deletingFolder.id),
    };
  }, [deletingFolder, files, notes]);

  const handleDeleteFolderConfirm = async () => {
    if (!deletingFolder || deleteFolderBusy) return;
    setDeleteFolderBusy(true);
    setDeleteFolderError('');
    try {
      await deleteWorkspaceFolder(
        uid,
        deletingFolder.id,
        deletingFolderCounts.files,
        deletingFolderCounts.notes,
        deleteFolderMode
      );
      if (selectedFolder === deletingFolder.id) setSelectedFolder('all');
      onToast(
        'success',
        deleteFolderMode === 'delete_all' &&
          (deletingFolderCounts.files.length > 0 || deletingFolderCounts.notes.length > 0)
          ? `Permanently deleted folder "${deletingFolder.name}" and its contents.`
          : `Deleted folder "${deletingFolder.name}".`
      );
      setDeletingFolder(null);
    } catch (err) {
      setDeleteFolderError(err instanceof Error ? err.message : 'Unable to delete folder.');
    } finally {
      setDeleteFolderBusy(false);
    }
  };

  const openUploadModal = () => {
    setUploadFile(null);
    setUploadDisplayName('');
    setUploadTargetFolderId(
      selectedFolder !== 'all' && selectedFolder !== 'unfiled' ? selectedFolder : ''
    );
    setUploadProgress(0);
    setUploadError('');
    setUploadModalOpen(true);
  };

  const handlePickedFile = (picked: File | null) => {
    setUploadError('');
    if (!picked) {
      setUploadFile(null);
      return;
    }
    const validation = validateUploadFile(picked);
    if (!validation.ok) {
      setUploadFile(null);
      setUploadError(validation.error);
      return;
    }
    setUploadFile(picked);
    setUploadDisplayName(picked.name);
  };

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (uploadBusy) return;
    if (!uploadFile) {
      setUploadError('Choose a valid file to upload.');
      return;
    }
    setUploadBusy(true);
    setUploadError('');
    setUploadProgress(0);
    try {
      await uploadWorkspaceFile({
        uid,
        file: uploadFile,
        displayName: uploadDisplayName.trim() || uploadFile.name,
        folderId: uploadTargetFolderId || null,
        onProgress: setUploadProgress,
      });
      onToast('success', `Uploaded "${uploadDisplayName.trim() || uploadFile.name}".`);
      setUploadModalOpen(false);
      setUploadFile(null);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'File upload failed.');
    } finally {
      setUploadBusy(false);
    }
  };

  const handleMoveFileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!movingFile || moveBusy) return;
    setMoveBusy(true);
    setMoveError('');
    try {
      await moveWorkspaceFile(uid, movingFile.id, moveTargetFolderId || null);
      onToast('success', `Moved "${movingFile.name}".`);
      setMovingFile(null);
    } catch (err) {
      setMoveError(err instanceof Error ? err.message : 'Unable to move file.');
    } finally {
      setMoveBusy(false);
    }
  };

  const handleDeleteFileConfirm = async () => {
    if (!deletingFile || deleteFileBusy) return;
    setDeleteFileBusy(true);
    setDeleteFileError('');
    try {
      await deleteWorkspaceFile(uid, deletingFile);
      onToast('success', `Deleted "${deletingFile.name}".`);
      setDeletingFile(null);
    } catch (err) {
      setDeleteFileError(err instanceof Error ? err.message : 'Unable to delete file.');
    } finally {
      setDeleteFileBusy(false);
    }
  };

  const triggerDownload = (file: WorkspaceFile) => {
    const link = document.createElement('a');
    link.href = file.downloadURL;
    link.download = file.originalName || file.name;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  return (
    <div className="space-y-6">
      <FirebaseDependencyBanner message={syncError} />

      {/* File Overview KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E5DFD3] p-5">
          <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#5B6676]">
            Total Files
          </div>
          <div className="font-serif text-3xl font-semibold text-[#0B192C] mt-1 tabular-nums">
            {stats.totalFiles}
          </div>
          <p className="text-xs text-[#5B6676] mt-1">Uploaded via Firebase Storage</p>
        </div>

        <div className="bg-white border border-[#E5DFD3] p-5">
          <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#5B6676]">
            Total Folders
          </div>
          <div className="font-serif text-3xl font-semibold text-[#0B192C] mt-1 tabular-nums">
            {stats.totalFolders}
          </div>
          <p className="text-xs text-[#5B6676] mt-1">Structured research repositories</p>
        </div>

        <div className="bg-white border border-[#E5DFD3] p-5">
          <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#5B6676]">
            Storage Used
          </div>
          <div className="font-serif text-3xl font-semibold text-[#0B192C] mt-1 tabular-nums">
            {formatFileSize(stats.totalBytesUsed)}
          </div>
          <p className="text-xs text-[#5B6676] mt-1">Calculated from verified file bytes</p>
        </div>

        <div className="bg-white border border-[#E5DFD3] p-5 flex flex-col justify-between gap-2">
          <div>
            <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#5B6676]">
              Quick Actions
            </div>
            <p className="text-xs text-[#333D4B] mt-1">
              PDF, DOC, DOCX, TXT, MD, CSV &amp; images up to 10 MB.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              onClick={openUploadModal}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] hover:bg-[#132845] cursor-pointer"
            >
              <Upload size={13} />
              <span>Upload File</span>
            </button>
            <button
              type="button"
              onClick={openCreateFolder}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border border-[#0B192C] text-[#0B192C] hover:bg-[#FAF8F3] cursor-pointer"
            >
              <FolderPlus size={13} />
              <span>New Folder</span>
            </button>
          </div>
        </div>
      </div>

      {/* Folders Section */}
      <section className="bg-white border border-[#E5DFD3] p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5DFD3] pb-3">
          <div>
            <h2 className="font-serif text-xl font-semibold text-[#0B192C]">Folders</h2>
            <p className="text-xs text-[#5B6676]">
              Click a folder to filter files, or create dedicated directories for drafts and authorities.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedFolder('all')}
              className={`px-3 py-1.5 text-xs font-medium border cursor-pointer ${
                selectedFolder === 'all'
                  ? 'bg-[#0B192C] text-[#FAF8F3] border-[#0B192C]'
                  : 'bg-[#FAF8F3] text-[#333D4B] border-[#E5DFD3] hover:border-[#0B192C]'
              }`}
            >
              All Files ({files.length})
            </button>
            <button
              type="button"
              onClick={() => setSelectedFolder('unfiled')}
              className={`px-3 py-1.5 text-xs font-medium border cursor-pointer ${
                selectedFolder === 'unfiled'
                  ? 'bg-[#0B192C] text-[#FAF8F3] border-[#0B192C]'
                  : 'bg-[#FAF8F3] text-[#333D4B] border-[#E5DFD3] hover:border-[#0B192C]'
              }`}
            >
              Unfiled ({files.filter((f) => f.folderId === null).length})
            </button>
          </div>
        </div>

        {loading ? (
          <WorkspaceSkeleton rows={2} />
        ) : folders.length === 0 ? (
          <div className="bg-[#FAF8F3] border border-dashed border-[#D8D0C1] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-sm font-semibold text-[#0B192C]">No Folders Created Yet</p>
              <p className="text-xs text-[#5B6676]">
                Organize uploaded manuscripts, citations, and notes into color-coded folders.
              </p>
            </div>
            <button
              type="button"
              onClick={openCreateFolder}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] cursor-pointer self-start sm:self-auto"
            >
              <FolderPlus size={13} />
              <span>Create First Folder</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {folders.map((folder) => {
              const count = stats.fileCountByFolder[folder.id] || 0;
              const isOpen = selectedFolder === folder.id;
              const colorMeta =
                FOLDER_COLORS.find((c) => c.key === folder.color) || FOLDER_COLORS[0];
              return (
                <div
                  key={folder.id}
                  className={`border transition-colors p-4 flex flex-col justify-between gap-3 ${
                    isOpen
                      ? 'border-[#0B192C] bg-[#FAF8F3]'
                      : 'border-[#E5DFD3] bg-white hover:border-[#C8A45D]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setSelectedFolder(isOpen ? 'all' : folder.id)}
                    className="text-left space-y-2 w-full cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-2 min-w-0">
                        <span
                          className={`w-2.5 h-2.5 shrink-0 ${colorMeta.swatchClass}`}
                          aria-hidden="true"
                        />
                        {isOpen ? (
                          <FolderOpen size={16} className="text-[#0B192C] shrink-0" />
                        ) : (
                          <FolderIcon size={16} className="text-[#9C7932] shrink-0" />
                        )}
                        <span className="font-semibold text-sm text-[#0B192C] truncate">
                          {folder.name}
                        </span>
                      </span>
                      <span className="text-xs font-mono text-[#5B6676] tabular-nums shrink-0">
                        {count} {count === 1 ? 'file' : 'files'}
                      </span>
                    </div>
                    {folder.description && (
                      <p className="text-xs text-[#5B6676] line-clamp-2">{folder.description}</p>
                    )}
                  </button>

                  <div className="flex items-center justify-between pt-2 border-t border-[#E5DFD3] text-[11px] text-[#5B6676]">
                    <span className="font-mono tabular-nums">
                      Created {formatWorkspaceDate(folder.createdAt)}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openRenameFolder(folder)}
                        aria-label={`Rename folder ${folder.name}`}
                        className="inline-flex items-center gap-1 text-[#0B192C] hover:text-[#9C7932] cursor-pointer"
                      >
                        <Pencil size={12} />
                        <span>Rename</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setDeleteFolderError('');
                          setDeleteFolderMode('unfile');
                          setDeletingFolder(folder);
                        }}
                        aria-label={`Delete folder ${folder.name}`}
                        className="inline-flex items-center gap-1 text-[#991B1B] hover:underline cursor-pointer"
                      >
                        <Trash2 size={12} />
                        <span>Delete</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* File Library Table / List */}
      <section className="bg-white border border-[#E5DFD3] p-5 sm:p-6 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-[#E5DFD3] pb-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-mono text-[#9C7932]">
              <button
                type="button"
                onClick={() => setSelectedFolder('all')}
                className="hover:underline cursor-pointer"
              >
                Files Repository
              </button>
              {selectedFolder === 'unfiled' && <span>/ Unfiled</span>}
              {activeFolderObj && <span>/ {activeFolderObj.name}</span>}
            </div>
            <h2 className="font-serif text-xl font-semibold text-[#0B192C] mt-0.5">
              {activeFolderObj
                ? `${activeFolderObj.name} (${visibleFiles.length})`
                : selectedFolder === 'unfiled'
                  ? `Unfiled Documents (${visibleFiles.length})`
                  : `All Workspace Files (${visibleFiles.length})`}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative min-w-[200px] flex-1 sm:flex-initial">
              <Search
                size={14}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-[#5B6676]"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search filenames..."
                aria-label="Search files"
                className="w-full pl-8 pr-3 py-2 text-xs border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
              />
            </div>

            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as WorkspaceFileCategory | 'all')}
              aria-label="Filter files by type"
              className="px-3 py-2 text-xs border border-[#D8D0C1] bg-[#FAF8F3] text-[#0B192C] focus:outline-none focus:border-[#0B192C]"
            >
              <option value="all">All Types</option>
              <option value="PDF">PDF</option>
              <option value="Document">Word Documents</option>
              <option value="Image">Images</option>
              <option value="Text">Text &amp; Markdown</option>
              <option value="Spreadsheet">CSV Spreadsheets</option>
            </select>

            <select
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value as FileSortOrder)}
              aria-label="Sort files"
              className="px-3 py-2 text-xs border border-[#D8D0C1] bg-[#FAF8F3] text-[#0B192C] focus:outline-none focus:border-[#0B192C]"
            >
              <option value="newest">Newest First</option>
              <option value="oldest">Oldest First</option>
              <option value="name">Name (A–Z)</option>
              <option value="size">Largest Size</option>
            </select>
          </div>
        </div>

        {loading ? (
          <WorkspaceSkeleton rows={3} />
        ) : visibleFiles.length === 0 ? (
          <div className="py-12 text-center space-y-3 bg-[#FAF8F3] border border-[#E5DFD3] px-4">
            <p className="font-serif text-xl font-semibold text-[#0B192C]">
              {files.length === 0 ? 'No Files Uploaded Yet' : 'No Matching Files Found'}
            </p>
            <p className="text-xs text-[#5B6676] max-w-md mx-auto">
              {files.length === 0
                ? 'Upload legal research drafts, citation exhibits, or reference PDFs directly to your encrypted Firebase Storage workspace.'
                : 'Adjust your folder selection, file type filter, or search query.'}
            </p>
            {files.length === 0 && (
              <button
                type="button"
                onClick={openUploadModal}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] cursor-pointer"
              >
                <Upload size={13} />
                <span>Upload First File</span>
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E5DFD3] text-[11px] font-mono uppercase tracking-wider text-[#5B6676]">
                  <th className="py-2.5 pr-4 font-medium">File Name</th>
                  <th className="py-2.5 px-3 font-medium">Type</th>
                  <th className="py-2.5 px-3 font-medium">Size</th>
                  <th className="py-2.5 px-3 font-medium">Folder</th>
                  <th className="py-2.5 px-3 font-medium">Uploaded</th>
                  <th className="py-2.5 pl-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFECE2] text-xs">
                {visibleFiles.map((file) => {
                  const previewable = isPreviewableFile(file.mimeType, file.fileType);
                  return (
                    <tr key={file.id} className="hover:bg-[#FAF8F3] transition-colors">
                      <td className="py-3 pr-4">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <FileCategoryIcon category={file.fileType} />
                          <div className="min-w-0">
                            <div className="font-semibold text-[#0B192C] truncate max-w-[260px]">
                              {file.name}
                            </div>
                            {file.originalName && file.originalName !== file.name && (
                              <div className="text-[11px] text-[#5B6676] truncate max-w-[260px]">
                                {file.originalName}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-3 font-mono text-[#333D4B] whitespace-nowrap">
                        {file.fileType}
                      </td>
                      <td className="py-3 px-3 font-mono text-[#333D4B] tabular-nums whitespace-nowrap">
                        {formatFileSize(file.size)}
                      </td>
                      <td className="py-3 px-3 text-[#333D4B] whitespace-nowrap">
                        {file.folderId && folderNameMap[file.folderId]
                          ? folderNameMap[file.folderId]
                          : 'Unfiled'}
                      </td>
                      <td className="py-3 px-3 font-mono text-[#5B6676] tabular-nums whitespace-nowrap">
                        {formatWorkspaceDate(file.createdAt)}
                      </td>
                      <td className="py-3 pl-3">
                        <div className="flex items-center justify-end gap-2">
                          {previewable && (
                            <button
                              type="button"
                              onClick={() => setPreviewFile(file)}
                              title="Preview file"
                              aria-label={`Preview ${file.name}`}
                              className="p-1.5 border border-[#D8D0C1] text-[#0B192C] hover:bg-white cursor-pointer"
                            >
                              <Eye size={13} />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => triggerDownload(file)}
                            title="Download file"
                            aria-label={`Download ${file.name}`}
                            className="p-1.5 border border-[#D8D0C1] text-[#0B192C] hover:bg-white cursor-pointer"
                          >
                            <Download size={13} />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setMovingFile(file);
                              setMoveTargetFolderId(file.folderId || '');
                              setMoveError('');
                            }}
                            title="Move to folder"
                            aria-label={`Move ${file.name} to folder`}
                            className="p-1.5 border border-[#D8D0C1] text-[#0B192C] hover:bg-white cursor-pointer"
                          >
                            <ArrowRightLeft size={13} />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setDeleteFileError('');
                              setDeletingFile(file);
                            }}
                            title="Delete file"
                            aria-label={`Delete ${file.name}`}
                            className="p-1.5 border border-[#E2BFC4] text-[#991B1B] hover:bg-[#FEF2F2] cursor-pointer"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Recently Uploaded Strip */}
        {recentUploads.length > 0 && (
          <div className="pt-4 border-t border-[#E5DFD3] space-y-2.5">
            <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#5B6676]">
              Recently Uploaded
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {recentUploads.map((item) => (
                <div
                  key={item.id}
                  className="bg-[#FAF8F3] border border-[#E5DFD3] p-3 flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <FileCategoryIcon category={item.fileType} />
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-[#0B192C] truncate">{item.name}</div>
                      <div className="text-[11px] font-mono text-[#5B6676] tabular-nums">
                        {formatFileSize(item.size)} · {formatWorkspaceDate(item.createdAt)}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* CREATE / RENAME FOLDER MODAL */}
      <DashboardModal
        open={folderModalMode !== null}
        title={folderModalMode === 'rename' ? 'Rename Folder' : 'Create New Folder'}
        subtitle="My Files Organization"
        onClose={() => setFolderModalMode(null)}
        busy={folderBusy}
      >
        <form onSubmit={handleFolderSubmit} className="space-y-4">
          {folderError && (
            <div className="p-3 bg-[#FEF2F2] border border-[#991B1B] text-xs text-[#991B1B]">
              {folderError}
            </div>
          )}
          <div>
            <label htmlFor="folder-name-input" className="block text-xs font-medium text-[#0B192C] mb-1">
              Folder Name *
            </label>
            <input
              id="folder-name-input"
              required
              maxLength={100}
              value={folderName}
              onChange={(e) => setFolderName(e.target.value)}
              placeholder="e.g. Constitutional Law Citations"
              className="w-full px-3.5 py-2.5 text-sm border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
            />
          </div>
          <div>
            <label htmlFor="folder-desc-input" className="block text-xs font-medium text-[#0B192C] mb-1">
              Description (Optional)
            </label>
            <textarea
              id="folder-desc-input"
              rows={2}
              maxLength={500}
              value={folderDescription}
              onChange={(e) => setFolderDescription(e.target.value)}
              placeholder="Brief scope of documents or notes inside..."
              className="w-full px-3.5 py-2 text-sm border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
            />
          </div>
          <div>
            <span className="block text-xs font-medium text-[#0B192C] mb-2">Folder Color</span>
            <div className="flex flex-wrap gap-2">
              {FOLDER_COLORS.map((c) => (
                <button
                  key={c.key}
                  type="button"
                  onClick={() => setFolderColor(c.key)}
                  className={`inline-flex items-center gap-2 px-3 py-1.5 text-xs border cursor-pointer ${
                    folderColor === c.key
                      ? 'border-[#0B192C] bg-[#FAF8F3] font-semibold text-[#0B192C]'
                      : 'border-[#E5DFD3] text-[#5B6676]'
                  }`}
                >
                  <span className={`w-3 h-3 ${c.swatchClass}`} />
                  <span>{c.label}</span>
                </button>
              ))}
            </div>
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              disabled={folderBusy}
              onClick={() => setFolderModalMode(null)}
              className="px-4 py-2 text-xs border border-[#D8D0C1] text-[#333D4B] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={folderBusy}
              className="px-5 py-2 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] hover:bg-[#132845] disabled:opacity-60 cursor-pointer"
            >
              {folderBusy
                ? 'Saving...'
                : folderModalMode === 'rename'
                  ? 'Save Changes'
                  : 'Create Folder'}
            </button>
          </div>
        </form>
      </DashboardModal>

      {/* UPLOAD FILE MODAL */}
      <DashboardModal
        open={uploadModalOpen}
        title="Upload File to Workspace"
        subtitle="Firebase Storage & Firestore"
        onClose={() => setUploadModalOpen(false)}
        busy={uploadBusy}
      >
        <form onSubmit={handleUploadSubmit} className="space-y-4">
          {uploadError && (
            <div className="p-3 bg-[#FEF2F2] border border-[#991B1B] text-xs text-[#991B1B] leading-relaxed">
              {uploadError}
            </div>
          )}

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              handlePickedFile(e.dataTransfer.files?.[0] || null);
            }}
            onClick={() => fileInputRef.current?.click()}
            className={`border-2 border-dashed p-6 text-center cursor-pointer transition-colors ${
              isDragging
                ? 'border-[#0B192C] bg-[#F2EDE2]'
                : 'border-[#C8A45D] bg-[#FAF8F3] hover:border-[#0B192C]'
            }`}
          >
            <Upload size={22} className="mx-auto text-[#9C7932] mb-2" />
            <p className="text-xs font-semibold text-[#0B192C]">
              {uploadFile ? uploadFile.name : 'Click to choose a file or drag and drop here'}
            </p>
            <p className="text-[11px] text-[#5B6676] mt-1">
              {uploadFile
                ? `${formatFileSize(uploadFile.size)} · Ready to upload`
                : 'Supported: PDF, DOC, DOCX, TXT, MD, CSV, PNG, JPG, WEBP, GIF (max 10 MB)'}
            </p>
            <input
              ref={fileInputRef}
              type="file"
              accept={WORKSPACE_FILE_ACCEPT}
              disabled={uploadBusy}
              onChange={(e) => handlePickedFile(e.target.files?.[0] || null)}
              className="sr-only"
            />
          </div>

          <div>
            <label htmlFor="upload-display-name" className="block text-xs font-medium text-[#0B192C] mb-1">
              Display Name
            </label>
            <input
              id="upload-display-name"
              maxLength={200}
              value={uploadDisplayName}
              onChange={(e) => setUploadDisplayName(e.target.value)}
              placeholder="Document title"
              className="w-full px-3.5 py-2 text-sm border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
            />
          </div>

          <div>
            <label htmlFor="upload-folder-select" className="block text-xs font-medium text-[#0B192C] mb-1">
              Destination Folder
            </label>
            <select
              id="upload-folder-select"
              value={uploadTargetFolderId}
              onChange={(e) => setUploadTargetFolderId(e.target.value)}
              className="w-full px-3.5 py-2 text-sm border border-[#D8D0C1] bg-[#FAF8F3] focus:outline-none focus:border-[#0B192C]"
            >
              <option value="">Unfiled (Root Workspace)</option>
              {folders.map((folder) => (
                <option key={folder.id} value={folder.id}>
                  {folder.name}
                </option>
              ))}
            </select>
          </div>

          {uploadBusy && (
            <div className="space-y-1">
              <div className="flex justify-between text-[11px] font-mono text-[#0B192C] tabular-nums">
                <span>Uploading binary to Firebase Storage...</span>
                <span>{uploadProgress}%</span>
              </div>
              <div className="h-2 bg-[#E5DFD3] w-full overflow-hidden">
                <div
                  className="h-full bg-[#0B192C] transition-all"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
            </div>
          )}

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              disabled={uploadBusy}
              onClick={() => setUploadModalOpen(false)}
              className="px-4 py-2 text-xs border border-[#D8D0C1] text-[#333D4B] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={uploadBusy || !uploadFile}
              className="px-5 py-2 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] hover:bg-[#132845] disabled:opacity-50 cursor-pointer"
            >
              {uploadBusy ? 'Uploading...' : 'Upload File'}
            </button>
          </div>
        </form>
      </DashboardModal>

      {/* MOVE FILE MODAL */}
      <DashboardModal
        open={movingFile !== null}
        title="Move File to Folder"
        subtitle={movingFile?.name}
        onClose={() => setMovingFile(null)}
        busy={moveBusy}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleMoveFileSubmit} className="space-y-4">
          {moveError && (
            <div className="p-3 bg-[#FEF2F2] border border-[#991B1B] text-xs text-[#991B1B]">
              {moveError}
            </div>
          )}
          <div>
            <label htmlFor="move-folder-select" className="block text-xs font-medium text-[#0B192C] mb-1">
              Destination Folder
            </label>
            <select
              id="move-folder-select"
              value={moveTargetFolderId}
              onChange={(e) => setMoveTargetFolderId(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-[#D8D0C1] bg-[#FAF8F3] focus:outline-none focus:border-[#0B192C]"
            >
              <option value="">Unfiled (Root Workspace)</option>
              {folders.map((folder) => (
                <option key={folder.id} value={folder.id}>
                  {folder.name}
                </option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              disabled={moveBusy}
              onClick={() => setMovingFile(null)}
              className="px-4 py-2 text-xs border border-[#D8D0C1] text-[#333D4B] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={moveBusy}
              className="px-5 py-2 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] cursor-pointer"
            >
              {moveBusy ? 'Moving...' : 'Move File'}
            </button>
          </div>
        </form>
      </DashboardModal>

      {/* FILE PREVIEW MODAL */}
      <DashboardModal
        open={previewFile !== null}
        title={previewFile?.name || 'File Preview'}
        subtitle={
          previewFile
            ? `${previewFile.fileType} · ${formatFileSize(previewFile.size)}`
            : undefined
        }
        onClose={() => setPreviewFile(null)}
        maxWidthClass="max-w-3xl"
      >
        {previewFile && (
          <div className="space-y-4">
            {previewFile.fileType === 'Image' && (
              <div className="bg-[#FAF8F3] border border-[#E5DFD3] p-3 flex items-center justify-center max-h-[60vh] overflow-auto">
                <img
                  src={previewFile.downloadURL}
                  alt={previewFile.name}
                  className="max-h-[55vh] max-w-full object-contain"
                />
              </div>
            )}

            {previewFile.fileType === 'PDF' && (
              <div className="border border-[#E5DFD3] h-[60vh] bg-[#FAF8F3]">
                <iframe
                  src={previewFile.downloadURL}
                  title={previewFile.name}
                  className="w-full h-full"
                />
              </div>
            )}

            {(previewFile.fileType === 'Text' || previewFile.fileType === 'Spreadsheet') && (
              <div className="border border-[#E5DFD3] bg-[#FAF8F3] p-4 max-h-[55vh] overflow-auto">
                {previewTextLoading ? (
                  <p className="text-xs text-[#5B6676]">Loading preview...</p>
                ) : previewTextError ? (
                  <p className="text-xs text-[#991B1B]">{previewTextError}</p>
                ) : (
                  <pre className="text-xs font-mono text-[#161B24] whitespace-pre-wrap break-words">
                    {previewText}
                  </pre>
                )}
              </div>
            )}

            <div className="flex items-center justify-between pt-1">
              <span className="text-xs font-mono text-[#5B6676]">
                Uploaded {formatWorkspaceDate(previewFile.createdAt, true)}
              </span>
              <button
                type="button"
                onClick={() => triggerDownload(previewFile)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] cursor-pointer"
              >
                <Download size={13} />
                <span>Download File</span>
              </button>
            </div>
          </div>
        )}
      </DashboardModal>

      {/* DELETE FOLDER CONFIRM MODAL (Checks files & notes inside to prevent accidental loss) */}
      <DashboardModal
        open={deletingFolder !== null}
        title="Delete Folder"
        subtitle={deletingFolder?.name}
        onClose={() => setDeletingFolder(null)}
        busy={deleteFolderBusy}
        maxWidthClass="max-w-lg"
      >
        {deletingFolder && (
          <div className="space-y-4">
            {deleteFolderError && (
              <div className="p-3 bg-[#FEF2F2] border border-[#991B1B] text-xs text-[#991B1B]">
                {deleteFolderError}
              </div>
            )}

            {deletingFolderCounts.files.length > 0 || deletingFolderCounts.notes.length > 0 ? (
              <>
                <div className="p-3.5 bg-[#FFFBEB] border border-[#F59E0B] text-xs text-[#92400E] leading-relaxed">
                  <strong>Folder is not empty:</strong> &ldquo;{deletingFolder.name}&rdquo; currently
                  contains{' '}
                  <strong>
                    {deletingFolderCounts.files.length}{' '}
                    {deletingFolderCounts.files.length === 1 ? 'file' : 'files'}
                  </strong>{' '}
                  and{' '}
                  <strong>
                    {deletingFolderCounts.notes.length}{' '}
                    {deletingFolderCounts.notes.length === 1 ? 'note' : 'notes'}
                  </strong>
                  . Choose how to handle these items before deleting the folder:
                </div>

                <div className="space-y-2.5 text-xs">
                  <label
                    className={`flex items-start gap-3 p-3.5 border cursor-pointer ${
                      deleteFolderMode === 'unfile'
                        ? 'border-[#0B192C] bg-[#FAF8F3]'
                        : 'border-[#E5DFD3] bg-white'
                    }`}
                  >
                    <input
                      type="radio"
                      name="delete-folder-mode"
                      checked={deleteFolderMode === 'unfile'}
                      onChange={() => setDeleteFolderMode('unfile')}
                      className="mt-0.5 accent-[#0B192C]"
                    />
                    <div className="space-y-0.5">
                      <div className="font-semibold text-[#0B192C]">
                        Move contents to Unfiled &amp; delete folder (Recommended)
                      </div>
                      <div className="text-[#5B6676]">
                        Keeps all uploaded files in Firebase Storage and all notes intact under Unfiled.
                      </div>
                    </div>
                  </label>

                  <label
                    className={`flex items-start gap-3 p-3.5 border cursor-pointer ${
                      deleteFolderMode === 'delete_all'
                        ? 'border-[#991B1B] bg-[#FEF2F2]'
                        : 'border-[#E5DFD3] bg-white'
                    }`}
                  >
                    <input
                      type="radio"
                      name="delete-folder-mode"
                      checked={deleteFolderMode === 'delete_all'}
                      onChange={() => setDeleteFolderMode('delete_all')}
                      className="mt-0.5 accent-[#991B1B]"
                    />
                    <div className="space-y-0.5">
                      <div className="font-semibold text-[#991B1B]">
                        Permanently delete folder AND all {deletingFolderCounts.files.length} files &amp;{' '}
                        {deletingFolderCounts.notes.length} notes inside
                      </div>
                      <div className="text-[#7F1D1D]">
                        Removes associated Firestore records and Firebase Storage binaries permanently.
                      </div>
                    </div>
                  </label>
                </div>
              </>
            ) : (
              <p className="text-sm text-[#333D4B] leading-relaxed">
                Folder &ldquo;{deletingFolder.name}&rdquo; is empty (0 files, 0 notes). Delete this
                folder from Firestore?
              </p>
            )}

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                disabled={deleteFolderBusy}
                onClick={() => setDeletingFolder(null)}
                className="px-4 py-2 text-xs border border-[#D8D0C1] text-[#333D4B] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleteFolderBusy}
                onClick={() => void handleDeleteFolderConfirm()}
                className={`px-5 py-2 text-xs font-semibold cursor-pointer disabled:opacity-60 ${
                  deleteFolderMode === 'delete_all' &&
                  (deletingFolderCounts.files.length > 0 || deletingFolderCounts.notes.length > 0)
                    ? 'bg-[#991B1B] text-white hover:bg-[#7F1D1D]'
                    : 'bg-[#0B192C] text-[#FAF8F3] hover:bg-[#132845]'
                }`}
              >
                {deleteFolderBusy
                  ? 'Deleting...'
                  : deleteFolderMode === 'delete_all' &&
                      (deletingFolderCounts.files.length > 0 || deletingFolderCounts.notes.length > 0)
                    ? 'Delete Folder & Contents'
                    : 'Delete Folder'}
              </button>
            </div>
          </div>
        )}
      </DashboardModal>

      {/* DELETE FILE CONFIRM MODAL */}
      <ConfirmModal
        open={deletingFile !== null}
        title="Delete File"
        description={
          deletingFile
            ? `Permanently delete "${deletingFile.name}" (${formatFileSize(deletingFile.size)}) from Firebase Storage and your workspace catalog?`
            : ''
        }
        confirmLabel="Delete File"
        busy={deleteFileBusy}
        error={deleteFileError}
        onConfirm={handleDeleteFileConfirm}
        onCancel={() => setDeletingFile(null)}
      />
    </div>
  );
}
