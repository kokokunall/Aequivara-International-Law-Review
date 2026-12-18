import nodemailer from 'nodemailer';
import { BRAND, DEFAULT_NOTIFICATION_PREFS, type NotificationPrefs } from '../src/lib/constants';
import { db, getSetting } from './db';

export interface EmailSendResult {
  loggedId: number;
  deliveryStatus: 'sent' | 'queued_no_smtp' | 'failed';
  errorMessage?: string;
}

export function isSmtpConfigured(): boolean {
  return Boolean(
    process.env.SMTP_HOST &&
      process.env.SMTP_USER &&
      process.env.SMTP_PASS
  );
}

function getAppBaseUrl(): string {
  return (process.env.APP_URL || 'http://localhost:3000').replace(/\/+$/, '');
}

function getNotificationPrefs(): NotificationPrefs {
  try {
    const raw = getSetting('notification_prefs_json', '');
    if (!raw) return DEFAULT_NOTIFICATION_PREFS;
    return { ...DEFAULT_NOTIFICATION_PREFS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_NOTIFICATION_PREFS;
  }
}

export function getFounderNotificationEmail(): string {
  const dbSetting = getSetting('founder_email', '').trim();
  if (dbSetting) return dbSetting;
  if (process.env.FOUNDER_EMAIL?.trim()) return process.env.FOUNDER_EMAIL.trim();
  const founderRow = db
    .prepare("SELECT email FROM users WHERE role = 'founder' LIMIT 1")
    .get() as { email: string } | undefined;
  if (founderRow?.email) return founderRow.email;
  return getSetting('editorial_email', BRAND.defaultEditorialEmail);
}

function buildHtmlEnvelope(title: string, bodyLines: string[], ctaLabel?: string, ctaUrl?: string): string {
  const editorialEmail = getSetting('editorial_email', BRAND.defaultEditorialEmail);
  const safeLines = bodyLines
    .map(
      (line) =>
        `<p style="margin:0 0 12px;color:#1F2937;font-size:15px;line-height:1.6;">${escapeHtml(line)}</p>`
    )
    .join('');
  const ctaBlock =
    ctaLabel && ctaUrl
      ? `<p style="margin:24px 0;"><a href="${escapeHtml(ctaUrl)}" style="display:inline-block;padding:12px 24px;background:#0B192C;color:#F8F5EE;text-decoration:none;font-weight:600;border:1px solid #C8A45D;">${escapeHtml(ctaLabel)}</a></p>`
      : '';

  return `
    <div style="font-family:Georgia,serif;background:#FAF8F3;padding:32px 16px;">
      <div style="max-width:620px;margin:0 auto;background:#FFFFFF;border:1px solid #E5DFD3;">
        <div style="background:#0B192C;padding:24px 28px;border-bottom:2px solid #C8A45D;">
          <div style="color:#C8A45D;font-size:11px;letter-spacing:2px;text-transform:uppercase;font-family:Arial,sans-serif;">${BRAND.publisher}</div>
          <div style="color:#FAF8F3;font-size:24px;font-weight:700;margin-top:4px;">${BRAND.fullName} (${BRAND.abbreviation})</div>
          <div style="color:#E8D9B5;font-size:12px;font-style:italic;margin-top:2px;">${BRAND.tagline}</div>
        </div>
        <div style="padding:28px;font-family:Arial,Helvetica,sans-serif;">
          <h2 style="margin:0 0 16px;color:#0B192C;font-family:Georgia,serif;font-size:22px;">${escapeHtml(title)}</h2>
          ${safeLines}
          ${ctaBlock}
        </div>
        <div style="padding:16px 28px;background:#FAF8F3;border-top:1px solid #E5DFD3;font-family:Arial,sans-serif;font-size:12px;color:#5B6676;">
          <div>${BRAND.fullName} (${BRAND.abbreviation}) · Published by ${BRAND.publisher}</div>
          <div>Founder &amp; Publisher: ${BRAND.founder}${BRAND.issn && !/to be assigned/i.test(BRAND.issn) ? ` · ISSN: ${BRAND.issn}` : ''} · Editorial Office: ${escapeHtml(editorialEmail)}</div>
        </div>
      </div>
    </div>
  `;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export async function sendJournalEmail(params: {
  to: string;
  recipientRole: 'founder' | 'author' | 'editor' | 'applicant' | 'user';
  subject: string;
  templateKey: string;
  heading: string;
  lines: string[];
  ctaLabel?: string;
  ctaPath?: string;
}): Promise<EmailSendResult> {
  const ctaUrl = params.ctaPath ? `${getAppBaseUrl()}${params.ctaPath}` : undefined;
  const textBody = [
    `${BRAND.fullName} (${BRAND.abbreviation}) — ${BRAND.tagline}`,
    '',
    params.heading,
    '',
    ...params.lines,
    ctaUrl ? `\nLink: ${ctaUrl}` : '',
    '',
    `Published by ${BRAND.publisher} | Founder & Publisher: ${BRAND.founder}`,
  ].join('\n');

  const htmlBody = buildHtmlEnvelope(params.heading, params.lines, params.ctaLabel, ctaUrl);
  const preview = params.lines.join(' ').slice(0, 380);

  let deliveryStatus: 'sent' | 'queued_no_smtp' | 'failed' = 'queued_no_smtp';
  let errorMessage = '';

  if (isSmtpConfigured()) {
    try {
      const transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT || 587),
        secure: process.env.SMTP_SECURE === 'true',
        auth: {
          user: process.env.SMTP_USER,
          pass: process.env.SMTP_PASS,
        },
      });
      const fromAddress =
        process.env.SMTP_FROM ||
        `${BRAND.fullName} <${getSetting('editorial_email', BRAND.defaultEditorialEmail)}>`;
      await transporter.sendMail({
        from: fromAddress,
        to: params.to,
        subject: params.subject,
        text: textBody,
        html: htmlBody,
      });
      deliveryStatus = 'sent';
    } catch (err) {
      deliveryStatus = 'failed';
      errorMessage = err instanceof Error ? err.message : 'SMTP delivery failed';
    }
  }

  const res = db
    .prepare(
      `INSERT INTO email_logs (recipient_email, recipient_role, subject, template_key, body_preview, delivery_status, error_message)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      params.to,
      params.recipientRole,
      params.subject,
      params.templateKey,
      preview,
      deliveryStatus,
      errorMessage
    );

  return {
    loggedId: Number(res.lastInsertRowid),
    deliveryStatus,
    errorMessage: errorMessage || undefined,
  };
}

export async function notifyFounderActivity(params: {
  prefKey: keyof NotificationPrefs;
  activityType: string;
  userName: string;
  userEmail: string;
  itemTitle?: string;
  extraDetails?: string;
  dashboardPath?: string;
}): Promise<void> {
  // Strictly send Founder notifications ONLY for editorial applications and manuscript submissions
  if (params.prefKey !== 'editor_application' && params.prefKey !== 'manuscript_submission') {
    return;
  }

  const prefs = getNotificationPrefs();
  if (!prefs[params.prefKey]) return;

  const founderEmail = getFounderNotificationEmail();
  if (!founderEmail) return;

  const timestamp = new Date().toISOString().replace('T', ' ').slice(0, 19) + ' UTC';
  const lines = [
    `Activity Type: ${params.activityType}`,
    `Applicant / Author Name: ${params.userName}`,
    `Email: ${params.userEmail}`,
    `Date & Time: ${timestamp}`,
  ];
  if (params.itemTitle) {
    lines.push(`Position / Manuscript Title: ${params.itemTitle}`);
  }
  if (params.extraDetails) {
    lines.push(`Details: ${params.extraDetails}`);
  }

  await sendJournalEmail({
    to: founderEmail,
    recipientRole: 'founder',
    subject: `[AILR Founder Alert] ${params.activityType}${params.itemTitle ? ` — ${params.itemTitle}` : ''}`,
    templateKey: `founder_${params.prefKey}`,
    heading: `Founder Notification: ${params.activityType}`,
    lines,
    ctaLabel: 'Open Founder Console',
    ctaPath: params.dashboardPath || '/founder-console',
  });
}
