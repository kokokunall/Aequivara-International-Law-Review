import React, { useCallback, useEffect, useState } from 'react';
import { ExternalLink, Globe, Newspaper, PenSquare, RefreshCw, Trash2 } from 'lucide-react';
import {
  deleteBlogPost,
  deleteLegalNewsItem,
  listAllBlogsForFounder,
  listAllNewsForFounder,
  updateBlogStatus,
  updateNewsStatus,
} from '../../lib/publishingService';
import type { BlogPost, LegalNewsItem } from '../../lib/publishingTypes';
import {
  buildBlogPublicPath,
  buildNewsPublicPath,
  buildPublicArticleUrl,
  formatPublicationDate,
  getPublishingStatusBadge,
} from '../../lib/publishingUtils';
import { PublishedLinkControls } from '../publishing/PublishedLinkControls';
import { PublishSuccessBanner } from '../publishing/PublishSuccessBanner';

interface FounderPublishingPanelProps {
  onNavigate: (path: string) => void;
  onToast: (type: 'success' | 'error', text: string) => void;
}

export function FounderPublishingPanel({ onNavigate, onToast }: FounderPublishingPanelProps) {
  const [subTab, setSubTab] = useState<'blogs' | 'news'>('blogs');
  const [blogs, setBlogs] = useState<BlogPost[]>([]);
  const [newsItems, setNewsItems] = useState<LegalNewsItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [justPublished, setJustPublished] = useState<{
    kind: 'blog' | 'news';
    title: string;
    slug: string;
  } | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [blogRows, newsRows] = await Promise.all([
        listAllBlogsForFounder(100),
        listAllNewsForFounder(100),
      ]);
      setBlogs(blogRows);
      setNewsItems(newsRows);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load blogs and legal news.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleBlogToggle = async (post: BlogPost) => {
    const next = post.status === 'published' ? 'draft' : 'published';
    setBusyId(post.id);
    try {
      const result = await updateBlogStatus(post.id, next);
      await loadAll();
      if (next === 'published') {
        const finalSlug = result?.slug || post.slug;
        setJustPublished({ kind: 'blog', title: post.title, slug: finalSlug });
        onToast('success', `Blog "${post.title}" published.`);
      } else {
        setJustPublished((prev) => (prev?.kind === 'blog' && prev.slug === post.slug ? null : prev));
        onToast('success', `Blog "${post.title}" moved to draft.`);
      }
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Failed to update blog.');
    } finally {
      setBusyId(null);
    }
  };

  const handleBlogDelete = async (post: BlogPost) => {
    setBusyId(post.id);
    try {
      await deleteBlogPost(post.id, post.featuredImagePath);
      setConfirmDeleteId(null);
      await loadAll();
      onToast('success', `Deleted blog "${post.title}".`);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Failed to delete blog.');
    } finally {
      setBusyId(null);
    }
  };

  const handleNewsToggle = async (item: LegalNewsItem) => {
    const next = item.status === 'published' ? 'draft' : 'published';
    setBusyId(item.id);
    try {
      const result = await updateNewsStatus(item.id, next);
      await loadAll();
      if (next === 'published') {
        const finalSlug = result?.slug || item.slug;
        setJustPublished({ kind: 'news', title: item.headline, slug: finalSlug });
        onToast('success', `News story "${item.headline}" published.`);
      } else {
        setJustPublished((prev) => (prev?.kind === 'news' && prev.slug === item.slug ? null : prev));
        onToast('success', `News story "${item.headline}" moved to draft.`);
      }
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Failed to update news story.');
    } finally {
      setBusyId(null);
    }
  };

  const handleNewsDelete = async (item: LegalNewsItem) => {
    setBusyId(item.id);
    try {
      await deleteLegalNewsItem(item.id, item.featuredImagePath);
      setConfirmDeleteId(null);
      await loadAll();
      onToast('success', `Deleted news story "${item.headline}".`);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Failed to delete news story.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="bg-white border border-[#E5DFD3] p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#9C7932]">
            Independent Publishing Moderation · Firestore: blogs &amp; legalNews
          </p>
          <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#0B192C]">
            Daily Blogs &amp; Legal News Management
          </h2>
          <p className="text-xs text-[#5B6676] mt-1">
            Review, publish, unpublish, or remove contributor Daily Blogs and Legal News stories
            separately from peer-reviewed research manuscripts.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadAll()}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-[#D8D0C1] text-[#0B192C] hover:bg-[#FAF8F3] cursor-pointer"
        >
          <RefreshCw size={13} />
          <span>Refresh</span>
        </button>
      </div>

      {/* Two Independent Moderation Sub-Tabs */}
      <div className="grid grid-cols-2 gap-1 bg-white border border-[#E5DFD3] p-1">
        <button
          type="button"
          onClick={() => {
            setSubTab('blogs');
            setConfirmDeleteId(null);
          }}
          className={`inline-flex items-center justify-center gap-2 py-2.5 text-xs font-semibold transition-colors cursor-pointer ${
            subTab === 'blogs'
              ? 'bg-[#0B192C] text-[#FAF8F3]'
              : 'text-[#333D4B] hover:bg-[#FAF8F3]'
          }`}
        >
          <PenSquare size={14} />
          <span>Daily Blogs ({blogs.length})</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setSubTab('news');
            setConfirmDeleteId(null);
          }}
          className={`inline-flex items-center justify-center gap-2 py-2.5 text-xs font-semibold transition-colors cursor-pointer ${
            subTab === 'news'
              ? 'bg-[#991B1B] text-white'
              : 'text-[#333D4B] hover:bg-[#FAF8F3]'
          }`}
        >
          <Newspaper size={14} />
          <span>Legal News ({newsItems.length})</span>
        </button>
      </div>

      {justPublished && (
        <PublishSuccessBanner
          title={justPublished.title}
          url={buildPublicArticleUrl(justPublished.kind, justPublished.slug)}
          contentLabel={justPublished.kind === 'blog' ? 'Daily Blog' : 'Legal News'}
          onView={() =>
            onNavigate(
              justPublished.kind === 'blog'
                ? buildBlogPublicPath(justPublished.slug)
                : buildNewsPublicPath(justPublished.slug)
            )
          }
          onDismiss={() => setJustPublished(null)}
          onToast={onToast}
        />
      )}

      {error && (
        <div className="p-4 bg-[#FFFBEB] border border-[#F59E0B] text-xs text-[#92400E]">
          {error}
        </div>
      )}

      {loading ? (
        <div className="bg-white border border-[#E5DFD3] p-8 text-sm text-[#5B6676]">
          Loading {subTab === 'blogs' ? 'daily blogs' : 'legal news'}...
        </div>
      ) : subTab === 'blogs' ? (
        blogs.length === 0 ? (
          <div className="bg-white border border-[#E5DFD3] p-10 text-center text-sm text-[#5B6676]">
            No daily blog posts recorded in Firestore yet.
          </div>
        ) : (
          <div className="bg-white border border-[#E5DFD3] divide-y divide-[#E5DFD3]">
            {blogs.map((post) => (
              <div key={post.id} className="p-5 space-y-3">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-[#5B6676]">
                      <span className="font-semibold text-[#0B192C]">{post.blogId}</span>
                      <span>·</span>
                      <span>{post.category}</span>
                      <span>·</span>
                      <span>{formatPublicationDate(post.publishedAt || post.updatedAt)}</span>
                    </div>
                    <h3 className="font-serif text-lg font-semibold text-[#0B192C] truncate">
                      {post.title}
                    </h3>
                    <div className="text-xs text-[#5B6676]">
                      By <strong className="text-[#0B192C]">{post.authorName}</strong> ({post.authorEmail})
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <span
                      className={`px-2 py-1 text-[10px] font-semibold uppercase ${getPublishingStatusBadge(post.status)}`}
                    >
                      {post.status}
                    </span>
                    <button
                      type="button"
                      disabled={busyId === post.id}
                      onClick={() => void handleBlogToggle(post)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium border border-[#0B192C] text-[#0B192C] hover:bg-[#FAF8F3] disabled:opacity-60 cursor-pointer"
                    >
                      <Globe size={12} />
                      <span>{post.status === 'published' ? 'Unpublish' : 'Publish'}</span>
                    </button>
                    {post.status === 'published' && (
                      <button
                        type="button"
                        onClick={() => onNavigate(buildBlogPublicPath(post.slug))}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-[#0B192C] text-[#FAF8F3] cursor-pointer"
                      >
                        <ExternalLink size={12} />
                        <span>Open</span>
                      </button>
                    )}
                    {confirmDeleteId === post.id ? (
                      <>
                        <button
                          type="button"
                          disabled={busyId === post.id}
                          onClick={() => void handleBlogDelete(post)}
                          className="px-2.5 py-1.5 text-[11px] font-semibold bg-[#991B1B] text-white cursor-pointer"
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2 py-1.5 text-[11px] text-[#5B6676] cursor-pointer"
                        >
                          Cancel
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(post.id)}
                        className="p-1.5 text-[#991B1B] hover:bg-[#FEF2F2] cursor-pointer"
                        title="Delete blog post"
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                </div>
                <PublishedLinkControls
                  title={post.title}
                  url={buildPublicArticleUrl('blog', post.slug)}
                  isPublished={post.status === 'published'}
                  accent="navy"
                  onView={() => onNavigate(buildBlogPublicPath(post.slug))}
                  onToast={onToast}
                />
              </div>
            ))}
          </div>
        )
      ) : newsItems.length === 0 ? (
        <div className="bg-white border border-[#E5DFD3] p-10 text-center text-sm text-[#5B6676]">
          No legal news stories recorded in Firestore yet.
        </div>
      ) : (
        <div className="bg-white border border-[#E5DFD3] divide-y divide-[#E5DFD3]">
          {newsItems.map((item) => (
            <div key={item.id} className="p-5 space-y-3">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-[#5B6676]">
                    <span className="font-semibold text-[#991B1B]">{item.newsId}</span>
                    <span>·</span>
                    <span>{item.category}</span>
                    <span>·</span>
                    <span>
                      {formatPublicationDate(item.originalPublicationDate || item.publishedAt)}
                    </span>
                  </div>
                  <h3 className="font-serif text-lg font-semibold text-[#0B192C] truncate">
                    {item.headline}
                  </h3>
                  <div className="text-xs text-[#5B6676]">
                    By <strong className="text-[#0B192C]">{item.authorName}</strong>
                    {item.sourceName ? ` · Source: ${item.sourceName}` : ''}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <span
                    className={`px-2 py-1 text-[10px] font-semibold uppercase ${getPublishingStatusBadge(item.status)}`}
                  >
                    {item.status}
                  </span>
                  <button
                    type="button"
                    disabled={busyId === item.id}
                    onClick={() => void handleNewsToggle(item)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium border border-[#991B1B] text-[#991B1B] hover:bg-[#FEF2F2] disabled:opacity-60 cursor-pointer"
                  >
                    <Globe size={12} />
                    <span>{item.status === 'published' ? 'Unpublish' : 'Publish'}</span>
                  </button>
                  {item.status === 'published' && (
                    <button
                      type="button"
                      onClick={() => onNavigate(buildNewsPublicPath(item.slug))}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-[#991B1B] text-white cursor-pointer"
                    >
                      <ExternalLink size={12} />
                      <span>Open</span>
                    </button>
                  )}
                  {confirmDeleteId === item.id ? (
                    <>
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => void handleNewsDelete(item)}
                        className="px-2.5 py-1.5 text-[11px] font-semibold bg-[#991B1B] text-white cursor-pointer"
                      >
                        Confirm
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2 py-1.5 text-[11px] text-[#5B6676] cursor-pointer"
                      >
                        Cancel
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(item.id)}
                      className="p-1.5 text-[#991B1B] hover:bg-[#FEF2F2] cursor-pointer"
                      title="Delete legal news story"
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              </div>
              <PublishedLinkControls
                title={item.headline}
                url={buildPublicArticleUrl('news', item.slug)}
                isPublished={item.status === 'published'}
                accent="crimson"
                onView={() => onNavigate(buildNewsPublicPath(item.slug))}
                onToast={onToast}
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
