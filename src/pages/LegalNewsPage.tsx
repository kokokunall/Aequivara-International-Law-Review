import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  ExternalLink,
  Link2,
  Newspaper,
  Search,
  UserCheck,
} from 'lucide-react';
import { BRAND } from '../lib/constants';
import { getPublishedNewsBySlug, listPublishedNews } from '../lib/publishingService';
import { NEWS_CATEGORIES, type LegalNewsItem } from '../lib/publishingTypes';
import {
  buildNewsPublicPath,
  buildPublicArticleUrl,
  formatPublicationDate,
  sanitizeExternalUrl,
} from '../lib/publishingUtils';
import { applySeoMetadata } from '../lib/seo';
import { useApp } from '../context/AppContext';
import { FormattedManuscriptRenderer } from '../components/editorial/FormattedManuscriptRenderer';
import { SocialShareBar } from '../components/publishing/SocialShareBar';

export function LegalNewsPage() {
  const { navigate } = useApp();
  const [newsItems, setNewsItems] = useState<LegalNewsItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('ALL');

  useEffect(() => {
    applySeoMetadata({
      title: 'Legal News Portal',
      description: `Daily court updates, legislative briefings, and verified legal news reports from ${BRAND.fullName}.`,
      path: '/legal-news',
    });
    let active = true;
    setLoading(true);
    listPublishedNews(40)
      .then((items) => {
        if (active) setNewsItems(items);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load legal news.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return newsItems.filter((item) => {
      if (category !== 'ALL' && item.category !== category) return false;
      if (!q) return true;
      return (
        item.headline.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.sourceName.toLowerCase().includes(q) ||
        item.authorName.toLowerCase().includes(q) ||
        item.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [newsItems, query, category]);

  const leadStory = filtered[0] || null;
  const secondaryStories = leadStory ? filtered.slice(1) : [];

  return (
    <div className="bg-[#F6F7F8] min-h-[70vh]">
      {/* Newsroom Portal Masthead */}
      <section className="bg-[#111827] text-white border-b-4 border-[#991B1B]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-14 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="space-y-2.5 max-w-2xl">
            <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-[0.2em] text-[#FCA5A5]">
              <Newspaper size={14} />
              <span>Legal Newsroom Desk · {BRAND.shortName}</span>
            </div>
            <h1 className="font-serif text-4xl sm:text-5xl font-semibold leading-[1.08]">
              Legal News
            </h1>
            <p className="text-sm sm:text-base text-[#CBD5E1] leading-relaxed">
              Verified daily dispatches covering Supreme Court judgments, High Court rulings,
              parliamentary bills, and regulatory notifications with direct primary source links.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/dashboard/author?tab=new_news')}
            className="inline-flex items-center justify-center gap-2 px-6 py-3 text-xs font-semibold bg-[#991B1B] text-white hover:bg-[#7F1D1D] transition-colors shrink-0 cursor-pointer"
          >
            <Newspaper size={14} />
            <span>Submit Legal News</span>
          </button>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
        {/* Crisp News Filter Bar */}
        <div className="bg-white border border-[#D1D5DB] p-4 flex flex-col md:flex-row items-stretch md:items-center gap-3">
          <div className="relative flex-1">
            <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#64748B]" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search headlines, courts, statutes, reporters, or sources..."
              className="w-full pl-10 pr-4 py-2 text-sm border border-[#D1D5DB] bg-[#F9FAFB] focus:bg-white focus:outline-none focus:border-[#111827]"
            />
          </div>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            aria-label="Filter news by beat"
            className="md:w-64 px-3 py-2 text-xs border border-[#D1D5DB] bg-[#F9FAFB] focus:outline-none focus:border-[#111827]"
          >
            <option value="ALL">All News Beats</option>
            {NEWS_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        {error && (
          <div className="p-4 bg-[#FFFBEB] border border-[#F59E0B] text-xs text-[#92400E]">
            {error}
          </div>
        )}

        {loading ? (
          <div className="space-y-4">
            <div className="bg-white border border-[#D1D5DB] h-64 animate-pulse" />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-white border border-[#D1D5DB] h-36 animate-pulse" />
              <div className="bg-white border border-[#D1D5DB] h-36 animate-pulse" />
            </div>
          </div>
        ) : !leadStory ? (
          <div className="bg-white border border-[#D1D5DB] border-l-4 border-l-[#991B1B] p-14 text-center space-y-4">
            <Newspaper size={34} className="mx-auto text-[#991B1B]" />
            <h2 className="font-serif text-3xl font-semibold text-[#111827]">
              No Legal News Published Yet
            </h2>
            <p className="text-sm text-[#4B5563] max-w-md mx-auto">
              Publish daily legal dispatches with official source links, reporter credits, and
              featured newsroom imagery directly from the Author Panel.
            </p>
            <button
              type="button"
              onClick={() => navigate('/dashboard/author?tab=new_news')}
              className="px-6 py-2.5 text-xs font-semibold bg-[#991B1B] text-white hover:bg-[#7F1D1D] cursor-pointer"
            >
              Publish First News Story
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Lead Story + News Grid */}
            <div className="lg:col-span-8 space-y-7">
              <article
                onClick={() => navigate(buildNewsPublicPath(leadStory.slug))}
                className="bg-white border border-[#D1D5DB] border-t-4 border-t-[#991B1B] overflow-hidden cursor-pointer group"
              >
                {leadStory.featuredImageUrl && (
                  <div className="aspect-[16/9] bg-[#111827] overflow-hidden">
                    <img
                      src={leadStory.featuredImageUrl}
                      alt={leadStory.headline}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-500"
                    />
                  </div>
                )}
                <div className="p-6 sm:p-8 space-y-3">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono uppercase tracking-wider text-[#991B1B]">
                    <span>{leadStory.category}</span>
                    <span>·</span>
                    <span className="text-[#4B5563]">
                      {formatPublicationDate(
                        leadStory.originalPublicationDate || leadStory.publishedAt
                      )}
                    </span>
                  </div>
                  <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#111827] leading-[1.15] group-hover:text-[#991B1B] transition-colors">
                    <a
                      href={buildNewsPublicPath(leadStory.slug)}
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        navigate(buildNewsPublicPath(leadStory.slug));
                      }}
                    >
                      {leadStory.headline}
                    </a>
                  </h2>
                  <p className="text-sm sm:text-base text-[#374151] leading-relaxed">
                    {leadStory.summary}
                  </p>
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#E5E7EB] text-xs text-[#4B5563]">
                    <span>
                      Reported by <strong className="text-[#111827]">{leadStory.authorName}</strong>
                      {leadStory.sourceName ? ` · Source: ${leadStory.sourceName}` : ''}
                    </span>
                    <span className="font-semibold text-[#991B1B]">Read Full Report →</span>
                  </div>
                </div>
              </article>

              {secondaryStories.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {secondaryStories.map((item) => (
                    <article
                      key={item.id}
                      onClick={() => navigate(buildNewsPublicPath(item.slug))}
                      className="bg-white border border-[#D1D5DB] hover:border-[#991B1B] transition-colors flex flex-col cursor-pointer"
                    >
                      {item.featuredImageUrl && (
                        <div className="aspect-[16/10] bg-[#111827] overflow-hidden border-b border-[#E5E7EB]">
                          <img
                            src={item.featuredImageUrl}
                            alt={item.headline}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        </div>
                      )}
                      <div className="p-5 flex-1 flex flex-col justify-between gap-3">
                        <div className="space-y-2">
                          <div className="text-[10px] font-mono uppercase tracking-wider text-[#991B1B]">
                            {item.category} ·{' '}
                            {formatPublicationDate(item.originalPublicationDate || item.publishedAt)}
                          </div>
                          <h3 className="font-serif text-xl font-semibold text-[#111827] leading-snug">
                            <a
                              href={buildNewsPublicPath(item.slug)}
                              onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                navigate(buildNewsPublicPath(item.slug));
                              }}
                            >
                              {item.headline}
                            </a>
                          </h3>
                          <p className="text-xs text-[#4B5563] line-clamp-2">{item.summary}</p>
                        </div>
                        <div className="text-[11px] text-[#6B7280] pt-2 border-t border-[#F3F4F6]">
                          {item.authorName}
                          {item.sourceName ? ` · ${item.sourceName}` : ''}
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>

            {/* Newsroom Briefs Rail */}
            <aside className="lg:col-span-4 space-y-5">
              <div className="bg-white border border-[#D1D5DB] p-5 space-y-4">
                <div className="text-xs font-mono uppercase tracking-[0.16em] text-[#991B1B] border-b border-[#E5E7EB] pb-2">
                  Latest News Wire
                </div>
                <div className="divide-y divide-[#E5E7EB]">
                  {filtered.slice(0, 6).map((item) => (
                    <a
                      key={item.id}
                      href={buildNewsPublicPath(item.slug)}
                      onClick={(e) => {
                        e.preventDefault();
                        navigate(buildNewsPublicPath(item.slug));
                      }}
                      className="block w-full text-left py-3 space-y-1 hover:bg-[#F9FAFB] transition-colors cursor-pointer"
                    >
                      <div className="text-[10px] font-mono text-[#6B7280]">
                        {formatPublicationDate(item.originalPublicationDate || item.publishedAt)} ·{' '}
                        {item.category}
                      </div>
                      <div className="font-serif text-base font-semibold text-[#111827] leading-snug">
                        {item.headline}
                      </div>
                    </a>
                  ))}
                </div>
              </div>

              <div className="bg-[#111827] text-white p-6 space-y-3">
                <div className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#FCA5A5]">
                  Contribute to the Desk
                </div>
                <h3 className="font-serif text-xl font-semibold">Report a Legal Development</h3>
                <p className="text-xs text-[#CBD5E1] leading-relaxed">
                  Registered authors can file court updates and regulatory news with verified
                  external links independently of peer-reviewed manuscripts.
                </p>
                <button
                  type="button"
                  onClick={() => navigate('/dashboard/author?tab=new_news')}
                  className="w-full py-2.5 text-xs font-semibold bg-[#991B1B] text-white hover:bg-[#7F1D1D] cursor-pointer"
                >
                  Open Legal News Editor
                </button>
              </div>
            </aside>
          </div>
        )}
      </div>
    </div>
  );
}

export function LegalNewsDetailPage({ slug }: { slug: string }) {
  const { navigate, showNotice } = useApp();
  const [item, setItem] = useState<LegalNewsItem | null>(null);
  const [related, setRelated] = useState<LegalNewsItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    setItem(null);
    getPublishedNewsBySlug(slug)
      .then((found) => {
        if (!active) return;
        if (!found) {
          setError('This legal news story was not found or is not published.');
          applySeoMetadata({
            title: 'News Story Not Found',
            description: 'The requested legal news article is unavailable or has not been published.',
            path: buildNewsPublicPath(slug),
            noIndex: true,
          });
          return;
        }
        setItem(found);
        const canonicalPath = buildNewsPublicPath(found.slug);
        const canonicalUrl = buildPublicArticleUrl('news', found.slug);
        const newsJsonLd: Record<string, unknown> = {
          '@context': 'https://schema.org',
          '@type': 'NewsArticle',
          headline: found.headline,
          description: found.summary.slice(0, 300),
          url: canonicalUrl,
          mainEntityOfPage: { '@type': 'WebPage', '@id': canonicalUrl },
          author: { '@type': 'Person', name: found.authorName },
          publisher: { '@type': 'Organization', name: BRAND.publisher },
          articleSection: found.category,
          inLanguage: 'en',
        };
        if (found.publishedAt) newsJsonLd.datePublished = found.publishedAt.slice(0, 10);
        const modifiedDate = found.updatedAt || found.publishedAt;
        if (modifiedDate) {
          newsJsonLd.dateModified = modifiedDate.slice(0, 10);
        }
        if (found.tags.length > 0) newsJsonLd.keywords = found.tags.join(', ');
        if (found.featuredImageUrl && /^https:\/\//i.test(found.featuredImageUrl)) {
          newsJsonLd.image = found.featuredImageUrl;
        }
        applySeoMetadata({
          title: found.headline,
          description: (found.summary || found.headline).slice(0, 160),
          path: canonicalPath,
          type: 'article',
          ogImage: found.featuredImageUrl || undefined,
          jsonLd: newsJsonLd,
        });
        void listPublishedNews(8).then((all) => {
          if (!active) return;
          setRelated(all.filter((n) => n.id !== found.id).slice(0, 4));
        });
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to load news story.');
        applySeoMetadata({
          title: 'News Story Not Found',
          description: 'This legal news dispatch is unavailable or not yet published.',
          path: buildNewsPublicPath(slug),
          noIndex: true,
        });
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug]);

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-20 text-center text-sm text-[#4B5563]">
        Loading legal news dispatch...
      </div>
    );
  }

  if (error || !item) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-20 text-center space-y-4">
        <h1 className="font-serif text-3xl font-semibold text-[#111827]">News Story Not Found</h1>
        <p className="text-sm text-[#4B5563]">{error || 'This story could not be located.'}</p>
        <button
          type="button"
          onClick={() => navigate('/legal-news')}
          className="px-5 py-2.5 text-xs font-semibold bg-[#991B1B] text-white cursor-pointer"
        >
          Back to Legal News
        </button>
      </div>
    );
  }

  const shareUrl = buildPublicArticleUrl('news', item.slug);

  const safeLinks = item.sourceLinks
    .map((l) => {
      const url = sanitizeExternalUrl(l.url);
      return url ? { label: l.label, url } : null;
    })
    .filter((l): l is { label: string; url: string } => l !== null);

  return (
    <div className="bg-[#F6F7F8]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
        <button
          type="button"
          onClick={() => navigate('/legal-news')}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#4B5563] hover:text-[#111827] cursor-pointer"
        >
          <ArrowLeft size={14} />
          <span>Back to Legal News Portal</span>
        </button>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <article className="lg:col-span-8 bg-white border border-[#D1D5DB] border-t-4 border-t-[#991B1B] p-6 sm:p-10 space-y-6">
            <header className="space-y-4 border-b border-[#E5E7EB] pb-6">
              <div className="text-[11px] font-mono uppercase tracking-[0.18em] text-[#6B7280]">
                {BRAND.fullName} · Legal Newsroom
              </div>
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono uppercase tracking-[0.16em] text-[#991B1B]">
                <span>{item.category}</span>
                <span>·</span>
                <span className="text-[#4B5563]">{item.newsId}</span>
              </div>
              <h1 className="font-serif text-3xl sm:text-4xl lg:text-[42px] font-semibold text-[#111827] leading-[1.12]">
                {item.headline}
              </h1>

              <div className="flex flex-wrap items-center justify-between gap-4 text-xs text-[#4B5563] pt-1">
                <div className="inline-flex items-center gap-2">
                  <UserCheck size={14} className="text-[#991B1B]" />
                  <span>
                    <strong className="text-[#111827]">{item.authorName}</strong>
                    {item.reporterDesignation ? ` · ${item.reporterDesignation}` : ''}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-3 font-mono text-[11px]">
                  <span className="inline-flex items-center gap-1">
                    <Calendar size={12} />
                    Published:{' '}
                    {formatPublicationDate(item.originalPublicationDate || item.publishedAt)}
                  </span>
                  {item.updatedAt && (
                    <span>Updated: {formatPublicationDate(item.updatedAt)}</span>
                  )}
                </div>
              </div>
            </header>

            {item.featuredImageUrl && (
              <figure className="overflow-hidden border border-[#E5E7EB]">
                <img
                  src={item.featuredImageUrl}
                  alt={item.headline}
                  referrerPolicy="no-referrer"
                  className="w-full max-h-[460px] object-cover"
                />
              </figure>
            )}

            {/* Key Summary Box */}
            <div className="bg-[#FEF2F2]/60 border-l-4 border-l-[#991B1B] p-5 space-y-1.5">
              <div className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#991B1B]">
                Brief Summary
              </div>
              <p className="text-sm sm:text-base font-medium text-[#111827] leading-relaxed">
                {item.summary}
              </p>
            </div>

            <div className="max-w-prose">
              <FormattedManuscriptRenderer content={item.content} />
            </div>

            {/* Verified External Source & Reference Links */}
            {(item.sourceName || safeLinks.length > 0) && (
              <section className="border-t border-[#E5E7EB] pt-6 space-y-3">
                <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-[0.16em] text-[#111827]">
                  <Link2 size={14} className="text-[#991B1B]" />
                  <span>Sources &amp; Official References</span>
                </div>
                {item.sourceName && (
                  <p className="text-xs text-[#374151]">
                    Primary Source: <strong className="text-[#111827]">{item.sourceName}</strong>
                  </p>
                )}
                {safeLinks.length > 0 && (
                  <ul className="space-y-2">
                    {safeLinks.map((link, idx) => (
                      <li key={`${link.url}-${idx}`}>
                        <a
                          href={link.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#991B1B] hover:underline break-all"
                        >
                          <ExternalLink size={13} className="shrink-0" />
                          <span>{link.label}</span>
                        </a>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            )}

            {item.tags.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-4 border-t border-[#E5E7EB]">
                {item.tags.map((tag) => (
                  <span
                    key={tag}
                    className="px-2.5 py-1 text-[11px] font-mono bg-[#F3F4F6] text-[#374151]"
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            )}

            {/* Social Sharing Controls */}
            <SocialShareBar
              title={item.headline}
              description={item.summary}
              url={shareUrl}
              label="Share Legal News"
              accent="crimson"
              onToast={showNotice}
            />
          </article>

          {/* Related News Stories Sidebar */}
          <aside className="lg:col-span-4 space-y-5">
            <div className="bg-white border border-[#D1D5DB] p-5 space-y-4">
              <div className="text-xs font-mono uppercase tracking-[0.16em] text-[#991B1B] border-b border-[#E5E7EB] pb-2">
                Related News Stories
              </div>
              {related.length === 0 ? (
                <p className="text-xs text-[#6B7280]">No additional news stories published yet.</p>
              ) : (
                <div className="divide-y divide-[#E5E7EB]">
                  {related.map((story) => (
                    <a
                      key={story.id}
                      href={buildNewsPublicPath(story.slug)}
                      onClick={(e) => {
                        e.preventDefault();
                        navigate(buildNewsPublicPath(story.slug));
                      }}
                      className="block w-full text-left py-3 space-y-1 cursor-pointer hover:bg-[#F9FAFB]"
                    >
                      <div className="text-[10px] font-mono text-[#991B1B]">
                        {story.category} ·{' '}
                        {formatPublicationDate(story.originalPublicationDate || story.publishedAt)}
                      </div>
                      <div className="font-serif text-base font-semibold text-[#111827] leading-snug">
                        {story.headline}
                      </div>
                    </a>
                  ))}
                </div>
              )}
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
