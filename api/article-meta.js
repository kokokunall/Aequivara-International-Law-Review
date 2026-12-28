import fs from 'node:fs';
import path from 'node:path';
import {
  fetchPublishedArticleMeta,
  injectArticleMetaHtml,
} from './_articleMetaCore.js';
import { CANONICAL_SITE_URL, sanitizePublicSlug } from './_sitemapCore.js';

const FALLBACK_HTML = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
    <link rel="icon" type="image/png" sizes="64x64" href="/favicon.png" />
    <link rel="apple-touch-icon" href="/aequivara-logo-256.png" />
    <title>Aequivara International Law Review (AILR)</title>
  </head>
  <body style="margin:0;background-color:#FAF8F3;color:#161B24;">
    <div id="root"></div>
  </body>
</html>`;

async function loadBaseHtml(req) {
  const candidates = [
    path.resolve(process.cwd(), 'dist', 'index.html'),
    path.resolve(process.cwd(), 'index.html'),
  ];
  for (const candidate of candidates) {
    try {
      if (fs.existsSync(candidate)) {
        return fs.readFileSync(candidate, 'utf8');
      }
    } catch {
      // Try next candidate
    }
  }

  const host = String(req.headers['x-forwarded-host'] || req.headers.host || '').trim();
  const proto = String(req.headers['x-forwarded-proto'] || 'https').split(',')[0].trim();
  if (host) {
    try {
      const origin = `${proto}://${host}`;
      const resp = await fetch(`${origin}/index.html`, {
        headers: { Accept: 'text/html' },
      });
      if (resp.ok) {
        return await resp.text();
      }
    } catch {
      // Fallback below
    }
  }

  return FALLBACK_HTML;
}

/**
 * Vercel Serverless Function injecting Open Graph, canonical, and JSON-LD meta tags
 * for /daily-blogs/:slug and /legal-news/:slug so social crawlers and search engines
 * receive accurate article metadata directly in the initial HTML response.
 */
export default async function handler(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD');
    res.status(405).end('Method Not Allowed');
    return;
  }

  const rawType = Array.isArray(req.query?.type) ? req.query.type[0] : req.query?.type;
  const rawSlug = Array.isArray(req.query?.slug) ? req.query.slug[0] : req.query?.slug;
  const type = rawType === 'research' ? 'research' : rawType === 'news' ? 'news' : 'blog';
  const slug = sanitizePublicSlug(typeof rawSlug === 'string' ? rawSlug : '') || '';

  const [baseHtml, article] = await Promise.all([
    loadBaseHtml(req),
    slug
      ? fetchPublishedArticleMeta({
          type,
          slug,
          projectId: process.env.FIREBASE_PROJECT_ID || undefined,
          apiKey: process.env.VITE_FIREBASE_API_KEY || undefined,
          firestoreDatabaseId: process.env.FIREBASE_DATABASE_ID || undefined,
        }).catch(() => null)
      : Promise.resolve(null),
  ]);

  const html = injectArticleMetaHtml(baseHtml, {
    type,
    slug,
    article,
    siteUrl: CANONICAL_SITE_URL,
  });

  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader(
    'Cache-Control',
    article
      ? 'public, s-maxage=120, stale-while-revalidate=300'
      : 'public, s-maxage=30, stale-while-revalidate=60'
  );
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.status(article ? 200 : 404);
  if (req.method === 'HEAD') {
    res.end();
    return;
  }
  res.end(html);
}
