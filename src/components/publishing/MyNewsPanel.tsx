import React, { useState } from 'react';
import { Calendar, Edit3, ExternalLink, Globe, Plus, Trash2 } from 'lucide-react';
import type { LegalNewsItem } from '../../lib/publishingTypes';
import { deleteLegalNewsItem, updateNewsStatus } from '../../lib/publishingService';
import {
  buildPublicArticleUrl,
  formatPublicationDate,
  getPublishingStatusBadge,
} from '../../lib/publishingUtils';
import { PublishedLinkControls } from './PublishedLinkControls';

interface MyNewsPanelProps {
  newsItems: LegalNewsItem[];
  loading: boolean;
  error: string;
  onNewNews: () => void;
  onEditNews: (item: LegalNewsItem) => void;
  onRefresh: () => Promise<void>;
  onNavigateLive: (slug: string) => void;
  onPublished?: (item: { title: string; slug: string }) => void;
  onToast: (type: 'success' | 'error', text: string) => void;
}

export function MyNewsPanel({
  newsItems,
  loading,
  error,
  onNewNews,
  onEditNews,
  onRefresh,
  onNavigateLive,
  onPublished,
  onToast,
}: MyNewsPanelProps) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const handleToggleStatus = async (item: LegalNewsItem) => {
    const nextStatus = item.status === 'published' ? 'draft' : 'published';
    setBusyId(item.id);
    try {
      const result = await updateNewsStatus(item.id, nextStatus);
      await onRefresh();
      if (nextStatus === 'published') {
        const finalSlug = result?.slug || item.slug;
        onPublished?.({ title: item.headline, slug: finalSlug });
        onToast('success', `"${item.headline}" published to Legal News.`);
      } else {
        onToast('success', `"${item.headline}" moved back to drafts.`);
      }
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Unable to update news status.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (item: LegalNewsItem) => {
    setBusyId(item.id);
    try {
      await deleteLegalNewsItem(item.id, item.featuredImagePath);
      setConfirmDeleteId(null);
      await onRefresh();
      onToast('success', `Deleted news item "${item.headline}".`);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Unable to delete news item.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="bg-white border border-[#E5DFD3] p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#991B1B]">
            Author Newsroom Archive · Firestore Collection: legalNews
          </p>
          <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#0B192C]">
            My Legal News
          </h2>
          <p className="text-xs text-[#5B6676] mt-1">
            Manage your legal news drafts and published newsroom dispatches. Only you can edit or
            delete your own news stories.
          </p>
        </div>
        <button
          type="button"
          onClick={onNewNews}
          className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold bg-[#991B1B] text-white hover:bg-[#7F1D1D] cursor-pointer"
        >
          <Plus size={14} />
          <span>Publish Legal News</span>
        </button>
      </div>

      {error && (
        <div className="p-4 bg-[#FFFBEB] border border-[#F59E0B] text-xs text-[#92400E]">
          {error}
        </div>
      )}

      {loading && newsItems.length === 0 ? (
        <div className="bg-white border border-[#E5DFD3] p-8 text-sm text-[#5B6676]">
          Loading your legal news stories...
        </div>
      ) : newsItems.length === 0 ? (
        <div className="bg-white border border-[#E5DFD3] p-12 text-center space-y-4">
          <h3 className="font-serif text-2xl font-semibold text-[#0B192C]">
            No Legal News Stories Yet
          </h3>
          <p className="text-sm text-[#5B6676] max-w-md mx-auto">
            Report Supreme Court updates, legislative developments, and regulatory notices with
            verified external references in the dedicated newsroom editor.
          </p>
          <button
            type="button"
            onClick={onNewNews}
            className="px-5 py-2.5 text-xs font-semibold bg-[#991B1B] text-white cursor-pointer"
          >
            Publish Your First News Story
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {newsItems.map((item) => (
            <article
              key={item.id}
              className="bg-white border border-[#E5DFD3] border-l-4 border-l-[#991B1B] p-5 sm:p-6 flex flex-col md:flex-row gap-5"
            >
              {item.featuredImageUrl && (
                <div className="md:w-44 aspect-[16/10] shrink-0 overflow-hidden border border-[#E5DFD3] bg-[#FAF8F3]">
                  <img
                    src={item.featuredImageUrl}
                    alt={item.headline}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
              )}

              <div className="flex-1 min-w-0 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-[#5B6676]">
                      <span className="font-semibold text-[#991B1B]">{item.newsId}</span>
                      <span>·</span>
                      <span>{item.category}</span>
                      <span>·</span>
                      <span className="inline-flex items-center gap-1">
                        <Calendar size={11} />
                        {formatPublicationDate(item.originalPublicationDate || item.publishedAt)}
                      </span>
                    </div>
                    <h3 className="font-serif text-xl font-semibold text-[#0B192C]">
                      {item.headline}
                    </h3>
                    {item.sourceName && (
                      <p className="text-[11px] text-[#5B6676]">
                        Source: <strong className="text-[#0B192C]">{item.sourceName}</strong>
                      </p>
                    )}
                  </div>
                  <span
                    className={`px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide shrink-0 ${getPublishingStatusBadge(item.status)}`}
                  >
                    {item.status === 'published' ? 'Published' : 'Draft'}
                  </span>
                </div>

                {item.summary && (
                  <p className="text-xs text-[#333D4B] leading-relaxed line-clamp-2">
                    {item.summary}
                  </p>
                )}

                <PublishedLinkControls
                  title={item.headline}
                  url={buildPublicArticleUrl('news', item.slug)}
                  isPublished={item.status === 'published'}
                  accent="crimson"
                  onView={() => onNavigateLive(item.slug)}
                  onToast={onToast}
                />

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#EFECE2]">
                  <div className="text-[11px] font-mono text-[#5B6676]">
                    {item.sourceLinks.length} reference link{item.sourceLinks.length === 1 ? '' : 's'}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onEditNews(item)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium border border-[#0B192C] text-[#0B192C] hover:bg-[#FAF8F3] cursor-pointer"
                    >
                      <Edit3 size={12} />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      disabled={busyId === item.id}
                      onClick={() => void handleToggleStatus(item)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium border border-[#C8A45D] bg-[#FAF8F3] text-[#0B192C] hover:bg-[#F2EDE2] disabled:opacity-60 cursor-pointer"
                    >
                      <Globe size={12} className="text-[#8C6D2E]" />
                      <span>{item.status === 'published' ? 'Unpublish' : 'Publish'}</span>
                    </button>
                    {item.status === 'published' && (
                      <button
                        type="button"
                        onClick={() => onNavigateLive(item.slug)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold bg-[#991B1B] text-white hover:bg-[#7F1D1D] cursor-pointer"
                      >
                        <ExternalLink size={12} />
                        <span>View Live</span>
                      </button>
                    )}
                    {confirmDeleteId === item.id ? (
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={busyId === item.id}
                          onClick={() => void handleDelete(item)}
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
                        onClick={() => setConfirmDeleteId(item.id)}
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
