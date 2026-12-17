import type { EditorialPermission, PublicationTier, UserRole } from './constants';

export interface UserProfile {
  id: number;
  firebaseUid?: string;
  email: string;
  fullName: string;
  role: UserRole;
  permissions: EditorialPermission[];
  affiliation: string;
  bio: string;
  photoFileId?: string;
  status: string;
  createdAt?: string;
  lastLoginAt?: string;
}

export interface JournalIssue {
  id: number;
  volume: number;
  issue_number: number;
  title: string;
  season_year: string;
  publication_date: string;
  cover_subtitle: string;
  editorial_note: string;
  is_current: number;
  status: string;
  paper_count?: number;
}

export interface PaperSummary {
  id: number;
  tracking_id: string;
  slug: string;
  author_name: string;
  author_affiliation: string;
  author_bio?: string;
  author_photo_file_id?: string;
  co_authors: string[];
  content_type: 'research_paper' | 'legal_article' | 'legal_blog';
  category: string;
  title: string;
  abstract: string;
  keywords: string;
  body_text?: string;
  file_id: string | null;
  file_name: string;
  publication_tier?: PublicationTier;
  payment_status?: string;
  is_daily_news?: number;
  news_date?: string;
  issue_id: number | null;
  published_at: string | null;
  volume?: number;
  issue_number?: number;
  issue_title?: string;
  season_year?: string;
}

export interface PublicSettings {
  editorialEmail: string;
  founderBio: string;
  founderWebsite: string;
  founderLinkedin: string;
  founderOrcid: string;
  founderPhotoFileId: string;
  issnNotice: string;
  callForPapersActive: boolean;
  callForPapersDeadline: string;
  callForPapersSummary: string;
  paymentInstructions: string;
}

export interface PublicBootstrapData {
  settings: PublicSettings;
  founderActivated: boolean;
  founderPasswordConfigured: boolean;
  founderCodeRequired: boolean;
  smtpConfigured: boolean;
  isStaticFallback?: boolean;
  issues: JournalIssue[];
  publishedPapers: PaperSummary[];
  editorialBoard: Array<{
    id: number;
    fullName: string;
    role: string;
    permissions: string[];
    affiliation: string;
    bio: string;
    photoFileId?: string;
  }>;
  announcements: Array<{
    id: number;
    title: string;
    body: string;
    created_at: string;
  }>;
}

export function resolveAssetUrl(relativePath: string): string {
  const clean = relativePath.replace(/^\/+/, '');
  const base = import.meta.env.BASE_URL || '/';
  return base.endsWith('/') ? `${base}${clean}` : `${base}/${clean}`;
}

// Keep session token strictly in memory (never localStorage or sessionStorage)
let authToken: string | null = null;

export function setAuthToken(token: string | null): void {
  authToken = token;
}

export function getAuthToken(): string | null {
  return authToken;
}

const API_BASE = (
  ((import.meta.env as Record<string, unknown>).VITE_API_BASE_URL as string | undefined) || ''
).replace(/\/+$/, '');

export function resolveApiUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  return API_BASE ? `${API_BASE}${cleanPath}` : cleanPath;
}

export async function apiRequest<T = any>(
  url: string,
  options: {
    method?: string;
    body?: unknown;
    formData?: FormData;
  } = {}
): Promise<T> {
  const headers: Record<string, string> = {};
  if (authToken) {
    headers['Authorization'] = `Bearer ${authToken}`;
  }
  if (options.body !== undefined && !options.formData) {
    headers['Content-Type'] = 'application/json';
  }

  const res = await fetch(resolveApiUrl(url), {
    method: options.method || 'GET',
    headers,
    body: options.formData ? options.formData : options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const contentType = res.headers.get('content-type') || '';
  const isJson = contentType.includes('application/json');
  const data = isJson ? await res.json().catch(() => ({})) : {};
  if (!res.ok) {
    if (!isJson) {
      throw new Error(
        'Backend server could not be reached at this address. Please ensure the live JurisNova server is running.'
      );
    }
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export async function downloadProtectedFile(fileId: string, filename: string): Promise<void> {
  const headers: Record<string, string> = {};
  if (authToken) {
    headers['Authorization'] = `Bearer ${authToken}`;
  }
  const res = await fetch(resolveApiUrl(`/api/files/${encodeURIComponent(fileId)}`), { headers });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Unable to download file.');
  }
  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = filename || 'manuscript';
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(objectUrl), 10000);
}
