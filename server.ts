import crypto from 'crypto';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'fs';
import multer from 'multer';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import {
  CANONICAL_SITE_URL,
  FOUNDING_EDITORIAL_ENTRY,
  PUBLIC_STATIC_ROUTES,
  buildRobotsTxt,
  buildSitemapXml,
  fetchPublishedFirestoreSitemapEntries,
  normalizeLastMod,
  sanitizePublicSlug,
} from './api/_sitemapCore.js';
import {
  fetchPublishedArticleMeta,
  injectArticleMetaHtml,
} from './api/_articleMetaCore.js';
import {
  BRAND,
  DEFAULT_NOTIFICATION_PREFS,
  type ContentType,
  type EditorialPermission,
  type PublicationTier,
  type SubmissionStatus,
  type UserRole,
} from './src/lib/constants';
import {
  calculatePlatformSelectionFee,
  canAuthorEditSubmission,
  canEditorHandleContentType,
  canRoleSetStatus,
  formatOrderReference,
  formatTrackingId,
  generateSlug,
  isValidCategory,
  isValidEmail,
  sanitizeExternalUrl,
  validatePasswordStrength,
} from './src/lib/workflow';
import {
  authenticateOptional,
  createSession,
  extractBearerToken,
  generateOpaqueToken,
  generateSixDigitOtp,
  getDesignatedFounderEmail,
  hashPassword,
  mapUserRow,
  rateLimit,
  requireAuth,
  requireRoles,
  revokeSessionByToken,
  sha256,
  verifyPassword,
} from './server/auth';
import {
  db,
  getAllSettings,
  getSetting,
  initializeDatabase,
  logAudit,
  setSetting,
  UPLOADS_DIR,
} from './server/db';
import {
  isSmtpConfigured,
  notifyFounderActivity,
  sendJournalEmail,
} from './server/email';
import {
  buildFormattedJournalPdf,
  generateAndPersistManuscriptPdf,
  getGeneratedManuscriptPdf,
} from './server/pdf';
import {
  adminAuth,
  adminDb,
  FieldValue,
  FIREBASE_PROJECT_ID,
  formatAdminSdkError,
  isIamOrCredentialError,
  Timestamp,
} from './server/firebaseAdmin';
import { isDesignatedFounderEmail, parseAllowedCorsOrigins } from './server/founderPolicy';
import { createEditorialRouter } from './server/editorialRoutes';
import { createFounderRouter } from './server/founderRoutes';

dotenv.config();
initializeDatabase();

const app = express();
app.set('trust proxy', 1);

const allowedCorsOrigins = parseAllowedCorsOrigins(process.env.ALLOWED_ORIGINS);
app.use((req, res, next) => {
  const origin = typeof req.headers.origin === 'string' ? req.headers.origin.replace(/\/+$/, '') : '';
  const isLocalOrigin = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin);
  if (origin && (isLocalOrigin || allowedCorsOrigins.includes(origin))) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
    res.setHeader('Access-Control-Allow-Credentials', 'true');
  }
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }
  next();
});

app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true, limit: '2mb' }));

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'aequivara-backend',
    firebaseProjectId: FIREBASE_PROJECT_ID,
  });
});

app.use('/api/founder/admin', createFounderRouter());
app.use('/api/editorial', createEditorialRouter());

// Allowed document MIME / extensions for manuscripts, CVs & receipts
const DOC_EXTS = new Set(['.pdf', '.doc', '.docx']);
const IMG_EXTS = new Set(['.jpg', '.jpeg', '.png', '.webp']);
const RECEIPT_EXTS = new Set(['.pdf', '.jpg', '.jpeg', '.png', '.webp']);

function deriveDisplayNameFromEmail(email: string): string {
  const local = email.split('@')[0] || 'Author';
  const cleaned = local
    .replace(/[._-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return 'Aequivara Author';
  return cleaned
    .split(' ')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ')
    .slice(0, 120);
}

const docUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      cb(null, `${crypto.randomUUID()}${ext}`);
    },
  }),
  limits: { fileSize: 15 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!DOC_EXTS.has(ext)) {
      cb(new Error('Only PDF, DOC, and DOCX files are permitted.'));
      return;
    }
    cb(null, true);
  },
});

const pdfOnlyUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      cb(null, `published-${crypto.randomUUID()}${ext}`);
    },
  }),
  limits: { fileSize: 20 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (ext !== '.pdf') {
      cb(new Error('Only PDF (.pdf) files are permitted for published papers.'));
      return;
    }
    cb(null, true);
  },
});

const receiptUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      cb(null, `receipt-${crypto.randomUUID()}${ext}`);
    },
  }),
  limits: { fileSize: 8 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!RECEIPT_EXTS.has(ext)) {
      cb(new Error('Only PDF, JPG, PNG, and WEBP files are permitted for payment receipts.'));
      return;
    }
    cb(null, true);
  },
});

const visibilityUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      cb(null, `vis-${crypto.randomUUID()}${ext}`);
    },
  }),
  limits: { fileSize: 15 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (file.fieldname === 'paymentReceipt') {
      if (!RECEIPT_EXTS.has(ext)) {
        cb(new Error('Payment receipt must be PDF, JPG, PNG, or WEBP.'));
        return;
      }
      cb(null, true);
      return;
    }
    if (!DOC_EXTS.has(ext)) {
      cb(new Error('Manuscript file must be PDF, DOC, or DOCX.'));
      return;
    }
    cb(null, true);
  },
});

const photoUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      cb(null, `founder-${crypto.randomUUID()}${ext}`);
    },
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!IMG_EXTS.has(ext)) {
      cb(new Error('Only JPG, PNG, and WEBP image files are permitted.'));
      return;
    }
    cb(null, true);
  },
});

function registerUploadedFile(
  file: Express.Multer.File,
  ownerUserId: number | null,
  visibility: 'private' | 'public_paper' = 'private'
): { id: string; originalName: string } {
  const id = crypto.randomUUID();
  db.prepare(
    `INSERT INTO uploaded_files (id, stored_name, original_name, mime_type, size_bytes, owner_user_id, visibility)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    file.filename,
    file.originalname.slice(0, 200),
    file.mimetype || 'application/octet-stream',
    file.size,
    ownerUserId,
    visibility
  );
  return { id, originalName: file.originalname.slice(0, 200) };
}

function getNextTrackingId(): string {
  const year = new Date().getFullYear();
  const row = db.prepare('SELECT COUNT(*) as cnt FROM submissions').get() as { cnt: number };
  let seq = row.cnt + 1;
  while (true) {
    const candidate = formatTrackingId(year, seq);
    const exists = db.prepare('SELECT 1 FROM submissions WHERE tracking_id = ?').get(candidate);
    if (!exists) return candidate;
    seq += 1;
  }
}

function getUniqueSlug(title: string): string {
  let base = generateSlug(title);
  let candidate = base;
  let counter = 2;
  while (db.prepare('SELECT 1 FROM submissions WHERE slug = ?').get(candidate)) {
    candidate = `${base}-${counter}`;
    counter += 1;
  }
  return candidate;
}

function getNextReference(table: 'visibility_orders' | 'editorial_applications', prefix: 'VIS' | 'ED'): string {
  const year = new Date().getFullYear();
  const row = db.prepare(`SELECT COUNT(*) as cnt FROM ${table}`).get() as { cnt: number };
  let seq = row.cnt + 1;
  while (true) {
    const candidate = formatOrderReference(prefix, year, seq);
    const exists = db.prepare(`SELECT 1 FROM ${table} WHERE reference_id = ?`).get(candidate);
    if (!exists) return candidate;
    seq += 1;
  }
}

function hasFounderAccount(): boolean {
  const row = db.prepare("SELECT id FROM users WHERE role = 'founder' LIMIT 1").get();
  return Boolean(row);
}

function isFounderEmail(email: string): boolean {
  return email.trim().toLowerCase() === getDesignatedFounderEmail();
}

function getConfiguredFounderPassword(): string {
  return (process.env.FOUNDER_CONSOLE_PASSWORD || '').trim();
}

function verifyConstantTimeSecret(provided: string, expected: string): boolean {
  const a = Buffer.from(sha256(provided), 'hex');
  const b = Buffer.from(sha256(expected), 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function ensureFounderUserRecord(
  cleanEmail: string,
  passwordToSync?: string,
  rejectIfAlreadyExists = false
): any {
  const allPerms: EditorialPermission[] = [
    'managing_editor',
    'research_paper_editor',
    'legal_article_editor',
    'blog_editor',
    'reviewer',
  ];

  const tx = db.transaction(() => {
    const existingFounder = db
      .prepare("SELECT * FROM users WHERE role = 'founder' LIMIT 1")
      .get() as any;

    if (existingFounder) {
      if (rejectIfAlreadyExists) {
        throw new Error('ALREADY_ACTIVATED');
      }
      if (passwordToSync) {
        db.prepare('UPDATE users SET password_hash = ?, email = ?, status = ? WHERE id = ?').run(
          hashPassword(passwordToSync),
          cleanEmail,
          'active',
          existingFounder.id
        );
      }
      setSetting('founder_email', cleanEmail);
      return db.prepare('SELECT * FROM users WHERE id = ?').get(existingFounder.id);
    }

    const existingEmailRow = db
      .prepare('SELECT id FROM users WHERE LOWER(email) = ?')
      .get(cleanEmail) as { id: number } | undefined;

    if (existingEmailRow) {
      const nextHash = passwordToSync
        ? hashPassword(passwordToSync)
        : hashPassword(generateOpaqueToken(32));
      db.prepare(
        `UPDATE users
         SET role = 'founder', permissions_json = ?, password_hash = ?, status = 'active'
         WHERE id = ?`
      ).run(JSON.stringify(allPerms), nextHash, existingEmailRow.id);
      setSetting('founder_email', cleanEmail);
      return db.prepare('SELECT * FROM users WHERE id = ?').get(existingEmailRow.id);
    }

    const resInsert = db
      .prepare(
        `INSERT INTO users (email, full_name, password_hash, role, permissions_json, affiliation, bio, photo_file_id, status, last_login_at)
         VALUES (?, ?, ?, 'founder', ?, 'Founder & Publisher, Koko Legal Publications', ?, ?, 'active', datetime('now'))`
      )
      .run(
        cleanEmail,
        BRAND.founder,
        hashPassword(passwordToSync || generateOpaqueToken(32)),
        JSON.stringify(allPerms),
        getSetting('founder_bio', ''),
        getSetting('founder_photo_file_id', '')
      );
    setSetting('founder_email', cleanEmail);
    return db.prepare('SELECT * FROM users WHERE id = ?').get(Number(resInsert.lastInsertRowid));
  });

  return tx();
}

function parseJsonSafe<T>(raw: string, fallback: T): T {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

// ================================
// PUBLIC API ROUTES
// ================================
app.get('/api/public/bootstrap', (_req, res) => {
  const settings = getAllSettings();
  const issues = db
    .prepare(
      `SELECT ji.*,
         (SELECT COUNT(*) FROM submissions s WHERE s.issue_id = ji.id AND s.status = 'published') as paper_count
       FROM journal_issues ji
       WHERE ji.status = 'published'
       ORDER BY ji.volume DESC, ji.issue_number DESC`
    )
    .all();

  const publishedPapers = db
    .prepare(
      `SELECT s.id, s.tracking_id, s.slug, s.author_name, s.author_affiliation,
              COALESCE(NULLIF(s.author_bio, ''), u.bio, '') as author_bio,
              COALESCE(NULLIF(u.photo_file_id, ''), CASE WHEN s.author_name = ? THEN ? ELSE '' END) as author_photo_file_id,
              s.co_authors_json, s.content_type, s.category, s.title, s.abstract,
              s.keywords, s.file_id, s.file_name, s.publication_tier, s.payment_status,
              s.is_daily_news, s.news_date, s.issue_id, s.published_at,
              ji.volume, ji.issue_number, ji.title as issue_title, ji.season_year
       FROM submissions s
       LEFT JOIN users u ON u.id = s.author_id
       LEFT JOIN journal_issues ji ON ji.id = s.issue_id
       WHERE s.status = 'published'
       ORDER BY COALESCE(s.published_at, s.updated_at) DESC`
    )
    .all(BRAND.founder, settings.founder_photo_file_id || '')
    .map((row: any) => ({
      ...row,
      co_authors: parseJsonSafe<string[]>(row.co_authors_json, []),
    }));

  const editorialBoard = db
    .prepare(
      `SELECT id, full_name, role, permissions_json, affiliation, bio, photo_file_id
       FROM users
       WHERE role IN ('managing_editor', 'editor', 'reviewer') AND status = 'active'
       ORDER BY CASE role WHEN 'managing_editor' THEN 1 WHEN 'editor' THEN 2 ELSE 3 END, full_name ASC`
    )
    .all()
    .map((u: any) => ({
      id: u.id,
      fullName: u.full_name,
      role: u.role,
      permissions: parseJsonSafe<string[]>(u.permissions_json, []),
      affiliation: u.affiliation,
      bio: u.bio || '',
      photoFileId: u.photo_file_id || '',
    }));

  const announcements = db
    .prepare(
      "SELECT id, title, body, created_at FROM announcements WHERE status = 'published' ORDER BY created_at DESC LIMIT 6"
    )
    .all();

  res.json({
    settings: {
      editorialEmail: settings.editorial_email || BRAND.defaultEditorialEmail,
      founderBio: settings.founder_bio || '',
      founderWebsite: settings.founder_website || '',
      founderLinkedin: settings.founder_linkedin || '',
      founderOrcid: settings.founder_orcid || '',
      founderPhotoFileId: settings.founder_photo_file_id || '',
      issnNotice: settings.issn_notice || BRAND.issn,
      callForPapersActive: settings.call_for_papers_active !== 'false',
      callForPapersDeadline: settings.call_for_papers_deadline || '',
      callForPapersSummary: settings.call_for_papers_summary || '',
      paymentInstructions: settings.payment_instructions || '',
    },
    founderActivated: hasFounderAccount(),
    founderPasswordConfigured: Boolean(getConfiguredFounderPassword()),
    founderCodeRequired: Boolean(process.env.FOUNDER_ACTIVATION_CODE?.trim()),
    smtpConfigured: isSmtpConfigured(),
    issues,
    publishedPapers,
    editorialBoard,
    announcements,
  });
});

app.get('/api/public/papers/:slug', (req, res) => {
  const founderPhotoId = getSetting('founder_photo_file_id', '');
  const row = db
    .prepare(
      `SELECT s.id, s.tracking_id, s.slug, s.author_name, s.author_affiliation,
              COALESCE(NULLIF(s.author_bio, ''), u.bio, '') as author_bio,
              COALESCE(NULLIF(u.photo_file_id, ''), CASE WHEN s.author_name = ? THEN ? ELSE '' END) as author_photo_file_id,
              s.co_authors_json, s.content_type, s.category, s.title, s.abstract,
              s.keywords, s.body_text, s.file_id, s.file_name, s.publication_tier, s.payment_status,
              s.is_daily_news, s.news_date, s.issue_id, s.published_at,
              ji.volume, ji.issue_number, ji.title as issue_title, ji.season_year
       FROM submissions s
       LEFT JOIN users u ON u.id = s.author_id
       LEFT JOIN journal_issues ji ON ji.id = s.issue_id
       WHERE s.slug = ? AND s.status = 'published'`
    )
    .get(BRAND.founder, founderPhotoId, req.params.slug) as any;

  if (!row) {
    res.status(404).json({ error: 'Published paper not found.' });
    return;
  }

  res.json({
    paper: {
      ...row,
      co_authors: parseJsonSafe<string[]>(row.co_authors_json, []),
    },
  });
});

// Download professionally formatted Aequivara International Law Review Journal PDF (wrapping actual uploaded PDF if present)
app.get('/api/public/papers/:slug/formatted-pdf', async (req, res) => {
  const row = db
    .prepare(
      `SELECT s.id, s.tracking_id, s.slug, s.author_name, s.author_affiliation,
              COALESCE(NULLIF(s.author_bio, ''), u.bio, '') as author_bio,
              s.co_authors_json, s.content_type, s.category, s.title, s.abstract,
              s.keywords, s.body_text, s.file_id, s.file_name, s.published_at,
              ji.volume, ji.issue_number, ji.season_year
       FROM submissions s
       LEFT JOIN users u ON u.id = s.author_id
       LEFT JOIN journal_issues ji ON ji.id = s.issue_id
       WHERE s.slug = ? AND s.status = 'published'`
    )
    .get(req.params.slug) as any;

  if (!row) {
    res.status(404).json({ error: 'Published paper not found.' });
    return;
  }

  let uploadedPdfBytes: Uint8Array | null = null;
  if (row.file_id) {
    const fileRow = db
      .prepare('SELECT stored_name, original_name, mime_type FROM uploaded_files WHERE id = ?')
      .get(row.file_id) as { stored_name: string; original_name: string; mime_type: string } | undefined;
    if (fileRow && path.extname(fileRow.stored_name).toLowerCase() === '.pdf') {
      const resolvedPath = path.resolve(UPLOADS_DIR, fileRow.stored_name);
      if (resolvedPath.startsWith(UPLOADS_DIR + path.sep) && fs.existsSync(resolvedPath)) {
        uploadedPdfBytes = new Uint8Array(fs.readFileSync(resolvedPath));
      }
    }
  }

  try {
    const baseUrl = process.env.APP_URL || `${req.protocol}://${req.get('host')}`;
    const pdfBytes = await buildFormattedJournalPdf({
      trackingId: row.tracking_id,
      slug: row.slug,
      title: row.title,
      authorName: row.author_name,
      authorAffiliation: row.author_affiliation || '',
      authorBio: row.author_bio || '',
      coAuthors: parseJsonSafe<string[]>(row.co_authors_json, []),
      category: row.category,
      contentType: row.content_type as ContentType,
      abstract: row.abstract || '',
      keywords: row.keywords || '',
      bodyText: row.body_text || '',
      originalFileName: row.file_name || undefined,
      volume: row.volume || undefined,
      issueNumber: row.issue_number || undefined,
      publishedAt: row.published_at,
      editorialEmail: getSetting('editorial_email', BRAND.defaultEditorialEmail),
      baseUrl,
      existingPdfBytes: uploadedPdfBytes,
    });

    const safeFileName = `AILR-${row.tracking_id}-${row.slug.slice(0, 60)}.pdf`.replace(/[^a-zA-Z0-9._-]/g, '-');
    const inlineMode = req.query.inline === '1' || req.query.inline === 'true';
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader(
      'Content-Disposition',
      `${inlineMode ? 'inline' : 'attachment'}; filename="${safeFileName}"`
    );
    res.send(Buffer.from(pdfBytes));
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Unable to generate formatted journal PDF.',
    });
  }
});

app.get('/api/public/papers/:slug/pdf', (req, res) => {
  res.redirect(302, `/api/public/papers/${encodeURIComponent(req.params.slug)}/formatted-pdf`);
});

// Stream automatically generated academic A4 PDF for published Free & Paid written manuscripts
app.get('/api/public/manuscripts/:id/pdf', (req, res) => {
  const idOrSlug = String(req.params.id || '').trim();
  if (!idOrSlug || idOrSlug.length > 160) {
    res.status(400).json({ error: 'Invalid manuscript identifier.' });
    return;
  }
  const found = getGeneratedManuscriptPdf(idOrSlug);
  if (!found) {
    res.status(404).json({ error: 'Generated manuscript PDF is not yet stored on server.' });
    return;
  }
  const forceDownload = req.query.download === '1' || req.query.download === 'true';
  const safeName = (found.record.original_name || 'AILR-manuscript.pdf').replace(/[^a-zA-Z0-9._-]/g, '-');
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-AILR-PDF-Hash', found.record.content_hash);
  res.setHeader('Cache-Control', 'public, max-age=60');
  res.setHeader(
    'Content-Disposition',
    `${forceDownload ? 'attachment' : 'inline'}; filename="${safeName}"`
  );
  res.sendFile(found.resolvedPath);
});

// Founder-authenticated authoritative PDF generation & persistence (works without Admin SDK IAM)
app.post('/api/founder/manuscripts/:id/generated-pdf', async (req, res) => {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'Authentication required to generate manuscript PDF.' });
    return;
  }
  let decodedEmail = '';
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    decodedEmail = String(decoded.email || '').trim().toLowerCase();
    const isFounder =
      Boolean(decoded.email_verified) &&
      (isDesignatedFounderEmail(decodedEmail) || Boolean(decoded.founder));
    if (!isFounder) {
      res.status(403).json({ error: 'Only the verified Founder may persist published manuscript PDFs.' });
      return;
    }
  } catch {
    res.status(401).json({ error: 'Invalid or expired authentication token.' });
    return;
  }

  const manuscriptId = String(req.params.id || '').trim();
  if (!/^[a-zA-Z0-9_-]{3,128}$/.test(manuscriptId)) {
    res.status(400).json({ error: 'Invalid manuscript ID.' });
    return;
  }

  const body = req.body ?? {};
  const title = String(body.title || '').trim().slice(0, 300);
  const authorName = String(body.authorName || '').trim().slice(0, 120);
  const manuscriptContent = String(body.manuscriptContent || '').trim().slice(0, 180000);
  if (!title || !authorName || !manuscriptContent) {
    res.status(400).json({ error: 'Manuscript title, author name, and content are required.' });
    return;
  }

  const coAuthors = Array.isArray(body.coAuthors)
    ? body.coAuthors.map((c: unknown) => String(c || '').trim()).filter(Boolean).slice(0, 20)
    : typeof body.coAuthors === 'string'
      ? body.coAuthors.split(',').map((c: string) => c.trim()).filter(Boolean).slice(0, 20)
      : [];

  const rawType = String(body.contentType || 'research_paper');
  const contentType: ContentType =
    rawType === 'legal_article' || rawType === 'legal_blog' ? rawType : 'research_paper';

  try {
    const baseUrl = process.env.APP_URL || `${req.protocol}://${req.get('host')}`;
    const result = await generateAndPersistManuscriptPdf({
      manuscriptId,
      trackingId: String(body.trackingId || manuscriptId).trim().slice(0, 128),
      slug: String(body.slug || manuscriptId).trim().slice(0, 160),
      title,
      authorName,
      authorAffiliation: String(body.authorAffiliation || '').trim().slice(0, 240),
      authorBio: String(body.authorBio || '').trim().slice(0, 2000),
      coAuthors,
      contentType,
      category: String(body.category || 'Constitutional Law').trim().slice(0, 120),
      abstract: String(body.abstract || '').trim().slice(0, 6000),
      keywords: String(body.keywords || '').trim().slice(0, 600),
      manuscriptContent,
      publishedAt: typeof body.publishedAt === 'string' ? body.publishedAt : new Date().toISOString(),
      publicationTier:
        body.publicationTier === 'paid_visibility' ? 'paid_visibility' : 'free_website',
      editorialEmail: getSetting('editorial_email', BRAND.defaultEditorialEmail),
      baseUrl,
    });
    res.json({ ok: true, ...result });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Unable to generate and store manuscript PDF.',
    });
  }
});

// Internships (Coming Soon) Notify-Me Signup
app.post('/api/public/internships/notify', rateLimit('internship_notify', 10, 30 * 60 * 1000), async (req, res) => {
  const { fullName, email, institution, track, websiteTrap } = req.body ?? {};
  if (websiteTrap) {
    res.status(200).json({ ok: true });
    return;
  }
  if (!fullName?.trim() || !isValidEmail(String(email || ''))) {
    res.status(400).json({ error: 'Please provide your full name and a valid email address.' });
    return;
  }
  const cleanEmail = String(email).trim().toLowerCase();
  db.prepare(
    `INSERT INTO internship_interest (full_name, email, institution, track) VALUES (?, ?, ?, ?)`
  ).run(
    fullName.trim().slice(0, 120),
    cleanEmail,
    String(institution || '').trim().slice(0, 200),
    String(track || 'Editorial & Legal Research Internship').trim().slice(0, 160)
  );

  res.status(201).json({
    message: 'Thank you. You have been added to the Aequivara International Law Review Internship notification list.',
  });
});

app.post('/api/public/contact', rateLimit('contact', 10, 15 * 60 * 1000), async (req, res) => {
  const { name, email, subject, message, websiteTrap } = req.body ?? {};
  if (websiteTrap) {
    res.status(200).json({ ok: true });
    return;
  }
  if (!name?.trim() || !isValidEmail(String(email || '')) || !subject?.trim() || !message?.trim()) {
    res.status(400).json({ error: 'Please complete all required fields with a valid email address.' });
    return;
  }

  const cleanEmail = String(email).trim().toLowerCase();
  const result = db
    .prepare('INSERT INTO contact_messages (name, email, subject, message) VALUES (?, ?, ?, ?)')
    .run(name.trim().slice(0, 120), cleanEmail, subject.trim().slice(0, 200), message.trim().slice(0, 4000));

  res.status(201).json({
    id: Number(result.lastInsertRowid),
    message: 'Your inquiry has been received by the Aequivara International Law Review editorial office.',
  });
});

// Public Editor Application Submission
app.post(
  '/api/public/editorial-applications',
  rateLimit('editor_apply', 8, 30 * 60 * 1000),
  docUpload.single('cv'),
  async (req, res) => {
    const {
      fullName,
      email,
      designation,
      qualifications,
      institution,
      specialisations,
      experience,
      statement,
      websiteTrap,
    } = req.body ?? {};

    if (websiteTrap) {
      res.status(200).json({ referenceId: 'RECEIVED' });
      return;
    }

    if (
      !fullName?.trim() ||
      !isValidEmail(String(email || '')) ||
      !designation?.trim() ||
      !qualifications?.trim() ||
      !institution?.trim() ||
      !specialisations?.trim() ||
      !experience?.trim() ||
      !statement?.trim()
    ) {
      res.status(400).json({ error: 'Please complete all required application fields.' });
      return;
    }

    const cleanEmail = String(email).trim().toLowerCase();
    let cvFileId: string | null = null;
    let cvFileName = '';
    if (req.file) {
      const saved = registerUploadedFile(req.file, null, 'private');
      cvFileId = saved.id;
      cvFileName = saved.originalName;
    }

    const referenceId = getNextReference('editorial_applications', 'ED');
    db.prepare(
      `INSERT INTO editorial_applications (
        reference_id, full_name, email, designation, qualifications, institution,
        specialisations, experience, cv_file_id, cv_file_name, statement
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      referenceId,
      fullName.trim().slice(0, 120),
      cleanEmail,
      designation.trim().slice(0, 160),
      qualifications.trim().slice(0, 300),
      institution.trim().slice(0, 200),
      specialisations.trim().slice(0, 400),
      experience.trim().slice(0, 2000),
      cvFileId,
      cvFileName,
      statement.trim().slice(0, 3000)
    );

    await sendJournalEmail({
      to: cleanEmail,
      recipientRole: 'applicant',
      subject: `Editorial Application Received (${referenceId}) — ${BRAND.fullName}`,
      templateKey: 'editorial_application_received',
      heading: 'Editorial Position Application Received',
      lines: [
        `Dear ${fullName.trim()},`,
        `Thank you for applying to join the Editorial Board of ${BRAND.fullName} (${BRAND.abbreviation}).`,
        `Application Reference ID: ${referenceId}`,
        'Your details and CV have been forwarded to Founder & Publisher Kunal Koko for review. You may track your application status anytime using your Reference ID and registered email.',
      ],
      ctaLabel: 'Track Application Status',
      ctaPath: '/apply-editor',
    });

    await notifyFounderActivity({
      prefKey: 'editor_application',
      activityType: 'New Editorial Position Application',
      userName: fullName.trim(),
      userEmail: cleanEmail,
      itemTitle: `${designation.trim()} — ${institution.trim()}`,
      extraDetails: `Reference ID: ${referenceId} · Specialisations: ${specialisations.trim()}`,
      dashboardPath: '/founder-console',
    });

    res.status(201).json({
      referenceId,
      message:
        'Your editorial application has been submitted and forwarded to the Founder for review.',
    });
  }
);

app.get('/api/public/editorial-applications/track', (req, res) => {
  const referenceId = String(req.query.referenceId || '').trim().toUpperCase();
  const email = String(req.query.email || '').trim().toLowerCase();

  if (!referenceId || !isValidEmail(email)) {
    res.status(400).json({ error: 'Enter both a valid Application Reference ID and Email Address.' });
    return;
  }

  const row = db
    .prepare(
      `SELECT reference_id, full_name, designation, status, assigned_role, review_notes, created_at, updated_at
       FROM editorial_applications
       WHERE UPPER(reference_id) = ? AND LOWER(email) = ?`
    )
    .get(referenceId, email) as any;

  if (!row) {
    res.status(404).json({ error: 'No matching editorial application was found.' });
    return;
  }

  res.json({ application: row });
});

// Paid Platform Assistance Order (dynamic individual catalog pricing, server-verified — requires sign-in)
app.post(
  '/api/public/visibility-orders',
  requireAuth,
  rateLimit('visibility_order', 10, 30 * 60 * 1000),
  visibilityUpload.fields([
    { name: 'paperFile', maxCount: 1 },
    { name: 'paymentReceipt', maxCount: 1 },
  ]),
  async (req, res) => {
    const {
      authorName,
      email,
      contactNumber,
      paperTitle,
      abstract,
      platforms,
      expectedAmountInr,
      consentConfirmed,
      paymentReference,
      manuscriptContent,
      manuscriptId,
      websiteTrap,
    } = req.body ?? {};

    if (websiteTrap) {
      res.status(200).json({ referenceId: 'RECEIVED' });
      return;
    }

    const rawPlatforms: unknown = Array.isArray(platforms)
      ? platforms
      : parseJsonSafe<unknown>(String(platforms || '[]'), []);
    const platformStrings = Array.isArray(rawPlatforms)
      ? rawPlatforms.filter((item): item is string => typeof item === 'string')
      : [];

    const pricing = calculatePlatformSelectionFee(platformStrings);
    const validConsent = consentConfirmed === true || consentConfirmed === 'true' || consentConfirmed === '1';

    if (
      !authorName?.trim() ||
      !isValidEmail(String(email || '')) ||
      !contactNumber?.trim() ||
      !paperTitle?.trim() ||
      !abstract?.trim() ||
      pricing.platformCount === 0 ||
      !validConsent ||
      !paymentReference?.trim()
    ) {
      res.status(400).json({
        error:
          'Please complete all required fields, select at least one valid platform, confirm author consent, and provide your payment confirmation reference.',
      });
      return;
    }

    if (pricing.unknownPlatforms.length > 0) {
      res.status(400).json({
        error: `Unrecognized platform selection: ${pricing.unknownPlatforms.join(', ')}. Please refresh and select from the listed platforms.`,
      });
      return;
    }

    // Never trust a client-calculated total — verify strictly against server catalog sum
    if (expectedAmountInr !== undefined && expectedAmountInr !== null && String(expectedAmountInr).trim() !== '') {
      const parsedExpected = Number(expectedAmountInr);
      if (!Number.isFinite(parsedExpected) || Math.round(parsedExpected) !== pricing.totalAmountInr) {
        res.status(400).json({
          error: `Submitted total (₹${Number.isFinite(parsedExpected) ? Math.round(parsedExpected) : 0}) does not match the verified server price (₹${pricing.totalAmountInr}). Please review your selected platforms and try again.`,
        });
        return;
      }
    }

    const cleanEmail = String(email).trim().toLowerCase();
    const cleanManuscriptContent =
      typeof manuscriptContent === 'string' ? manuscriptContent.trim().slice(0, 180000) : '';
    const cleanManuscriptId =
      typeof manuscriptId === 'string' ? manuscriptId.trim().slice(0, 80) : '';
    const filesMap = (req.files || {}) as Record<string, Express.Multer.File[]>;
    const paperFile = filesMap.paperFile?.[0];
    const receiptFile = filesMap.paymentReceipt?.[0];

    let fileId: string | null = null;
    let fileName = '';
    if (paperFile) {
      const saved = registerUploadedFile(paperFile, req.user?.id ?? null, 'private');
      fileId = saved.id;
      fileName = saved.originalName;
    }

    let receiptFileId: string | null = null;
    if (receiptFile) {
      const savedReceipt = registerUploadedFile(receiptFile, req.user?.id ?? null, 'private');
      receiptFileId = savedReceipt.id;
    }

    const referenceId = getNextReference('visibility_orders', 'VIS');
    db.prepare(
      `INSERT INTO visibility_orders (
        reference_id, user_id, author_name, email, contact_number, paper_title,
        abstract, file_id, file_name, manuscript_content, platforms_json, consent_confirmed, payment_reference, payment_receipt_file_id, amount_inr
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?)`
    ).run(
      referenceId,
      req.user?.id ?? null,
      authorName.trim().slice(0, 120),
      cleanEmail,
      contactNumber.trim().slice(0, 40),
      paperTitle.trim().slice(0, 300),
      abstract.trim().slice(0, 5000),
      fileId,
      fileName,
      cleanManuscriptContent,
      JSON.stringify(pricing.selectedPlatforms),
      paymentReference.trim().slice(0, 120),
      receiptFileId,
      pricing.totalAmountInr
    );

    const itemizedSummary = pricing.items
      .map((item) => `${item.name} (₹${item.priceInr})`)
      .join(', ');

    const emailLines = [
      `Dear ${authorName.trim()},`,
      `We have received your optional Platform Assistance request (₹${pricing.totalAmountInr} for ${pricing.platformCount} platform${pricing.platformCount === 1 ? '' : 's'}) from ${BRAND.publisher}.`,
      `Order Reference Number: ${referenceId}`,
      ...(cleanManuscriptId ? [`Manuscript Tracking ID: ${cleanManuscriptId}`] : []),
      `Research Paper Title: ${paperTitle.trim()}`,
      `Submission Mode: ${cleanManuscriptContent && !paperFile ? 'Manuscript Written (Direct Editor)' : paperFile ? 'Uploaded Document' : 'Standard Request'}`,
      `Selected Platforms & Charges (${pricing.platformCount}): ${itemizedSummary}`,
      `Total Amount Payable: ₹${pricing.totalAmountInr}`,
      `Payment Reference Provided: ${paymentReference.trim()}`,
      "All displayed prices represent Aequivara's service and assistance charges, not official third-party platform fees. Platform acceptance, publication, indexing, listing and visibility are subject to the respective platform's policies and independent decisions. Google Scholar indexing and journal publication cannot be guaranteed.",
    ];

    await sendJournalEmail({
      to: cleanEmail,
      recipientRole: 'author',
      subject: `Platform Assistance Order Confirmed (${referenceId}) — ${BRAND.publisher}`,
      templateKey: 'visibility_order_acknowledgement',
      heading: 'Platform Assistance — Order Acknowledgement',
      lines: emailLines,
      ctaLabel: 'Return to Aequivara International Law Review',
      ctaPath: '/visibility-assistance',
    });

    res.status(201).json({
      referenceId,
      amountInr: pricing.totalAmountInr,
      platformCount: pricing.platformCount,
      selectedPlatforms: pricing.selectedPlatforms,
      breakdown: pricing.items.map((item) => ({ name: item.name, priceInr: item.priceInr })),
      message:
        'Your Platform Assistance order has been verified and recorded, and an acknowledgement email has been logged.',
    });
  }
);

// ================================
// AUTHENTICATION ROUTES (EMAIL-BASED: PASSWORDLESS OTP / MAGIC LINK & EMAIL + PASSWORD)
// ================================
app.post('/api/auth/register', rateLimit('auth_register', 15, 15 * 60 * 1000), async (req, res) => {
  const { fullName, email, password, affiliation } = req.body ?? {};
  if (!isValidEmail(String(email || ''))) {
    res.status(400).json({ error: 'Please enter a valid email address.' });
    return;
  }
  const passwordErr = validatePasswordStrength(String(password || ''));
  if (passwordErr) {
    res.status(400).json({ error: passwordErr });
    return;
  }

  const cleanEmail = String(email).trim().toLowerCase();
  if (isFounderEmail(cleanEmail)) {
    res.status(403).json({
      error: 'This email address is reserved for the Private Founder Console. Authors must register with their personal email address.',
    });
    return;
  }

  const displayName =
    String(fullName || '').trim().slice(0, 120) || deriveDisplayNameFromEmail(cleanEmail);

  const existing = db.prepare('SELECT id FROM users WHERE LOWER(email) = ?').get(cleanEmail);
  if (existing) {
    res.status(409).json({ error: 'An account with this email address already exists. Please sign in.' });
    return;
  }

  // Strictly assign 'author' role — NEVER honor client-supplied role or elevate based on email!
  const passwordHash = hashPassword(String(password));
  const result = db
    .prepare(
      `INSERT INTO users (email, full_name, password_hash, role, permissions_json, affiliation, status, last_login_at)
       VALUES (?, ?, ?, 'author', '[]', ?, 'active', datetime('now'))`
    )
    .run(cleanEmail, displayName, passwordHash, String(affiliation || '').trim().slice(0, 200));

  const userId = Number(result.lastInsertRowid);
  db.prepare(
    'UPDATE submissions SET author_id = ? WHERE author_id IS NULL AND LOWER(author_email) = ?'
  ).run(userId, cleanEmail);
  const session = createSession(userId);
  const userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as any;
  const user = mapUserRow(userRow);

  logAudit({
    actorId: userId,
    actorName: user.fullName,
    actorRole: 'author',
    action: 'user_registered',
    entityType: 'user',
    entityId: userId,
    details: { email: cleanEmail },
  });

  await sendJournalEmail({
    to: cleanEmail,
    recipientRole: 'author',
    subject: `Welcome to ${BRAND.fullName} (${BRAND.abbreviation})`,
    templateKey: 'user_registration',
    heading: 'Author Account Created Successfully',
    lines: [
      `Dear ${user.fullName},`,
      `Your author account at ${BRAND.fullName} (${BRAND.abbreviation}) is now active.`,
      'You can now submit original legal research papers, legal articles, and legal blogs, track editorial decisions, and manage revisions directly from your Author Dashboard.',
    ],
    ctaLabel: 'Open Author Dashboard',
    ctaPath: '/dashboard/author',
  });

  res.status(201).json({
    token: session.token,
    user,
    message: 'Registration successful. Welcome to your Author Dashboard.',
  });
});

app.post('/api/auth/login', rateLimit('auth_login', 20, 15 * 60 * 1000), async (req, res) => {
  const { email, password } = req.body ?? {};
  if (!isValidEmail(String(email || '')) || !password) {
    res.status(400).json({ error: 'Please enter both your registered email and password.' });
    return;
  }

  const cleanEmail = String(email).trim().toLowerCase();

  // Founder email uses dedicated server-enforced Founder Console verification
  let row: any;
  if (isFounderEmail(cleanEmail)) {
    const configuredFounderPw = getConfiguredFounderPassword();
    if (configuredFounderPw) {
      if (!verifyConstantTimeSecret(String(password), configuredFounderPw)) {
        res.status(401).json({ error: 'Invalid email address or password.' });
        return;
      }
      row = ensureFounderUserRecord(cleanEmail);
    } else {
      row = db
        .prepare("SELECT * FROM users WHERE role = 'founder' AND LOWER(email) = ?")
        .get(cleanEmail) as any;
      if (!row) {
        res.status(403).json({
          error: 'Founder Console has not been initialized yet. Complete first-run setup at /founder-console.',
        });
        return;
      }
      if (!verifyPassword(String(password), row.password_hash)) {
        res.status(401).json({ error: 'Invalid email address or password.' });
        return;
      }
    }
  } else {
    row = db.prepare('SELECT * FROM users WHERE LOWER(email) = ?').get(cleanEmail) as any;
    // Do NOT send Founder alert on failed login attempts!
    if (!row || !verifyPassword(String(password), row.password_hash)) {
      res.status(401).json({ error: 'Invalid email address or password.' });
      return;
    }
  }

  if (row.status !== 'active') {
    res.status(403).json({
      error: 'This account has been suspended. Contact the editorial office for assistance.',
    });
    return;
  }

  db.prepare("UPDATE users SET last_login_at = datetime('now') WHERE id = ?").run(row.id);
  const session = createSession(row.id);
  const user = mapUserRow(row);

  logAudit({
    actorId: user.id,
    actorName: user.fullName,
    actorRole: user.role,
    action: 'user_login',
    entityType: 'user',
    entityId: user.id,
  });

  res.json({
    token: session.token,
    user,
    message: 'Signed in successfully.',
  });
});

// Passwordless Email OTP & Magic-Link Request (Login, Email-Only Registration, or Password Reset)
app.post('/api/auth/otp/request', rateLimit('auth_otp', 10, 15 * 60 * 1000), async (req, res) => {
  const { email, purpose = 'login', fullName = '', affiliation = '' } = req.body ?? {};
  if (!isValidEmail(String(email || ''))) {
    res.status(400).json({ error: 'Please enter a valid email address.' });
    return;
  }

  const cleanEmail = String(email).trim().toLowerCase();
  if (isFounderEmail(cleanEmail)) {
    res.status(403).json({
      error: 'The Founder Console requires your Founder password at /founder-console and cannot be bypassed via email OTP.',
    });
    return;
  }

  const validPurpose: 'login' | 'register' | 'reset' =
    purpose === 'reset' ? 'reset' : purpose === 'register' ? 'register' : 'login';

  const existingUser = db
    .prepare('SELECT id, full_name, status FROM users WHERE LOWER(email) = ?')
    .get(cleanEmail) as { id: number; full_name: string; status: string } | undefined;

  if (validPurpose === 'register') {
    if (existingUser) {
      res.status(409).json({
        error: 'An account with this email already exists. Please switch to Sign In.',
      });
      return;
    }
  } else {
    if (!existingUser) {
      res.status(404).json({
        error: 'No registered account found for this email address. Please register first.',
      });
      return;
    }
    if (existingUser.status !== 'active') {
      res.status(403).json({ error: 'This account is currently suspended.' });
      return;
    }
  }

  const cleanName =
    String(fullName || '').trim().slice(0, 120) ||
    existingUser?.full_name ||
    deriveDisplayNameFromEmail(cleanEmail);
  const cleanAffil = String(affiliation || '').trim().slice(0, 200);

  const otp = generateSixDigitOtp();
  const magicToken = generateOpaqueToken(32);
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();

  db.prepare(
    `INSERT INTO email_otps (email, code_hash, magic_token_hash, purpose, pending_name, pending_affiliation, expires_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(cleanEmail, sha256(otp), sha256(magicToken), validPurpose, cleanName, cleanAffil, expiresAt);

  const magicPath = `/auth?magic=${encodeURIComponent(magicToken)}&email=${encodeURIComponent(cleanEmail)}&purpose=${validPurpose}`;
  const headingMap = {
    register: 'Verify Your Email & Complete Author Registration',
    login: 'Passwordless Sign-In Verification',
    reset: 'Password Reset Verification Code',
  };
  const subjectMap = {
    register: `Verify Email Registration — ${BRAND.fullName}`,
    login: `Your Sign-In Code & Magic Link — ${BRAND.fullName}`,
    reset: `Password Reset Verification — ${BRAND.fullName}`,
  };

  const mailResult = await sendJournalEmail({
    to: cleanEmail,
    recipientRole: validPurpose === 'register' ? 'author' : 'user',
    subject: subjectMap[validPurpose],
    templateKey: `otp_${validPurpose}`,
    heading: headingMap[validPurpose],
    lines: [
      `Dear ${cleanName},`,
      `Your 6-digit verification code is: ${otp}`,
      validPurpose === 'reset'
        ? 'Enter this 6-digit code on the Reset Password screen (or click the verification button below) to set your new password.'
        : 'Enter this 6-digit code on the Sign-In screen or click the instant sign-in button below.',
      'This verification code and link expire in 10 minutes and may be used once. If you did not request this, you may safely ignore this message.',
    ],
    ctaLabel:
      validPurpose === 'reset'
        ? 'Continue Password Reset'
        : validPurpose === 'register'
          ? 'Verify Email & Open Author Dashboard'
          : 'Sign In Instantly (Magic Link)',
    ctaPath: magicPath,
  });

  if (mailResult.deliveryStatus !== 'sent') {
    res.status(503).json({
      sent: false,
      smtpConfigured: isSmtpConfigured(),
      error: isSmtpConfigured()
        ? 'Unable to deliver verification email right now. Please sign in or register using your email and password, or contact the editorial office.'
        : 'Email verification delivery is currently unavailable. Please register or sign in using your email and password.',
    });
    return;
  }

  res.json({
    sent: true,
    smtpConfigured: true,
    message:
      'A 6-digit verification code and one-click magic link have been sent to your email address (valid for 10 minutes).',
  });
});

app.post('/api/auth/otp/verify', rateLimit('auth_otp_verify', 15, 15 * 60 * 1000), async (req, res) => {
  const { email, code, magicToken, purpose = 'login', newPassword } = req.body ?? {};
  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanCode = String(code || '').trim();
  const cleanMagic = String(magicToken || '').trim();
  const validPurpose: 'login' | 'register' | 'reset' =
    purpose === 'reset' ? 'reset' : purpose === 'register' ? 'register' : 'login';

  if (!isValidEmail(cleanEmail) || (!/^\d{6}$/.test(cleanCode) && !/^[a-f0-9]{64}$/i.test(cleanMagic))) {
    res.status(400).json({ error: 'Please provide a valid email address and either a 6-digit code or valid magic link token.' });
    return;
  }

  if (isFounderEmail(cleanEmail)) {
    res.status(403).json({
      error: 'Founder Console accounts must authenticate using the Founder password.',
    });
    return;
  }

  const otpRow = (cleanMagic
    ? db
        .prepare(
          `SELECT id, pending_name, pending_affiliation, expires_at
           FROM email_otps
           WHERE LOWER(email) = ? AND magic_token_hash = ? AND purpose = ? AND used_at IS NULL
           ORDER BY id DESC LIMIT 1`
        )
        .get(cleanEmail, sha256(cleanMagic), validPurpose)
    : db
        .prepare(
          `SELECT id, pending_name, pending_affiliation, expires_at
           FROM email_otps
           WHERE LOWER(email) = ? AND code_hash = ? AND purpose = ? AND used_at IS NULL
           ORDER BY id DESC LIMIT 1`
        )
        .get(cleanEmail, sha256(cleanCode), validPurpose)) as
    | { id: number; pending_name: string; pending_affiliation: string; expires_at: string }
    | undefined;

  if (!otpRow || new Date(otpRow.expires_at).getTime() <= Date.now()) {
    res.status(401).json({ error: 'Verification code or magic link is invalid or has expired. Please request a new one.' });
    return;
  }

  if (validPurpose === 'reset') {
    const pwErr = validatePasswordStrength(String(newPassword || ''));
    if (pwErr) {
      res.status(400).json({ error: pwErr });
      return;
    }
  }

  // Atomically consume OTP/magic link so concurrent replays are impossible
  const consume = db
    .prepare("UPDATE email_otps SET used_at = datetime('now') WHERE id = ? AND used_at IS NULL")
    .run(otpRow.id);
  if (consume.changes !== 1) {
    res.status(401).json({ error: 'This verification code or link has already been used.' });
    return;
  }

  let userRow = db.prepare('SELECT * FROM users WHERE LOWER(email) = ?').get(cleanEmail) as any;

  if (validPurpose === 'register') {
    if (userRow) {
      res.status(409).json({ error: 'An account with this email already exists. Please sign in.' });
      return;
    }
    const randomPasswordHash = hashPassword(generateOpaqueToken(32));
    const displayName = otpRow.pending_name || deriveDisplayNameFromEmail(cleanEmail);
    const ins = db
      .prepare(
        `INSERT INTO users (email, full_name, password_hash, role, permissions_json, affiliation, status, last_login_at)
         VALUES (?, ?, ?, 'author', '[]', ?, 'active', datetime('now'))`
      )
      .run(cleanEmail, displayName, randomPasswordHash, otpRow.pending_affiliation || '');
    userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(Number(ins.lastInsertRowid)) as any;

    const createdUser = mapUserRow(userRow);
    logAudit({
      actorId: createdUser.id,
      actorName: createdUser.fullName,
      actorRole: 'author',
      action: 'user_registered_email_verified',
      entityType: 'user',
      entityId: createdUser.id,
      details: { email: cleanEmail },
    });

    await sendJournalEmail({
      to: cleanEmail,
      recipientRole: 'author',
      subject: `Welcome to ${BRAND.fullName} (${BRAND.abbreviation})`,
      templateKey: 'user_registration',
      heading: 'Author Account Verified & Active',
      lines: [
        `Dear ${createdUser.fullName},`,
        `Your email has been verified and your author account at ${BRAND.fullName} (${BRAND.abbreviation}) is now active.`,
        'You can submit manuscripts, upload revisions, and track editorial status from your personal Author Dashboard.',
      ],
      ctaLabel: 'Open Author Dashboard',
      ctaPath: '/dashboard/author',
    });
  } else {
    if (!userRow || userRow.status !== 'active') {
      res.status(403).json({ error: 'Account not available or suspended.' });
      return;
    }

    if (validPurpose === 'reset') {
      db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(
        hashPassword(String(newPassword)),
        userRow.id
      );
      logAudit({
        actorId: userRow.id,
        actorName: userRow.full_name,
        actorRole: userRow.role,
        action: 'password_reset_verified',
        entityType: 'user',
        entityId: userRow.id,
      });
    }

    db.prepare("UPDATE users SET last_login_at = datetime('now') WHERE id = ?").run(userRow.id);
    logAudit({
      actorId: userRow.id,
      actorName: userRow.full_name,
      actorRole: userRow.role,
      action: validPurpose === 'reset' ? 'user_login_after_reset' : 'user_login_email_otp',
      entityType: 'user',
      entityId: userRow.id,
    });
  }

  if (validPurpose === 'register') {
    db.prepare(
      'UPDATE submissions SET author_id = ? WHERE author_id IS NULL AND LOWER(author_email) = ?'
    ).run(userRow.id, cleanEmail);
  }
  const session = createSession(userRow.id);
  const user = mapUserRow(userRow);

  res.json({
    token: session.token,
    user,
    message:
      validPurpose === 'register'
        ? 'Email verified and account registered. Welcome to your Author Dashboard.'
        : validPurpose === 'reset'
          ? 'Your password has been reset and you are now signed in.'
          : 'Email verification succeeded. You are now signed in.',
  });
});

// No-Mail-Required Registration: Step 1 -> Put email, site issues temporary 6-digit code
app.post('/api/auth/register/request-code', rateLimit('auth_reg_code', 20, 15 * 60 * 1000), async (req, res) => {
  const { email, fullName = '', affiliation = '' } = req.body ?? {};
  if (!isValidEmail(String(email || ''))) {
    res.status(400).json({ error: 'Please enter a valid email address.' });
    return;
  }

  const cleanEmail = String(email).trim().toLowerCase();
  if (isFounderEmail(cleanEmail)) {
    res.status(403).json({
      error: 'This email address is reserved for the Private Founder Console.',
    });
    return;
  }

  const existingUser = db
    .prepare('SELECT id FROM users WHERE LOWER(email) = ?')
    .get(cleanEmail) as { id: number } | undefined;
  if (existingUser) {
    res.status(409).json({
      error: 'An account with this email address already exists. Please sign in with your password.',
    });
    return;
  }

  const cleanName = String(fullName || '').trim().slice(0, 120) || deriveDisplayNameFromEmail(cleanEmail);
  const cleanAffil = String(affiliation || '').trim().slice(0, 200);

  const code = generateSixDigitOtp();
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();

  db.prepare(
    `INSERT INTO email_otps (email, code_hash, magic_token_hash, purpose, pending_name, pending_affiliation, expires_at)
     VALUES (?, ?, '', 'register', ?, ?, ?)`
  ).run(cleanEmail, sha256(code), cleanName, cleanAffil, expiresAt);

  let emailed = false;
  if (isSmtpConfigured()) {
    const mailResult = await sendJournalEmail({
      to: cleanEmail,
      recipientRole: 'author',
      subject: `Your Temporary Registration Code — ${BRAND.fullName}`,
      templateKey: 'otp_register',
      heading: 'Temporary Registration Code',
      lines: [
        `Dear ${cleanName},`,
        `Your 6-digit temporary registration code is: ${code}`,
        'Enter this temporary code and set your password to activate your author account.',
      ],
    });
    emailed = mailResult.deliveryStatus === 'sent';
  }

  res.json({
    sent: true,
    temporaryCode: code,
    emailed,
    expiresInMinutes: 10,
    message: emailed
      ? 'Temporary verification code generated and sent. Enter the code and choose your password below.'
      : 'Temporary verification code generated. Enter this code and choose your password below to register and sign in.',
  });
});

// No-Mail-Required Registration: Step 2 -> Verify temporary code + set password -> auto login
app.post('/api/auth/register/complete', rateLimit('auth_reg_complete', 20, 15 * 60 * 1000), async (req, res) => {
  const { email, code, password, fullName = '', affiliation = '' } = req.body ?? {};
  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanCode = String(code || '').trim();

  if (!isValidEmail(cleanEmail)) {
    res.status(400).json({ error: 'Please enter a valid email address.' });
    return;
  }
  if (!/^\d{6}$/.test(cleanCode)) {
    res.status(400).json({ error: 'Please enter the 6-digit temporary verification code.' });
    return;
  }
  if (isFounderEmail(cleanEmail)) {
    res.status(403).json({
      error: 'This email address is reserved for the Private Founder Console.',
    });
    return;
  }
  const passwordErr = validatePasswordStrength(String(password || ''));
  if (passwordErr) {
    res.status(400).json({ error: passwordErr });
    return;
  }

  const existing = db.prepare('SELECT id FROM users WHERE LOWER(email) = ?').get(cleanEmail);
  if (existing) {
    res.status(409).json({
      error: 'An account with this email already exists. Please sign in with your password.',
    });
    return;
  }

  const otpRow = db
    .prepare(
      `SELECT * FROM email_otps
       WHERE LOWER(email) = ? AND purpose = 'register' AND used_at IS NULL AND code_hash = ?
       ORDER BY id DESC LIMIT 1`
    )
    .get(cleanEmail, sha256(cleanCode)) as any;

  if (!otpRow || new Date(otpRow.expires_at).getTime() <= Date.now()) {
    res.status(400).json({
      error: 'Invalid or expired temporary code. Click "Get Temporary Code" to generate a fresh code.',
    });
    return;
  }

  db.prepare("UPDATE email_otps SET used_at = datetime('now') WHERE id = ?").run(otpRow.id);

  const displayName =
    String(fullName || '').trim().slice(0, 120) ||
    otpRow.pending_name ||
    deriveDisplayNameFromEmail(cleanEmail);
  const cleanAffil = String(affiliation || '').trim().slice(0, 200) || otpRow.pending_affiliation || '';
  const passwordHash = hashPassword(String(password));

  const result = db
    .prepare(
      `INSERT INTO users (email, full_name, password_hash, role, permissions_json, affiliation, status, last_login_at)
       VALUES (?, ?, ?, 'author', '[]', ?, 'active', datetime('now'))`
    )
    .run(cleanEmail, displayName, passwordHash, cleanAffil);

  const userId = Number(result.lastInsertRowid);
  db.prepare(
    'UPDATE submissions SET author_id = ? WHERE author_id IS NULL AND LOWER(author_email) = ?'
  ).run(userId, cleanEmail);

  const session = createSession(userId);
  const userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as any;
  const user = mapUserRow(userRow);

  logAudit({
    actorId: userId,
    actorName: user.fullName,
    actorRole: 'author',
    action: 'user_registered_temp_code',
    entityType: 'user',
    entityId: userId,
    details: { email: cleanEmail },
  });

  await sendJournalEmail({
    to: cleanEmail,
    recipientRole: 'author',
    subject: `Welcome to ${BRAND.fullName} (${BRAND.abbreviation})`,
    templateKey: 'user_registration',
    heading: 'Author Account Created Successfully',
    lines: [
      `Dear ${user.fullName},`,
      `Your author account at ${BRAND.fullName} (${BRAND.abbreviation}) is now active.`,
      'You can now submit manuscripts, track editorial status, and access paid external visibility assistance.',
    ],
    ctaLabel: 'Open Author Dashboard',
    ctaPath: '/dashboard/author',
  });

  res.status(201).json({
    token: session.token,
    user,
    message: 'Account verified and registered! Welcome to Aequivara International Law Review.',
  });
});

app.post('/api/auth/logout', authenticateOptional, (req, res) => {
  const token = extractBearerToken(req);
  if (token) {
    revokeSessionByToken(token);
  }
  res.json({ ok: true });
});

app.get('/api/auth/me', requireAuth, (req, res) => {
  res.json({ user: req.user });
});

// Private Founder Console Sign-In (Strictly Designated Founder Email + Password ONLY)
app.post('/api/auth/founder-console/login', rateLimit('founder_login', 10, 15 * 60 * 1000), (req, res) => {
  const { email, password } = req.body ?? {};
  const cleanEmail = String(email || '').trim().toLowerCase();
  const rawPassword = String(password || '');

  if (!isValidEmail(cleanEmail) || !rawPassword) {
    res.status(400).json({ error: 'Please enter both the Founder email address and password.' });
    return;
  }

  if (!isFounderEmail(cleanEmail)) {
    res.status(403).json({
      error: 'Access denied. Only the designated Founder account may access the Founder Console.',
    });
    return;
  }

  const configuredFounderPw = getConfiguredFounderPassword();
  let founderRow: any;

  if (configuredFounderPw) {
    if (!verifyConstantTimeSecret(rawPassword, configuredFounderPw)) {
      res.status(401).json({
        error:
          'Invalid Founder Console credentials. Please enter the password configured in FOUNDER_CONSOLE_PASSWORD (Settings → Secrets).',
      });
      return;
    }
    founderRow = ensureFounderUserRecord(cleanEmail);
  } else {
    founderRow = db
      .prepare("SELECT * FROM users WHERE role = 'founder' AND LOWER(email) = ?")
      .get(cleanEmail) as any;

    if (!founderRow) {
      res.status(403).json({
        error: 'Founder Console has not been initialized yet. Complete the first-run Founder password setup below.',
      });
      return;
    }
    if (!verifyPassword(rawPassword, founderRow.password_hash)) {
      res.status(401).json({ error: 'Invalid Founder Console credentials.' });
      return;
    }
  }

  db.prepare("UPDATE users SET last_login_at = datetime('now') WHERE id = ?").run(founderRow.id);
  const session = createSession(founderRow.id);
  const user = mapUserRow(founderRow);

  logAudit({
    actorId: user.id,
    actorName: user.fullName,
    actorRole: 'founder',
    action: 'founder_console_login',
    entityType: 'user',
    entityId: user.id,
  });

  res.json({
    token: session.token,
    user,
    message: 'Welcome back to the Private Founder Console.',
  });
});

// First-Run One-Time Founder Console Setup (when FOUNDER_CONSOLE_PASSWORD is unset and no Founder exists yet)
app.post('/api/auth/founder-console/claim', rateLimit('founder_claim', 10, 30 * 60 * 1000), async (req, res) => {
  if (getConfiguredFounderPassword()) {
    res.status(403).json({
      error: 'Founder Console password is managed by server environment configuration. Please sign in directly.',
    });
    return;
  }

  if (hasFounderAccount()) {
    res.status(403).json({
      error: 'Founder Console setup is permanently locked because the Founder account has already been claimed.',
    });
    return;
  }

  const { email, password } = req.body ?? {};
  const cleanEmail = String(email || '').trim().toLowerCase();
  if (!isValidEmail(cleanEmail) || !isFounderEmail(cleanEmail)) {
    res.status(403).json({
      error: 'Access denied. Only the designated Founder email may claim the Founder Console.',
    });
    return;
  }

  const pwErr = validatePasswordStrength(String(password || ''));
  if (pwErr) {
    res.status(400).json({ error: pwErr });
    return;
  }

  let founderRow: any;
  try {
    founderRow = ensureFounderUserRecord(cleanEmail, String(password), true);
  } catch {
    res.status(403).json({ error: 'Founder Console setup is locked.' });
    return;
  }

  const session = createSession(founderRow.id);
  const user = mapUserRow(founderRow);

  logAudit({
    actorId: founderRow.id,
    actorName: BRAND.founder,
    actorRole: 'founder',
    action: 'founder_console_claimed',
    entityType: 'user',
    entityId: founderRow.id,
    details: { email: cleanEmail },
  });

  await sendJournalEmail({
    to: cleanEmail,
    recipientRole: 'founder',
    subject: `Founder Console Activated — ${BRAND.fullName}`,
    templateKey: 'founder_activation',
    heading: 'Private Founder Console Activated',
    lines: [
      `Welcome, ${BRAND.founder}.`,
      `Your exclusive Founder Console for ${BRAND.fullName} (${BRAND.abbreviation}) is now locked to ${cleanEmail}.`,
      'One-time setup is permanently closed.',
    ],
    ctaLabel: 'Open Founder Console',
    ctaPath: '/founder-console',
  });

  res.status(201).json({
    token: session.token,
    user,
    message: 'Founder Console password set and permanently locked to your account.',
  });
});

// Legacy Private One-Time Founder Activation route (delegates to same Founder email invariant)
app.post('/api/auth/founder-activate', rateLimit('founder_activate', 10, 30 * 60 * 1000), async (req, res) => {
  if (hasFounderAccount()) {
    res.status(403).json({
      error: 'Founder activation is permanently locked because the Founder account has already been activated.',
    });
    return;
  }

  const { email, password, activationCode } = req.body ?? {};
  const cleanEmail = String(email || '').trim().toLowerCase();
  if (!isValidEmail(cleanEmail) || !isFounderEmail(cleanEmail)) {
    res.status(403).json({
      error: 'Email address does not match the designated Founder email.',
    });
    return;
  }

  const configuredCode = (process.env.FOUNDER_ACTIVATION_CODE || '').trim();
  if (configuredCode) {
    const provided = Buffer.from(String(activationCode || '').trim());
    const expected = Buffer.from(configuredCode);
    if (provided.length !== expected.length || !crypto.timingSafeEqual(provided, expected)) {
      res.status(403).json({ error: 'Invalid server-side Founder activation code.' });
      return;
    }
  }

  const pwErr = validatePasswordStrength(String(password || ''));
  if (pwErr) {
    res.status(400).json({ error: pwErr });
    return;
  }

  let founderRow: any;
  try {
    founderRow = ensureFounderUserRecord(cleanEmail, String(password), true);
  } catch {
    res.status(403).json({ error: 'Founder account is already activated.' });
    return;
  }
  const session = createSession(founderRow.id);
  const user = mapUserRow(founderRow);

  logAudit({
    actorId: founderRow.id,
    actorName: BRAND.founder,
    actorRole: 'founder',
    action: 'founder_activated',
    entityType: 'user',
    entityId: founderRow.id,
    details: { email: cleanEmail },
  });

  await sendJournalEmail({
    to: cleanEmail,
    recipientRole: 'founder',
    subject: `Founder Console Activated — ${BRAND.fullName}`,
    templateKey: 'founder_activation',
    heading: 'Permanent Founder Access Activated',
    lines: [
      `Welcome, ${BRAND.founder}.`,
      `Your permanent Founder & Publisher account for ${BRAND.fullName} (${BRAND.abbreviation}) has been securely activated.`,
      'One-time Founder setup is now permanently locked.',
    ],
    ctaLabel: 'Open Founder Console',
    ctaPath: '/founder-console',
  });

  res.status(201).json({
    token: session.token,
    user,
    message: 'Founder account activated. Redirecting to your Private Founder Console.',
  });
});

// Editor Account Activation (only after Founder approval!)
app.post('/api/auth/editor-activate', rateLimit('editor_activate', 10, 30 * 60 * 1000), async (req, res) => {
  const { token, password } = req.body ?? {};
  if (!token?.trim()) {
    res.status(400).json({ error: 'A valid Founder-issued activation token is required.' });
    return;
  }
  const pwErr = validatePasswordStrength(String(password || ''));
  if (pwErr) {
    res.status(400).json({ error: pwErr });
    return;
  }

  const tokenHash = sha256(String(token).trim());
  const appRow = db
    .prepare(
      `SELECT * FROM editorial_applications
       WHERE activation_token_hash = ? AND status = 'approved' AND activated_user_id IS NULL`
    )
    .get(tokenHash) as any;

  if (!appRow || (appRow.activation_expires_at && new Date(appRow.activation_expires_at).getTime() <= Date.now())) {
    res.status(401).json({ error: 'This editor activation link is invalid, expired, or already used.' });
    return;
  }

  const cleanEmail = String(appRow.email).trim().toLowerCase();
  const assignedRole: UserRole =
    appRow.assigned_role === 'managing_editor' || appRow.assigned_role === 'reviewer'
      ? appRow.assigned_role
      : 'editor';
  const perms = parseJsonSafe<EditorialPermission[]>(appRow.assigned_permissions_json, []);

  let userId: number;
  const existing = db.prepare('SELECT * FROM users WHERE LOWER(email) = ?').get(cleanEmail) as any;
  if (existing) {
    if (existing.role === 'founder') {
      res.status(403).json({ error: 'Cannot alter the Founder account.' });
      return;
    }
    db.prepare(
      `UPDATE users SET role = ?, permissions_json = ?, password_hash = ?, affiliation = ?, status = 'active', last_login_at = datetime('now')
       WHERE id = ?`
    ).run(assignedRole, JSON.stringify(perms), hashPassword(String(password)), appRow.institution, existing.id);
    userId = existing.id;
  } else {
    const insertRes = db
      .prepare(
        `INSERT INTO users (email, full_name, password_hash, role, permissions_json, affiliation, bio, status, last_login_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'active', datetime('now'))`
      )
      .run(
        cleanEmail,
        appRow.full_name,
        hashPassword(String(password)),
        assignedRole,
        JSON.stringify(perms),
        `${appRow.designation}, ${appRow.institution}`,
        appRow.specialisations
      );
    userId = Number(insertRes.lastInsertRowid);
  }

  db.prepare(
    `UPDATE editorial_applications SET activated_user_id = ?, activation_token_hash = NULL, updated_at = datetime('now') WHERE id = ?`
  ).run(userId, appRow.id);

  const session = createSession(userId);
  const userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as any;
  const user = mapUserRow(userRow);

  logAudit({
    actorId: userId,
    actorName: user.fullName,
    actorRole: user.role,
    action: 'editor_account_activated',
    entityType: 'editorial_application',
    entityId: appRow.reference_id,
    details: { role: assignedRole, permissions: perms },
  });

  await sendJournalEmail({
    to: cleanEmail,
    recipientRole: 'editor',
    subject: `Editorial Account Activated — ${BRAND.fullName}`,
    templateKey: 'editor_account_activated',
    heading: 'Your Editorial Account Is Now Active',
    lines: [
      `Dear ${user.fullName},`,
      `Your ${assignedRole.replace('_', ' ')} account at ${BRAND.fullName} (${BRAND.abbreviation}) is now active.`,
      'You may now access the Editor Dashboard to review assigned manuscripts and forward recommendations to the Founder.',
    ],
    ctaLabel: 'Open Editor Dashboard',
    ctaPath: '/dashboard/editor',
  });

  res.json({
    token: session.token,
    user,
    message: 'Editor account activated successfully.',
  });
});

// ================================
// SECURE FILE DOWNLOAD ROUTE
// ================================
app.get('/api/files/:id', authenticateOptional, (req, res) => {
  const fileRow = db
    .prepare('SELECT * FROM uploaded_files WHERE id = ?')
    .get(req.params.id) as any;

  if (!fileRow) {
    res.status(404).json({ error: 'File not found.' });
    return;
  }

  let authorized = fileRow.visibility === 'public_paper';
  if (!authorized && req.user) {
    if (req.user.role === 'founder') {
      authorized = true;
    } else if (fileRow.owner_user_id && fileRow.owner_user_id === req.user.id) {
      authorized = true;
    } else if (['managing_editor', 'editor', 'reviewer'].includes(req.user.role)) {
      const sub = db
        .prepare(
          `SELECT id, content_type, assigned_editor_id, assigned_reviewer_id
           FROM submissions WHERE file_id = ?
           UNION
           SELECT s.id, s.content_type, s.assigned_editor_id, s.assigned_reviewer_id
           FROM submission_revisions r JOIN submissions s ON s.id = r.submission_id
           WHERE r.file_id = ?`
        )
        .get(fileRow.id, fileRow.id) as any;
      if (
        sub &&
        (sub.assigned_editor_id === req.user.id ||
          sub.assigned_reviewer_id === req.user.id ||
          canEditorHandleContentType(req.user.role, req.user.permissions, sub.content_type))
      ) {
        authorized = true;
      }
    }
  }

  if (!authorized) {
    res.status(403).json({ error: 'Access denied for this private file.' });
    return;
  }

  const resolvedPath = path.resolve(UPLOADS_DIR, fileRow.stored_name);
  if (!resolvedPath.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(resolvedPath)) {
    res.status(404).json({ error: 'Stored file unavailable.' });
    return;
  }

  res.setHeader('Content-Type', fileRow.mime_type || 'application/octet-stream');
  const forceDownload = req.query.download === '1' || req.query.download === 'true';
  const disposition = !forceDownload && fileRow.visibility === 'public_paper' ? 'inline' : 'attachment';
  res.setHeader(
    'Content-Disposition',
    `${disposition}; filename="${fileRow.original_name.replace(/"/g, '')}"`
  );
  res.sendFile(resolvedPath);
});

// ================================
// AUTHENTICATED PROFILE BIO & PHOTO ROUTES
// ================================
app.put('/api/profile', requireAuth, (req, res) => {
  const { fullName, affiliation, bio } = req.body ?? {};
  const nextName =
    typeof fullName === 'string' && fullName.trim().length >= 2
      ? fullName.trim().slice(0, 120)
      : req.user!.fullName;
  const nextAffiliation =
    affiliation !== undefined ? String(affiliation).trim().slice(0, 200) : req.user!.affiliation;
  const nextBio = bio !== undefined ? String(bio).trim().slice(0, 3000) : req.user!.bio;

  db.prepare(`UPDATE users SET full_name = ?, affiliation = ?, bio = ? WHERE id = ?`).run(
    nextName,
    nextAffiliation,
    nextBio,
    req.user!.id
  );

  if (req.user!.role === 'founder' && bio !== undefined) {
    setSetting('founder_bio', nextBio);
  }

  logAudit({
    actorId: req.user!.id,
    actorName: nextName,
    actorRole: req.user!.role,
    action: 'profile_updated',
    entityType: 'user',
    entityId: req.user!.id,
  });

  const updatedRow = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user!.id) as any;
  res.json({
    user: mapUserRow(updatedRow),
    message: 'Your profile and biography have been saved.',
  });
});

app.post(
  '/api/profile/photo',
  requireAuth,
  photoUpload.single('photo'),
  (req, res) => {
    if (!req.file) {
      res.status(400).json({ error: 'Please select a JPG, PNG, or WEBP photograph (max 5 MB).' });
      return;
    }

    const saved = registerUploadedFile(req.file, req.user!.id, 'public_paper');
    db.prepare('UPDATE users SET photo_file_id = ? WHERE id = ?').run(saved.id, req.user!.id);

    if (req.user!.role === 'founder') {
      setSetting('founder_photo_file_id', saved.id);
    }

    logAudit({
      actorId: req.user!.id,
      actorName: req.user!.fullName,
      actorRole: req.user!.role,
      action: 'profile_photo_updated',
      entityType: 'user',
      entityId: saved.id,
    });

    const updatedRow = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user!.id) as any;
    res.json({
      fileId: saved.id,
      user: mapUserRow(updatedRow),
      message: 'Your profile photograph has been updated.',
    });
  }
);

// ================================
// AUTHOR DASHBOARD ROUTES (STRICT OWNERSHIP)
// ================================
app.get('/api/author/submissions', requireAuth, (req, res) => {
  const rows = db
    .prepare(
      `SELECT s.*, ji.volume, ji.issue_number, ji.title as issue_title
       FROM submissions s
       LEFT JOIN journal_issues ji ON ji.id = s.issue_id
       WHERE s.author_id = ?
       ORDER BY s.updated_at DESC`
    )
    .all(req.user!.id)
    .map((r: any) => ({
      ...r,
      co_authors: parseJsonSafe<string[]>(r.co_authors_json, []),
      revisions: db
        .prepare(
          'SELECT id, version_number, file_id, file_name, notes, created_at FROM submission_revisions WHERE submission_id = ? ORDER BY version_number DESC'
        )
        .all(r.id),
    }));

  const notifications = db
    .prepare(
      `SELECT id, subject, template_key, body_preview, delivery_status, created_at
       FROM email_logs
       WHERE LOWER(recipient_email) = ?
       ORDER BY created_at DESC LIMIT 30`
    )
    .all(req.user!.email.toLowerCase());

  res.json({ submissions: rows, notifications });
});

app.post(
  '/api/author/submissions',
  requireAuth,
  rateLimit('author_submit', 15, 30 * 60 * 1000),
  docUpload.single('manuscript'),
  async (req, res) => {
    const {
      title,
      contentType = 'research_paper',
      category,
      abstract,
      keywords,
      bodyText,
      coAuthors,
      authorAffiliation,
      authorBio,
      publicationTier = 'free_website',
      paymentReference,
      isDailyNews,
      newsDate,
      saveAsDraft,
    } = req.body ?? {};

    const validType: ContentType =
      contentType === 'legal_article' || contentType === 'legal_blog'
        ? contentType
        : 'research_paper';

    const validTier: PublicationTier =
      publicationTier === 'paid_visibility' ? 'paid_visibility' : 'free_website';

    if (!title?.trim() || !isValidCategory(String(category || '')) || !abstract?.trim()) {
      res.status(400).json({
        error: 'Please enter a title, select a valid legal research category, and provide an abstract.',
      });
      return;
    }

    const parsedCoAuthors = Array.isArray(coAuthors)
      ? coAuthors.map(String).filter(Boolean)
      : String(coAuthors || '')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);

    let fileId: string | null = null;
    let fileName = '';
    if (req.file) {
      const saved = registerUploadedFile(req.file, req.user!.id, 'private');
      fileId = saved.id;
      fileName = saved.originalName;
    }

    const cleanBio = String(authorBio || req.user!.bio || '').trim().slice(0, 2000);
    if (cleanBio && cleanBio !== req.user!.bio) {
      db.prepare('UPDATE users SET bio = ? WHERE id = ?').run(cleanBio, req.user!.id);
    }

    const cleanPayRef = String(paymentReference || '').trim().slice(0, 120);
    const paymentStatus =
      validTier === 'paid_visibility'
        ? cleanPayRef
          ? 'submitted_pending_verification'
          : 'awaiting_payment'
        : 'not_applicable';

    const dailyNewsFlag =
      validType === 'legal_blog' && (isDailyNews === true || isDailyNews === 'true' || isDailyNews === '1')
        ? 1
        : 0;
    const cleanNewsDate = dailyNewsFlag
      ? String(newsDate || new Date().toISOString().slice(0, 10)).slice(0, 20)
      : '';

    const status: SubmissionStatus =
      saveAsDraft === true || saveAsDraft === 'true' ? 'draft' : 'submitted';
    const trackingId = getNextTrackingId();
    const slug = getUniqueSlug(title.trim());

    const result = db
      .prepare(
        `INSERT INTO submissions (
          tracking_id, slug, author_id, author_name, author_email, author_affiliation, author_bio,
          co_authors_json, content_type, category, title, abstract, keywords, body_text,
          file_id, file_name, publication_tier, payment_status, payment_reference, is_daily_news, news_date, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        trackingId,
        slug,
        req.user!.id,
        req.user!.fullName,
        req.user!.email,
        String(authorAffiliation || req.user!.affiliation || '').trim().slice(0, 200),
        cleanBio,
        JSON.stringify(parsedCoAuthors),
        validType,
        category,
        title.trim().slice(0, 300),
        abstract.trim().slice(0, 6000),
        String(keywords || '').trim().slice(0, 400),
        String(bodyText || '').trim().slice(0, 60000),
        fileId,
        fileName,
        validTier,
        paymentStatus,
        cleanPayRef,
        dailyNewsFlag,
        cleanNewsDate,
        status
      );

    const submissionId = Number(result.lastInsertRowid);
    if (fileId) {
      db.prepare(
        `INSERT INTO submission_revisions (submission_id, version_number, file_id, file_name, notes)
         VALUES (?, 1, ?, ?, 'Initial manuscript upload')`
      ).run(submissionId, fileId, fileName);
    }

    logAudit({
      actorId: req.user!.id,
      actorName: req.user!.fullName,
      actorRole: req.user!.role,
      action: status === 'draft' ? 'submission_draft_saved' : 'manuscript_submitted',
      entityType: 'submission',
      entityId: trackingId,
      details: { contentType: validType, category, publicationTier: validTier, isDailyNews: Boolean(dailyNewsFlag), title: title.trim() },
    });

    if (status === 'submitted') {
      await sendJournalEmail({
        to: req.user!.email,
        recipientRole: 'author',
        subject: `Manuscript Submission Confirmation (${trackingId}) — ${BRAND.fullName}`,
        templateKey: 'manuscript_submission_confirmation',
        heading: 'Manuscript Submission Received',
        lines: [
          `Dear ${req.user!.fullName},`,
          `Thank you for submitting your work to ${BRAND.fullName} (${BRAND.abbreviation}).`,
          `Tracking ID: ${trackingId}`,
          `Title: ${title.trim()}`,
          `Category: ${category}`,
          `Publication Option: ${validTier === 'paid_visibility' ? 'Website Publication (Free) + Optional External Platform Visibility (₹399)' : 'Free Website Publication (₹0)'}`,
          'Your submission has entered initial editorial screening. You will be notified of peer review and editorial decisions via email and your Author Dashboard.',
        ],
        ctaLabel: 'Track Manuscript in Author Dashboard',
        ctaPath: '/dashboard/author',
      });

      const typeLabel =
        validType === 'research_paper'
          ? 'Research Paper'
          : validType === 'legal_article'
            ? 'Legal Article'
            : dailyNewsFlag
              ? 'Daily Legal News Blog'
              : 'Legal Blog';

      await notifyFounderActivity({
        prefKey: 'manuscript_submission',
        activityType: `New ${typeLabel} Submission (${trackingId})`,
        userName: req.user!.fullName,
        userEmail: req.user!.email,
        itemTitle: title.trim(),
        extraDetails: `Category: ${category} · Option: ${validTier} · Tracking ID: ${trackingId}`,
        dashboardPath: '/founder-console',
      });
    }

    res.status(201).json({
      id: submissionId,
      trackingId,
      status,
      publicationTier: validTier,
      paymentStatus,
      message:
        status === 'draft'
          ? `Draft saved (${trackingId}).`
          : `Manuscript submitted successfully. Tracking ID: ${trackingId}`,
    });
  }
);

// Direct Free Website Manuscript Submission (No login or registration required; Paid Visibility still requires registration)
app.post(
  '/api/public/submissions',
  authenticateOptional,
  rateLimit('public_submit', 15, 30 * 60 * 1000),
  docUpload.single('manuscript'),
  async (req, res) => {
    const {
      authorName,
      authorEmail,
      authorAffiliation,
      authorBio,
      title,
      contentType = 'research_paper',
      category,
      abstract,
      keywords,
      bodyText,
      coAuthors,
      publicationTier = 'free_website',
      isDailyNews,
      newsDate,
    } = req.body ?? {};

    const validTier: PublicationTier =
      publicationTier === 'paid_visibility' ? 'paid_visibility' : 'free_website';

    if (validTier === 'paid_visibility' && !req.user) {
      res.status(401).json({
        error: 'Author registration and sign-in are required for Paid External Platform Visibility Assistance.',
      });
      return;
    }

    const resolvedName = req.user?.fullName || String(authorName || '').trim().slice(0, 120);
    const resolvedEmail = req.user?.email || String(authorEmail || '').trim().toLowerCase();

    if (!resolvedName) {
      res.status(400).json({ error: 'Please enter the author full name.' });
      return;
    }
    if (!isValidEmail(resolvedEmail)) {
      res.status(400).json({ error: 'Please enter a valid author email address.' });
      return;
    }
    if (!title?.trim() || !isValidCategory(String(category || '')) || !abstract?.trim()) {
      res.status(400).json({
        error: 'Please enter a title, select a valid legal research category, and provide an abstract.',
      });
      return;
    }

    const validType: ContentType =
      contentType === 'legal_article' || contentType === 'legal_blog'
        ? contentType
        : 'research_paper';

    const parsedCoAuthors = Array.isArray(coAuthors)
      ? coAuthors.map(String).filter(Boolean)
      : String(coAuthors || '')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);

    const matchedUser = req.user
      ? { id: req.user.id, bio: req.user.bio, affiliation: req.user.affiliation }
      : (db
          .prepare('SELECT id, bio, affiliation FROM users WHERE LOWER(email) = ? LIMIT 1')
          .get(resolvedEmail) as { id: number; bio: string; affiliation: string } | undefined);

    const ownerUserId = matchedUser?.id ?? null;

    let fileId: string | null = null;
    let fileName = '';
    if (req.file) {
      const saved = registerUploadedFile(req.file, ownerUserId, 'private');
      fileId = saved.id;
      fileName = saved.originalName;
    }

    const cleanBio = String(authorBio || matchedUser?.bio || '').trim().slice(0, 2000);
    const cleanAffiliation = String(authorAffiliation || matchedUser?.affiliation || '').trim().slice(0, 200);
    const dailyNewsFlag =
      validType === 'legal_blog' && (isDailyNews === true || isDailyNews === 'true' || isDailyNews === '1')
        ? 1
        : 0;
    const cleanNewsDate = dailyNewsFlag
      ? String(newsDate || new Date().toISOString().slice(0, 10)).slice(0, 20)
      : '';

    const trackingId = getNextTrackingId();
    const slug = getUniqueSlug(title.trim());

    const result = db
      .prepare(
        `INSERT INTO submissions (
          tracking_id, slug, author_id, author_name, author_email, author_affiliation, author_bio,
          co_authors_json, content_type, category, title, abstract, keywords, body_text,
          file_id, file_name, publication_tier, payment_status, payment_reference, is_daily_news, news_date, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'not_applicable', '', ?, ?, 'submitted')`
      )
      .run(
        trackingId,
        slug,
        ownerUserId,
        resolvedName,
        resolvedEmail,
        cleanAffiliation,
        cleanBio,
        JSON.stringify(parsedCoAuthors),
        validType,
        category,
        title.trim().slice(0, 300),
        abstract.trim().slice(0, 6000),
        String(keywords || '').trim().slice(0, 400),
        String(bodyText || '').trim().slice(0, 60000),
        fileId,
        fileName,
        'free_website',
        dailyNewsFlag,
        cleanNewsDate
      );

    const submissionId = Number(result.lastInsertRowid);
    if (fileId) {
      db.prepare(
        `INSERT INTO submission_revisions (submission_id, version_number, file_id, file_name, notes)
         VALUES (?, 1, ?, ?, 'Direct manuscript upload')`
      ).run(submissionId, fileId, fileName);
    }

    logAudit({
      actorId: ownerUserId,
      actorName: resolvedName,
      actorRole: req.user?.role || 'guest_author',
      action: 'public_manuscript_submitted',
      entityType: 'submission',
      entityId: trackingId,
      details: { contentType: validType, category, publicationTier: 'free_website', title: title.trim() },
    });

    await sendJournalEmail({
      to: resolvedEmail,
      recipientRole: 'author',
      subject: `Manuscript Submission Confirmation (${trackingId}) — ${BRAND.fullName}`,
      templateKey: 'manuscript_submission_confirmation',
      heading: 'Manuscript Submission Received',
      lines: [
        `Dear ${resolvedName},`,
        `Thank you for submitting your work to ${BRAND.fullName} (${BRAND.abbreviation}).`,
        `Tracking ID: ${trackingId}`,
        `Title: ${title.trim()}`,
        `Category: ${category}`,
        'Publication Option: Free Website Publication (₹0)',
        'Your submission has entered initial editorial screening. You may register anytime with this email address to view status updates in your Author Dashboard.',
      ],
      ctaLabel: 'Open Author Portal',
      ctaPath: '/auth',
    });

    const typeLabel =
      validType === 'research_paper'
        ? 'Research Paper'
        : validType === 'legal_article'
          ? 'Legal Article'
          : dailyNewsFlag
            ? 'Daily Legal News Blog'
            : 'Legal Blog';

    await notifyFounderActivity({
      prefKey: 'manuscript_submission',
      activityType: `New ${typeLabel} Submission (${trackingId})`,
      userName: resolvedName,
      userEmail: resolvedEmail,
      itemTitle: title.trim(),
      extraDetails: `Category: ${category} · Option: free_website (direct) · Tracking ID: ${trackingId}`,
      dashboardPath: '/founder-console',
    });

    res.status(201).json({
      id: submissionId,
      trackingId,
      status: 'submitted',
      publicationTier: 'free_website',
      paymentStatus: 'not_applicable',
      message: `Manuscript submitted successfully without login! Your Tracking ID is ${trackingId}.`,
    });
  }
);

// Author Post-Payment Confirmation Submission (for optional ₹399 external platform visibility)
app.post(
  '/api/author/submissions/:id/payment',
  requireAuth,
  receiptUpload.single('receipt'),
  async (req, res) => {
    const id = Number(req.params.id);
    const sub = db.prepare('SELECT * FROM submissions WHERE id = ?').get(id) as any;
    if (!sub) {
      res.status(404).json({ error: 'Submission not found.' });
      return;
    }
    if (sub.author_id !== req.user!.id) {
      res.status(403).json({ error: 'You may only submit payment confirmations for your own manuscripts.' });
      return;
    }

    const { paymentReference, paymentDate, paymentMode, platforms, expectedAmountInr } = req.body ?? {};
    if (!paymentReference?.trim()) {
      res.status(400).json({ error: 'Please enter your UTR / UPI / Bank Transaction Reference ID.' });
      return;
    }

    let verifiedAmountInr: number | null = null;
    let verifiedPlatforms: string[] = [];
    if (platforms !== undefined && String(platforms).trim() !== '') {
      const rawPlatforms: unknown = Array.isArray(platforms)
        ? platforms
        : parseJsonSafe<unknown>(String(platforms || '[]'), []);
      const platformStrings = Array.isArray(rawPlatforms)
        ? rawPlatforms.filter((item): item is string => typeof item === 'string')
        : [];
      const pricing = calculatePlatformSelectionFee(platformStrings);
      if (pricing.unknownPlatforms.length > 0) {
        res.status(400).json({
          error: `Unrecognized platform selection: ${pricing.unknownPlatforms.join(', ')}.`,
        });
        return;
      }
      if (pricing.platformCount === 0) {
        res.status(400).json({
          error: 'Please select at least one valid research platform before confirming payment.',
        });
        return;
      }
      if (expectedAmountInr !== undefined && expectedAmountInr !== null && String(expectedAmountInr).trim() !== '') {
        const parsedExpected = Number(expectedAmountInr);
        if (!Number.isFinite(parsedExpected) || Math.round(parsedExpected) !== pricing.totalAmountInr) {
          res.status(400).json({
            error: `Submitted total does not match the verified server price (₹${pricing.totalAmountInr}).`,
          });
          return;
        }
      }
      verifiedAmountInr = pricing.totalAmountInr;
      verifiedPlatforms = pricing.selectedPlatforms;
    }

    let receiptFileId = sub.payment_receipt_file_id || null;
    if (req.file) {
      const saved = registerUploadedFile(req.file, req.user!.id, 'private');
      receiptFileId = saved.id;
    }

    db.prepare(
      `UPDATE submissions
       SET publication_tier = 'paid_visibility',
           payment_status = 'submitted_pending_verification',
           payment_reference = ?,
           payment_date = ?,
           payment_mode = ?,
           payment_receipt_file_id = ?,
           updated_at = datetime('now')
       WHERE id = ?`
    ).run(
      paymentReference.trim().slice(0, 120),
      String(paymentDate || new Date().toISOString().slice(0, 10)).trim().slice(0, 30),
      String(paymentMode || 'UPI / Bank Transfer').trim().slice(0, 60),
      receiptFileId,
      id
    );

    logAudit({
      actorId: req.user!.id,
      actorName: req.user!.fullName,
      actorRole: req.user!.role,
      action: 'author_payment_confirmation_submitted',
      entityType: 'submission',
      entityId: sub.tracking_id,
      details: {
        paymentReference: paymentReference.trim(),
        paymentMode: paymentMode || 'UPI / Bank Transfer',
        ...(verifiedAmountInr !== null ? { verifiedAmountInr, selectedPlatforms: verifiedPlatforms } : {}),
      },
    });

    await sendJournalEmail({
      to: req.user!.email,
      recipientRole: 'author',
      subject: `Payment Confirmation Received (${sub.tracking_id}) — ${BRAND.publisher}`,
      templateKey: 'payment_confirmation_received',
      heading: 'Post-Payment Details Received for Verification',
      lines: [
        `Dear ${req.user!.fullName},`,
        `We have recorded your payment confirmation for optional external platform assistance on manuscript "${sub.title}" (${sub.tracking_id}).`,
        ...(verifiedPlatforms.length > 0 ? [`Selected Platforms: ${verifiedPlatforms.join(', ')}`] : []),
        ...(verifiedAmountInr !== null ? [`Verified Amount: ₹${verifiedAmountInr}`] : []),
        `Transaction Reference: ${paymentReference.trim()}`,
        'Founder & Publisher Kunal Koko will verify the transaction and update your payment status in the Author Dashboard. Note: Website publication on Aequivara International Law Review remains free and editorial review remains strictly independent.',
      ],
      ctaLabel: 'View Author Dashboard',
      ctaPath: '/dashboard/author',
    });

    res.json({
      message: 'Payment confirmation submitted successfully for verification.',
      paymentStatus: 'submitted_pending_verification',
      ...(verifiedAmountInr !== null ? { amountInr: verifiedAmountInr, selectedPlatforms: verifiedPlatforms } : {}),
    });
  }
);

app.put(
  '/api/author/submissions/:id/revise',
  requireAuth,
  docUpload.single('manuscript'),
  async (req, res) => {
    const id = Number(req.params.id);
    const sub = db.prepare('SELECT * FROM submissions WHERE id = ?').get(id) as any;

    if (!sub) {
      res.status(404).json({ error: 'Submission not found.' });
      return;
    }
    if (sub.author_id !== req.user!.id) {
      res.status(403).json({ error: 'You may only access and revise your own manuscripts.' });
      return;
    }
    if (!canAuthorEditSubmission(sub.status as SubmissionStatus)) {
      res.status(400).json({
        error: 'This manuscript can only be edited when it is a Draft or when Revisions are requested by an editor.',
      });
      return;
    }

    const { title, abstract, keywords, bodyText, revisionNotes } = req.body ?? {};
    let newFileId = sub.file_id;
    let newFileName = sub.file_name;

    if (req.file) {
      const saved = registerUploadedFile(req.file, req.user!.id, 'private');
      newFileId = saved.id;
      newFileName = saved.originalName;
      const maxVer = (
        db
          .prepare('SELECT COALESCE(MAX(version_number), 0) as mv FROM submission_revisions WHERE submission_id = ?')
          .get(id) as { mv: number }
      ).mv;
      db.prepare(
        `INSERT INTO submission_revisions (submission_id, version_number, file_id, file_name, notes)
         VALUES (?, ?, ?, ?, ?)`
      ).run(id, maxVer + 1, newFileId, newFileName, String(revisionNotes || 'Revised manuscript uploaded').trim());
    }

    const wasDraft = sub.status === 'draft';
    const nextStatus: SubmissionStatus = 'submitted';
    const nextTitle = title?.trim() ? title.trim().slice(0, 300) : sub.title;
    db.prepare(
      `UPDATE submissions
       SET title = ?, abstract = ?, keywords = ?, body_text = ?, file_id = ?, file_name = ?,
           status = ?, updated_at = datetime('now')
       WHERE id = ?`
    ).run(
      nextTitle,
      abstract?.trim() ? abstract.trim().slice(0, 6000) : sub.abstract,
      keywords !== undefined ? String(keywords).trim().slice(0, 400) : sub.keywords,
      bodyText !== undefined ? String(bodyText).trim().slice(0, 60000) : sub.body_text,
      newFileId,
      newFileName,
      nextStatus,
      id
    );

    logAudit({
      actorId: req.user!.id,
      actorName: req.user!.fullName,
      actorRole: req.user!.role,
      action: wasDraft ? 'manuscript_submitted' : 'manuscript_revised',
      entityType: 'submission',
      entityId: sub.tracking_id,
      details: { revisionNotes: String(revisionNotes || '') },
    });

    if (wasDraft) {
      await sendJournalEmail({
        to: req.user!.email,
        recipientRole: 'author',
        subject: `Manuscript Submission Confirmation (${sub.tracking_id}) — ${BRAND.fullName}`,
        templateKey: 'manuscript_submission_confirmation',
        heading: 'Manuscript Submission Received',
        lines: [
          `Dear ${req.user!.fullName},`,
          `Thank you for finalizing and submitting your work to ${BRAND.fullName} (${BRAND.abbreviation}).`,
          `Tracking ID: ${sub.tracking_id}`,
          `Title: ${nextTitle}`,
          `Category: ${sub.category}`,
          'Your submission has entered initial editorial screening. You will be notified of peer review and editorial decisions via email and your Author Dashboard.',
        ],
        ctaLabel: 'Track Manuscript in Author Dashboard',
        ctaPath: '/dashboard/author',
      });

      await notifyFounderActivity({
        prefKey: 'manuscript_submission',
        activityType: `New Manuscript Submission (${sub.tracking_id})`,
        userName: req.user!.fullName,
        userEmail: req.user!.email,
        itemTitle: nextTitle,
        extraDetails: `Category: ${sub.category} · Tracking ID: ${sub.tracking_id}`,
        dashboardPath: '/founder-console',
      });
    }

    res.json({
      message: wasDraft
        ? `Manuscript submitted successfully. Tracking ID: ${sub.tracking_id}`
        : 'Revised manuscript resubmitted successfully for editorial review.',
      status: nextStatus,
    });
  }
);

app.delete('/api/author/submissions/:id', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid submission ID.' });
    return;
  }

  const sub = db.prepare('SELECT * FROM submissions WHERE id = ?').get(id) as any;
  if (!sub) {
    res.status(404).json({ error: 'Draft not found.' });
    return;
  }
  if (sub.author_id !== req.user!.id) {
    res.status(403).json({ error: 'You may only delete your own drafts.' });
    return;
  }
  if (sub.status !== 'draft') {
    res.status(400).json({ error: 'Only unsubmitted drafts can be deleted.' });
    return;
  }

  db.prepare('DELETE FROM submissions WHERE id = ? AND author_id = ? AND status = ?').run(
    id,
    req.user!.id,
    'draft'
  );

  logAudit({
    actorId: req.user!.id,
    actorName: req.user!.fullName,
    actorRole: req.user!.role,
    action: 'submission_draft_deleted',
    entityType: 'submission',
    entityId: sub.tracking_id,
    details: { title: sub.title },
  });

  res.json({
    message: `Draft "${sub.title}" deleted successfully.`,
    deletedId: id,
  });
});

// ================================
// EDITOR & REVIEWER DASHBOARD ROUTES
// ================================
app.get(
  '/api/editor/submissions',
  requireRoles('founder', 'managing_editor', 'editor', 'reviewer'),
  (req, res) => {
    const user = req.user!;
    const allSubs = db
      .prepare(
        `SELECT s.*, ji.volume, ji.issue_number
         FROM submissions s
         LEFT JOIN journal_issues ji ON ji.id = s.issue_id
         WHERE s.status != 'draft'
         ORDER BY s.updated_at DESC`
      )
      .all() as any[];

    const permitted = allSubs
      .filter((s) => {
        if (user.role === 'founder' || user.role === 'managing_editor') return true;
        if (s.assigned_editor_id === user.id || s.assigned_reviewer_id === user.id) return true;
        if (user.role === 'reviewer') return false; // Reviewers only see explicitly assigned papers
        return canEditorHandleContentType(user.role, user.permissions, s.content_type);
      })
      .map((s) => ({
        ...s,
        // Preserve double-blind review for reviewers on non-published manuscripts
        author_name:
          user.role === 'reviewer' && s.status !== 'published'
            ? 'Anonymous (Double-Blind Peer Review)'
            : s.author_name,
        author_email:
          user.role === 'reviewer' && s.status !== 'published' ? '' : s.author_email,
        co_authors:
          user.role === 'reviewer' && s.status !== 'published'
            ? []
            : parseJsonSafe<string[]>(s.co_authors_json, []),
      }));

    res.json({ submissions: permitted, permissions: user.permissions });
  }
);

app.post(
  '/api/editor/submissions/:id/review',
  requireRoles('founder', 'managing_editor', 'editor', 'reviewer'),
  async (req, res) => {
    const user = req.user!;
    const id = Number(req.params.id);
    const sub = db.prepare('SELECT * FROM submissions WHERE id = ?').get(id) as any;
    if (!sub) {
      res.status(404).json({ error: 'Submission not found.' });
      return;
    }

    const allowed =
      user.role === 'founder' ||
      user.role === 'managing_editor' ||
      sub.assigned_editor_id === user.id ||
      sub.assigned_reviewer_id === user.id ||
      (user.role === 'editor' &&
        canEditorHandleContentType(user.role, user.permissions, sub.content_type));

    if (!allowed) {
      res.status(403).json({ error: 'You are not assigned or permitted to review this content type.' });
      return;
    }

    const { status, recommendation, comments } = req.body ?? {};
    const nextStatus = status as SubmissionStatus;
    if (!canRoleSetStatus(user.role, nextStatus)) {
      res.status(403).json({
        error:
          'Editors and reviewers cannot directly publish or finalize rejection without Founder approval. Forward your recommendation to the Founder.',
      });
      return;
    }

    const isReviewerOnly = user.role === 'reviewer';
    db.prepare(
      `UPDATE submissions
       SET status = ?,
           editor_recommendation = CASE WHEN ? != '' THEN ? ELSE editor_recommendation END,
           editor_comments = CASE WHEN ? = 0 THEN ? ELSE editor_comments END,
           reviewer_comments = CASE WHEN ? = 1 THEN ? ELSE reviewer_comments END,
           updated_at = datetime('now')
       WHERE id = ?`
    ).run(
      nextStatus,
      String(recommendation || '').trim(),
      String(recommendation || '').trim(),
      isReviewerOnly ? 1 : 0,
      String(comments || '').trim().slice(0, 4000),
      isReviewerOnly ? 1 : 0,
      String(comments || '').trim().slice(0, 4000),
      id
    );

    logAudit({
      actorId: user.id,
      actorName: user.fullName,
      actorRole: user.role,
      action: `editor_review_${nextStatus}`,
      entityType: 'submission',
      entityId: sub.tracking_id,
      details: { recommendation: recommendation || '', nextStatus },
    });

    if (nextStatus === 'revision_required') {
      await sendJournalEmail({
        to: sub.author_email,
        recipientRole: 'author',
        subject: `Revision Requested (${sub.tracking_id}) — ${BRAND.fullName}`,
        templateKey: 'manuscript_revision_request',
        heading: 'Editorial Revision Request',
        lines: [
          `Dear ${sub.author_name},`,
          `Following review of your submission "${sub.title}" (${sub.tracking_id}), the editorial team has requested revisions before final consideration.`,
          `Editorial Comments: ${String(comments || 'Please review the feedback in your Author Dashboard.')}`,
        ],
        ctaLabel: 'Upload Revised Manuscript',
        ctaPath: '/dashboard/author',
      });
    }

    res.json({ message: 'Editorial review recorded and forwarded.' });
  }
);

// ================================
// PRIVATE FOUNDER CONTROL PANEL ROUTES (STRICTLY FOUNDER ONLY)
// ================================
app.get('/api/founder/overview', requireRoles('founder'), (_req, res) => {
  const submissions = db
    .prepare(
      `SELECT s.*, ji.volume, ji.issue_number,
              eu.full_name as assigned_editor_name,
              ru.full_name as assigned_reviewer_name
       FROM submissions s
       LEFT JOIN journal_issues ji ON ji.id = s.issue_id
       LEFT JOIN users eu ON eu.id = s.assigned_editor_id
       LEFT JOIN users ru ON ru.id = s.assigned_reviewer_id
       ORDER BY s.updated_at DESC`
    )
    .all()
    .map((s: any) => ({
      ...s,
      co_authors: parseJsonSafe<string[]>(s.co_authors_json, []),
      revisions: db
        .prepare('SELECT * FROM submission_revisions WHERE submission_id = ? ORDER BY version_number DESC')
        .all(s.id),
    }));

  const users = db
    .prepare(
      `SELECT id, email, full_name, role, permissions_json, affiliation, bio, photo_file_id, status, created_at, last_login_at
       FROM users ORDER BY created_at DESC`
    )
    .all()
    .map((u: any) => ({
      ...mapUserRow(u),
      createdAt: u.created_at,
      lastLoginAt: u.last_login_at,
    }));

  const issues = db
    .prepare(
      `SELECT ji.*,
         (SELECT COUNT(*) FROM submissions s WHERE s.issue_id = ji.id AND s.status = 'published') as paper_count
       FROM journal_issues ji ORDER BY volume DESC, issue_number DESC`
    )
    .all();

  const applications = db
    .prepare('SELECT * FROM editorial_applications ORDER BY created_at DESC')
    .all()
    .map((a: any) => ({
      ...a,
      assigned_permissions: parseJsonSafe<string[]>(a.assigned_permissions_json, []),
      activation_token_hash: undefined,
    }));

  const visibilityOrders = db
    .prepare('SELECT * FROM visibility_orders ORDER BY created_at DESC')
    .all()
    .map((o: any) => ({
      ...o,
      platforms: parseJsonSafe<string[]>(o.platforms_json, []),
    }));

  const announcements = db
    .prepare('SELECT * FROM announcements ORDER BY created_at DESC')
    .all();

  const contactMessages = db
    .prepare('SELECT * FROM contact_messages ORDER BY created_at DESC LIMIT 50')
    .all();

  const internshipSignups = db
    .prepare('SELECT * FROM internship_interest ORDER BY created_at DESC LIMIT 100')
    .all();

  const emailLogs = db
    .prepare('SELECT * FROM email_logs ORDER BY created_at DESC LIMIT 100')
    .all();

  const auditLogs = db
    .prepare('SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 150')
    .all();

  const settings = getAllSettings();
  const notificationPrefs = {
    ...DEFAULT_NOTIFICATION_PREFS,
    ...parseJsonSafe(settings.notification_prefs_json || '{}', {}),
  };

  res.json({
    submissions,
    users,
    issues,
    applications,
    visibilityOrders,
    announcements,
    contactMessages,
    internshipSignups,
    emailLogs,
    auditLogs,
    smtpConfigured: isSmtpConfigured(),
    settings: {
      editorialEmail: settings.editorial_email || BRAND.defaultEditorialEmail,
      founderEmail: settings.founder_email || '',
      founderBio: settings.founder_bio || '',
      founderWebsite: settings.founder_website || '',
      founderLinkedin: settings.founder_linkedin || '',
      founderOrcid: settings.founder_orcid || '',
      founderPhotoFileId: settings.founder_photo_file_id || '',
      issnNotice: settings.issn_notice || BRAND.issn,
      callForPapersActive: settings.call_for_papers_active !== 'false',
      callForPapersDeadline: settings.call_for_papers_deadline || '',
      callForPapersSummary: settings.call_for_papers_summary || '',
      paymentInstructions: settings.payment_instructions || '',
      notificationPrefs,
    },
  });
});

app.post('/api/founder/submissions/:id/action', requireRoles('founder'), async (req, res) => {
  const id = Number(req.params.id);
  const sub = db.prepare('SELECT * FROM submissions WHERE id = ?').get(id) as any;
  if (!sub) {
    res.status(404).json({ error: 'Submission not found.' });
    return;
  }

  const {
    action,
    founderNotes,
    issueId,
    scheduledPublishAt,
    assignedEditorId,
    assignedReviewerId,
    editedTitle,
    editedAbstract,
    editedBodyText,
    authorBio,
    publicationTier,
    paymentStatus,
    isDailyNews,
    newsDate,
  } = req.body ?? {};

  let nextStatus: SubmissionStatus = sub.status;
  let publishedAt: string | null = sub.published_at;
  let schedAt: string | null = sub.scheduled_publish_at;

  switch (action) {
    case 'approve_publish':
      nextStatus = 'published';
      publishedAt = new Date().toISOString();
      break;
    case 'approve_schedule':
      nextStatus = 'approved_scheduled';
      schedAt = scheduledPublishAt ? String(scheduledPublishAt) : new Date().toISOString();
      break;
    case 'request_revision':
      nextStatus = 'revision_required';
      break;
    case 'reject':
      nextStatus = 'rejected';
      break;
    case 'return_to_editor':
      nextStatus = 'under_review';
      break;
    case 'save_draft':
      nextStatus = 'draft';
      break;
    case 'assign_editorial':
      if (sub.status === 'submitted') nextStatus = 'under_review';
      break;
    case 'update_details':
      break;
    default:
      res.status(400).json({ error: 'Invalid approval action.' });
      return;
  }

  const resolvedIssueId =
    issueId !== undefined && issueId !== '' ? Number(issueId) : sub.issue_id;
  const resolvedEditorId =
    assignedEditorId !== undefined
      ? assignedEditorId === '' || assignedEditorId === null
        ? null
        : Number(assignedEditorId)
      : sub.assigned_editor_id;
  const resolvedReviewerId =
    assignedReviewerId !== undefined
      ? assignedReviewerId === '' || assignedReviewerId === null
        ? null
        : Number(assignedReviewerId)
      : sub.assigned_reviewer_id;
  const resolvedTier: PublicationTier =
    publicationTier === 'paid_visibility' || publicationTier === 'free_website'
      ? publicationTier
      : (sub.publication_tier as PublicationTier) || 'free_website';
  const validPaymentStatuses = [
    'not_applicable',
    'awaiting_payment',
    'submitted_pending_verification',
    'verified_paid',
  ];
  const resolvedPaymentStatus = validPaymentStatuses.includes(paymentStatus)
    ? paymentStatus
    : sub.payment_status || 'not_applicable';

  db.prepare(
    `UPDATE submissions
     SET status = ?,
         founder_notes = ?,
         issue_id = ?,
         scheduled_publish_at = ?,
         published_at = ?,
         assigned_editor_id = ?,
         assigned_reviewer_id = ?,
         title = ?,
         abstract = ?,
         body_text = ?,
         author_bio = ?,
         publication_tier = ?,
         payment_status = ?,
         is_daily_news = ?,
         news_date = ?,
         updated_at = datetime('now')
     WHERE id = ?`
  ).run(
    nextStatus,
    founderNotes !== undefined ? String(founderNotes).trim().slice(0, 4000) : sub.founder_notes,
    resolvedIssueId,
    schedAt,
    publishedAt,
    resolvedEditorId,
    resolvedReviewerId,
    editedTitle?.trim() ? editedTitle.trim().slice(0, 300) : sub.title,
    editedAbstract?.trim() ? editedAbstract.trim().slice(0, 6000) : sub.abstract,
    editedBodyText !== undefined ? String(editedBodyText).trim().slice(0, 60000) : sub.body_text,
    authorBio !== undefined ? String(authorBio).trim().slice(0, 2000) : sub.author_bio || '',
    resolvedTier,
    resolvedPaymentStatus,
    isDailyNews !== undefined ? (isDailyNews ? 1 : 0) : sub.is_daily_news || 0,
    newsDate !== undefined ? String(newsDate).trim().slice(0, 20) : sub.news_date || '',
    id
  );

  // If published, allow public reading/download of the attached final PDF file
  if (nextStatus === 'published' && sub.file_id) {
    db.prepare("UPDATE uploaded_files SET visibility = 'public_paper' WHERE id = ?").run(sub.file_id);
  } else if (nextStatus !== 'published' && sub.file_id) {
    db.prepare("UPDATE uploaded_files SET visibility = 'private' WHERE id = ?").run(sub.file_id);
  }

  logAudit({
    actorId: req.user!.id,
    actorName: req.user!.fullName,
    actorRole: 'founder',
    action: `founder_${action}`,
    entityType: 'submission',
    entityId: sub.tracking_id,
    details: {
      nextStatus,
      issueId: resolvedIssueId,
      assignedEditorId: resolvedEditorId,
      publicationTier: resolvedTier,
      paymentStatus: resolvedPaymentStatus,
    },
  });

  // Automated Author Notifications
  if (action === 'approve_publish') {
    await sendJournalEmail({
      to: sub.author_email,
      recipientRole: 'author',
      subject: `Published in ${BRAND.fullName} (${sub.tracking_id})`,
      templateKey: 'final_publication_confirmation',
      heading: 'Congratulations — Your Work Has Been Published',
      lines: [
        `Dear ${sub.author_name},`,
        `Your submission "${editedTitle?.trim() || sub.title}" (${sub.tracking_id}) has received final Founder approval and is now published in ${BRAND.fullName} (${BRAND.abbreviation}).`,
        founderNotes ? `Publisher's Note: ${String(founderNotes)}` : '',
      ].filter(Boolean),
      ctaLabel: 'View Published Paper',
      ctaPath: `/research/${sub.slug}`,
    });
  } else if (action === 'request_revision') {
    await sendJournalEmail({
      to: sub.author_email,
      recipientRole: 'author',
      subject: `Revision Requested (${sub.tracking_id}) — ${BRAND.fullName}`,
      templateKey: 'manuscript_revision_request',
      heading: 'Revision Requested by Editorial Office',
      lines: [
        `Dear ${sub.author_name},`,
        `Revisions have been requested for your manuscript "${sub.title}" (${sub.tracking_id}).`,
        `Notes: ${String(founderNotes || 'Please review notes inside your Author Dashboard.')}`,
      ],
      ctaLabel: 'Open Author Dashboard',
      ctaPath: '/dashboard/author',
    });
  } else if (action === 'reject') {
    await sendJournalEmail({
      to: sub.author_email,
      recipientRole: 'author',
      subject: `Editorial Decision (${sub.tracking_id}) — ${BRAND.fullName}`,
      templateKey: 'manuscript_rejected',
      heading: 'Editorial Decision Notification',
      lines: [
        `Dear ${sub.author_name},`,
        `Thank you for submitting "${sub.title}" (${sub.tracking_id}) to ${BRAND.fullName}. After careful editorial review, we are unable to accept this manuscript for publication at this time.`,
        founderNotes ? `Editorial Feedback: ${String(founderNotes)}` : '',
      ].filter(Boolean),
    });
  }

  res.json({ message: 'Submission updated successfully.', status: nextStatus });
});

// Founder Upload / Replace Final Published PDF for any submission
app.post(
  '/api/founder/submissions/:id/upload-pdf',
  requireRoles('founder'),
  pdfOnlyUpload.single('pdf'),
  (req, res) => {
    const id = Number(req.params.id);
    const sub = db.prepare('SELECT * FROM submissions WHERE id = ?').get(id) as any;
    if (!sub) {
      res.status(404).json({ error: 'Submission not found.' });
      return;
    }
    if (!req.file) {
      res.status(400).json({ error: 'Please select a PDF (.pdf) file to attach.' });
      return;
    }

    const visibility = sub.status === 'published' ? 'public_paper' : 'private';
    const saved = registerUploadedFile(req.file, req.user!.id, visibility);
    db.prepare(
      `UPDATE submissions SET file_id = ?, file_name = ?, updated_at = datetime('now') WHERE id = ?`
    ).run(saved.id, saved.originalName, id);

    const maxVer = (
      db
        .prepare('SELECT COALESCE(MAX(version_number), 0) as mv FROM submission_revisions WHERE submission_id = ?')
        .get(id) as { mv: number }
    ).mv;
    db.prepare(
      `INSERT INTO submission_revisions (submission_id, version_number, file_id, file_name, notes)
       VALUES (?, ?, ?, ?, 'Publisher final PDF uploaded')`
    ).run(id, maxVer + 1, saved.id, saved.originalName);

    logAudit({
      actorId: req.user!.id,
      actorName: req.user!.fullName,
      actorRole: 'founder',
      action: 'publisher_pdf_uploaded',
      entityType: 'submission',
      entityId: sub.tracking_id,
      details: { fileId: saved.id, fileName: saved.originalName },
    });

    res.json({
      fileId: saved.id,
      fileName: saved.originalName,
      message: `Published PDF "${saved.originalName}" uploaded and attached to ${sub.tracking_id}.`,
    });
  }
);

// Founder Direct Daily Legal News / Blog Publish
app.post(
  '/api/founder/daily-blog',
  requireRoles('founder'),
  docUpload.single('manuscript'),
  (req, res) => {
    const {
      title,
      category,
      abstract,
      bodyText,
      keywords,
      authorName,
      authorAffiliation,
      authorBio,
      newsDate,
      publicationTier = 'free_website',
    } = req.body ?? {};

    if (!title?.trim() || !isValidCategory(String(category || '')) || !abstract?.trim()) {
      res.status(400).json({ error: 'Title, legal category, and summary/abstract are required.' });
      return;
    }

    let fileId: string | null = null;
    let fileName = '';
    if (req.file) {
      const saved = registerUploadedFile(req.file, req.user!.id, 'public_paper');
      fileId = saved.id;
      fileName = saved.originalName;
    }

    const currentIssue = db
      .prepare('SELECT id FROM journal_issues WHERE is_current = 1 LIMIT 1')
      .get() as { id: number } | undefined;

    const trackingId = getNextTrackingId();
    const slug = getUniqueSlug(title.trim());
    const validTier: PublicationTier =
      publicationTier === 'paid_visibility' ? 'paid_visibility' : 'free_website';

    const insertRes = db
      .prepare(
        `INSERT INTO submissions (
          tracking_id, slug, author_id, author_name, author_email, author_affiliation, author_bio,
          co_authors_json, content_type, category, title, abstract, keywords, body_text,
          file_id, file_name, publication_tier, payment_status, is_daily_news, news_date,
          status, issue_id, published_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, '[]', 'legal_blog', ?, ?, ?, ?, ?, ?, ?, ?, 'not_applicable', 1, ?, 'published', ?, ?)`
      )
      .run(
        trackingId,
        slug,
        req.user!.id,
        String(authorName || req.user!.fullName).trim().slice(0, 120),
        req.user!.email,
        String(authorAffiliation || 'Editorial Desk, Aequivara International Law Review').trim().slice(0, 200),
        String(authorBio || getSetting('founder_bio', '')).trim().slice(0, 2000),
        category,
        title.trim().slice(0, 300),
        abstract.trim().slice(0, 6000),
        String(keywords || 'Daily Legal News, Aequivara International Law Review').trim().slice(0, 400),
        String(bodyText || '').trim().slice(0, 60000),
        fileId,
        fileName,
        validTier,
        String(newsDate || new Date().toISOString().slice(0, 10)).slice(0, 20),
        currentIssue?.id ?? null,
        new Date().toISOString()
      );

    logAudit({
      actorId: req.user!.id,
      actorName: req.user!.fullName,
      actorRole: 'founder',
      action: 'founder_daily_blog_published',
      entityType: 'submission',
      entityId: trackingId,
      details: { slug, title: title.trim() },
    });

    res.status(201).json({
      id: Number(insertRes.lastInsertRowid),
      trackingId,
      slug,
      message: `Daily Legal News / Blog published live (${trackingId}).`,
    });
  }
);

app.post('/api/founder/issues', requireRoles('founder'), (req, res) => {
  const { volume, issueNumber, title, seasonYear, publicationDate, coverSubtitle, editorialNote, isCurrent } =
    req.body ?? {};
  const vol = Number(volume);
  const iss = Number(issueNumber);
  if (!vol || !iss || !title?.trim() || !seasonYear?.trim()) {
    res.status(400).json({ error: 'Volume, Issue Number, Title, and Season/Year are required.' });
    return;
  }

  const tx = db.transaction(() => {
    if (isCurrent) {
      db.prepare('UPDATE journal_issues SET is_current = 0').run();
    }
    const r = db
      .prepare(
        `INSERT INTO journal_issues (volume, issue_number, title, season_year, publication_date, cover_subtitle, editorial_note, is_current, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'published')`
      )
      .run(
        vol,
        iss,
        title.trim().slice(0, 200),
        seasonYear.trim().slice(0, 80),
        String(publicationDate || new Date().toISOString().slice(0, 10)),
        String(coverSubtitle || '').trim().slice(0, 200),
        String(editorialNote || '').trim().slice(0, 2000),
        isCurrent ? 1 : 0
      );
    return Number(r.lastInsertRowid);
  });

  try {
    const newId = tx();
    logAudit({
      actorId: req.user!.id,
      actorName: req.user!.fullName,
      actorRole: 'founder',
      action: 'issue_created',
      entityType: 'journal_issue',
      entityId: newId,
      details: { volume: vol, issueNumber: iss, title: title.trim() },
    });
    res.status(201).json({ id: newId, message: `Volume ${vol}, Issue ${iss} created.` });
  } catch {
    res.status(409).json({ error: `Volume ${vol}, Issue ${iss} already exists.` });
  }
});

app.put('/api/founder/issues/:id/set-current', requireRoles('founder'), (req, res) => {
  const id = Number(req.params.id);
  const exists = db.prepare('SELECT id, volume, issue_number FROM journal_issues WHERE id = ?').get(id) as any;
  if (!exists) {
    res.status(404).json({ error: 'Journal issue not found.' });
    return;
  }
  const tx = db.transaction(() => {
    db.prepare('UPDATE journal_issues SET is_current = 0').run();
    db.prepare('UPDATE journal_issues SET is_current = 1 WHERE id = ?').run(id);
  });
  tx();
  logAudit({
    actorId: req.user!.id,
    actorName: req.user!.fullName,
    actorRole: 'founder',
    action: 'current_issue_changed',
    entityType: 'journal_issue',
    entityId: id,
    details: { volume: exists.volume, issueNumber: exists.issue_number },
  });
  res.json({ message: `Volume ${exists.volume}, Issue ${exists.issue_number} is now the Current Issue.` });
});

app.post('/api/founder/editorial-applications/:id/decision', requireRoles('founder'), async (req, res) => {
  const id = Number(req.params.id);
  const appRow = db.prepare('SELECT * FROM editorial_applications WHERE id = ?').get(id) as any;
  if (!appRow) {
    res.status(404).json({ error: 'Application not found.' });
    return;
  }

  const { decision, assignedRole = 'editor', assignedPermissions = [], reviewNotes = '' } = req.body ?? {};
  if (!['approved', 'rejected', 'info_requested'].includes(decision)) {
    res.status(400).json({ error: 'Invalid decision.' });
    return;
  }

  const safeRole: UserRole =
    assignedRole === 'managing_editor' || assignedRole === 'reviewer' ? assignedRole : 'editor';
  const safePerms = Array.isArray(assignedPermissions) ? assignedPermissions.map(String) : [];

  let activationToken: string | null = null;
  let tokenHash: string | null = null;
  let expiresAt: string | null = null;

  if (decision === 'approved') {
    activationToken = generateOpaqueToken(24);
    tokenHash = sha256(activationToken);
    expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
  }

  db.prepare(
    `UPDATE editorial_applications
     SET status = ?, assigned_role = ?, assigned_permissions_json = ?, review_notes = ?,
         activation_token_hash = ?, activation_expires_at = ?, updated_at = datetime('now')
     WHERE id = ?`
  ).run(
    decision,
    decision === 'approved' ? safeRole : '',
    JSON.stringify(decision === 'approved' ? safePerms : []),
    String(reviewNotes).trim().slice(0, 2000),
    tokenHash,
    expiresAt,
    id
  );

  logAudit({
    actorId: req.user!.id,
    actorName: req.user!.fullName,
    actorRole: 'founder',
    action: `editorial_application_${decision}`,
    entityType: 'editorial_application',
    entityId: appRow.reference_id,
    details: { assignedRole: safeRole, assignedPermissions: safePerms },
  });

  if (decision === 'approved' && activationToken) {
    await sendJournalEmail({
      to: appRow.email,
      recipientRole: 'applicant',
      subject: `Editorial Board Appointment & Account Activation — ${BRAND.fullName}`,
      templateKey: 'editor_application_approved',
      heading: 'Editorial Appointment Approved',
      lines: [
        `Dear ${appRow.full_name},`,
        `Founder & Publisher ${BRAND.founder} has approved your editorial application (${appRow.reference_id}) for ${BRAND.fullName} (${BRAND.abbreviation}).`,
        `Assigned Role: ${safeRole.replace('_', ' ')}`,
        `Activation Token: ${activationToken}`,
        reviewNotes ? `Notes: ${String(reviewNotes)}` : '',
        'Use the link below to set your password and activate your Editor Dashboard.',
      ].filter(Boolean),
      ctaLabel: 'Activate Editor Account',
      ctaPath: `/activate-editor?token=${encodeURIComponent(activationToken)}`,
    });
  } else if (decision === 'rejected') {
    await sendJournalEmail({
      to: appRow.email,
      recipientRole: 'applicant',
      subject: `Editorial Application Update (${appRow.reference_id}) — ${BRAND.fullName}`,
      templateKey: 'editor_application_rejected',
      heading: 'Editorial Application Update',
      lines: [
        `Dear ${appRow.full_name},`,
        `Thank you for your interest in joining the Editorial Board of ${BRAND.fullName}. At this stage, we are unable to move forward with your application (${appRow.reference_id}).`,
        reviewNotes ? `Notes: ${String(reviewNotes)}` : '',
      ].filter(Boolean),
    });
  } else if (decision === 'info_requested') {
    await sendJournalEmail({
      to: appRow.email,
      recipientRole: 'applicant',
      subject: `Additional Information Requested (${appRow.reference_id}) — ${BRAND.fullName}`,
      templateKey: 'editor_application_info_requested',
      heading: 'Additional Information Requested',
      lines: [
        `Dear ${appRow.full_name},`,
        `Before finalizing your editorial application (${appRow.reference_id}), the Founder has requested additional information:`,
        String(reviewNotes || 'Please contact the editorial office with supporting details.'),
      ],
    });
  }

  res.json({
    message: `Application marked as ${decision}.`,
    activationPath: activationToken ? `/activate-editor?token=${activationToken}` : null,
  });
});

app.put('/api/founder/users/:id', requireRoles('founder'), async (req, res) => {
  const id = Number(req.params.id);
  const target = db.prepare('SELECT * FROM users WHERE id = ?').get(id) as any;
  if (!target) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }
  if (target.role === 'founder') {
    res.status(403).json({ error: 'The Founder account cannot be suspended or demoted here.' });
    return;
  }

  const { role, permissions, status } = req.body ?? {};
  const allowedRoles: UserRole[] = ['managing_editor', 'editor', 'reviewer', 'author'];
  const nextRole = allowedRoles.includes(role) ? role : target.role;
  const nextStatus = status === 'suspended' || status === 'active' ? status : target.status;
  const nextPerms = Array.isArray(permissions) ? permissions.map(String) : parseJsonSafe(target.permissions_json, []);

  db.prepare('UPDATE users SET role = ?, permissions_json = ?, status = ? WHERE id = ?').run(
    nextRole,
    JSON.stringify(nextPerms),
    nextStatus,
    id
  );

  if (nextStatus === 'suspended') {
    db.prepare('DELETE FROM sessions WHERE user_id = ?').run(id);
  }

  logAudit({
    actorId: req.user!.id,
    actorName: req.user!.fullName,
    actorRole: 'founder',
    action: 'user_account_updated',
    entityType: 'user',
    entityId: id,
    details: { nextRole, nextStatus, nextPerms },
  });

  res.json({ message: 'Account updated.' });
});

app.put('/api/founder/visibility-orders/:id', requireRoles('founder'), async (req, res) => {
  const id = Number(req.params.id);
  const order = db.prepare('SELECT * FROM visibility_orders WHERE id = ?').get(id) as any;
  if (!order) {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }

  const { paymentStatus, fulfillmentStatus, adminNotes, notifyAuthor } = req.body ?? {};
  const validPay = ['pending_verification', 'verified_paid', 'refunded'].includes(paymentStatus)
    ? paymentStatus
    : order.payment_status;
  const validFul = ['received', 'in_progress', 'completed'].includes(fulfillmentStatus)
    ? fulfillmentStatus
    : order.fulfillment_status;

  db.prepare(
    `UPDATE visibility_orders
     SET payment_status = ?, fulfillment_status = ?, admin_notes = ?, updated_at = datetime('now')
     WHERE id = ?`
  ).run(validPay, validFul, String(adminNotes ?? order.admin_notes).trim().slice(0, 2000), id);

  logAudit({
    actorId: req.user!.id,
    actorName: req.user!.fullName,
    actorRole: 'founder',
    action: 'visibility_order_updated',
    entityType: 'visibility_order',
    entityId: order.reference_id,
    details: { paymentStatus: validPay, fulfillmentStatus: validFul },
  });

  if (notifyAuthor) {
    await sendJournalEmail({
      to: order.email,
      recipientRole: 'author',
      subject: `Research Visibility Assistance Update (${order.reference_id}) — ${BRAND.publisher}`,
      templateKey: 'visibility_order_update',
      heading: 'Research Visibility Assistance — Status Update',
      lines: [
        `Dear ${order.author_name},`,
        `Your Research Visibility Assistance order (${order.reference_id}) for "${order.paper_title}" has been updated.`,
        `Payment Status: ${validPay.replace('_', ' ')}`,
        `Assistance Progress: ${validFul.replace('_', ' ')}`,
        adminNotes ? `Notes & Links: ${String(adminNotes)}` : '',
      ].filter(Boolean),
    });
  }

  res.json({ message: 'Visibility assistance order updated.' });
});

app.post('/api/founder/announcements', requireRoles('founder'), (req, res) => {
  const { title, body, status = 'published' } = req.body ?? {};
  if (!title?.trim() || !body?.trim()) {
    res.status(400).json({ error: 'Announcement title and body are required.' });
    return;
  }
  const safeStatus = status === 'draft' ? 'draft' : 'published';
  const r = db
    .prepare('INSERT INTO announcements (title, body, status, created_by) VALUES (?, ?, ?, ?)')
    .run(title.trim().slice(0, 200), body.trim().slice(0, 3000), safeStatus, req.user!.id);

  logAudit({
    actorId: req.user!.id,
    actorName: req.user!.fullName,
    actorRole: 'founder',
    action: 'announcement_created',
    entityType: 'announcement',
    entityId: Number(r.lastInsertRowid),
    details: { status: safeStatus, title: title.trim() },
  });

  res.status(201).json({ id: Number(r.lastInsertRowid), message: 'Announcement saved.' });
});

app.put('/api/founder/announcements/:id', requireRoles('founder'), (req, res) => {
  const id = Number(req.params.id);
  const { status } = req.body ?? {};
  const safeStatus = status === 'draft' ? 'draft' : 'published';
  db.prepare('UPDATE announcements SET status = ? WHERE id = ?').run(safeStatus, id);
  res.json({ message: `Announcement set to ${safeStatus}.` });
});

app.put('/api/founder/settings', requireRoles('founder'), (req, res) => {
  const {
    editorialEmail,
    founderEmail,
    founderBio,
    founderWebsite,
    founderLinkedin,
    founderOrcid,
    callForPapersActive,
    callForPapersDeadline,
    callForPapersSummary,
    paymentInstructions,
    notificationPrefs,
  } = req.body ?? {};

  if (editorialEmail && isValidEmail(String(editorialEmail))) {
    setSetting('editorial_email', String(editorialEmail).trim().toLowerCase());
  }
  if (founderEmail && isValidEmail(String(founderEmail))) {
    setSetting('founder_email', String(founderEmail).trim().toLowerCase());
  }
  if (founderBio !== undefined) {
    const cleanFounderBio = String(founderBio).trim().slice(0, 3000);
    setSetting('founder_bio', cleanFounderBio);
    db.prepare("UPDATE users SET bio = ? WHERE role = 'founder'").run(cleanFounderBio);
  }
  if (founderWebsite !== undefined) {
    setSetting('founder_website', sanitizeExternalUrl(String(founderWebsite)) || '');
  }
  if (founderLinkedin !== undefined) {
    setSetting('founder_linkedin', sanitizeExternalUrl(String(founderLinkedin)) || '');
  }
  if (founderOrcid !== undefined) {
    setSetting('founder_orcid', sanitizeExternalUrl(String(founderOrcid)) || '');
  }
  if (callForPapersActive !== undefined) {
    setSetting('call_for_papers_active', callForPapersActive ? 'true' : 'false');
  }
  if (callForPapersDeadline !== undefined) {
    setSetting('call_for_papers_deadline', String(callForPapersDeadline).trim().slice(0, 200));
  }
  if (callForPapersSummary !== undefined) {
    setSetting('call_for_papers_summary', String(callForPapersSummary).trim().slice(0, 1500));
  }
  if (paymentInstructions !== undefined) {
    setSetting('payment_instructions', String(paymentInstructions).trim().slice(0, 2000));
  }
  if (notificationPrefs && typeof notificationPrefs === 'object') {
    setSetting(
      'notification_prefs_json',
      JSON.stringify({ ...DEFAULT_NOTIFICATION_PREFS, ...notificationPrefs })
    );
  }

  logAudit({
    actorId: req.user!.id,
    actorName: req.user!.fullName,
    actorRole: 'founder',
    action: 'site_settings_updated',
    entityType: 'site_settings',
    entityId: 'global',
  });

  res.json({ message: 'Journal settings saved successfully.' });
});

app.post(
  '/api/founder/photo',
  requireRoles('founder'),
  photoUpload.single('photo'),
  (req, res) => {
    if (!req.file) {
      res.status(400).json({ error: 'Please select a JPG, PNG, or WEBP photograph.' });
      return;
    }
    const saved = registerUploadedFile(req.file, req.user!.id, 'public_paper');
    setSetting('founder_photo_file_id', saved.id);
    db.prepare("UPDATE users SET photo_file_id = ? WHERE role = 'founder'").run(saved.id);
    logAudit({
      actorId: req.user!.id,
      actorName: req.user!.fullName,
      actorRole: 'founder',
      action: 'founder_photo_updated',
      entityType: 'site_settings',
      entityId: saved.id,
    });
    res.json({ fileId: saved.id, message: 'Founder profile photograph updated.' });
  }
);

// Error handler for multer / unexpected API errors
app.use((err: unknown, req: Request, res: Response, next: NextFunction) => {
  if (req.path.startsWith('/api/')) {
    const message = err instanceof Error ? err.message : 'An unexpected server error occurred.';
    res.status(400).json({ error: message });
    return;
  }
  next(err);
});

// ================================
// VITE DEV MIDDLEWARE / PRODUCTION STATIC
// ================================
async function startServer() {
  const PORT = Number(process.env.PORT || 3000);
  const isProd = process.env.NODE_ENV === 'production';

  app.get('/api/workspace/capabilities', (_req, res) => {
    res.json({
      smtpConfigured: isSmtpConfigured(),
      adminSdkConfigured: false,
      adminSdkAdcConfigured: true,
      firebaseProjectId: FIREBASE_PROJECT_ID,
      invitationMode: 'firestore_team_invitations',
    });
  });

  app.post('/api/workspace/invitations/accept', async (req, res) => {
    const tokenHeader = req.headers.authorization;
    const idToken =
      tokenHeader && tokenHeader.startsWith('Bearer ') ? tokenHeader.slice(7).trim() : '';
    if (!idToken) {
      res.status(401).json({ error: 'Authentication required. Missing Firebase ID token.' });
      return;
    }

    let decoded;
    try {
      decoded = await adminAuth.verifyIdToken(idToken, true);
    } catch (err) {
      if (isIamOrCredentialError(err)) {
        const formatted = formatAdminSdkError(err, 'verifying team invitation');
        res.status(formatted.status).json({ error: formatted.message, code: formatted.code });
        return;
      }
      res.status(401).json({ error: 'Invalid or expired Firebase ID token.' });
      return;
    }

    const invitationId =
      typeof req.body?.invitationId === 'string' ? req.body.invitationId.trim() : '';
    const submittedToken = typeof req.body?.token === 'string' ? req.body.token.trim() : '';
    if (!invitationId || !submittedToken) {
      res.status(400).json({ error: 'invitationId and token are required.' });
      return;
    }

    try {
      const invRef = adminDb.collection('teamInvitations').doc(invitationId);
      const snap = await invRef.get();
      if (!snap.exists) {
        res.status(404).json({ error: 'Invitation not found.' });
        return;
      }
      const data = snap.data() || {};
      const authEmail = (decoded.email || '').trim().toLowerCase();
      if (!authEmail || String(data.inviteeEmail || '').toLowerCase() !== authEmail) {
        res.status(403).json({
          error: 'Your signed-in account email does not match this invitation recipient.',
        });
        return;
      }
      if (data.status !== 'pending') {
        res.status(409).json({ error: `Invitation is already ${String(data.status)}.` });
        return;
      }
      if (String(data.token || '') !== submittedToken) {
        res.status(403).json({ error: 'Invitation security token does not match.' });
        return;
      }
      const expiresAtMs =
        data.expiresAt instanceof Timestamp ? data.expiresAt.toMillis() : Number(data.expiresAt || 0);
      if (!expiresAtMs || expiresAtMs <= Date.now()) {
        res.status(410).json({ error: 'This invitation has expired.' });
        return;
      }

      const batch = adminDb.batch();
      batch.update(invRef, {
        status: 'accepted',
        acceptedByUid: decoded.uid,
        acceptedAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      });
      if (typeof data.ownerUid === 'string' && typeof data.memberId === 'string' && data.memberId) {
        batch.update(
          adminDb
            .collection('users')
            .doc(data.ownerUid)
            .collection('teamMembers')
            .doc(data.memberId),
          {
            status: 'active',
            acceptedByUid: decoded.uid,
            updatedAt: FieldValue.serverTimestamp(),
          }
        );
      }
      await batch.commit();
      res.json({ ok: true, invitationId, status: 'accepted' });
    } catch (err) {
      const formatted = formatAdminSdkError(err, 'accepting team invitation');
      res.status(formatted.status).json({ error: formatted.message, code: formatted.code });
    }
  });

  app.get('/robots.txt', (_req, res) => {
    const robots = buildRobotsTxt(CANONICAL_SITE_URL);
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.status(200).send(robots);
  });

  app.get('/sitemap.xml', async (_req, res) => {
    const sqliteEntries: Array<{
      path: string;
      lastmod: string | null;
      changefreq: string;
      priority: string;
    }> = [];
    try {
      const rows = db
        .prepare(
          `SELECT slug, published_at, updated_at
           FROM submissions
           WHERE status = 'published'`
        )
        .all() as Array<{ slug: string; published_at: string | null; updated_at: string | null }>;
      for (const row of rows) {
        const slug = sanitizePublicSlug(row.slug);
        if (!slug) continue;
        sqliteEntries.push({
          path: `/research/${encodeURIComponent(slug)}`,
          lastmod: normalizeLastMod(row.updated_at) || normalizeLastMod(row.published_at),
          changefreq: 'monthly',
          priority: '0.9',
        });
      }
    } catch {
      // Proceed cleanly with static + Firestore entries if SQLite table is unavailable
    }

    let firestoreEntries: Array<{
      path: string;
      lastmod: string | null;
      changefreq: string;
      priority: string;
    }> = [];
    try {
      firestoreEntries = await fetchPublishedFirestoreSitemapEntries({
        projectId: process.env.FIREBASE_PROJECT_ID || undefined,
        apiKey: process.env.VITE_FIREBASE_API_KEY || undefined,
        firestoreDatabaseId: process.env.FIREBASE_DATABASE_ID || undefined,
      });
    } catch {
      firestoreEntries = [];
    }

    const xml = buildSitemapXml(
      [...PUBLIC_STATIC_ROUTES, FOUNDING_EDITORIAL_ENTRY, ...sqliteEntries, ...firestoreEntries],
      CANONICAL_SITE_URL
    );
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=300, stale-while-revalidate=600');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.status(200).send(xml);
  });

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  if (!isProd) {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    const assetsDir = path.join(distDir, 'assets');
    if (fs.existsSync(assetsDir)) {
      app.use('/assets', express.static(assetsDir, { fallthrough: false }));
    }
    app.use(express.static(distDir));
    app.get(['/research/:slug', '/daily-blogs/:slug', '/legal-news/:slug'], async (req, res) => {
      const type = req.path.startsWith('/research/')
        ? 'research'
        : req.path.startsWith('/legal-news/')
          ? 'news'
          : 'blog';
      const slug = sanitizePublicSlug(String(req.params.slug || '')) || '';
      const indexPath = path.join(distDir, 'index.html');
      const baseHtml = fs.existsSync(indexPath) ? fs.readFileSync(indexPath, 'utf8') : '';
      const article = slug
        ? await fetchPublishedArticleMeta({
            type,
            slug,
            projectId: process.env.FIREBASE_PROJECT_ID || undefined,
            apiKey: process.env.VITE_FIREBASE_API_KEY || undefined,
            firestoreDatabaseId: process.env.FIREBASE_DATABASE_ID || undefined,
          }).catch(() => null)
        : null;
      const html = injectArticleMetaHtml(baseHtml, {
        type,
        slug,
        article,
        siteUrl: CANONICAL_SITE_URL,
      });
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.status(article ? 200 : 404).send(html);
    });
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Aequivara International Law Review (AILR) server running on http://localhost:${PORT}`);
  });
}

startServer();
