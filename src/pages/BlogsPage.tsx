import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  Check,
  Clock,
  Copy,
  PenSquare,
  Search,
  Share2,
  User,
} from 'lucide-react';
import { BRAND } from '../lib/constants';
import { getPublishedBlogBySlug, listPublishedBlogs } from '../lib/publishingService';
import { BLOG_CATEGORIES, type BlogPost } from '../lib/publishingTypes';
import { formatPublicationDate, getShareLinks } from '../lib/publishingUtils';
import { applySeoMetadata } from '../lib/seo';
import { useApp } from '../context/AppContext';
import { FormattedManuscriptRenderer } from '../components/editorial/FormattedManuscriptRenderer';

export function BlogsPage() {
  const { navigate } = useApp();
  const [blogs, setBlogs] = useState<BlogPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('ALL');

  useEffect(() => {
    applySeoMetadata({
      title: 'Daily Blogs & Legal Commentary',
      description: `Read daily legal commentary, policy essays, and analytical blogs published on ${BRAND.fullName}.`,
      path: '/blogs',
    });
    let active = true;
    setLoading(true);
    listPublishedBlogs(40)
      .then((items) => {
        if (active) setBlogs(items);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load daily blogs.');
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
    return blogs.filter((b) => {
      if (category !== 'ALL' && b.category !== category) return false;
      if (!q) return true;
      return (
        b.title.toLowerCase().includes(q) ||
        b.subtitle.toLowerCase().includes(q) ||
        b.intro.toLowerCase().includes(q) ||
        b.authorName.toLowerCase().includes(q) ||
        b.category.toLowerCase().includes(q) ||
        b.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [blogs, query, category]);

  const featured = filtered[0] || null;
  const rest = featured ? filtered.slice(1) : [];

  return (
    <div className="bg-[#FAF8F3] min-h-[70vh]">
      {/* Modern Editorial Blog Header */}
      <section className="bg-white border-b border-[#E5DFD3]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-16 flex flex-col lg:flex-row lg:items-end justify-between gap-8">
          <div className="space-y-3 max-w-2xl">
            <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-[0.2em] text-[#8C6D2E]">
              <PenSquare size={14} />
              <span>Editorial Commentary · {BRAND.shortName}</span>
            </div>
            <h1 className="font-serif text-4xl sm:text-5xl lg:text-6xl font-semibold text-[#0B192C] leading-[1.08]">
              Daily Blogs
            </h1>
            <p className="text-sm sm:text-base text-[#526071] leading-relaxed">
              Accessible legal perspectives, case reflections, and policy commentary written by
              scholars, advocates, and law researchers—distinct from peer-reviewed journal
              manuscripts.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/dashboard/author?tab=new_blog')}
            className="inline-flex items-center justify-center gap-2 px-6 py-3 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] hover:bg-[#132845] transition-colors shrink-0 cursor-pointer"
          >
            <PenSquare size={14} className="text-[#C8A45D]" />
            <span>Write a Daily Blog</span>
          </button>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
        {/* Search & Category Controls */}
        <div className="flex flex-col md:flex-row items-stretch md:items-center gap-4">
          <div className="relative flex-1">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#64748B]" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search blog headlines, authors, topics, or tags..."
              className="w-full pl-10 pr-4 py-2.5 text-sm border border-[#D8D0C1] bg-white focus:outline-none focus:border-[#0B192C]"
            />
          </div>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            aria-label="Filter blogs by category"
            className="md:w-64 px-3 py-2.5 text-xs border border-[#D8D0C1] bg-white focus:outline-none focus:border-[#0B192C]"
          >
            <option value="ALL">All Blog Categories</option>
            {BLOG_CATEGORIES.map((cat) => (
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
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[0, 1, 2].map((i) => (
              <div key={i} className="bg-white border border-[#E5DFD3] h-80 animate-pulse" />
            ))}
          </div>
        ) : !featured ? (
          <div className="bg-white border border-[#E5DFD3] border-t-4 border-t-[#C8A45D] p-14 text-center space-y-4">
            <PenSquare size={34} className="mx-auto text-[#C8A45D]" />
            <h2 className="font-serif text-3xl font-semibold text-[#0B192C]">
              No Daily Blogs Published Yet
            </h2>
            <p className="text-sm text-[#5B6676] max-w-md mx-auto">
              Be the first contributor to publish legal commentary with a featured cover image,
              reading time estimate, and tags directly from the Author Panel.
            </p>
            <button
              type="button"
              onClick={() => navigate('/dashboard/author?tab=new_blog')}
              className="px-6 py-2.5 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] hover:bg-[#132845] cursor-pointer"
            >
              Publish First Daily Blog
            </button>
          </div>
        ) : (
          <div className="space-y-12">
            {/* Featured Hero Blog Card */}
            <article
              onClick={() => navigate(`/blogs/${encodeURIComponent(featured.slug)}`)}
              className="bg-white border border-[#E5DFD3] hover:border-[#0B192C] transition-colors grid grid-cols-1 lg:grid-cols-12 overflow-hidden cursor-pointer group"
            >
              <div className="lg:col-span-7 aspect-[16/10] lg:aspect-auto bg-[#0B192C] overflow-hidden">
                {featured.featuredImageUrl ? (
                  <img
                    src={featured.featuredImageUrl}
                    alt={featured.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-500"
                  />
                ) : (
                  <div className="w-full h-full min-h-[260px] flex flex-col justify-between p-8 bg-gradient-to-br from-[#0B192C] to-[#1A3354] text-[#FAF8F3]">
                    <span className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#C8A45D]">
                      Featured Essay · {BRAND.shortName}
                    </span>
                    <p className="font-serif italic text-2xl sm:text-3xl text-[#E8D9B5] leading-snug">
                      “{featured.category}”
                    </p>
                  </div>
                )}
              </div>
              <div className="lg:col-span-5 p-7 sm:p-10 flex flex-col justify-between gap-6">
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono uppercase tracking-wider text-[#8C6D2E]">
                    <span>{featured.category}</span>
                    <span>·</span>
                    <span className="inline-flex items-center gap-1">
                      <Clock size={12} />
                      {featured.readingTimeMinutes} min read
                    </span>
                  </div>
                  <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#0B192C] leading-[1.15] group-hover:text-[#8C6D2E] transition-colors">
                    {featured.title}
                  </h2>
                  {featured.subtitle && (
                    <p className="font-serif italic text-lg text-[#526071]">{featured.subtitle}</p>
                  )}
                  <p className="text-sm text-[#333D4B] leading-relaxed line-clamp-3">
                    {featured.intro}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-4 pt-4 border-t border-[#EFECE2] text-xs text-[#5B6676]">
                  <div>
                    <div className="font-semibold text-[#0B192C]">{featured.authorName}</div>
                    <div>{formatPublicationDate(featured.publishedAt || featured.updatedAt)}</div>
                  </div>
                  <span className="font-semibold text-[#0B192C] underline underline-offset-4">
                    Read Essay
                  </span>
                </div>
              </div>
            </article>

            {/* Remaining Blog Grid */}
            {rest.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
                {rest.map((post) => (
                  <article
                    key={post.id}
                    onClick={() => navigate(`/blogs/${encodeURIComponent(post.slug)}`)}
                    className="bg-white border border-[#E5DFD3] hover:border-[#0B192C] transition-colors flex flex-col cursor-pointer group"
                  >
                    <div className="aspect-[16/10] bg-[#0B192C] overflow-hidden border-b border-[#E5DFD3]">
                      {post.featuredImageUrl ? (
                        <img
                          src={post.featuredImageUrl}
                          alt={post.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                        />
                      ) : (
                        <div className="w-full h-full flex items-end p-5 bg-gradient-to-br from-[#0B192C] to-[#1D3557]">
                          <span className="font-serif italic text-lg text-[#E8D9B5]">
                            {post.category}
                          </span>
                        </div>
                      )}
                    </div>
                    <div className="p-6 flex-1 flex flex-col justify-between gap-5">
                      <div className="space-y-2.5">
                        <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono uppercase tracking-wider text-[#8C6D2E]">
                          <span>{post.category}</span>
                          <span>·</span>
                          <span>{post.readingTimeMinutes} min read</span>
                        </div>
                        <h3 className="font-serif text-xl font-semibold text-[#0B192C] leading-snug group-hover:text-[#8C6D2E] transition-colors">
                          {post.title}
                        </h3>
                        <p className="text-xs text-[#333D4B] leading-relaxed line-clamp-3">
                          {post.intro}
                        </p>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-3 border-t border-[#EFECE2] text-[11px] text-[#5B6676]">
                        <span className="font-medium text-[#0B192C] truncate">{post.authorName}</span>
                        <span className="shrink-0">
                          {formatPublicationDate(post.publishedAt || post.updatedAt)}
                        </span>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export function BlogDetailPage({ slug }: { slug: string }) {
  const { navigate, showNotice } = useApp();
  const [post, setPost] = useState<BlogPost | null>(null);
  const [related, setRelated] = useState<BlogPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    getPublishedBlogBySlug(slug)
      .then((item) => {
        if (!active) return;
        if (!item) {
          setError('This daily blog post was not found or is not published.');
          return;
        }
        setPost(item);
        const canonicalPath = `/blogs/${item.slug}`;
        const canonicalUrl = `https://aequivara-international-law-review.vercel.app${canonicalPath}`;
        const blogJsonLd: Record<string, unknown> = {
          '@context': 'https://schema.org',
          '@type': 'BlogPosting',
          headline: item.title,
          description: item.intro.slice(0, 300),
          url: canonicalUrl,
          mainEntityOfPage: { '@type': 'WebPage', '@id': canonicalUrl },
          author: { '@type': 'Person', name: item.authorName },
          publisher: { '@type': 'Organization', name: BRAND.publisher },
          articleSection: item.category,
          inLanguage: 'en',
        };
        if (item.publishedAt) blogJsonLd.datePublished = item.publishedAt.slice(0, 10);
        const modifiedDate = item.updatedAt || item.publishedAt;
        if (modifiedDate) {
          blogJsonLd.dateModified = modifiedDate.slice(0, 10);
        }
        if (item.tags.length > 0) blogJsonLd.keywords = item.tags.join(', ');
        if (item.featuredImageUrl && /^https:\/\//i.test(item.featuredImageUrl)) {
          blogJsonLd.image = item.featuredImageUrl;
        }
        applySeoMetadata({
          title: item.title,
          description: item.intro.slice(0, 160),
          path: canonicalPath,
          type: 'article',
          ogImage: item.featuredImageUrl || undefined,
          jsonLd: blogJsonLd,
        });
        void listPublishedBlogs(8).then((all) => {
          if (!active) return;
          setRelated(all.filter((b) => b.id !== item.id).slice(0, 3));
        });
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load blog post.');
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
      <div className="max-w-3xl mx-auto px-4 py-20 text-center text-sm text-[#5B6676]">
        Loading daily blog essay...
      </div>
    );
  }

  if (error || !post) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-20 text-center space-y-4">
        <h1 className="font-serif text-3xl font-semibold text-[#0B192C]">Blog Post Not Found</h1>
        <p className="text-sm text-[#5B6676]">{error || 'This post could not be located.'}</p>
        <button
          type="button"
          onClick={() => navigate('/blogs')}
          className="px-5 py-2.5 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] cursor-pointer"
        >
          Back to Daily Blogs
        </button>
      </div>
    );
  }

  const shareUrl = `${window.location.origin}/#/blogs/${encodeURIComponent(post.slug)}`;
  const shareLinks = getShareLinks(post.title, shareUrl);

  const handleCopyLink = () => {
    navigator.clipboard?.writeText(shareUrl);
    setCopied(true);
    showNotice('success', 'Blog link copied to clipboard.');
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="bg-[#FAF8F3]">
      <article className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
        <button
          type="button"
          onClick={() => navigate('/blogs')}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5B6676] hover:text-[#0B192C] cursor-pointer"
        >
          <ArrowLeft size={14} />
          <span>All Daily Blogs</span>
        </button>

        {/* Headline Block */}
        <header className="space-y-4 text-center max-w-3xl mx-auto">
          <div className="inline-flex flex-wrap items-center justify-center gap-2 text-xs font-mono uppercase tracking-[0.18em] text-[#8C6D2E]">
            <span>{post.category}</span>
            <span>·</span>
            <span className="inline-flex items-center gap-1">
              <Clock size={12} />
              {post.readingTimeMinutes} min read
            </span>
          </div>
          <h1 className="font-serif text-4xl sm:text-5xl font-semibold text-[#0B192C] leading-[1.12]">
            {post.title}
          </h1>
          {post.subtitle && (
            <p className="font-serif italic text-xl text-[#526071] leading-snug">{post.subtitle}</p>
          )}
          <div className="flex flex-wrap items-center justify-center gap-4 text-xs text-[#5B6676] pt-2">
            <span className="font-semibold text-[#0B192C]">{post.authorName}</span>
            <span>·</span>
            <span className="inline-flex items-center gap-1">
              <Calendar size={12} />
              {formatPublicationDate(post.publishedAt || post.updatedAt)}
            </span>
          </div>
        </header>

        {/* Featured Cover Image */}
        {post.featuredImageUrl && (
          <figure className="overflow-hidden border border-[#E5DFD3] bg-white">
            <img
              src={post.featuredImageUrl}
              alt={post.title}
              referrerPolicy="no-referrer"
              className="w-full max-h-[520px] object-cover"
            />
          </figure>
        )}

        {/* Reading Container */}
        <div className="bg-white border border-[#E5DFD3] p-7 sm:p-12 space-y-8">
          {post.intro && (
            <p className="font-serif text-xl text-[#0B192C] leading-relaxed border-b border-[#E5DFD3] pb-6">
              {post.intro}
            </p>
          )}

          <div className="mx-auto max-w-prose">
            <FormattedManuscriptRenderer content={post.content} />
          </div>

          {post.tags.length > 0 && (
            <div className="flex flex-wrap gap-2 pt-6 border-t border-[#E5DFD3]">
              {post.tags.map((tag) => (
                <span
                  key={tag}
                  className="px-3 py-1 text-[11px] font-mono bg-[#FAF8F3] border border-[#E5DFD3] text-[#333D4B]"
                >
                  #{tag}
                </span>
              ))}
            </div>
          )}

          {/* Share Strip */}
          <div className="flex flex-wrap items-center justify-between gap-4 pt-6 border-t border-[#E5DFD3]">
            <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-[0.14em] text-[#5B6676]">
              <Share2 size={14} className="text-[#8C6D2E]" />
              <span>Share this Essay</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleCopyLink}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[#0B192C] text-[#0B192C] hover:bg-[#FAF8F3] cursor-pointer"
              >
                {copied ? <Check size={12} /> : <Copy size={12} />}
                <span>{copied ? 'Copied' : 'Copy Link'}</span>
              </button>
              <a
                href={shareLinks.linkedin}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-1.5 text-xs font-medium border border-[#D8D0C1] text-[#0B192C] hover:bg-[#FAF8F3]"
              >
                LinkedIn
              </a>
              <a
                href={shareLinks.twitter}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-1.5 text-xs font-medium border border-[#D8D0C1] text-[#0B192C] hover:bg-[#FAF8F3]"
              >
                X / Twitter
              </a>
              <a
                href={shareLinks.whatsapp}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-1.5 text-xs font-medium border border-[#D8D0C1] text-[#0B192C] hover:bg-[#FAF8F3]"
              >
                WhatsApp
              </a>
            </div>
          </div>

          {/* Author Profile Card */}
          <div className="bg-[#FAF8F3] border border-[#E5DFD3] p-6 flex items-start gap-4">
            <div className="w-12 h-12 bg-[#0B192C] text-[#C8A45D] flex items-center justify-center shrink-0">
              <User size={20} />
            </div>
            <div className="space-y-1">
              <div className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#8C6D2E]">
                Written By
              </div>
              <div className="font-serif text-xl font-semibold text-[#0B192C]">
                {post.authorName}
              </div>
              <p className="text-xs text-[#333D4B] leading-relaxed">
                {post.authorProfile ||
                  `Legal contributor at ${BRAND.fullName} (${BRAND.abbreviation}).`}
              </p>
            </div>
          </div>
        </div>
      </article>

      {/* Related Daily Blogs */}
      {related.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-16 space-y-6">
          <div className="border-b border-[#E5DFD3] pb-3 flex items-center justify-between">
            <h2 className="font-serif text-2xl font-semibold text-[#0B192C]">Related Daily Blogs</h2>
            <button
              type="button"
              onClick={() => navigate('/blogs')}
              className="text-xs font-semibold text-[#0B192C] underline underline-offset-4 cursor-pointer"
            >
              View All
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {related.map((item) => (
              <article
                key={item.id}
                onClick={() => navigate(`/blogs/${encodeURIComponent(item.slug)}`)}
                className="bg-white border border-[#E5DFD3] hover:border-[#0B192C] p-5 space-y-2.5 cursor-pointer"
              >
                <div className="text-[10px] font-mono uppercase tracking-wider text-[#8C6D2E]">
                  {item.category} · {item.readingTimeMinutes} min read
                </div>
                <h3 className="font-serif text-lg font-semibold text-[#0B192C] leading-snug">
                  {item.title}
                </h3>
                <p className="text-xs text-[#5B6676] line-clamp-2">{item.intro}</p>
              </article>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
