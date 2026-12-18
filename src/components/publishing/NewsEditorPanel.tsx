import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bold,
  Eye,
  Heading1,
  Heading2,
  ImagePlus,
  Italic,
  Link2,
  List,
  Plus,
  Quote,
  Save,
  Send,
  Trash2,
} from 'lucide-react';
import {
  NEWS_CATEGORIES,
  type LegalNewsItem,
  type NewsSourceLink,
  type NewsStatus,
} from '../../lib/publishingTypes';
import { saveLegalNewsItem, uploadNewsFeaturedImage } from '../../lib/publishingService';
import {
  buildNewsId,
  countContentWords,
  FEATURED_IMAGE_ACCEPT,
  MAX_SOURCE_LINKS_COUNT,
  parseTagsInput,
  validateFeaturedImageFile,
} from '../../lib/publishingUtils';
import { FormattedManuscriptRenderer } from '../editorial/FormattedManuscriptRenderer';

interface NewsEditorPanelProps {
  authorUid: string;
  authorEmail: string;
  defaultAuthorName: string;
  editingNews?: LegalNewsItem | null;
  onCancel: () => void;
  onSaved: (item: LegalNewsItem, status: NewsStatus) => void;
  onToast: (type: 'success' | 'error', text: string) => void;
}

export function NewsEditorPanel({
  authorUid,
  authorEmail,
  defaultAuthorName,
  editingNews = null,
  onCancel,
  onSaved,
  onToast,
}: NewsEditorPanelProps) {
  const [newsId] = useState(() => editingNews?.id || buildNewsId());
  const [headline, setHeadline] = useState(editingNews?.headline || '');
  const [summary, setSummary] = useState(editingNews?.summary || '');
  const [category, setCategory] = useState(editingNews?.category || NEWS_CATEGORIES[0]);
  const [content, setContent] = useState(editingNews?.content || '');
  const [sourceName, setSourceName] = useState(editingNews?.sourceName || '');
  const [sourceLinks, setSourceLinks] = useState<NewsSourceLink[]>(
    editingNews?.sourceLinks?.length ? editingNews.sourceLinks : [{ label: '', url: '' }]
  );
  const [originalPublicationDate, setOriginalPublicationDate] = useState(
    editingNews?.originalPublicationDate || new Date().toISOString().slice(0, 10)
  );
  const [authorName, setAuthorName] = useState(editingNews?.authorName || defaultAuthorName);
  const [reporterDesignation, setReporterDesignation] = useState(
    editingNews?.reporterDesignation || 'Legal Correspondent'
  );
  const [tagsInput, setTagsInput] = useState((editingNews?.tags || []).join(', '));
  const [featuredImageUrl, setFeaturedImageUrl] = useState(editingNews?.featuredImageUrl || '');
  const [featuredImagePath, setFeaturedImagePath] = useState(editingNews?.featuredImagePath || '');
  const [featuredImageName, setFeaturedImageName] = useState(editingNews?.featuredImageName || '');
  const [featuredImageMimeType, setFeaturedImageMimeType] = useState(
    editingNews?.featuredImageMimeType || ''
  );
  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [previewMode, setPreviewMode] = useState(false);
  const [savingStatus, setSavingStatus] = useState<NewsStatus | null>(null);
  const [formError, setFormError] = useState('');

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const wordCount = useMemo(() => countContentWords(`${summary}\n\n${content}`), [summary, content]);
  const parsedTags = useMemo(() => parseTagsInput(tagsInput), [tagsInput]);

  const applyWrap = (prefix: string, suffix = prefix, placeholder = 'text') => {
    const el = textareaRef.current;
    if (!el) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = content.slice(start, end) || placeholder;
    setContent(content.slice(0, start) + prefix + selected + suffix + content.slice(end));
    setTimeout(() => el.focus(), 10);
  };

  const applyLinePrefix = (prefix: string, placeholder: string) => {
    const el = textareaRef.current;
    if (!el) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = content.slice(start, end) || placeholder;
    const formatted = selected
      .split('\n')
      .map((line) => `${prefix}${line}`)
      .join('\n');
    const needsLeadingNewline = start > 0 && content[start - 1] !== '\n';
    setContent(content.slice(0, start) + (needsLeadingNewline ? '\n' : '') + formatted + content.slice(end));
    setTimeout(() => el.focus(), 10);
  };

  const handleImageFile = async (file: File) => {
    setFormError('');
    const check = validateFeaturedImageFile(file);
    if (!check.ok) {
      setFormError(check.error);
      onToast('error', check.error);
      return;
    }
    setUploadingImage(true);
    setUploadProgress(5);
    try {
      const uploaded = await uploadNewsFeaturedImage({
        uid: authorUid,
        newsId,
        file,
        onProgress: setUploadProgress,
      });
      setFeaturedImageUrl(uploaded.downloadURL);
      setFeaturedImagePath(uploaded.storagePath);
      setFeaturedImageName(uploaded.fileName);
      setFeaturedImageMimeType(uploaded.mimeType);
      onToast('success', `News image "${uploaded.fileName}" uploaded.`);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to upload news image.';
      setFormError(message);
      onToast('error', message);
    } finally {
      setUploadingImage(false);
    }
  };

  const updateSourceLink = (index: number, field: keyof NewsSourceLink, value: string) => {
    setSourceLinks((prev) =>
      prev.map((row, i) => (i === index ? { ...row, [field]: value } : row))
    );
  };

  const addSourceLinkRow = () => {
    if (sourceLinks.length >= MAX_SOURCE_LINKS_COUNT) return;
    setSourceLinks((prev) => [...prev, { label: '', url: '' }]);
  };

  const removeSourceLinkRow = (index: number) => {
    setSourceLinks((prev) => (prev.length === 1 ? [{ label: '', url: '' }] : prev.filter((_, i) => i !== index)));
  };

  const handleSave = async (targetStatus: NewsStatus) => {
    setFormError('');
    if (uploadingImage) return;
    setSavingStatus(targetStatus);
    try {
      const saved = await saveLegalNewsItem({
        authorUid,
        authorEmail,
        existingId: editingNews ? editingNews.id : undefined,
        existingCreatedAt: editingNews?.createdAt,
        existingPublishedAt: editingNews?.publishedAt,
        status: targetStatus,
        input: {
          headline,
          summary,
          category,
          content,
          sourceName,
          sourceLinks,
          originalPublicationDate,
          authorName,
          reporterDesignation,
          tagsInput,
          featuredImageUrl,
          featuredImagePath,
          featuredImageName,
          featuredImageMimeType,
        },
      });
      onToast(
        'success',
        targetStatus === 'published'
          ? `News story "${saved.headline}" is now live in Legal News.`
          : `News draft "${saved.headline}" saved to Cloud Firestore.`
      );
      onSaved(saved, targetStatus);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to save legal news item.';
      setFormError(message);
      onToast('error', message);
    } finally {
      setSavingStatus(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white border border-[#E5DFD3] border-l-4 border-l-[#991B1B] p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5B6676] hover:text-[#0B192C] cursor-pointer mb-1"
          >
            <ArrowLeft size={13} />
            <span>Back to My News</span>
          </button>
          <p className="text-[11px] font-mono uppercase tracking-[0.18em] text-[#991B1B]">
            Legal Newsroom Desk · {editingNews ? `Editing ${editingNews.newsId}` : 'New Story'}
          </p>
          <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#0B192C]">
            {editingNews ? 'Edit Legal News Story' : 'Publish Daily Legal News'}
          </h2>
        </div>

        <div className="text-xs font-mono text-[#5B6676] tabular-nums">
          {wordCount.toLocaleString()} words
        </div>
      </div>

      {formError && (
        <div className="p-4 bg-[#FEF2F2] border border-[#991B1B] text-xs text-[#991B1B]">
          {formError}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 bg-white border border-[#E5DFD3] p-6 space-y-5">
          <div>
            <label htmlFor="news-headline" className="block text-xs font-semibold text-[#0B192C] mb-1.5">
              News Headline *
            </label>
            <input
              id="news-headline"
              type="text"
              maxLength={220}
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
              placeholder="e.g., Supreme Court Issues New Procedural Safeguards for Electronic Evidence"
              className="w-full px-3.5 py-2.5 font-serif text-lg border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
            />
          </div>

          <div>
            <label htmlFor="news-summary" className="block text-xs font-semibold text-[#0B192C] mb-1.5">
              Short News Summary / Key Takeaway *
            </label>
            <textarea
              id="news-summary"
              rows={3}
              maxLength={600}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Summarize who, what, which court/body, and why this development matters in 2–3 concise sentences."
              className="w-full px-3.5 py-2.5 text-sm border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
            />
          </div>

          {/* Full News Article Editor */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="news-content" className="text-xs font-semibold text-[#0B192C]">
                Full News Article *
              </label>
              <div className="flex items-center border border-[#D8D0C1] bg-[#FAF8F3] text-xs">
                <button
                  type="button"
                  onClick={() => setPreviewMode(false)}
                  className={`px-3 py-1.5 cursor-pointer ${
                    !previewMode ? 'bg-[#0B192C] text-[#FAF8F3]' : 'text-[#333D4B]'
                  }`}
                >
                  Write
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewMode(true)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 cursor-pointer border-l border-[#D8D0C1]"
                  style={
                    previewMode
                      ? { backgroundColor: '#0B192C', color: '#FAF8F3' }
                      : { color: '#333D4B' }
                  }
                >
                  <Eye size={12} />
                  <span>Preview</span>
                </button>
              </div>
            </div>

            {!previewMode && (
              <div className="flex flex-wrap items-center gap-1 p-1.5 bg-[#FAF8F3] border border-[#D8D0C1] border-b-0">
                <button
                  type="button"
                  onClick={() => applyLinePrefix('# ', 'Key Development')}
                  title="Heading 1"
                  className="p-1.5 hover:bg-white border border-transparent hover:border-[#D8D0C1] text-[#0B192C] cursor-pointer"
                >
                  <Heading1 size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => applyLinePrefix('## ', 'Bench Observations')}
                  title="Heading 2"
                  className="p-1.5 hover:bg-white border border-transparent hover:border-[#D8D0C1] text-[#0B192C] cursor-pointer"
                >
                  <Heading2 size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => applyWrap('**', '**', 'bold fact')}
                  title="Bold"
                  className="p-1.5 hover:bg-white border border-transparent hover:border-[#D8D0C1] text-[#0B192C] cursor-pointer"
                >
                  <Bold size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => applyWrap('*', '*', 'Case Title')}
                  title="Italic"
                  className="p-1.5 hover:bg-white border border-transparent hover:border-[#D8D0C1] text-[#0B192C] cursor-pointer"
                >
                  <Italic size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => applyLinePrefix('> ', 'Verbatim excerpt from judgment or press note')}
                  title="Quote"
                  className="p-1.5 hover:bg-white border border-transparent hover:border-[#D8D0C1] text-[#0B192C] cursor-pointer"
                >
                  <Quote size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => applyLinePrefix('- ', 'Bullet point')}
                  title="Bullet List"
                  className="p-1.5 hover:bg-white border border-transparent hover:border-[#D8D0C1] text-[#0B192C] cursor-pointer"
                >
                  <List size={14} />
                </button>
              </div>
            )}

            {previewMode ? (
              <div className="min-h-[300px] border border-[#D8D0C1] bg-[#FAF8F3] p-6">
                {summary && (
                  <div className="bg-white border-l-4 border-l-[#991B1B] p-4 mb-5 text-sm text-[#1E293B]">
                    {summary}
                  </div>
                )}
                <FormattedManuscriptRenderer
                  content={content}
                  emptyPlaceholder="Write your legal news article to preview the newsroom layout."
                />
              </div>
            ) : (
              <textarea
                ref={textareaRef}
                id="news-content"
                rows={14}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Report factual developments, court bench observations, statutory amendments, procedural impact, and next hearing dates..."
                className="w-full px-4 py-3 text-sm leading-relaxed border border-[#D8D0C1] bg-white focus:outline-none focus:border-[#0B192C]"
              />
            )}
          </div>

          {/* Source & Reference Links */}
          <div className="border-t border-[#E5DFD3] pt-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-xs font-semibold text-[#0B192C] inline-flex items-center gap-1.5">
                  <Link2 size={14} className="text-[#991B1B]" />
                  <span>Verified Source &amp; Reference Links</span>
                </div>
                <p className="text-[11px] text-[#5B6676]">
                  Only http:// and https:// URLs are permitted (e.g., official court orders, Gazette notifications).
                </p>
              </div>
              {sourceLinks.length < MAX_SOURCE_LINKS_COUNT && (
                <button
                  type="button"
                  onClick={addSourceLinkRow}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-[11px] font-semibold border border-[#0B192C] text-[#0B192C] hover:bg-[#FAF8F3] cursor-pointer"
                >
                  <Plus size={12} />
                  <span>Add Link</span>
                </button>
              )}
            </div>

            <div className="space-y-2.5">
              {sourceLinks.map((link, idx) => (
                <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                  <input
                    type="text"
                    maxLength={140}
                    value={link.label}
                    onChange={(e) => updateSourceLink(idx, 'label', e.target.value)}
                    placeholder="Source Label (e.g., Official Judgment PDF)"
                    className="sm:col-span-5 px-3 py-2 text-xs border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
                  />
                  <input
                    type="url"
                    maxLength={1000}
                    value={link.url}
                    onChange={(e) => updateSourceLink(idx, 'url', e.target.value)}
                    placeholder="https://sci.gov.in/..."
                    className="sm:col-span-6 px-3 py-2 text-xs border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
                  />
                  <button
                    type="button"
                    onClick={() => removeSourceLinkRow(idx)}
                    aria-label="Remove source link"
                    className="sm:col-span-1 inline-flex items-center justify-center p-2 text-[#991B1B] hover:bg-[#FEF2F2] cursor-pointer"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-4 border-t border-[#E5DFD3]">
            <button
              type="button"
              disabled={savingStatus !== null || uploadingImage}
              onClick={() => void handleSave('published')}
              className="inline-flex items-center gap-2 px-6 py-2.5 text-xs font-semibold bg-[#991B1B] text-white hover:bg-[#7F1D1D] disabled:opacity-60 cursor-pointer"
            >
              <Send size={13} />
              <span>{savingStatus === 'published' ? 'Publishing...' : 'Publish Legal News'}</span>
            </button>
            <button
              type="button"
              disabled={savingStatus !== null || uploadingImage}
              onClick={() => void handleSave('draft')}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold border border-[#0B192C] text-[#0B192C] hover:bg-[#FAF8F3] disabled:opacity-60 cursor-pointer"
            >
              <Save size={13} />
              <span>{savingStatus === 'draft' ? 'Saving Draft...' : 'Save Draft'}</span>
            </button>
            <button
              type="button"
              onClick={onCancel}
              className="px-4 py-2.5 text-xs font-medium text-[#5B6676] hover:text-[#0B192C] cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </div>

        {/* Right Newsroom Metadata & Image Column */}
        <aside className="lg:col-span-4 space-y-5">
          <div className="bg-white border border-[#E5DFD3] p-5 space-y-3">
            <div className="text-xs font-mono uppercase tracking-[0.14em] text-[#991B1B]">
              Featured News Image (JPG / PNG / WEBP)
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept={FEATURED_IMAGE_ACCEPT}
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleImageFile(file);
                e.target.value = '';
              }}
            />

            {featuredImageUrl ? (
              <div className="space-y-3">
                <div className="aspect-[16/10] w-full overflow-hidden border border-[#E5DFD3] bg-[#FAF8F3]">
                  <img
                    src={featuredImageUrl}
                    alt={headline || 'News featured image preview'}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="flex items-center justify-between gap-2 text-[11px] text-[#5B6676]">
                  <span className="truncate">{featuredImageName || 'Uploaded news image'}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setFeaturedImageUrl('');
                      setFeaturedImagePath('');
                      setFeaturedImageName('');
                      setFeaturedImageMimeType('');
                    }}
                    className="inline-flex items-center gap-1 text-[#991B1B] hover:underline shrink-0 cursor-pointer"
                  >
                    <Trash2 size={12} />
                    <span>Remove</span>
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                disabled={uploadingImage}
                onClick={() => fileInputRef.current?.click()}
                className="w-full aspect-[16/10] border border-dashed border-[#991B1B]/50 bg-[#FAF8F3] hover:bg-[#F3EDE0] flex flex-col items-center justify-center gap-2 p-4 text-center transition-colors cursor-pointer"
              >
                <ImagePlus size={24} className="text-[#991B1B]" />
                <span className="text-xs font-semibold text-[#0B192C]">
                  {uploadingImage
                    ? `Uploading image (${uploadProgress}%)...`
                    : 'Upload Featured News Image'}
                </span>
                <span className="text-[11px] text-[#5B6676]">Max 5 MB · JPG, PNG, or WEBP</span>
              </button>
            )}
          </div>

          <div className="bg-white border border-[#E5DFD3] p-5 space-y-4">
            <div>
              <label htmlFor="news-category" className="block text-xs font-semibold text-[#0B192C] mb-1.5">
                News Category *
              </label>
              <select
                id="news-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-[#D8D0C1] bg-[#FAF8F3] focus:outline-none focus:border-[#0B192C]"
              >
                {NEWS_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="news-date" className="block text-xs font-semibold text-[#0B192C] mb-1.5">
                Original Publication Date *
              </label>
              <input
                id="news-date"
                type="date"
                value={originalPublicationDate}
                onChange={(e) => setOriginalPublicationDate(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
              />
            </div>

            <div>
              <label htmlFor="news-source-name" className="block text-xs font-semibold text-[#0B192C] mb-1.5">
                Primary News Source Name
              </label>
              <input
                id="news-source-name"
                type="text"
                maxLength={160}
                value={sourceName}
                onChange={(e) => setSourceName(e.target.value)}
                placeholder="e.g., Supreme Court of India / Gazette of India"
                className="w-full px-3 py-2 text-xs border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
              />
            </div>

            <div>
              <label htmlFor="news-author" className="block text-xs font-semibold text-[#0B192C] mb-1.5">
                Author / Reporter Name *
              </label>
              <input
                id="news-author"
                type="text"
                maxLength={120}
                value={authorName}
                onChange={(e) => setAuthorName(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
              />
            </div>

            <div>
              <label htmlFor="news-designation" className="block text-xs font-semibold text-[#0B192C] mb-1.5">
                Reporter Role / Beat
              </label>
              <input
                id="news-designation"
                type="text"
                maxLength={140}
                value={reporterDesignation}
                onChange={(e) => setReporterDesignation(e.target.value)}
                placeholder="e.g., Supreme Court Correspondent"
                className="w-full px-3 py-2 text-xs border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
              />
            </div>

            <div>
              <label htmlFor="news-tags" className="block text-xs font-semibold text-[#0B192C] mb-1.5">
                Tags (comma-separated)
              </label>
              <input
                id="news-tags"
                type="text"
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
                placeholder="Supreme Court, Evidence, BSA"
                className="w-full px-3 py-2 text-xs border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
              />
              {parsedTags.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-2">
                  {parsedTags.map((tag) => (
                    <span
                      key={tag}
                      className="px-2 py-0.5 text-[10px] font-mono bg-[#FAF8F3] border border-[#E5DFD3] text-[#333D4B]"
                    >
                      #{tag}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
