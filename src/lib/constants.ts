export const BRAND = {
  shortName: 'AEQUIVARA',
  fullName: 'Aequivara International Law Review',
  abbreviation: 'AILR',
  publisher: 'Koko Legal Publications',
  founder: 'Kunal Koko',
  founderTitle: 'Founder & Publisher',
  category: 'International Academic Legal Research Journal',
  tagline: 'Advancing Justice Through Knowledge.',
  heroSupport:
    'Inspired by the Latin ideal of equality, fairness, and justice, an international academic legal research journal promoting quality legal scholarship, critical inquiry, and open scholarly discourse.',
  issn: 'To be assigned.',
  defaultEditorialEmail: 'editor.aequivara@gmail.com',
  visibilityFeeInr: 699,
  visibilityPlatformsPerBatch: 6,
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
  displayName?: string;
  description: string;
  disclaimerNote?: string;
  comingSoon?: boolean;
  comingSoonLabel?: string;
}

export type PlatformPackageId =
  | 'academic-sharing'
  | 'research-repository'
  | 'legal-research-submission'
  | 'complete-research-visibility';

export interface PlatformAssistancePackage {
  id: PlatformPackageId;
  code: string;
  name: string;
  priceInr: number;
  description: string;
  platforms: readonly string[];
  recommended?: boolean;
  googleScholarNote?: string;
}

export const GOOGLE_SCHOLAR_ASSISTANCE = {
  title: 'Google Scholar Discoverability Assistance',
  intro: 'Google Scholar is not a direct paper-upload or paid indexing service.',
  points: [
    'Checking whether the paper and website meet Google Scholar inclusion guidelines.',
    'Preparing appropriate metadata and publication information.',
    'Guiding the author on discoverability and indexing eligibility.',
  ],
  disclaimer:
    'Google Scholar indexing is automated and controlled by Google. Aequivara never guarantees Google Scholar indexing or promises manual listing.',
} as const;

export const PLATFORM_ASSISTANCE_CATALOG: PlatformAssistanceItem[] = [
  {
    id: 1,
    name: 'SSRN',
    wordmark: 'SSRN',
    sublabel: 'Social Science Research Network',
    description:
      'Author profile completion, abstract/citation formatting, and guided SSRN repository submission assistance.',
    accentHex: '#124191',
    bgTint: '#F3F6FB',
    url: 'https://www.ssrn.com/',
  },
  {
    id: 2,
    name: 'Google Scholar',
    displayName: 'Google Scholar Discoverability Assistance',
    wordmark: 'Google Scholar',
    sublabel: 'Discoverability & Eligibility Guidance',
    description:
      'Not a direct upload or paid indexing service. Covers checking inclusion guidelines, preparing metadata and publication details, and guiding discoverability eligibility.',
    disclaimerNote:
      'Never guarantees Google Scholar indexing or promises manual listing.',
    accentHex: '#1A73E8',
    bgTint: '#F4F8FE',
    url: 'https://scholar.google.com/',
  },
  {
    id: 3,
    name: 'Zenodo',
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
    name: 'Academia.edu',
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
    id: 5,
    name: 'Scribd',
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
    id: 6,
    name: 'Figshare',
    wordmark: 'figshare',
    sublabel: 'Open Research Repository',
    description:
      'Research repository and academic research sharing — metadata structuring, citation preparation, and guided deposit assistance.',
    accentHex: '#B61D4C',
    bgTint: '#FCF3F6',
    url: 'https://figshare.com/',
  },
  {
    id: 7,
    name: 'Crossref',
    displayName: 'Crossref – Publisher-Level DOI Registration',
    wordmark: 'Crossref',
    sublabel: 'Publisher-Level DOI Registration',
    description:
      'Publisher-level DOI registration and scholarly metadata services. This service will be enabled only after Aequivara obtains Crossref membership and completes its DOI registration setup.',
    disclaimerNote:
      'Not included in any paid package. No price is assigned yet. Aequivara is not currently a Crossref member.',
    comingSoon: true,
    comingSoonLabel: 'Coming Soon',
    accentHex: '#3EB1C8',
    bgTint: '#F2FAFC',
    url: 'https://www.crossref.org/',
  },
];

export const PLATFORM_ASSISTANCE_PACKAGES: PlatformAssistancePackage[] = [
  {
    id: 'academic-sharing',
    code: 'Package 1',
    name: 'Academic Sharing Package',
    priceInr: 699,
    description:
      'Profile preparation, metadata formatting, and guided sharing assistance on Academia.edu and Scribd.',
    platforms: ['Academia.edu', 'Scribd'],
  },
  {
    id: 'research-repository',
    code: 'Package 2',
    name: 'Research Repository Package',
    priceInr: 999,
    description:
      'Structured bibliographic metadata and guided deposit assistance across open research repositories Zenodo and Figshare.',
    platforms: ['Zenodo', 'Figshare'],
  },
  {
    id: 'legal-research-submission',
    code: 'Package 3',
    name: 'Legal Research Submission Package',
    priceInr: 1299,
    description:
      'Guided submission and repository preparation tailored for legal scholarship across SSRN, Zenodo, and Figshare.',
    platforms: ['SSRN', 'Zenodo', 'Figshare'],
  },
  {
    id: 'complete-research-visibility',
    code: 'Package 4',
    name: 'Complete Research Visibility Package',
    priceInr: 1799,
    description:
      'Complete assistance across all six active platforms, including Google Scholar Discoverability Assistance.',
    platforms: [
      'SSRN',
      'Google Scholar Discoverability Assistance',
      'Zenodo',
      'Academia.edu',
      'Scribd',
      'Figshare',
    ],
    recommended: true,
    googleScholarNote:
      'Google Scholar Discoverability Assistance is guidance on guidelines, metadata, and eligibility — not direct upload or guaranteed indexing.',
  },
];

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

export const VISIBILITY_DISCLAIMER_POINTS = [
  'All displayed prices are Aequivara’s optional service and assistance fees, not official or mandatory third-party platform fees. There are no hidden fees.',
  'Repository submission does not mean peer-reviewed journal publication.',
  'External platforms may apply their own eligibility, screening, moderation, and copyright rules.',
  'Publication, acceptance, indexing, and visibility are not guaranteed.',
  'Authors must provide accurate details and grant permission before their papers are submitted on their behalf.',
  'Google Scholar assistance is guidance on guidelines, metadata, and discoverability eligibility — never guaranteed indexing or manual listing.',
  'Crossref – Publisher-Level DOI Registration is listed strictly as Coming Soon and is not included in any paid package; Aequivara is not currently a Crossref member.',
] as const;

export const VISIBILITY_DISCLAIMER =
  "All displayed prices represent Aequivara's service and assistance fees, not official or mandatory third-party platform fees. Repository submission does not mean peer-reviewed journal publication. External platforms may apply their own eligibility, screening, moderation, and copyright rules, and publication, acceptance, indexing, and visibility are not guaranteed. Authors must provide accurate details and grant permission before their papers are submitted on their behalf. Google Scholar assistance is guidance, not guaranteed indexing. Crossref – Publisher-Level DOI Registration is Coming Soon and is not included in any paid package; Aequivara is not currently a Crossref member.";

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
