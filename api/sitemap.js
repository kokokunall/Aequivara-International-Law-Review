import {
  CANONICAL_SITE_URL,
  FOUNDING_EDITORIAL_ENTRY,
  PUBLIC_STATIC_ROUTES,
  buildSitemapXml,
  fetchPublishedFirestoreSitemapEntries,
} from './_sitemapCore.js';

/**
 * Vercel Serverless Function serving https://aequivara-international-law-review.vercel.app/sitemap.xml
 * Dynamically queries Firestore for all currently published manuscripts (Free & Paid),
 * articles, daily blogs, and legal news on every uncached request.
 */
export default async function handler(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD');
    res.status(405).end('Method Not Allowed');
    return;
  }

  const siteUrl = CANONICAL_SITE_URL;
  const firestoreConfig = {
    projectId: process.env.FIREBASE_PROJECT_ID || undefined,
    apiKey: process.env.VITE_FIREBASE_API_KEY || undefined,
    firestoreDatabaseId: process.env.FIREBASE_DATABASE_ID || undefined,
  };

  let dynamicEntries = [];
  try {
    dynamicEntries = await fetchPublishedFirestoreSitemapEntries(firestoreConfig);
  } catch {
    dynamicEntries = [];
  }

  const xml = buildSitemapXml(
    [...PUBLIC_STATIC_ROUTES, FOUNDING_EDITORIAL_ENTRY, ...dynamicEntries],
    siteUrl
  );

  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.status(200);
  if (req.method === 'HEAD') {
    res.end();
    return;
  }
  res.end(xml);
}
