export type BlogStatus = 'draft' | 'published';
export type NewsStatus = 'draft' | 'published';

export const BLOG_CATEGORIES = [
  'Constitutional Commentary',
  'Corporate & Commercial Law',
  'Criminal Justice Reform',
  'Tech, AI & Data Governance',
  'International Law & Diplomacy',
  'Environmental & Climate Law',
  'Human Rights & Civil Liberties',
  'Judicial Analysis & Case Notes',
  'Taxation & Financial Regulation',
  'Arbitration & Dispute Resolution',
  'Legal Education & Career',
  'Policy & Legislative Review',
] as const;

export const NEWS_CATEGORIES = [
  'Supreme Court Updates',
  'High Court Rulings',
  'Parliament & Legislation',
  'Regulatory & SEBI/RBI',
  'International Courts & Treaties',
  'Corporate Deals & Antitrust',
  'Criminal & Constitutional News',
  'Legal Tech & AI Regulation',
  'Law Firm & Bar Updates',
  'Tribunals & Commissions',
] as const;

export interface NewsSourceLink {
  label: string;
  url: string;
}

export interface BlogPost {
  id: string;
  blogId: string;
  slug: string;
  authorUid: string;
  authorName: string;
  authorEmail: string;
  authorProfile: string;
  title: string;
  subtitle: string;
  category: string;
  intro: string;
  content: string;
  tags: string[];
  featuredImageUrl: string;
  featuredImagePath: string;
  featuredImageName: string;
  featuredImageMimeType: string;
  readingTimeMinutes: number;
  wordCount: number;
  status: BlogStatus;
  createdAt: string;
  updatedAt: string;
  publishedAt: string | null;
}

export interface LegalNewsItem {
  id: string;
  newsId: string;
  slug: string;
  authorUid: string;
  authorName: string;
  authorEmail: string;
  reporterDesignation: string;
  headline: string;
  summary: string;
  category: string;
  content: string;
  sourceName: string;
  sourceLinks: NewsSourceLink[];
  originalPublicationDate: string;
  tags: string[];
  featuredImageUrl: string;
  featuredImagePath: string;
  featuredImageName: string;
  featuredImageMimeType: string;
  wordCount: number;
  status: NewsStatus;
  createdAt: string;
  updatedAt: string;
  publishedAt: string | null;
}

export interface BlogInputPayload {
  title: string;
  subtitle: string;
  category: string;
  intro: string;
  content: string;
  authorName: string;
  authorProfile: string;
  tagsInput: string;
  featuredImageUrl?: string;
  featuredImagePath?: string;
  featuredImageName?: string;
  featuredImageMimeType?: string;
}

export interface LegalNewsInputPayload {
  headline: string;
  summary: string;
  category: string;
  content: string;
  sourceName: string;
  sourceLinks: NewsSourceLink[];
  originalPublicationDate: string;
  authorName: string;
  reporterDesignation: string;
  tagsInput: string;
  featuredImageUrl?: string;
  featuredImagePath?: string;
  featuredImageName?: string;
  featuredImageMimeType?: string;
}
