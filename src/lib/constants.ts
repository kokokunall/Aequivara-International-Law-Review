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
  paid_visibility: 'Website Publication (Free) + Optional Platform Assistance (Custom Selection)',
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

export interface PlatformAssistanceItem extends AcademicPlatformItem {
  priceInr: number;
  description: string;
  disclaimerNote?: string;
}

export const PLATFORM_ASSISTANCE_CATALOG: PlatformAssistanceItem[] = [
  {
    id: 1,
    name: 'Academia.edu',
    priceInr: 399,
    wordmark: 'ACADEMIA',
    sublabel: 'Scholarly Network',
    description:
      'Profile setup, metadata formatting (title, abstract, keywords), and guided paper upload assistance.',
    accentHex: '#222222',
    bgTint: '#F7F7F5',
    url: 'https://www.academia.edu/',
    serifWordmark: true,
  },
  {
    id: 2,
    name: 'SSRN',
    priceInr: 599,
    wordmark: 'SSRN',
    sublabel: 'Social Science Research Network',
    description:
      'Author profile completion, abstract/citation formatting, and guided SSRN repository submission assistance.',
    accentHex: '#124191',
    bgTint: '#F3F6FB',
    url: 'https://www.ssrn.com/',
  },
  {
    id: 3,
    name: 'Zenodo',
    priceInr: 399,
    wordmark: 'zenodo',
    sublabel: 'Open Research Repository',
    description:
      'Open-access repository deposit guidance, structured bibliographic metadata, and citation record setup.',
    accentHex: '#024788',
    bgTint: '#F2F7FC',
    url: 'https://zenodo.org/',
  },
  {
    id: 4,
    name: 'ResearchGate',
    priceInr: 399,
    wordmark: 'ResearchGate',
    sublabel: 'Scientific Research Network',
    description:
      'Researcher profile organization, publication listing assistance, and accurate metadata preparation.',
    accentHex: '#00897B',
    bgTint: '#F1FAF8',
    url: 'https://www.researchgate.net/',
  },
  {
    id: 5,
    name: 'Google Scholar',
    priceInr: 499,
    wordmark: 'Google Scholar',
    sublabel: 'Scholarly Discovery Readiness',
    description:
      'Google Scholar-compatible metadata, author profile setup guidance, and indexing-readiness review.',
    disclaimerNote: 'Indexing is automated by Google and cannot be guaranteed.',
    accentHex: '#1A73E8',
    bgTint: '#F4F8FE',
    url: 'https://scholar.google.com/',
  },
  {
    id: 6,
    name: 'Semantic Scholar',
    priceInr: 399,
    wordmark: 'Semantic Scholar',
    sublabel: 'Research Discovery Platform',
    description:
      'Structured discovery metadata preparation and author profile alignment assistance.',
    accentHex: '#1857B6',
    bgTint: '#F3F7FD',
    url: 'https://www.semanticscholar.org/',
  },
  {
    id: 7,
    name: 'Web of Science Researcher Profile',
    priceInr: 599,
    wordmark: 'Researcher Profile',
    sublabel: 'Web of Science',
    description:
      'Researcher profile creation guidance, identifier alignment, and publication record organization.',
    accentHex: '#5E33BF',
    bgTint: '#F7F4FE',
    url: 'https://www.webofscience.com/',
  },
  {
    id: 8,
    name: 'Mendeley',
    priceInr: 299,
    wordmark: 'MENDELEY',
    sublabel: 'Reference Manager',
    description:
      'Reference metadata structuring, bibliographic formatting, and researcher profile listing support.',
    accentHex: '#9D1620',
    bgTint: '#FCF4F5',
    url: 'https://www.mendeley.com/',
  },
  {
    id: 9,
    name: 'Scribd',
    priceInr: 299,
    wordmark: 'SCRIBD',
    sublabel: 'Digital Document Library',
    description:
      'Document formatting, searchable metadata tagging, and guided upload assistance.',
    accentHex: '#1E7B85',
    bgTint: '#F2F9FA',
    url: 'https://www.scribd.com/',
    serifWordmark: true,
  },
  {
    id: 10,
    name: 'Elsevier Journal Submission Assistance',
    priceInr: 999,
    wordmark: 'Elsevier Journals',
    sublabel: 'Submission Assistance Only',
    description:
      'Journal selection and manuscript submission assistance — formatting guidance and portal walkthrough, not guaranteed publication.',
    disclaimerNote: 'Selection & submission assistance only; journal acceptance is never guaranteed.',
    accentHex: '#C85A17',
    bgTint: '#FDF6F1',
    url: 'https://www.elsevier.com/',
  },
];

export const RECOMMENDED_PLATFORM_COMBO = {
  id: 'scholar-ssrn',
  label: 'Google Scholar + SSRN',
  platforms: ['Google Scholar', 'SSRN'] as const,
  description:
    'Combine Scholar-ready metadata and profile guidance with guided SSRN submission assistance. Priced at the exact sum of both individual services (₹499 + ₹599).',
} as const;

export const ACADEMIC_PLATFORMS_21: AcademicPlatformItem[] = PLATFORM_ASSISTANCE_CATALOG;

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

export const EDITORIAL_BOARD_POSITIONS = [
  'Editor-in-Chief',
  'Managing Editor',
  'Associate Editor',
  'Assistant Editor',
  'Editorial Board Member',
  'Legal Research Editor',
  'Academic Reviewer',
] as const;

export type EditorialBoardPosition = (typeof EDITORIAL_BOARD_POSITIONS)[number];

export const EDITORIAL_BOARD_POSITION_HEADINGS: Record<EditorialBoardPosition, string> = {
  'Editor-in-Chief': 'Editor-in-Chief',
  'Managing Editor': 'Managing Editor',
  'Associate Editor': 'Associate Editors',
  'Assistant Editor': 'Assistant Editors',
  'Editorial Board Member': 'Editorial Board Members',
  'Legal Research Editor': 'Legal Research Editors',
  'Academic Reviewer': 'Academic Reviewers',
};

export const EDITORIAL_POSITION_DEFAULT_ROLE: Record<
  EditorialBoardPosition,
  'managing_editor' | 'editor' | 'reviewer'
> = {
  'Editor-in-Chief': 'managing_editor',
  'Managing Editor': 'managing_editor',
  'Associate Editor': 'editor',
  'Assistant Editor': 'editor',
  'Editorial Board Member': 'editor',
  'Legal Research Editor': 'editor',
  'Academic Reviewer': 'reviewer',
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
  "All displayed prices represent Aequivara's service and assistance charges, not official third-party platform fees. Platform acceptance, publication, indexing, listing and visibility are subject to the respective platform's policies and independent decisions. Google Scholar indexing and journal publication cannot be guaranteed.";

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
