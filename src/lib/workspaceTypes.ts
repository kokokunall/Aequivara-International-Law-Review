export type WorkspaceSection =
  | 'overview'
  | 'publish'
  | 'files'
  | 'notes'
  | 'team'
  | 'submissions'
  | 'new'
  | 'blogs'
  | 'new_blog'
  | 'news'
  | 'new_news'
  | 'notifications'
  | 'settings';

export type WorkspacePlan = 'free' | 'standard' | 'pro';
export type TeamRole = 'Owner' | 'Admin' | 'Editor' | 'Viewer';
export type InviteableTeamRole = 'Editor' | 'Viewer';
export type TeamMemberStatus = 'pending' | 'active' | 'revoked';
export type TeamInvitationStatus = 'pending' | 'accepted' | 'rejected' | 'revoked';

export interface WorkspaceUserProfile {
  uid: string;
  displayName: string;
  email: string;
  plan: WorkspacePlan;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface WorkspaceFolder {
  id: string;
  name: string;
  description: string;
  color: string;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export type WorkspaceFileCategory = 'PDF' | 'Document' | 'Image' | 'Text' | 'Spreadsheet';

export interface WorkspaceFile {
  id: string;
  name: string;
  originalName: string;
  fileType: WorkspaceFileCategory;
  mimeType: string;
  size: number;
  folderId: string | null;
  downloadURL: string;
  storagePath: string;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export type NoteColorKey = 'ivory' | 'slate' | 'amber' | 'sage' | 'rose';

export interface WorkspaceNote {
  id: string;
  title: string;
  content: string;
  color: NoteColorKey;
  isPinned: boolean;
  folderId: string | null;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface WorkspaceTeamMember {
  id: string;
  name: string;
  email: string;
  role: TeamRole;
  status: TeamMemberStatus;
  invitationId?: string;
  acceptedByUid?: string | null;
  invitedAt: Date | null;
  updatedAt: Date | null;
}

export interface TeamInvitation {
  id: string;
  invitationId: string;
  ownerUid: string;
  ownerName: string;
  ownerEmail: string;
  memberId: string;
  inviteeName: string;
  inviteeEmail: string;
  role: InviteableTeamRole;
  status: TeamInvitationStatus;
  token: string;
  expiresAt: Date | null;
  acceptedByUid?: string | null;
  acceptedAt?: Date | null;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface FolderColorOption {
  key: string;
  label: string;
  swatchClass: string;
  accentHex: string;
}

export interface NoteColorOption {
  key: NoteColorKey;
  label: string;
  cardBgClass: string;
  borderClass: string;
  swatchHex: string;
}
