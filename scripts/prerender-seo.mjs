/**
 * Build-time static SEO prerenderer for Aequivara International Law Review (AILR).
 *
 * Reads the compiled dist/index.html (preserving all Vite hashed bundles, polyfills,
 * favicons, and styles) and generates route-specific HTML files under dist/<route>/index.html
 * for every public static route in PUBLIC_STATIC_ROUTES, plus semantic initial HTML inside
 * dist/index.html for the homepage.
 *
 * Every generated page receives:
 * - Unique <title> and <meta name="description"> matching the React route metadata
 * - Self-referencing <link rel="canonical">
 * - Matching Open Graph & Twitter Card tags
 * - <meta name="robots" content="index, follow" />
 * - Accurate Schema.org @graph JSON-LD (Organization, WebSite, Page type, BreadcrumbList)
 * - Clean semantic HTML inside <div id="root"> with real <h1>, summary copy, and crawlable <a href> links
 *
 * Zero external dependencies. React 19 createRoot().render() seamlessly replaces #root on mount.
 */

import fs from 'node:fs';
import path from 'node:path';
import { CANONICAL_SITE_URL, FOUNDING_EDITORIAL_ENTRY } from '../api/_sitemapCore.js';
import { DEFAULT_OG_IMAGE, SITE_NAME, escapeHtml } from '../api/_articleMetaCore.js';

const DIST_DIR = path.resolve(process.cwd(), 'dist');
const INDEX_PATH = path.join(DIST_DIR, 'index.html');
const FULL_BRAND = `${SITE_NAME} (AILR)`;
const PUBLISHER = 'Koko Legal Publications';

const NAV_LINKS = [
  ['/', 'Home'],
  ['/current-issue', 'Current Issue'],
  ['/research', 'Research Papers'],
  ['/archive', 'Research Archive'],
  ['/articles', 'Daily Legal News & Blogs'],
  ['/daily-blogs', 'Daily Blogs'],
  ['/legal-news', 'Legal News'],
  ['/previous-issues', 'Previous Issues'],
  ['/about', 'About Us'],
  ['/aims-and-scope', 'Aims & Scope'],
  ['/editorial-board', 'Editorial Board'],
  ['/author-guidelines', 'Author Guidelines'],
  ['/apply-editor', 'Join Editorial Board'],
  ['/visibility-assistance', 'Platform Assistance'],
  ['/publication-charges', 'Publication Charges'],
  ['/founder', 'Founder & Publisher'],
  ['/contact', 'Contact Us'],
  ['/peer-review-policy', 'Peer Review Policy'],
  ['/publication-ethics', 'Publication Ethics'],
  ['/plagiarism-policy', 'Plagiarism Policy'],
  ['/copyright-policy', 'Copyright Policy'],
  ['/retraction-policy', 'Retraction Policy'],
  ['/privacy-policy', 'Privacy Policy'],
  ['/terms', 'Terms & Conditions'],
  ['/internships', 'Internships'],
];

const STATIC_PAGE_META = [
  {
    path: '/',
    title: `${SITE_NAME} (AILR) — Advancing Justice Through Knowledge.`,
    heading: `${SITE_NAME} (AILR)`,
    description: `${SITE_NAME} (AILR) is an international academic legal research journal published by ${PUBLISHER}. Inspired by the Latin concept of equality, fairness, and justice.`,
    schemaType: 'WebPage',
    bodyParagraphs: [
      `Inspired by the Latin ideal of equality, fairness, and justice, ${FULL_BRAND} is an international academic legal research journal published by ${PUBLISHER} and founded by Kunal Koko.`,
      'Submissions undergo double-blind peer review across 15 core legal research domains. Free website publication (₹0) is available for manuscripts selected through the journal’s editorial evaluation and review process.',
    ],
    featuredLink: {
      href: FOUNDING_EDITORIAL_ENTRY.path,
      label:
        'Founding Editorial Note: Advancing Justice Through Knowledge at Aequivara International Law Review',
    },
  },
  {
    path: '/current-issue',
    title: `Current Issue — ${FULL_BRAND}`,
    heading: 'Current Issue — Volume 1, Issue 1',
    description: `Read the current issue of ${FULL_BRAND}, published by ${PUBLISHER}.`,
    schemaType: 'CollectionPage',
    bodyParagraphs: [
      `Explore the current published edition of ${FULL_BRAND}, featuring peer-reviewed legal research papers, editorial notes, and scholarly articles selected through double-blind peer review.`,
    ],
    featuredLink: {
      href: FOUNDING_EDITORIAL_ENTRY.path,
      label:
        'Founding Editorial Note: Advancing Justice Through Knowledge at Aequivara International Law Review',
    },
  },
  {
    path: '/research',
    title: `Research & Manuscripts — ${FULL_BRAND}`,
    heading: 'Research & Manuscripts',
    description: `Browse peer-reviewed legal research papers and scholarly manuscripts published in ${FULL_BRAND}.`,
    schemaType: 'CollectionPage',
    bodyParagraphs: [
      `Browse full-length doctrinal research papers and peer-reviewed legal articles published in ${FULL_BRAND} after editorial screening and formal publication approval.`,
    ],
    featuredLink: {
      href: FOUNDING_EDITORIAL_ENTRY.path,
      label:
        'Founding Editorial Note: Advancing Justice Through Knowledge at Aequivara International Law Review',
    },
  },
  {
    path: '/archive',
    title: `Research Archive — ${FULL_BRAND}`,
    heading: 'Research Archive',
    description: `Search published legal research papers, daily legal news, articles, and blogs in ${FULL_BRAND} across 15 legal research categories.`,
    schemaType: 'CollectionPage',
    bodyParagraphs: [
      `Search published legal research papers, scholarly articles, editorial notes, and volumes archived by ${FULL_BRAND} across fifteen core legal research domains.`,
    ],
    featuredLink: {
      href: FOUNDING_EDITORIAL_ENTRY.path,
      label:
        'Founding Editorial Note: Advancing Justice Through Knowledge at Aequivara International Law Review',
    },
  },
  {
    path: '/articles',
    title: `Daily Legal News & Blogs — ${FULL_BRAND}`,
    heading: 'Daily Legal News & Blogs',
    description: `Search published legal research papers, daily legal news, articles, and blogs in ${FULL_BRAND} across 15 legal research categories.`,
    schemaType: 'CollectionPage',
    bodyParagraphs: [
      `Read legal articles, analytical legal commentary, daily blogs, and editorial dispatches published in ${FULL_BRAND}.`,
    ],
  },
  {
    path: '/daily-blogs',
    title: `Daily Blogs & Legal Commentary — ${FULL_BRAND}`,
    heading: 'Daily Blogs & Legal Commentary',
    description: `Read daily legal commentary, policy essays, and analytical blogs published on ${SITE_NAME}.`,
    schemaType: 'CollectionPage',
    bodyParagraphs: [
      `Explore daily legal commentary, statutory analysis, and scholarly policy essays published by contributors on ${FULL_BRAND}.`,
    ],
  },
  {
    path: '/legal-news',
    title: `Legal News Portal — ${FULL_BRAND}`,
    heading: 'Legal News Portal',
    description: `Daily court updates, legislative briefings, and verified legal news reports from ${SITE_NAME}.`,
    schemaType: 'CollectionPage',
    bodyParagraphs: [
      `Follow court rulings, legislative developments, regulatory updates, and verified legal news reports published by ${FULL_BRAND}.`,
    ],
  },
  {
    path: '/previous-issues',
    title: `Previous Issues & Volumes — ${FULL_BRAND}`,
    heading: 'Journal Volumes & Previous Issues',
    description: `Browse volumes and back issues of ${FULL_BRAND} published by ${PUBLISHER}.`,
    schemaType: 'CollectionPage',
    bodyParagraphs: [
      `Browse volumes and archived issues of ${FULL_BRAND}, each carrying permanent article links and scholarly citation records.`,
    ],
  },
  {
    path: '/about',
    title: `About ${SITE_NAME} — ${FULL_BRAND}`,
    heading: `About ${SITE_NAME}`,
    description: `Learn about ${FULL_BRAND}, published by ${PUBLISHER} and founded by Kunal Koko.`,
    schemaType: 'AboutPage',
    bodyParagraphs: [
      `${FULL_BRAND} is an international academic legal research journal published by ${PUBLISHER} and founded by Kunal Koko. Its name draws from the Latin concept of equality, fairness, and justice.`,
      'The journal provides a peer-reviewed scholarly platform for legal researchers, practitioners, academics, and law students across domestic, comparative, and international legal disciplines.',
    ],
  },
  {
    path: '/aims-and-scope',
    title: `Aims & Scope — ${FULL_BRAND}`,
    heading: 'Aims & Scope',
    description: `Discover the scholarly scope and 15 legal research categories published by ${FULL_BRAND}.`,
    schemaType: 'WebPage',
    bodyParagraphs: [
      `${FULL_BRAND} welcomes original research papers, legal articles, legislative commentaries, and analytical legal blogs across fifteen foundational and emerging areas of law.`,
    ],
  },
  {
    path: '/editorial-board',
    title: `Editorial Board — ${FULL_BRAND}`,
    heading: 'Editorial Board',
    description: `Editorial leadership, governance, and open editorial board applications for ${FULL_BRAND}.`,
    schemaType: 'WebPage',
    bodyParagraphs: [
      `Meet the editorial leadership and peer-review governance panel of ${FULL_BRAND}, and learn about open applications for qualified legal scholars and practitioners.`,
    ],
  },
  {
    path: '/author-guidelines',
    title: `Author Guidelines — How to Write Research Papers & Legal Blogs — ${FULL_BRAND}`,
    heading: 'Author Guidelines',
    description: `Complete writing instructions, formatting rules, citation standards, and submission workflow for Research Papers and Legal Blogs at ${FULL_BRAND}.`,
    schemaType: 'WebPage',
    bodyParagraphs: [
      `Review manuscript structure, originality warranties, OSCOLA and Bluebook citation standards, footnote formatting, and submission instructions for ${FULL_BRAND}.`,
    ],
  },
  {
    path: '/apply-editor',
    title: `Apply for Editorial Board — ${FULL_BRAND}`,
    heading: 'Apply for Editorial Board',
    description: `Apply to join the Editorial Board or Peer Review Panel of ${FULL_BRAND} using the structured CV builder.`,
    schemaType: 'WebPage',
    bodyParagraphs: [
      `Submit an application to join the Editorial Board or Academic Peer Review Panel of ${FULL_BRAND} with your qualifications, legal specialization, and academic CV.`,
    ],
  },
  {
    path: '/visibility-assistance',
    title: `Platform Assistance & Research Visibility — ${SITE_NAME}`,
    heading: 'Platform Assistance & Research Visibility',
    description:
      'Optional individual platform services (₹249–₹599) and combined visibility packages (₹499–₹1,699) covering SSRN, Academia.edu, Scribd, Zenodo, Figshare, and Google Scholar Discoverability Guidance, plus Crossref DOI Registration Assistance (Coming Soon, publisher-level service).',
    schemaType: 'WebPage',
    bodyParagraphs: [
      `Optional author support services covering SSRN, Academia.edu, Scribd, Zenodo, Figshare, and Google Scholar Discoverability Guidance, alongside Crossref DOI Registration Assistance (Coming Soon — publisher-level service). Strictly separate from editorial peer review.`,
    ],
  },
  {
    path: '/publication-charges',
    title: `Publication Charges: Free Website & Optional Paid Platforms — ${FULL_BRAND}`,
    heading: 'Publication Charges & Fee Transparency',
    description: `Publication Charges: Free Website & Optional Paid Platforms of ${FULL_BRAND}, published by ${PUBLISHER}.`,
    schemaType: 'WebPage',
    bodyParagraphs: [
      `Free website publication (₹0) for manuscripts selected through the journal’s editorial evaluation and review process. Optional external platform assistance services are strictly separate from editorial acceptance decisions.`,
    ],
  },
  {
    path: '/founder',
    title: `Kunal Koko — Founder & Publisher — ${FULL_BRAND}`,
    heading: 'Kunal Koko — Founder & Publisher',
    description: `Official profile of Kunal Koko, Founder & Publisher of ${PUBLISHER} and ${FULL_BRAND}.`,
    schemaType: 'ProfilePage',
    bodyParagraphs: [
      `Kunal Koko is an Indian author, writer, and legal researcher, and the Founder & Publisher of ${FULL_BRAND}, published under ${PUBLISHER}.`,
    ],
  },
  {
    path: '/contact',
    title: `Contact Us — ${FULL_BRAND}`,
    heading: 'Contact Us',
    description: `Contact the Editorial Office of ${FULL_BRAND} and ${PUBLISHER}.`,
    schemaType: 'ContactPage',
    bodyParagraphs: [
      `Reach the Editorial Office of ${FULL_BRAND} (${PUBLISHER}) for manuscript inquiries, editorial board questions, corrections, or institutional correspondence at editor.aequivara@gmail.com.`,
    ],
  },
  {
    path: '/internships',
    title: `Legal Research & Editorial Internships — Coming Soon — ${FULL_BRAND}`,
    heading: 'Legal Research & Editorial Internships',
    description: `Upcoming academic legal research, editorial, and daily legal news internships at ${FULL_BRAND} and ${PUBLISHER}.`,
    schemaType: 'WebPage',
    bodyParagraphs: [
      `Information on upcoming academic legal research, editorial, and daily legal news internship tracks at ${FULL_BRAND} and ${PUBLISHER}.`,
    ],
  },
  {
    path: '/peer-review-policy',
    title: `Double-Blind Peer Review Policy — ${FULL_BRAND}`,
    heading: 'Double-Blind Peer Review Policy',
    description: `Double-Blind Peer Review Policy of ${FULL_BRAND}, published by ${PUBLISHER}.`,
    schemaType: 'WebPage',
    bodyParagraphs: [
      `Learn how ${FULL_BRAND} conducts initial editorial screening, double-blind peer review, revision requests, and final publication approval.`,
    ],
  },
  {
    path: '/publication-ethics',
    title: `Publication Ethics & Malpractice Statement — ${FULL_BRAND}`,
    heading: 'Publication Ethics & Malpractice Statement',
    description: `Publication Ethics & Malpractice Statement of ${FULL_BRAND}, published by ${PUBLISHER}.`,
    schemaType: 'WebPage',
    bodyParagraphs: [
      `Editorial integrity, author originality duties, confidentiality, and conflict-of-interest standards upheld by ${FULL_BRAND}.`,
    ],
  },
  {
    path: '/plagiarism-policy',
    title: `Plagiarism Policy — ${FULL_BRAND}`,
    heading: 'Plagiarism Policy',
    description: `Plagiarism Policy of ${FULL_BRAND}, published by ${PUBLISHER}.`,
    schemaType: 'WebPage',
    bodyParagraphs: [
      `${FULL_BRAND} enforces strict zero tolerance against plagiarism, self-plagiarism, fabricated citations, and unattributed paraphrasing.`,
    ],
  },
  {
    path: '/copyright-policy',
    title: `Copyright Policy — ${FULL_BRAND}`,
    heading: 'Copyright Policy',
    description: `Copyright Policy of ${FULL_BRAND}, published by ${PUBLISHER}.`,
    schemaType: 'WebPage',
    bodyParagraphs: [
      `Author moral rights, non-exclusive publishing rights, attribution commitments, and third-party permission guidelines at ${FULL_BRAND}.`,
    ],
  },
  {
    path: '/retraction-policy',
    title: `Retraction & Correction Policy — ${FULL_BRAND}`,
    heading: 'Retraction & Correction Policy',
    description: `Retraction & Correction Policy of ${FULL_BRAND}, published by ${PUBLISHER}.`,
    schemaType: 'WebPage',
    bodyParagraphs: [
      `Procedures for reporting, evaluating, correcting, or retracting published scholarly works to preserve the integrity of the academic record.`,
    ],
  },
  {
    path: '/privacy-policy',
    title: `Privacy Policy — ${FULL_BRAND}`,
    heading: 'Privacy Policy',
    description: `Privacy Policy of ${FULL_BRAND}, published by ${PUBLISHER}.`,
    schemaType: 'WebPage',
    bodyParagraphs: [
      `How ${FULL_BRAND} handles author accounts, submitted manuscripts, editorial applications, confidentiality, and data correction or deletion requests.`,
    ],
  },
  {
    path: '/terms',
    title: `Terms & Conditions — ${FULL_BRAND}`,
    heading: 'Terms & Conditions',
    description: `Terms & Conditions of ${FULL_BRAND}, published by ${PUBLISHER}.`,
    schemaType: 'WebPage',
    bodyParagraphs: [
      `Terms governing use of the ${FULL_BRAND} publishing platform, editorial discretion, and third-party repository references.`,
    ],
  },
];

function safeJsonLd(data) {
  return JSON.stringify(data).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026');
}

function buildPageJsonLd(page, canonicalUrl) {
  const orgNode = {
    '@type': 'Organization',
    '@id': `${CANONICAL_SITE_URL}/#organization`,
    name: SITE_NAME,
    alternateName: 'AILR',
    url: `${CANONICAL_SITE_URL}/`,
    logo: DEFAULT_OG_IMAGE,
    email: 'editor.aequivara@gmail.com',
    founder: {
      '@type': 'Person',
      name: 'Kunal Koko',
    },
    parentOrganization: {
      '@type': 'Organization',
      name: PUBLISHER,
    },
    sameAs: [
      'https://www.linkedin.com/company/aequivara-international-law-review',
      'https://www.instagram.com/aequivara.lawreview',
    ],
  };

  const websiteNode = {
    '@type': 'WebSite',
    '@id': `${CANONICAL_SITE_URL}/#website`,
    name: SITE_NAME,
    alternateName: 'AILR',
    url: `${CANONICAL_SITE_URL}/`,
    publisher: { '@id': `${CANONICAL_SITE_URL}/#organization` },
    inLanguage: 'en',
  };

  const periodicalNode = {
    '@type': 'Periodical',
    '@id': `${CANONICAL_SITE_URL}/#periodical`,
    name: SITE_NAME,
    alternateName: 'AILR',
    url: `${CANONICAL_SITE_URL}/`,
    description:
      'Inspired by the Latin concept of equality, fairness, and justice, an international academic legal research journal advancing justice through knowledge.',
    publisher: {
      '@type': 'Organization',
      name: PUBLISHER,
      founder: {
        '@type': 'Person',
        name: 'Kunal Koko',
      },
    },
    inLanguage: 'en',
  };

  if (page.path === '/') {
    return {
      '@context': 'https://schema.org',
      '@graph': [orgNode, websiteNode, periodicalNode],
    };
  }

  const pageNode = {
    '@type': page.schemaType || 'WebPage',
    '@id': `${canonicalUrl}#webpage`,
    url: canonicalUrl,
    name: page.title,
    description: page.description,
    isPartOf: { '@id': `${CANONICAL_SITE_URL}/#website` },
    about: { '@id': `${CANONICAL_SITE_URL}/#organization` },
    inLanguage: 'en',
  };

  const breadcrumbNode = {
    '@type': 'BreadcrumbList',
    '@id': `${canonicalUrl}#breadcrumb`,
    itemListElement: [
      {
        '@type': 'ListItem',
        position: 1,
        name: 'Home',
        item: `${CANONICAL_SITE_URL}/`,
      },
      {
        '@type': 'ListItem',
        position: 2,
        name: page.heading,
        item: canonicalUrl,
      },
    ],
  };

  return {
    '@context': 'https://schema.org',
    '@graph': [orgNode, websiteNode, pageNode, breadcrumbNode],
  };
}

function buildStaticRootHtml(page) {
  const breadcrumb =
    page.path === '/'
      ? ''
      : `<nav aria-label="Breadcrumb" style="font-size:13px;margin-bottom:16px;"><a href="/">Home</a> &rsaquo; <span>${escapeHtml(page.heading)}</span></nav>`;

  const paragraphs = (page.bodyParagraphs || [])
    .map((p) => `<p>${escapeHtml(p)}</p>`)
    .join('');

  const featured = page.featuredLink
    ? `<section aria-label="Featured Publication"><h2>Featured Publication</h2><p><a href="${escapeHtml(page.featuredLink.href)}">${escapeHtml(page.featuredLink.label)}</a></p></section>`
    : '';

  const links = NAV_LINKS.map(([href, label]) => `<a href="${escapeHtml(href)}">${escapeHtml(label)}</a>`).join(' · ');

  return `<main style="max-width:860px;margin:0 auto;padding:40px 24px;font-family:Georgia,serif;color:#161B24;line-height:1.7;">${breadcrumb}<header><h1>${escapeHtml(page.heading)}</h1></header>${paragraphs}${featured}<footer style="margin-top:32px;padding-top:16px;border-top:1px solid #E4DDD0;font-size:13px;"><nav aria-label="Site Directory">${links}</nav></footer></main>`;
}

function renderStaticRouteHtml(baseHtml, page) {
  const canonicalUrl =
    page.path === '/' ? `${CANONICAL_SITE_URL}/` : `${CANONICAL_SITE_URL}${page.path}`;

  let html = baseHtml
    .replace(/<title>[\s\S]*?<\/title>\s*/gi, '')
    .replace(/<meta\s+name="description"[\s\S]*?\/>\s*/gi, '')
    .replace(/<meta\s+name="robots"[\s\S]*?\/>\s*/gi, '')
    .replace(/<link\s+rel="canonical"[\s\S]*?\/>\s*/gi, '')
    .replace(/<meta\s+property="og:[^"]+"[\s\S]*?\/>\s*/gi, '')
    .replace(/<meta\s+name="twitter:[^"]+"[\s\S]*?\/>\s*/gi, '')
    .replace(/<script\s+type="application\/ld\+json">[\s\S]*?<\/script>\s*/gi, '');

  const tags = [
    `<title>${escapeHtml(page.title)}</title>`,
    `<meta name="description" content="${escapeHtml(page.description)}" />`,
    `<meta name="robots" content="index, follow" />`,
    `<link rel="canonical" href="${escapeHtml(canonicalUrl)}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="${escapeHtml(SITE_NAME)}" />`,
    `<meta property="og:url" content="${escapeHtml(canonicalUrl)}" />`,
    `<meta property="og:image" content="${escapeHtml(DEFAULT_OG_IMAGE)}" />`,
    `<meta property="og:title" content="${escapeHtml(page.title)}" />`,
    `<meta property="og:description" content="${escapeHtml(page.description)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${escapeHtml(page.title)}" />`,
    `<meta name="twitter:description" content="${escapeHtml(page.description)}" />`,
    `<meta name="twitter:image" content="${escapeHtml(DEFAULT_OG_IMAGE)}" />`,
    `<script type="application/ld+json">${safeJsonLd(buildPageJsonLd(page, canonicalUrl))}</script>`,
  ];

  const injectedHead = `    ${tags.join('\n    ')}\n`;
  html = html.replace(/<\/head>/i, `${injectedHead}  </head>`);
  const rootHtml = buildStaticRootHtml(page);
  html = html.replace(/<div\s+id="root">[\s\S]*?<\/div>/i, () => `<div id="root">${rootHtml}</div>`);
  return html;
}

if (!fs.existsSync(INDEX_PATH)) {
  console.error('[prerender-seo] dist/index.html not found. Run vite build first.');
  process.exit(1);
}

const baseHtml = fs.readFileSync(INDEX_PATH, 'utf8');
let generatedCount = 0;

for (const page of STATIC_PAGE_META) {
  const rendered = renderStaticRouteHtml(baseHtml, page);
  if (page.path === '/') {
    fs.writeFileSync(INDEX_PATH, rendered, 'utf8');
  } else {
    const outDir = path.join(DIST_DIR, page.path.replace(/^\/+/, ''));
    fs.mkdirSync(outDir, { recursive: true });
    fs.writeFileSync(path.join(outDir, 'index.html'), rendered, 'utf8');
  }
  generatedCount += 1;
}

console.log(`[prerender-seo] Generated ${generatedCount} SEO-prerendered HTML routes in dist/.`);
