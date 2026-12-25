import React, { useState } from 'react';
import { Clock, Edit3, ExternalLink, Globe, Plus, Trash2 } from 'lucide-react';
import type { BlogPost } from '../../lib/publishingTypes';
import { deleteBlogPost, updateBlogStatus } from '../../lib/publishingService';
import {
  buildPublicArticleUrl,
  formatPublicationDate,
  getPublishingStatusBadge,
} from '../../lib/publishingUtils';
import { PublishedLinkControls } from './PublishedLinkControls';

interface MyBlogsPanelProps {
  blogs: BlogPost[];
  loading: boolean;
  error: string;
  onNewBlog: () => void;
  onEditBlog: (blog: BlogPost) => void;
  onRefresh: () => Promise<void>;
  onNavigateLive: (slug: string) => void;
  onPublished?: (post: { title: string; slug: string }) => void;
  onToast: (type: 'success' | 'error', text: string) => void;
}

export function MyBlogsPanel({
  blogs,
  loading,
  error,
  onNewBlog,
  onEditBlog,
  onRefresh,
  onNavigateLive,
  onPublished,
  onToast,
}: MyBlogsPanelProps) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const handleToggleStatus = async (post: BlogPost) => {
    const nextStatus = post.status === 'published' ? 'draft' : 'published';
    setBusyId(post.id);
    try {
      const result = await updateBlogStatus(post.id, nextStatus);
      await onRefresh();
      if (nextStatus === 'published') {
        const finalSlug = result?.slug || post.slug;
        onPublished?.({ title: post.title, slug: finalSlug });
        onToast('success', `"${post.title}" published to Daily Blogs.`);
      } else {
        onToast('success', `"${post.title}" moved back to drafts.`);
      }
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Unable to update blog status.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (post: BlogPost) => {
    setBusyId(post.id);
    try {
      await deleteBlogPost(post.id, post.featuredImagePath);
      setConfirmDeleteId(null);
      await onRefresh();
      onToast('success', `Deleted blog post "${post.title}".`);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Unable to delete blog post.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="bg-white border border-[#E5DFD3] p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#8C6D2E]">
            Author Blog Library · Firestore Collection: blogs
          </p>
          <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#0B192C]">
            My Daily Blogs
          </h2>
          <p className="text-xs text-[#5B6676] mt-1">
            Manage your blog drafts and published commentary posts. Only you can edit or delete
            your own blog posts.
          </p>
        </div>
        <button
          type="button"
          onClick={onNewBlog}
          className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] hover:bg-[#132845] cursor-pointer"
        >
          <Plus size={14} />
          <span>Write New Blog</span>
        </button>
      </div>

      {error && (
        <div className="p-4 bg-[#FFFBEB] border border-[#F59E0B] text-xs text-[#92400E]">
          {error}
        </div>
      )}

      {loading && blogs.length === 0 ? (
        <div className="bg-white border border-[#E5DFD3] p-8 text-sm text-[#5B6676]">
          Loading your daily blogs...
        </div>
      ) : blogs.length === 0 ? (
        <div className="bg-white border border-[#E5DFD3] p-12 text-center space-y-4">
          <h3 className="font-serif text-2xl font-semibold text-[#0B192C]">
            No Daily Blogs Written Yet
          </h3>
          <p className="text-sm text-[#5B6676] max-w-md mx-auto">
            Draft commentary articles with reading time estimates and tags inside the dedicated blog
            studio.
          </p>
          <button
            type="button"
            onClick={onNewBlog}
            className="px-5 py-2.5 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] cursor-pointer"
          >
            Write Your First Daily Blog
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {blogs.map((post) => (
            <article
              key={post.id}
              className="bg-white border border-[#E5DFD3] p-5 sm:p-6 flex flex-col md:flex-row gap-5"
            >
              {post.featuredImageUrl && (
                <div className="md:w-44 aspect-[16/10] shrink-0 overflow-hidden border border-[#E5DFD3] bg-[#FAF8F3]">
                  <img
                    src={post.featuredImageUrl}
                    alt={post.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
              )}

              <div className="flex-1 min-w-0 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-[#5B6676]">
                      <span className="font-semibold text-[#0B192C]">{post.blogId}</span>
                      <span>·</span>
                      <span>{post.category}</span>
                      <span>·</span>
                      <span className="inline-flex items-center gap-1">
                        <Clock size={11} />
                        {post.readingTimeMinutes} min read
                      </span>
                    </div>
                    <h3 className="font-serif text-xl font-semibold text-[#0B192C]">{post.title}</h3>
                    {post.subtitle && <p className="text-xs italic text-[#5B6676]">{post.subtitle}</p>}
                  </div>
                  <span
                    className={`px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide shrink-0 ${getPublishingStatusBadge(post.status)}`}
                  >
                    {post.status === 'published' ? 'Published' : 'Draft'}
                  </span>
                </div>

                {post.intro && (
                  <p className="text-xs text-[#333D4B] leading-relaxed line-clamp-2">{post.intro}</p>
                )}

                <PublishedLinkControls
                  title={post.title}
                  url={buildPublicArticleUrl('blog', post.slug)}
                  isPublished={post.status === 'published'}
                  accent="navy"
                  onView={() => onNavigateLive(post.slug)}
                  onToast={onToast}
                />

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#EFECE2]">
                  <div className="text-[11px] font-mono text-[#5B6676]">
                    {post.status === 'published' && post.publishedAt
                      ? `Published ${formatPublicationDate(post.publishedAt)}`
                      : `Updated ${formatPublicationDate(post.updatedAt)}`}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onEditBlog(post)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium border border-[#0B192C] text-[#0B192C] hover:bg-[#FAF8F3] cursor-pointer"
                    >
                      <Edit3 size={12} />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      disabled={busyId === post.id}
                      onClick={() => void handleToggleStatus(post)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium border border-[#C8A45D] bg-[#FAF8F3] text-[#0B192C] hover:bg-[#F2EDE2] disabled:opacity-60 cursor-pointer"
                    >
                      <Globe size={12} className="text-[#8C6D2E]" />
                      <span>{post.status === 'published' ? 'Unpublish' : 'Publish'}</span>
                    </button>
                    {post.status === 'published' && (
                      <button
                        type="button"
                        onClick={() => onNavigateLive(post.slug)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] hover:bg-[#132845] cursor-pointer"
                      >
                        <ExternalLink size={12} />
                        <span>View Live</span>
                      </button>
                    )}
                    {confirmDeleteId === post.id ? (
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={busyId === post.id}
                          onClick={() => void handleDelete(post)}
                          className="px-2.5 py-1.5 text-[11px] font-semibold bg-[#991B1B] text-white cursor-pointer"
                        >
                          Confirm Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2 py-1.5 text-[11px] text-[#5B6676] cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(post.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs text-[#991B1B] hover:bg-[#FEF2F2] cursor-pointer"
                      >
                        <Trash2 size={12} />
                        <span>Delete</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
