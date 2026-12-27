import Database from 'better-sqlite3';
import fs from 'fs';
import path from 'path';
import {
  BRAND,
  DEFAULT_NOTIFICATION_PREFS,
} from '../src/lib/constants';
import { DESIGNATED_FOUNDER_EMAIL } from './founderPolicy';

const DATA_DIR = path.resolve(process.cwd(), 'data');
export const UPLOADS_DIR = path.resolve(DATA_DIR, 'uploads');
const DB_PATH = path.resolve(DATA_DIR, 'jurisnova.db');

fs.mkdirSync(UPLOADS_DIR, { recursive: true });

export const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

export function initializeDatabase(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE,
      full_name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'author',
      permissions_json TEXT NOT NULL DEFAULT '[]',
      affiliation TEXT NOT NULL DEFAULT '',
      bio TEXT NOT NULL DEFAULT '',
      photo_file_id TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'active',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      last_login_at TEXT
    );

    CREATE TABLE IF NOT EXISTS sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      token_hash TEXT NOT NULL UNIQUE,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      expires_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS email_otps (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL,
      code_hash TEXT NOT NULL,
      magic_token_hash TEXT NOT NULL DEFAULT '',
      purpose TEXT NOT NULL,
      pending_name TEXT NOT NULL DEFAULT '',
      pending_affiliation TEXT NOT NULL DEFAULT '',
      expires_at TEXT NOT NULL,
      used_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS uploaded_files (
      id TEXT PRIMARY KEY,
      stored_name TEXT NOT NULL UNIQUE,
      original_name TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      size_bytes INTEGER NOT NULL,
      owner_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      visibility TEXT NOT NULL DEFAULT 'private',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS journal_issues (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      volume INTEGER NOT NULL,
      issue_number INTEGER NOT NULL,
      title TEXT NOT NULL,
      season_year TEXT NOT NULL,
      publication_date TEXT NOT NULL,
      cover_subtitle TEXT NOT NULL DEFAULT '',
      editorial_note TEXT NOT NULL DEFAULT '',
      is_current INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'published',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(volume, issue_number)
    );

    CREATE TABLE IF NOT EXISTS submissions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tracking_id TEXT NOT NULL UNIQUE,
      slug TEXT NOT NULL UNIQUE,
      author_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      author_name TEXT NOT NULL,
      author_email TEXT NOT NULL,
      author_affiliation TEXT NOT NULL DEFAULT '',
      author_bio TEXT NOT NULL DEFAULT '',
      co_authors_json TEXT NOT NULL DEFAULT '[]',
      content_type TEXT NOT NULL DEFAULT 'research_paper',
      category TEXT NOT NULL,
      title TEXT NOT NULL,
      abstract TEXT NOT NULL,
      keywords TEXT NOT NULL DEFAULT '',
      body_text TEXT NOT NULL DEFAULT '',
      file_id TEXT REFERENCES uploaded_files(id) ON DELETE SET NULL,
      file_name TEXT NOT NULL DEFAULT '',
      publication_tier TEXT NOT NULL DEFAULT 'free_website',
      payment_status TEXT NOT NULL DEFAULT 'not_applicable',
      payment_reference TEXT NOT NULL DEFAULT '',
      payment_date TEXT NOT NULL DEFAULT '',
      payment_mode TEXT NOT NULL DEFAULT '',
      payment_receipt_file_id TEXT REFERENCES uploaded_files(id) ON DELETE SET NULL,
      is_daily_news INTEGER NOT NULL DEFAULT 0,
      news_date TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'submitted',
      assigned_editor_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      assigned_reviewer_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      editor_recommendation TEXT NOT NULL DEFAULT '',
      editor_comments TEXT NOT NULL DEFAULT '',
      reviewer_comments TEXT NOT NULL DEFAULT '',
      founder_notes TEXT NOT NULL DEFAULT '',
      issue_id INTEGER REFERENCES journal_issues(id) ON DELETE SET NULL,
      scheduled_publish_at TEXT,
      published_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS submission_revisions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      submission_id INTEGER NOT NULL REFERENCES submissions(id) ON DELETE CASCADE,
      version_number INTEGER NOT NULL,
      file_id TEXT REFERENCES uploaded_files(id) ON DELETE SET NULL,
      file_name TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS editorial_applications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      reference_id TEXT NOT NULL UNIQUE,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL,
      designation TEXT NOT NULL,
      qualifications TEXT NOT NULL,
      institution TEXT NOT NULL,
      specialisations TEXT NOT NULL,
      experience TEXT NOT NULL,
      cv_file_id TEXT REFERENCES uploaded_files(id) ON DELETE SET NULL,
      cv_file_name TEXT NOT NULL DEFAULT '',
      statement TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      assigned_role TEXT NOT NULL DEFAULT '',
      assigned_permissions_json TEXT NOT NULL DEFAULT '[]',
      review_notes TEXT NOT NULL DEFAULT '',
      activation_token_hash TEXT,
      activation_expires_at TEXT,
      activated_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS visibility_orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      reference_id TEXT NOT NULL UNIQUE,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      author_name TEXT NOT NULL,
      email TEXT NOT NULL,
      contact_number TEXT NOT NULL,
      paper_title TEXT NOT NULL,
      abstract TEXT NOT NULL,
      file_id TEXT REFERENCES uploaded_files(id) ON DELETE SET NULL,
      file_name TEXT NOT NULL DEFAULT '',
      platforms_json TEXT NOT NULL DEFAULT '[]',
      consent_confirmed INTEGER NOT NULL DEFAULT 0,
      payment_reference TEXT NOT NULL DEFAULT '',
      payment_receipt_file_id TEXT REFERENCES uploaded_files(id) ON DELETE SET NULL,
      amount_inr INTEGER NOT NULL DEFAULT 399,
      payment_status TEXT NOT NULL DEFAULT 'pending_verification',
      fulfillment_status TEXT NOT NULL DEFAULT 'received',
      admin_notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS internship_interest (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL,
      institution TEXT NOT NULL DEFAULT '',
      track TEXT NOT NULL DEFAULT 'Editorial & Legal Research Internship',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS announcements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'draft',
      created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS contact_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      subject TEXT NOT NULL,
      message TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'unread',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS email_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      recipient_email TEXT NOT NULL,
      recipient_role TEXT NOT NULL DEFAULT 'user',
      subject TEXT NOT NULL,
      template_key TEXT NOT NULL,
      body_preview TEXT NOT NULL,
      delivery_status TEXT NOT NULL DEFAULT 'queued_no_smtp',
      error_message TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      actor_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      actor_name TEXT NOT NULL,
      actor_role TEXT NOT NULL,
      action TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id TEXT NOT NULL,
      details_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS site_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS generated_manuscript_pdfs (
      manuscript_id TEXT PRIMARY KEY,
      slug TEXT NOT NULL DEFAULT '',
      content_hash TEXT NOT NULL,
      file_id TEXT NOT NULL REFERENCES uploaded_files(id) ON DELETE CASCADE,
      page_count INTEGER NOT NULL DEFAULT 1,
      publication_tier TEXT NOT NULL DEFAULT 'free_website',
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  runSchemaMigrations();
  seedInitialDefaults();
}

function ensureColumn(table: string, column: string, definition: string): void {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>;
  if (!cols.some((c) => c.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

function runSchemaMigrations(): void {
  ensureColumn('users', 'photo_file_id', "TEXT NOT NULL DEFAULT ''");
  ensureColumn('submissions', 'author_bio', "TEXT NOT NULL DEFAULT ''");
  ensureColumn('submissions', 'publication_tier', "TEXT NOT NULL DEFAULT 'free_website'");
  ensureColumn('submissions', 'payment_status', "TEXT NOT NULL DEFAULT 'not_applicable'");
  ensureColumn('submissions', 'payment_reference', "TEXT NOT NULL DEFAULT ''");
  ensureColumn('submissions', 'payment_date', "TEXT NOT NULL DEFAULT ''");
  ensureColumn('submissions', 'payment_mode', "TEXT NOT NULL DEFAULT ''");
  ensureColumn('submissions', 'payment_receipt_file_id', 'TEXT');
  ensureColumn('submissions', 'is_daily_news', 'INTEGER NOT NULL DEFAULT 0');
  ensureColumn('submissions', 'news_date', "TEXT NOT NULL DEFAULT ''");
  ensureColumn('visibility_orders', 'payment_receipt_file_id', 'TEXT');
  ensureColumn('visibility_orders', 'manuscript_content', "TEXT NOT NULL DEFAULT ''");
  ensureColumn('email_otps', 'magic_token_hash', "TEXT NOT NULL DEFAULT ''");
  ensureColumn('email_otps', 'pending_name', "TEXT NOT NULL DEFAULT ''");
  ensureColumn('email_otps', 'pending_affiliation', "TEXT NOT NULL DEFAULT ''");
}

function seedInitialDefaults(): void {
  const newFounderBio =
    "Kunal Koko is an Indian author, writer, and legal researcher, and the Founder & Publisher of Aequivara International Law Review (AILR), published under Koko Legal Publications. He is the author of It's Okk Koko – An Incomplete Tale, a literary work exploring emotions, relationships, and the complexities of incomplete stories. His debut book has achieved over 3,000 sales, reflecting its growing readership.\n\nAlongside his literary work, Kunal has authored 10 published articles in respected journals and legal publications, contributing to discussions on law, research, and contemporary issues. With a strong interest in legal scholarship, scholarly publishing, and meaningful writing, he aims to create opportunities for emerging researchers and promote intellectual expression through academic platforms.";

  const previousAequivaraFounderBio =
    "Kunal Koko is an Indian author, writer, and legal researcher, and the Founder & Publisher of Aequivara International Law Review (AILR), published under Koko Legal Publications. He is the author of It's Okk Koko – An Incomplete Tale, a literary work exploring emotions, relationships, and the complexities of incomplete stories. His debut book has achieved over 3,000 sales, reflecting its growing readership.\n\nAlongside his literary work, Kunal has authored 10 published articles in respected journals and legal publications, contributing to discussions on law, research, and contemporary issues. With a strong interest in legal scholarship, independent publishing, and meaningful writing, he aims to create opportunities for emerging researchers and promote intellectual expression through academic platforms.";

  const previousJurisNovaFounderBio =
    "Kunal Koko is an Indian author, writer, and legal researcher, and the Founder & Publisher of JurisNova Law Review (JNLR), published under Koko Legal Publications. He is the author of It's Okk Koko – An Incomplete Tale, a literary work exploring emotions, relationships, and the complexities of incomplete stories. His debut book has achieved over 3,000 sales, reflecting its growing readership.\n\nAlongside his literary work, Kunal has authored 10 published articles in respected journals and legal publications, contributing to discussions on law, research, and contemporary issues. With a strong interest in legal scholarship, independent publishing, and meaningful writing, he aims to create opportunities for emerging researchers and promote intellectual expression through academic platforms.";

  const legacyFounderBio =
    'Kunal Koko is the Founder and Publisher of Koko Legal Publications and JurisNova Law Review (JNLR). Driven by a commitment to accessible, principled, and independent legal publishing, he established JurisNova Law Review to create a dignified academic forum for rigorous legal scholarship, critical jurisprudence, and contemporary legal discourse.';

  const rawEnvEditorial = (process.env.EDITORIAL_EMAIL || '').trim();
  const isLegacyEditorialEnv =
    !rawEnvEditorial ||
    ['editorial@jurisnovalawreview.org', 'kunal2005singhh@gmail.com'].includes(
      rawEnvEditorial.toLowerCase()
    );
  const resolvedEditorialEmail = isLegacyEditorialEnv
    ? BRAND.defaultEditorialEmail
    : rawEnvEditorial;

  const defaultSettings: Record<string, string> = {
    editorial_email: resolvedEditorialEmail,
    founder_email: (process.env.FOUNDER_EMAIL || DESIGNATED_FOUNDER_EMAIL).toLowerCase(),
    founder_bio: newFounderBio,
    founder_website: '',
    founder_linkedin: '',
    founder_orcid: '',
    founder_photo_file_id: '',
    issn_notice: BRAND.issn,
    call_for_papers_active: 'true',
    call_for_papers_deadline: 'Rolling Submissions — Inaugural Volume 1, Issue 1',
    call_for_papers_summary:
      'Aequivara International Law Review invites original, unpublished research papers, case commentaries, legislative analyses, and legal articles from scholars, practitioners, and students of law across all fifteen core domains of legal research.',
    payment_instructions:
      `Website publication on Aequivara International Law Review is 100% FREE (₹0). For optional Platform Assistance, choose an individual service (SSRN ₹599, Academia.edu ₹299, Scribd ₹249, Zenodo ₹399, Figshare ₹399, Google Scholar Discoverability Guidance ₹249) or a combined package (Academic Sharing ₹499, Research Repository ₹699, Research Submission ₹1,099, Complete Research Visibility ₹1,699). Pay directly by scanning the UPI QR code, tapping "Pay via UPI App" (UPI ID: kunalgameing20050830@oksbi), or via Bank Transfer (IMPS/NEFT — email ${resolvedEditorialEmail} for bank account/IFSC if needed), then enter your UTR / Transaction Reference below.`,
    notification_prefs_json: JSON.stringify(DEFAULT_NOTIFICATION_PREFS),
  };

  const insertSetting = db.prepare(
    'INSERT OR IGNORE INTO site_settings (key, value) VALUES (?, ?)'
  );
  for (const [key, value] of Object.entries(defaultSettings)) {
    insertSetting.run(key, value);
  }

  // Upgrade legacy default founder_bio to Aequivara branding
  db.prepare(
    `UPDATE site_settings SET value = ? WHERE key = 'founder_bio' AND (value = ? OR value = ? OR value = ? OR value = '')`
  ).run(newFounderBio, legacyFounderBio, previousJurisNovaFounderBio, previousAequivaraFounderBio);

  // Sync Founder user row bio if present and empty/legacy
  db.prepare(
    `UPDATE users SET bio = ? WHERE role = 'founder' AND (bio = ? OR bio = ? OR bio = ? OR bio = '')`
  ).run(newFounderBio, legacyFounderBio, previousJurisNovaFounderBio, previousAequivaraFounderBio);

  // Refresh legacy Call for Papers summary & payment instructions if still holding old journal name
  db.prepare(
    `UPDATE site_settings SET value = ? WHERE key = 'call_for_papers_summary' AND value LIKE '%JurisNova Law Review%'`
  ).run(defaultSettings.call_for_papers_summary);

  db.prepare(
    `UPDATE site_settings SET value = ? WHERE key = 'payment_instructions' AND (value LIKE '%for the optional ₹399 External Platform Visibility Assistance service%' OR value LIKE '%₹399 per every 7%' OR value LIKE '%JurisNova Law Review%' OR LOWER(value) LIKE '%kunal2005singhh@gmail.com%' OR value LIKE '%Academic Sharing ₹699%' OR value LIKE '%Complete Research Visibility ₹1,799%')`
  ).run(defaultSettings.payment_instructions);

  // Sync notification preferences so only editorial applications & manuscript submissions notify Founder
  db.prepare(
    `UPDATE site_settings SET value = ? WHERE key = 'notification_prefs_json'`
  ).run(JSON.stringify(DEFAULT_NOTIFICATION_PREFS));

  // Migrate legacy editorial email if an existing database still has the old address
  db.prepare(
    `UPDATE site_settings SET value = ? WHERE key = 'editorial_email' AND LOWER(value) IN ('editorial@jurisnovalawreview.org', 'kunal2005singhh@gmail.com')`
  ).run(resolvedEditorialEmail);

  // Seed authentic Inaugural Issue (Volume 1, Issue 1) if no issues exist yet
  const inauguralIssueNote =
    'Volume 1, Issue 1 marks the official launch of Aequivara International Law Review (AILR), published by Koko Legal Publications. Submissions are open for double-blind peer review.';
  const issueCount = (
    db.prepare('SELECT COUNT(*) as cnt FROM journal_issues').get() as { cnt: number }
  ).cnt;

  let inauguralIssueId: number | null = null;
  if (issueCount === 0) {
    const res = db
      .prepare(
        `INSERT INTO journal_issues (
          volume, issue_number, title, season_year, publication_date,
          cover_subtitle, editorial_note, is_current, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, 1, 'published')`
      )
      .run(
        1,
        1,
        'Inaugural Issue — Foundations of Contemporary Legal Scholarship',
        '2026 · Volume I',
        '2026-01-15',
        'International Academic Legal Research & Jurisprudence',
        inauguralIssueNote
      );
    inauguralIssueId = Number(res.lastInsertRowid);
  } else {
    db.prepare(
      `UPDATE journal_issues SET editorial_note = ?, cover_subtitle = ? WHERE volume = 1 AND issue_number = 1 AND (editorial_note LIKE '%JurisNova Law Review%' OR cover_subtitle = 'Independent International Academic Legal Research & Jurisprudence')`
    ).run(
      inauguralIssueNote,
      'International Academic Legal Research & Jurisprudence'
    );
    const row = db
      .prepare('SELECT id FROM journal_issues WHERE is_current = 1 LIMIT 1')
      .get() as { id: number } | undefined;
    inauguralIssueId = row?.id ?? null;
  }

  // Seed ONLY the authentic Publisher's Inaugural Editorial Note by Kunal Koko
  // (No fake editors, no fake reviewers, no fake author submissions, no fake applications)
  const inauguralSlug = 'founding-editorial-note-aequivara-international-law-review';
  const legacyInauguralSlug = 'founding-editorial-note-jurisnova-law-review';
  const existingNote = db
    .prepare('SELECT id FROM submissions WHERE slug IN (?, ?)')
    .get(inauguralSlug, legacyInauguralSlug) as { id: number } | undefined;

  const inauguralTitle =
    'Founding Editorial Note: Advancing Justice Through Knowledge at Aequivara International Law Review';
  const inauguralAbstract =
    'This inaugural editorial note introduces the institutional mission, editorial independence, double-blind peer-review commitment, and scholarly scope of Aequivara International Law Review (AILR), inspired by the Latin ideal of equality, fairness, and justice, published by Koko Legal Publications.';
  const inauguralKeywords =
    'Aequivara International Law Review, AILR, Legal Scholarship, Jurisprudence, Editorial Independence, Open Legal Discourse';
  const inauguralBody = `Aequivara International Law Review (AILR) is established by Koko Legal Publications as an international academic legal research journal dedicated to advancing justice through knowledge and critical jurisprudential inquiry. Its name draws from the Latin concept of equality, fairness, and justice.

I. Institutional Purpose

Legal systems evolve through sustained dialogue between constitutional principles, statutory interpretation, judicial reasoning, and contemporary societal change. Aequivara International Law Review seeks to provide a transparent, rigorous, and internationally presentable forum where scholars, legal practitioners, researchers, and law students may engage with pressing questions of law across domestic, comparative, and international domains.

II. Commitment to Editorial Integrity

Every scholarly submission to Aequivara International Law Review undergoes structured editorial screening and double-blind peer review prior to final publication approval. Editorial decisions rest exclusively on originality, analytical depth, methodological clarity, and scholarly merit. Publication ethics, plagiarism standards, and clear conflict-of-interest safeguards govern every stage of the review workflow. Optional administrative services offered by Koko Legal Publications remain strictly separate from editorial decision-making and never influence manuscript evaluation.

III. Invitation to the Legal Community

With Volume 1, Issue 1, Aequivara International Law Review formally opens its pages to original research papers, legal articles, legislative commentaries, and analytical legal blogs across fifteen foundational and emerging areas of law. We invite contributors and prospective editorial board members to join in building a lasting repository of rigorous legal scholarship.`;

  if (!existingNote && inauguralIssueId) {
    db.prepare(
      `INSERT INTO submissions (
        tracking_id, slug, author_id, author_name, author_email, author_affiliation, author_bio,
        co_authors_json, content_type, category, title, abstract, keywords, body_text,
        publication_tier, payment_status, status, issue_id, published_at, created_at, updated_at
      ) VALUES (?, ?, NULL, ?, ?, ?, ?, '[]', 'legal_article', 'Jurisprudence', ?, ?, ?, ?, 'free_website', 'not_applicable', 'published', ?, ?, datetime('now'), datetime('now'))`
    ).run(
      'AILR-2026-0001',
      inauguralSlug,
      BRAND.founder,
      process.env.EDITORIAL_EMAIL || BRAND.defaultEditorialEmail,
      'Founder & Publisher, Koko Legal Publications',
      defaultSettings.founder_bio,
      inauguralTitle,
      inauguralAbstract,
      inauguralKeywords,
      inauguralBody,
      inauguralIssueId,
      '2026-01-15T00:00:00.000Z'
    );
  } else if (existingNote) {
    db.prepare(
      `UPDATE submissions
       SET tracking_id = CASE WHEN tracking_id = 'JNLR-2026-0001' THEN 'AILR-2026-0001' ELSE tracking_id END,
           title = CASE WHEN title LIKE '%JurisNova Law Review%' THEN ? ELSE title END,
           abstract = CASE WHEN abstract LIKE '%JurisNova Law Review%' THEN ? ELSE abstract END,
           keywords = CASE WHEN keywords LIKE '%JurisNova Law Review%' THEN ? ELSE keywords END,
           body_text = CASE WHEN body_text LIKE '%JurisNova Law Review%' OR body_text LIKE '%as an independent international academic legal research journal%' OR body_text LIKE '%independent legal scholarship%' THEN ? ELSE body_text END,
           author_email = CASE WHEN LOWER(author_email) = 'editorial@jurisnovalawreview.org' THEN ? ELSE author_email END,
           author_bio = CASE WHEN author_bio = '' OR author_bio = ? OR author_bio = ? OR author_bio = ? THEN ? ELSE author_bio END
       WHERE id = ?`
    ).run(
      inauguralTitle,
      inauguralAbstract,
      inauguralKeywords,
      inauguralBody,
      process.env.EDITORIAL_EMAIL || BRAND.defaultEditorialEmail,
      legacyFounderBio,
      previousJurisNovaFounderBio,
      previousAequivaraFounderBio,
      defaultSettings.founder_bio,
      existingNote.id
    );
  }

  // Seed initial public Call for Papers announcement if none exists
  const annCount = (
    db.prepare('SELECT COUNT(*) as cnt FROM announcements').get() as { cnt: number }
  ).cnt;
  const updatedCallBody =
    'Aequivara International Law Review (AILR) invites original manuscripts across Constitutional Law, Corporate Law, International Law, Cyber Law, Jurisprudence, and all 15 legal research categories. Website publication is free; authors may register and sign in with their email address to submit and track manuscripts.';
  if (annCount === 0) {
    db.prepare(
      `INSERT INTO announcements (title, body, status) VALUES (?, ?, 'published')`
    ).run(
      'Call for Papers — Volume 1, Issue 1 (Inaugural Issue)',
      updatedCallBody
    );
  } else {
    db.prepare(
      `UPDATE announcements SET body = ? WHERE body LIKE '%Google Sign-In%' OR body LIKE '%JurisNova Law Review%'`
    ).run(updatedCallBody);
  }
}

export function getSetting(key: string, fallback = ''): string {
  const row = db
    .prepare('SELECT value FROM site_settings WHERE key = ?')
    .get(key) as { value: string } | undefined;
  return row ? row.value : fallback;
}

export function setSetting(key: string, value: string): void {
  db.prepare(
    'INSERT INTO site_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
  ).run(key, value);
}

export function getAllSettings(): Record<string, string> {
  const rows = db
    .prepare('SELECT key, value FROM site_settings')
    .all() as { key: string; value: string }[];
  const out: Record<string, string> = {};
  for (const r of rows) out[r.key] = r.value;
  return out;
}

export function logAudit(params: {
  actorId?: number | null;
  actorName: string;
  actorRole: string;
  action: string;
  entityType: string;
  entityId: string | number;
  details?: Record<string, unknown>;
}): void {
  db.prepare(
    `INSERT INTO audit_logs (actor_id, actor_name, actor_role, action, entity_type, entity_id, details_json)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(
    params.actorId ?? null,
    params.actorName,
    params.actorRole,
    params.action,
    params.entityType,
    String(params.entityId),
    JSON.stringify(params.details ?? {})
  );
}
