import type {
  FolderColorOption,
  InviteableTeamRole,
  NoteColorKey,
  NoteColorOption,
  TeamInvitation,
  TeamMemberStatus,
  TeamRole,
  WorkspaceFile,
  WorkspaceFileCategory,
  WorkspaceFolder,
  WorkspaceNote,
  WorkspaceTeamMember,
} from './workspaceTypes';

export const MAX_WORKSPACE_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

export const ALLOWED_FILE_EXTENSIONS = new Set([
  'pdf',
  'doc',
  'docx',
  'txt',
  'md',
  'csv',
  'png',
  'jpg',
  'jpeg',
  'webp',
  'gif',
]);

export const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'text/plain',
  'text/markdown',
  'text/csv',
  'application/csv',
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
]);

export const WORKSPACE_FILE_ACCEPT =
  '.pdf,.doc,.docx,.txt,.md,.csv,.png,.jpg,.jpeg,.webp,.gif';

export const FOLDER_COLORS: FolderColorOption[] = [
  { key: 'navy', label: 'Oxford Navy', swatchClass: 'bg-[#0B192C]', accentHex: '#0B192C' },
  { key: 'gold', label: 'Archival Gold', swatchClass: 'bg-[#C8A45D]', accentHex: '#C8A45D' },
  { key: 'slate', label: 'Chancery Slate', swatchClass: 'bg-[#475569]', accentHex: '#475569' },
  { key: 'forest', label: 'Counsel Green', swatchClass: 'bg-[#1E4D3B]', accentHex: '#1E4D3B' },
  { key: 'burgundy', label: 'Docket Burgundy', swatchClass: 'bg-[#6B2130]', accentHex: '#6B2130' },
];

export const NOTE_COLORS: NoteColorOption[] = [
  {
    key: 'ivory',
    label: 'Archival Ivory',
    cardBgClass: 'bg-white',
    borderClass: 'border-[#E5DFD3]',
    swatchHex: '#FAF8F3',
  },
  {
    key: 'amber',
    label: 'Warm Parchment',
    cardBgClass: 'bg-[#FCF6E8]',
    borderClass: 'border-[#DFC68A]',
    swatchHex: '#FCF6E8',
  },
  {
    key: 'slate',
    label: 'Briefing Blue',
    cardBgClass: 'bg-[#F3F6FA]',
    borderClass: 'border-[#C5D1E0]',
    swatchHex: '#F3F6FA',
  },
  {
    key: 'sage',
    label: 'Statute Sage',
    cardBgClass: 'bg-[#F2F7F4]',
    borderClass: 'border-[#BDD3C5]',
    swatchHex: '#F2F7F4',
  },
  {
    key: 'rose',
    label: 'Annotation Rose',
    cardBgClass: 'bg-[#FCF3F4]',
    borderClass: 'border-[#E2BFC4]',
    swatchHex: '#FCF3F4',
  },
];

export const NOTE_COLOR_MAP: Record<NoteColorKey, NoteColorOption> = Object.fromEntries(
  NOTE_COLORS.map((c) => [c.key, c])
) as Record<NoteColorKey, NoteColorOption>;

export function getExtension(filename: string): string {
  const idx = filename.lastIndexOf('.');
  if (idx < 0 || idx === filename.length - 1) return '';
  return filename.slice(idx + 1).toLowerCase();
}

export function deriveFileCategory(mimeType: string, filename: string): WorkspaceFileCategory {
  const mime = mimeType.toLowerCase();
  const ext = getExtension(filename);
  if (mime === 'application/pdf' || ext === 'pdf') return 'PDF';
  if (mime.startsWith('image/') || ['png', 'jpg', 'jpeg', 'webp', 'gif'].includes(ext)) {
    return 'Image';
  }
  if (mime === 'text/csv' || mime === 'application/csv' || ext === 'csv') return 'Spreadsheet';
  if (mime.startsWith('text/') || ['txt', 'md'].includes(ext)) return 'Text';
  return 'Document';
}

export function resolveSafeMimeType(rawMimeType: string, filename: string): string {
  const trimmed = rawMimeType.trim().toLowerCase();
  if (trimmed && ALLOWED_MIME_TYPES.has(trimmed)) {
    return trimmed === 'application/csv' ? 'text/csv' : trimmed;
  }
  const ext = getExtension(filename);
  switch (ext) {
    case 'pdf':
      return 'application/pdf';
    case 'doc':
      return 'application/msword';
    case 'docx':
      return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
    case 'txt':
      return 'text/plain';
    case 'md':
      return 'text/markdown';
    case 'csv':
      return 'text/csv';
    case 'png':
      return 'image/png';
    case 'jpg':
    case 'jpeg':
      return 'image/jpeg';
    case 'webp':
      return 'image/webp';
    case 'gif':
      return 'image/gif';
    default:
      return trimmed || 'application/octet-stream';
  }
}

export function validateUploadFile(file: {
  name: string;
  type: string;
  size: number;
}): { ok: true; fileType: WorkspaceFileCategory; mimeType: string } | { ok: false; error: string } {
  const trimmedName = file.name.trim();
  if (!trimmedName) {
    return { ok: false, error: 'Selected file must have a valid filename.' };
  }
  if (file.size <= 0) {
    return { ok: false, error: `"${trimmedName}" is empty (0 bytes). Please choose a non-empty file.` };
  }
  if (file.size > MAX_WORKSPACE_FILE_SIZE_BYTES) {
    return {
      ok: false,
      error: `"${trimmedName}" exceeds the 10 MB maximum file size (${formatFileSize(file.size)}).`,
    };
  }
  const ext = getExtension(trimmedName);
  const resolvedMime = resolveSafeMimeType(file.type || '', trimmedName);
  if (!ALLOWED_FILE_EXTENSIONS.has(ext) || !ALLOWED_MIME_TYPES.has(resolvedMime)) {
    return {
      ok: false,
      error: `Unsupported file format for "${trimmedName}". Allowed types: PDF, DOC, DOCX, TXT, MD, CSV, PNG, JPG, WEBP, GIF.`,
    };
  }
  return {
    ok: true,
    fileType: deriveFileCategory(resolvedMime, trimmedName),
    mimeType: resolvedMime,
  };
}

export function isPreviewableFile(mimeType: string, fileType: WorkspaceFileCategory): boolean {
  if (fileType === 'PDF' || fileType === 'Image' || fileType === 'Text' || fileType === 'Spreadsheet') {
    return true;
  }
  const lower = mimeType.toLowerCase();
  return lower === 'application/pdf' || lower.startsWith('image/') || lower.startsWith('text/');
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb < 10 ? kb.toFixed(1) : Math.round(kb)} KB`;
  const mb = kb / 1024;
  return `${mb.toFixed(mb < 10 ? 2 : 1)} MB`;
}

export function formatWorkspaceDate(date: Date | null, withTime = false): string {
  if (!date || Number.isNaN(date.getTime())) return 'Syncing...';
  if (withTime) {
    return date.toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }
  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function countWordsAndChars(text: string): { words: number; chars: number } {
  const chars = text.length;
  const trimmed = text.trim();
  const words = trimmed ? trimmed.split(/\s+/).length : 0;
  return { words, chars };
}

export function isDuplicateFolderName(
  name: string,
  folders: WorkspaceFolder[],
  excludeFolderId?: string
): boolean {
  const normalized = name.trim().toLowerCase();
  if (!normalized) return false;
  return folders.some(
    (f) => f.id !== excludeFolderId && f.name.trim().toLowerCase() === normalized
  );
}

export type FileSortOrder = 'newest' | 'oldest' | 'name' | 'size';

export function filterAndSortFiles(
  files: WorkspaceFile[],
  options: {
    folderId?: string | 'all' | 'unfiled';
    search?: string;
    fileType?: WorkspaceFileCategory | 'all';
    sort?: FileSortOrder;
  }
): WorkspaceFile[] {
  const searchLower = (options.search || '').trim().toLowerCase();
  const filtered = files.filter((file) => {
    if (options.folderId === 'unfiled' && file.folderId !== null) return false;
    if (
      options.folderId &&
      options.folderId !== 'all' &&
      options.folderId !== 'unfiled' &&
      file.folderId !== options.folderId
    ) {
      return false;
    }
    if (options.fileType && options.fileType !== 'all' && file.fileType !== options.fileType) {
      return false;
    }
    if (searchLower) {
      const hay = `${file.name} ${file.originalName} ${file.fileType}`.toLowerCase();
      if (!hay.includes(searchLower)) return false;
    }
    return true;
  });

  const sort = options.sort || 'newest';
  return [...filtered].sort((a, b) => {
    if (sort === 'name') return a.name.localeCompare(b.name);
    if (sort === 'size') return b.size - a.size;
    const ta = a.createdAt ? a.createdAt.getTime() : 0;
    const tb = b.createdAt ? b.createdAt.getTime() : 0;
    return sort === 'oldest' ? ta - tb : tb - ta;
  });
}

export function filterNotes(
  notes: WorkspaceNote[],
  options: {
    search?: string;
    folderId?: string | 'all' | 'unfiled';
    color?: NoteColorKey | 'all';
  }
): WorkspaceNote[] {
  const searchLower = (options.search || '').trim().toLowerCase();
  const filtered = notes.filter((note) => {
    if (options.folderId === 'unfiled' && note.folderId !== null) return false;
    if (
      options.folderId &&
      options.folderId !== 'all' &&
      options.folderId !== 'unfiled' &&
      note.folderId !== options.folderId
    ) {
      return false;
    }
    if (options.color && options.color !== 'all' && note.color !== options.color) {
      return false;
    }
    if (searchLower) {
      const hay = `${note.title} ${note.content}`.toLowerCase();
      if (!hay.includes(searchLower)) return false;
    }
    return true;
  });

  return [...filtered].sort((a, b) => {
    if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
    const ta = (a.updatedAt || a.createdAt)?.getTime() ?? 0;
    const tb = (b.updatedAt || b.createdAt)?.getTime() ?? 0;
    return tb - ta;
  });
}

export const ALLOWED_CLIENT_INVITE_ROLES: InviteableTeamRole[] = ['Editor', 'Viewer'];

export function validateTeamMemberInput(
  input: { name: string; email: string; role: string },
  ownerEmail: string,
  existingMembers: WorkspaceTeamMember[],
  excludeMemberId?: string
): { ok: true; name: string; email: string; role: InviteableTeamRole } | { ok: false; error: string } {
  const name = input.name.trim();
  const email = input.email.trim().toLowerCase();

  if (name.length < 2 || name.length > 120) {
    return { ok: false, error: 'Collaborator name must be between 2 and 120 characters.' };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || email.length > 254) {
    return { ok: false, error: 'Please provide a valid collaborator email address.' };
  }
  if (ownerEmail && email === ownerEmail.trim().toLowerCase()) {
    return {
      ok: false,
      error: 'You cannot invite your own account email or assign a collaborator role to yourself.',
    };
  }
  if (input.role === 'Owner' || input.role === 'Admin') {
    return {
      ok: false,
      error: 'Privileged Owner and Admin roles cannot be self-assigned from the client workspace.',
    };
  }
  if (input.role !== 'Editor' && input.role !== 'Viewer') {
    return { ok: false, error: 'Select a permitted collaborator role: Editor or Viewer.' };
  }
  const duplicate = existingMembers.some(
    (m) => m.id !== excludeMemberId && m.email.trim().toLowerCase() === email
  );
  if (duplicate) {
    return { ok: false, error: `"${email}" is already listed in your workspace directory.` };
  }

  return { ok: true, name, email, role: input.role };
}

export function filterTeamMembers(
  members: WorkspaceTeamMember[],
  options: {
    search?: string;
    role?: TeamRole | 'all';
    status?: TeamMemberStatus | 'all';
  }
): WorkspaceTeamMember[] {
  const searchLower = (options.search || '').trim().toLowerCase();
  return members.filter((member) => {
    if (options.role && options.role !== 'all' && member.role !== options.role) return false;
    if (options.status && options.status !== 'all' && member.status !== options.status) return false;
    if (searchLower) {
      const hay = `${member.name} ${member.email} ${member.role}`.toLowerCase();
      if (!hay.includes(searchLower)) return false;
    }
    return true;
  });
}

export function buildWorkspaceStoragePath(
  uid: string,
  fileId: string,
  originalFileName: string
): string {
  const sanitizedFileName =
    originalFileName
      .trim()
      .replace(/[^a-zA-Z0-9._-]/g, '_')
      .replace(/\.{2,}/g, '.')
      .slice(0, 140) || 'document';
  return `users/${uid}/files/${fileId}/${sanitizedFileName}`;
}

export const INVITATION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export function generateInvitationToken(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789abcdefghjkmnpqrstuvwxyz';
  const bytes = new Uint8Array(24);
  if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.getRandomValues === 'function') {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  let raw = '';
  for (let i = 0; i < bytes.length; i += 1) {
    raw += alphabet[bytes[i] % alphabet.length];
  }
  return `JN-INV-${raw}`;
}

export function isInvitationExpired(expiresAt: Date | null, now: Date = new Date()): boolean {
  if (!expiresAt || Number.isNaN(expiresAt.getTime())) return true;
  return expiresAt.getTime() <= now.getTime();
}

export function canAcceptTeamInvitation(params: {
  invitation: Pick<TeamInvitation, 'status' | 'inviteeEmail' | 'token' | 'expiresAt'>;
  authenticatedEmail: string;
  tokenInput?: string;
  now?: Date;
}): { ok: true } | { ok: false; error: string } {
  const authEmail = params.authenticatedEmail.trim().toLowerCase();
  const targetEmail = params.invitation.inviteeEmail.trim().toLowerCase();

  if (!authEmail) {
    return { ok: false, error: 'You must be signed in with a verified email address to respond to an invitation.' };
  }
  if (!targetEmail || authEmail !== targetEmail) {
    return {
      ok: false,
      error: `This invitation belongs to "${params.invitation.inviteeEmail}". Sign in with that exact email address to accept.`,
    };
  }
  if (params.invitation.status === 'revoked') {
    return { ok: false, error: 'This invitation has been revoked by the workspace owner.' };
  }
  if (params.invitation.status === 'rejected') {
    return { ok: false, error: 'This invitation was already declined.' };
  }
  if (params.invitation.status === 'accepted') {
    return { ok: false, error: 'This invitation has already been accepted.' };
  }
  if (params.invitation.status !== 'pending') {
    return { ok: false, error: 'Invitation is no longer pending.' };
  }
  if (isInvitationExpired(params.invitation.expiresAt, params.now)) {
    return { ok: false, error: 'This invitation has expired. Ask the workspace owner to send a fresh invitation.' };
  }
  if (params.tokenInput !== undefined) {
    const submitted = params.tokenInput.trim();
    if (!submitted || submitted !== params.invitation.token) {
      return { ok: false, error: 'The invitation security token does not match.' };
    }
  }
  return { ok: true };
}

export function computeWorkspaceStats(params: {
  folders: WorkspaceFolder[];
  files: WorkspaceFile[];
  notes: WorkspaceNote[];
  members: WorkspaceTeamMember[];
}) {
  const totalBytesUsed = params.files.reduce((sum, f) => sum + (Number(f.size) || 0), 0);
  const pinnedNotes = params.notes.filter((n) => n.isPinned).length;
  const pendingInvitations = params.members.filter((m) => m.status === 'pending').length;
  const activeCollaborators = params.members.filter((m) => m.status === 'active').length;

  const fileCountByFolder: Record<string, number> = {};
  for (const folder of params.folders) {
    fileCountByFolder[folder.id] = 0;
  }
  for (const file of params.files) {
    if (file.folderId && file.folderId in fileCountByFolder) {
      fileCountByFolder[file.folderId] += 1;
    }
  }

  return {
    totalFiles: params.files.length,
    totalFolders: params.folders.length,
    totalBytesUsed,
    totalNotes: params.notes.length,
    pinnedNotes,
    totalMembers: params.members.length,
    pendingInvitations,
    activeCollaborators,
    fileCountByFolder,
  };
}

const PLACEHOLDER_AUTHOR_NAMES = new Set([
  'author',
  'aequivara author',
  'jurisnova author',
  'registered user',
  'add your name',
  'workspace owner',
  'unknown author',
]);

export function isPlaceholderAuthorName(value: string | null | undefined): boolean {
  const clean = (value || '').trim();
  if (!clean) return true;
  return PLACEHOLDER_AUTHOR_NAMES.has(clean.toLowerCase());
}

export function resolveAuthorProfileName(params: {
  profileDisplayName?: string | null;
  authFullName?: string | null;
}): { name: string; hasRealName: boolean } {
  const fromProfile = (params.profileDisplayName || '').trim();
  if (!isPlaceholderAuthorName(fromProfile)) {
    return { name: fromProfile, hasRealName: true };
  }
  const fromAuth = (params.authFullName || '').trim();
  if (!isPlaceholderAuthorName(fromAuth)) {
    return { name: fromAuth, hasRealName: true };
  }
  return { name: '', hasRealName: false };
}

