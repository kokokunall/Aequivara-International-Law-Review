export const BRAND = {
  shortName: 'AEQUIVARA',
  fullName: 'Aequivara International Law Review',
  abbreviation: 'AILR',
  publisher: 'Koko Legal Publications',
  founder: 'Kunal Koko',
  founderTitle: 'Founder & Publisher',
  category: 'Independent Academic Legal Research Journal',
  tagline: 'Advancing Justice Through Knowledge.',
  heroSupport:
    'Inspired by the Latin ideal of equality, fairness, and justice, an independent international academic journal promoting rigorous legal scholarship, critical inquiry, and open legal discourse.',
  issn: 'To be assigned.',
  defaultEditorialEmail: 'editor.aequivara@gmail.com',
  visibilityFeeInr: 399,
  visibilityPlatformsPerBatch: 7,
  upiId: 'kunalgameing20050830@oksbi',
  upiPayeeName: 'Kunal Koko',
  upiQrImage: '/assets/aistudio/WhatsApp_Image_2026-12-14_at_00.08.43_a56f5925.jpeg',
  linkedinUrl: 'https://www.linkedin.com/company/aequivara-international-law-review',
  instagramUrl: 'https://www.instagram.com/aequivara.lawreview',
} as const;

export type PublicationTier = 'free_website' | 'paid_visibility';

export const PUBLICATION_TIER_LABELS: Record<PublicationTier, string> = {
  free_website: 'Free Website Publication (₹0)',
  paid_visibility: 'Website Publication (Free) + External Platform Visibility (₹399 per 7 platforms)',
};

export interface AcademicPlatformItem {
  id: number;
  name: string;
  wordmark: string;
  sublabel: string;
  accentHex: string;
  bgTint: string;
  url: string;
  serifWordmark?: boolean;
}

export const ACADEMIC_PLATFORMS_21: AcademicPlatformItem[] = [
  { id: 1, name: 'Academia.edu', wordmark: 'ACADEMIA', sublabel: 'Scholarly Network', accentHex: '#222222', bgTint: '#F8F8F8', url: 'https://www.academia.edu/', serifWordmark: true },
  { id: 2, name: 'Google Scholar', wordmark: 'Google Scholar', sublabel: 'Automated Scholarly Discovery', accentHex: '#1A73E8', bgTint: '#F4F8FE', url: 'https://scholar.google.com/' },
  { id: 3, name: 'Web of Science ResearcherID', wordmark: 'ResearcherID', sublabel: 'Web of Science Profile', accentHex: '#5E33BF', bgTint: '#F8F5FE', url: 'https://www.webofscience.com/' },
  { id: 4, name: 'ResearchGate', wordmark: 'ResearchGate', sublabel: 'Scientific Research Network', accentHex: '#00CCBB', bgTint: '#F2FCFB', url: 'https://www.researchgate.net/' },
  { id: 5, name: 'Issuu', wordmark: 'issuu', sublabel: 'Digital Publishing Platform', accentHex: '#F36D5D', bgTint: '#FEF6F5', url: 'https://issuu.com/' },
  { id: 6, name: 'Scribd', wordmark: 'SCRIBD', sublabel: 'Digital Document Library', accentHex: '#1E7B85', bgTint: '#F2FAFA', url: 'https://www.scribd.com/', serifWordmark: true },
  { id: 7, name: 'Zenodo', wordmark: 'zenodo', sublabel: 'CERN Open Repository', accentHex: '#024788', bgTint: '#F2F7FC', url: 'https://zenodo.org/' },
  { id: 8, name: 'Mendeley', wordmark: 'MENDELEY', sublabel: 'Reference Manager · Elsevier', accentHex: '#9D1620', bgTint: '#FDF5F5', url: 'https://www.mendeley.com/' },
  { id: 9, name: 'Semantic Scholar', wordmark: 'Semantic Scholar', sublabel: 'AI-Assisted Research Discovery', accentHex: '#1857B6', bgTint: '#F3F7FD', url: 'https://www.semanticscholar.org/' },
];

export const LEGAL_CATEGORIES = [
  'Constitutional Law',
  'Criminal Law',
  'Corporate Law',
  'Contract Law',
  'International Law',
  'Human Rights Law',
  'Intellectual Property Rights',
  'Environmental Law',
  'Cyber Law',
  'Administrative Law',
  'Family Law',
  'Jurisprudence',
  'Arbitration',
  'Comparative Law',
  'Civil and Criminal Procedure',
] as const;

export type LegalCategory = (typeof LEGAL_CATEGORIES)[number];

export type UserRole =
  | 'founder'
  | 'managing_editor'
  | 'editor'
  | 'reviewer'
  | 'author';

export type EditorialPermission =
  | 'research_paper_editor'
  | 'legal_article_editor'
  | 'blog_editor'
  | 'reviewer'
  | 'managing_editor';

export const EDITORIAL_PERMISSION_LABELS: Record<EditorialPermission, string> = {
  research_paper_editor: 'Research Paper Editor',
  legal_article_editor: 'Legal Article Editor',
  blog_editor: 'Blog Editor',
  reviewer: 'Peer Reviewer',
  managing_editor: 'Managing Editor',
};

export type ContentType = 'research_paper' | 'legal_article' | 'legal_blog';

export const CONTENT_TYPE_LABELS: Record<ContentType, string> = {
  research_paper: 'Research Paper',
  legal_article: 'Legal Article',
  legal_blog: 'Legal Blog',
};

export type SubmissionStatus =
  | 'draft'
  | 'pending_review'
  | 'submitted'
  | 'initial_screening'
  | 'under_review'
  | 'revision_required'
  | 'editor_recommended'
  | 'approved_scheduled'
  | 'published'
  | 'rejected';

export const SUBMISSION_STATUS_LABELS: Record<SubmissionStatus, string> = {
  draft: 'Draft',
  pending_review: 'Pending Review',
  submitted: 'Pending Review',
  initial_screening: 'Initial Screening',
  under_review: 'Under Review',
  revision_required: 'Revision Required',
  editor_recommended: 'Forwarded to Founder',
  approved_scheduled: 'Approved & Scheduled',
  published: 'Published',
  rejected: 'Rejected',
};

export const VISIBILITY_DISCLAIMER =
  "The ₹399 fee (charged per batch of 7 academic platforms) is collected by Koko Legal Publications for optional research visibility assistance and administrative support. It is not a fee charged by SSRN, Elsevier, Academia.edu or Google Scholar. All third-party submissions and indexing decisions remain subject to the respective platforms' independent policies, eligibility criteria and approval processes. No acceptance, publication, indexing or visibility outcome is guaranteed.";

export const DEFAULT_NOTIFICATION_PREFS = {
  new_registration: false,
  successful_login: false,
  manuscript_submission: true,
  revision_resubmitted: false,
  editor_application: true,
  editor_activity: false,
  publication_decision: false,
  visibility_order: false,
  admin_activity: false,
};

export type NotificationPrefs = typeof DEFAULT_NOTIFICATION_PREFS;
