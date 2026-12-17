import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Edit3, Globe, Plus, RefreshCw, Search, Star, Trash2 } from 'lucide-react';
import { LEGAL_CATEGORIES } from '../../lib/constants';
import { apiRequest } from '../../lib/api';
import {
  ConfirmModal,
  DashboardModal,
  FirebaseDependencyBanner,
  WorkspaceSkeleton,
} from '../dashboard/DashboardModal';
import {
  formatFounderApiError,
  formatTimestamp,
  type PublicationRecord,
} from './founderTypes';

interface FounderPublicationsPanelProps {
  onToast: (type: 'success' | 'error', text: string) => void;
}

export function FounderPublicationsPanel({ onToast }: FounderPublicationsPanelProps) {
  const [publications, setPublications] = useState<PublicationRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [isIamError, setIsIamError] = useState(false);

  const [typeFilter, setTypeFilter] = useState<'all' | 'research_paper' | 'article' | 'blog'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'published' | 'unpublished' | 'draft'>(
    'all'
  );
  const [query, setQuery] = useState('');

  // Create / Edit Modal
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<PublicationRecord | null>(null);
  const [title, setTitle] = useState('');
  const [type, setType] = useState<'research_paper' | 'article' | 'blog'>('article');
  const [category, setCategory] = useState<string>(LEGAL_CATEGORIES[0]);
  const [authorName, setAuthorName] = useState('Kunal Koko');
  const [abstract, setAbstract] = useState('');
  const [bodyText, setBodyText] = useState('');
  const [featured, setFeatured] = useState(false);
  const [status, setStatus] = useState<'published' | 'unpublished' | 'draft'>('published');
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<PublicationRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadPublications = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest<{ publications: PublicationRecord[] }>(
        '/api/founder/admin/publications'
      );
      setPublications(res.publications || []);
      setIsIamError(false);
    } catch (err) {
      const formatted = formatFounderApiError(err);
      setError(formatted.message);
      setIsIamError(formatted.isIamUnavailable);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPublications();
  }, [loadPublications]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return publications.filter((p) => {
      if (typeFilter !== 'all' && p.type !== typeFilter) return false;
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.authorName.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
      );
    });
  }, [publications, typeFilter, statusFilter, query]);

  const openCreateModal = () => {
    setEditingItem(null);
    setTitle('');
    setType('article');
    setCategory(LEGAL_CATEGORIES[0]);
    setAuthorName('Kunal Koko');
    setAbstract('');
    setBodyText('');
    setFeatured(false);
    setStatus('published');
    setEditorOpen(true);
  };

  const openEditModal = (item: PublicationRecord) => {
    setEditingItem(item);
    setTitle(item.title);
    setType(item.type);
    setCategory(item.category || LEGAL_CATEGORIES[0]);
    setAuthorName(item.authorName);
    setAbstract(item.abstract);
    setBodyText(item.bodyText || '');
    setFeatured(Boolean(item.featured));
    setStatus(item.status);
    setEditorOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editingItem) {
        const res = await apiRequest<{ message: string }>(
          `/api/founder/admin/publications/${encodeURIComponent(editingItem.id)}`,
          {
            method: 'PATCH',
            body: { title, type, category, authorName, abstract, bodyText, featured, status },
          }
        );
        onToast('success', res.message);
      } else {
        const res = await apiRequest<{ message: string }>('/api/founder/admin/publications', {
          method: 'POST',
          body: { title, type, category, authorName, abstract, bodyText, featured, status },
        });
        onToast('success', res.message);
      }
      setEditorOpen(false);
      await loadPublications();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Unable to save publication.');
    } finally {
      setSaving(false);
    }
  };

  const quickToggle = async (
    item: PublicationRecord,
    patch: Partial<{ featured: boolean; status: 'published' | 'unpublished' }>
  ) => {
    try {
      await apiRequest(`/api/founder/admin/publications/${encodeURIComponent(item.id)}`, {
        method: 'PATCH',
        body: patch,
      });
      onToast('success', 'Publication updated.');
      await loadPublications();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Update failed.');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await apiRequest<{ message: string }>(
        `/api/founder/admin/publications/${encodeURIComponent(deleteTarget.id)}`,
        { method: 'DELETE' }
      );
      onToast('success', res.message);
      setDeleteTarget(null);
      await loadPublications();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Unable to delete publication.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="bg-white border border-[#E5DFD3] p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#9C7932]">
              Articles, Research Papers &amp; Legal Blogs
            </p>
            <h2 className="font-serif text-2xl font-semibold text-[#0B192C]">
              Content &amp; Publications ({filtered.length})
            </h2>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void loadPublications()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-[#D8D0C1] text-[#0B192C] hover:bg-[#FAF8F3] cursor-pointer"
            >
              <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] hover:bg-[#132845] cursor-pointer"
            >
              <Plus size={13} />
              <span>New Publication</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-6 relative">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#5B6676]" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search published articles, blogs, and research..."
              className="w-full pl-9 pr-3 py-2 text-xs border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
            />
          </div>
          <div className="md:col-span-3">
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as typeof typeFilter)}
              aria-label="Filter publication type"
              className="w-full px-3 py-2 text-xs border border-[#D8D0C1] bg-[#FAF8F3]"
            >
              <option value="all">All Types</option>
              <option value="research_paper">Research Papers</option>
              <option value="article">Legal Articles</option>
              <option value="blog">Legal Blogs</option>
            </select>
          </div>
          <div className="md:col-span-3">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
              aria-label="Filter publication status"
              className="w-full px-3 py-2 text-xs border border-[#D8D0C1] bg-[#FAF8F3]"
            >
              <option value="all">All Statuses</option>
              <option value="published">Published</option>
              <option value="unpublished">Unpublished</option>
              <option value="draft">Draft</option>
            </select>
          </div>
        </div>
      </div>

      {error && (
        <FirebaseDependencyBanner
          message={
            isIamError
              ? `${error} — Publications management connects to Cloud Firestore via your dedicated Cloud Run identity.`
              : error
          }
        />
      )}

      {loading ? (
        <WorkspaceSkeleton rows={3} />
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-[#E5DFD3] p-8 text-center text-xs text-[#5B6676]">
          No publications found yet. Publish an approved manuscript or click &ldquo;New
          Publication&rdquo; to publish an article or legal blog.
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((item) => (
            <div
              key={item.id}
              className="bg-white border border-[#E5DFD3] p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
            >
              <div className="space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
                  <span
                    className={`px-2 py-0.5 uppercase ${
                      item.status === 'published'
                        ? 'bg-[#ECFDF5] text-[#166534] border border-[#BBF7D0]'
                        : 'bg-[#FAF8F3] text-[#5B6676] border border-[#E5DFD3]'
                    }`}
                  >
                    {item.status}
                  </span>
                  <span className="px-2 py-0.5 bg-[#0B192C] text-[#FAF8F3] uppercase">
                    {item.type.replace('_', ' ')}
                  </span>
                  {item.featured && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-[#C8A45D] text-[#0B192C] font-semibold">
                      <Star size={11} />
                      Featured
                    </span>
                  )}
                  <span className="text-[#5B6676]">{item.category}</span>
                </div>

                <h3 className="font-serif text-xl font-semibold text-[#0B192C]">{item.title}</h3>
                <div className="text-xs text-[#333D4B]">
                  By <strong>{item.authorName}</strong> · Updated{' '}
                  <span className="font-mono">{formatTimestamp(item.updatedAt)}</span>
                </div>
                <p className="text-xs text-[#5B6676] line-clamp-2">{item.abstract}</p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => void quickToggle(item, { featured: !item.featured })}
                  className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium border border-[#C8A45D] text-[#0B192C] hover:bg-[#FAF8F3] cursor-pointer"
                >
                  <Star size={13} className={item.featured ? 'text-[#9C7932]' : ''} />
                  <span>{item.featured ? 'Unfeature' : 'Feature'}</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void quickToggle(item, {
                      status: item.status === 'published' ? 'unpublished' : 'published',
                    })
                  }
                  className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium border border-[#0B192C] text-[#0B192C] hover:bg-[#FAF8F3] cursor-pointer"
                >
                  <Globe size={13} />
                  <span>{item.status === 'published' ? 'Unpublish' : 'Publish'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => openEditModal(item)}
                  className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] hover:bg-[#132845] cursor-pointer"
                >
                  <Edit3 size={13} />
                  <span>Edit</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(item)}
                  className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold border border-[#991B1B] text-[#991B1B] hover:bg-[#FEF2F2] cursor-pointer"
                >
                  <Trash2 size={13} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create / Edit Publication Modal */}
      <DashboardModal
        open={editorOpen}
        title={editingItem ? 'Edit Publication' : 'Publish Article, Paper or Blog'}
        subtitle="Editorial Catalogue"
        onClose={() => setEditorOpen(false)}
        busy={saving}
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={handleSave} className="space-y-3.5 text-xs">
          <div>
            <label className="block font-semibold text-[#0B192C] mb-1">Publication Title *</label>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2 border border-[#D8D0C1] bg-[#FAF8F3]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-[#0B192C] mb-1">Format</label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as typeof type)}
                className="w-full px-3 py-2 border border-[#D8D0C1] bg-[#FAF8F3]"
              >
                <option value="research_paper">Research Paper</option>
                <option value="article">Legal Article</option>
                <option value="blog">Legal Blog</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-[#0B192C] mb-1">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2 border border-[#D8D0C1] bg-[#FAF8F3]"
              >
                {LEGAL_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-[#0B192C] mb-1">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as typeof status)}
                className="w-full px-3 py-2 border border-[#D8D0C1] bg-[#FAF8F3]"
              >
                <option value="published">Published</option>
                <option value="unpublished">Unpublished</option>
                <option value="draft">Draft</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
            <div>
              <label className="block font-semibold text-[#0B192C] mb-1">Author Name *</label>
              <input
                required
                value={authorName}
                onChange={(e) => setAuthorName(e.target.value)}
                className="w-full px-3 py-2 border border-[#D8D0C1] bg-[#FAF8F3]"
              />
            </div>
            <label className="flex items-center gap-2 pt-5 font-semibold text-[#0B192C] cursor-pointer">
              <input
                type="checkbox"
                checked={featured}
                onChange={(e) => setFeatured(e.target.checked)}
                className="accent-[#0B192C]"
              />
              <span>Highlight as Featured Publication</span>
            </label>
          </div>

          <div>
            <label className="block font-semibold text-[#0B192C] mb-1">Abstract / Summary *</label>
            <textarea
              required
              rows={3}
              value={abstract}
              onChange={(e) => setAbstract(e.target.value)}
              className="w-full px-3 py-2 border border-[#D8D0C1] bg-[#FAF8F3]"
            />
          </div>

          <div>
            <label className="block font-semibold text-[#0B192C] mb-1">Full Body Text</label>
            <textarea
              rows={5}
              value={bodyText}
              onChange={(e) => setBodyText(e.target.value)}
              className="w-full px-3 py-2 border border-[#D8D0C1] bg-[#FAF8F3]"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              disabled={saving}
              onClick={() => setEditorOpen(false)}
              className="px-4 py-2 border border-[#D8D0C1] text-[#333D4B] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 font-semibold bg-[#0B192C] text-[#FAF8F3] cursor-pointer"
            >
              {saving ? 'Saving...' : editingItem ? 'Update Publication' : 'Save & Publish'}
            </button>
          </div>
        </form>
      </DashboardModal>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Remove Publication"
        description={`Remove "${deleteTarget?.title}" permanently from the articles collection?`}
        confirmLabel="Remove Publication"
        tone="danger"
        busy={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
