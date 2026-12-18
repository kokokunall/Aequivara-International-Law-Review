import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bold,
  Eye,
  Heading1,
  Heading2,
  ImagePlus,
  Italic,
  List,
  ListOrdered,
  Quote,
  Save,
  Send,
  Trash2,
} from 'lucide-react';
import {
  BLOG_CATEGORIES,
  type BlogPost,
  type BlogStatus,
} from '../../lib/publishingTypes';
import { saveBlogPost, uploadBlogFeaturedImage } from '../../lib/publishingService';
import {
  buildBlogId,
  calculateReadingTimeMinutes,
  countContentWords,
  FEATURED_IMAGE_ACCEPT,
  parseTagsInput,
  validateFeaturedImageFile,
} from '../../lib/publishingUtils';
import { FormattedManuscriptRenderer } from '../editorial/FormattedManuscriptRenderer';

interface BlogEditorPanelProps {
  authorUid: string;
  authorEmail: string;
  defaultAuthorName: string;
  defaultAuthorProfile?: string;
  editingBlog?: BlogPost | null;
  onCancel: () => void;
  onSaved: (post: BlogPost, status: BlogStatus) => void;
  onToast: (type: 'success' | 'error', text: string) => void;
}

export function BlogEditorPanel({
  authorUid,
  authorEmail,
  defaultAuthorName,
  defaultAuthorProfile = '',
  editingBlog = null,
  onCancel,
  onSaved,
  onToast,
}: BlogEditorPanelProps) {
  const [blogId] = useState(() => editingBlog?.id || buildBlogId());
  const [title, setTitle] = useState(editingBlog?.title || '');
  const [subtitle, setSubtitle] = useState(editingBlog?.subtitle || '');
  const [category, setCategory] = useState(editingBlog?.category || BLOG_CATEGORIES[0]);
  const [intro, setIntro] = useState(editingBlog?.intro || '');
  const [content, setContent] = useState(editingBlog?.content || '');
  const [authorName, setAuthorName] = useState(editingBlog?.authorName || defaultAuthorName);
  const [authorProfile, setAuthorProfile] = useState(
    editingBlog?.authorProfile || defaultAuthorProfile
  );
  const [tagsInput, setTagsInput] = useState((editingBlog?.tags || []).join(', '));
  const [featuredImageUrl, setFeaturedImageUrl] = useState(editingBlog?.featuredImageUrl || '');
  const [featuredImagePath, setFeaturedImagePath] = useState(editingBlog?.featuredImagePath || '');
  const [featuredImageName, setFeaturedImageName] = useState(editingBlog?.featuredImageName || '');
  const [featuredImageMimeType, setFeaturedImageMimeType] = useState(
    editingBlog?.featuredImageMimeType || ''
  );
  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [previewMode, setPreviewMode] = useState(false);
  const [savingStatus, setSavingStatus] = useState<BlogStatus | null>(null);
  const [formError, setFormError] = useState('');

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const wordCount = useMemo(() => countContentWords(`${intro}\n\n${content}`), [intro, content]);
  const readingTime = useMemo(
    () => calculateReadingTimeMinutes(`${intro}\n\n${content}`),
    [intro, content]
  );
  const parsedTags = useMemo(() => parseTagsInput(tagsInput), [tagsInput]);

  const applyWrap = (prefix: string, suffix = prefix, placeholder = 'text') => {
    const el = textareaRef.current;
    if (!el) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = content.slice(start, end) || placeholder;
    const next = content.slice(0, start) + prefix + selected + suffix + content.slice(end);
    setContent(next);
    setTimeout(() => {
      el.focus();
      el.setSelectionRange(start + prefix.length, start + prefix.length + selected.length);
    }, 10);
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
    const insertion = (needsLeadingNewline ? '\n' : '') + formatted;
    setContent(content.slice(0, start) + insertion + content.slice(end));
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
      const uploaded = await uploadBlogFeaturedImage({
        uid: authorUid,
        blogId,
        file,
        onProgress: setUploadProgress,
      });
      setFeaturedImageUrl(uploaded.downloadURL);
      setFeaturedImagePath(uploaded.storagePath);
      setFeaturedImageName(uploaded.fileName);
      setFeaturedImageMimeType(uploaded.mimeType);
      onToast('success', `Featured image "${uploaded.fileName}" uploaded.`);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to upload featured image.';
      setFormError(message);
      onToast('error', message);
    } finally {
      setUploadingImage(false);
    }
  };

  const handleSave = async (targetStatus: BlogStatus) => {
    setFormError('');
    if (uploadingImage) return;
    setSavingStatus(targetStatus);
    try {
      const saved = await saveBlogPost({
        authorUid,
        authorEmail,
        existingId: editingBlog ? editingBlog.id : undefined,
        existingCreatedAt: editingBlog?.createdAt,
        existingPublishedAt: editingBlog?.publishedAt,
        status: targetStatus,
        input: {
          title,
          subtitle,
          category,
          intro,
          content,
          authorName,
          authorProfile,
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
          ? `Blog "${saved.title}" is now live in Daily Blogs.`
          : `Blog draft "${saved.title}" saved to Cloud Firestore.`
      );
      onSaved(saved, targetStatus);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to save blog post.';
      setFormError(message);
      onToast('error', message);
    } finally {
      setSavingStatus(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-[#FAF8F3] border border-[#E5DFD3] border-l-4 border-l-[#C8A45D] p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5B6676] hover:text-[#0B192C] cursor-pointer mb-1"
          >
            <ArrowLeft size={13} />
            <span>Back to My Blogs</span>
          </button>
          <p className="text-[11px] font-mono uppercase tracking-[0.18em] text-[#8C6D2E]">
            Daily Blog Editorial Studio · {editingBlog ? `Editing ${editingBlog.blogId}` : 'New Post'}
          </p>
          <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#0B192C]">
            {editingBlog ? 'Edit Daily Blog Post' : 'Write & Publish Daily Blog'}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-[#5B6676] tabular-nums">
          <span>{wordCount.toLocaleString()} words</span>
          <span>·</span>
          <span>{readingTime} min read</span>
        </div>
      </div>

      {formError && (
        <div className="p-4 bg-[#FEF2F2] border border-[#991B1B] text-xs text-[#991B1B]">
          {formError}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Main Editorial Form */}
        <div className="lg:col-span-8 bg-white border border-[#E5DFD3] p-6 space-y-5">
          <div className="space-y-4">
            <div>
              <label htmlFor="blog-title" className="block text-xs font-semibold text-[#0B192C] mb-1.5">
                Blog Title *
              </label>
              <input
                id="blog-title"
                type="text"
                maxLength={200}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Rethinking Constitutional Remedies in the Age of Algorithmic Governance"
                className="w-full px-3.5 py-2.5 text-sm font-serif text-lg border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
              />
            </div>

            <div>
              <label htmlFor="blog-subtitle" className="block text-xs font-semibold text-[#0B192C] mb-1.5">
                Subtitle
              </label>
              <input
                id="blog-subtitle"
                type="text"
                maxLength={280}
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                placeholder="A concise deck line summarizing the central editorial argument"
                className="w-full px-3.5 py-2 text-sm border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
              />
            </div>

            <div>
              <label htmlFor="blog-intro" className="block text-xs font-semibold text-[#0B192C] mb-1.5">
                Short Introduction *
              </label>
              <textarea
                id="blog-intro"
                rows={3}
                maxLength={1200}
                value={intro}
                onChange={(e) => setIntro(e.target.value)}
                placeholder="Write a crisp 2–4 sentence opening hook that appears on blog cards and above the article body."
                className="w-full px-3.5 py-2.5 text-sm border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
              />
            </div>

            {/* Dedicated Blog Content Editor */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label htmlFor="blog-content" className="text-xs font-semibold text-[#0B192C]">
                  Full Blog Content *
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
                    onClick={() => applyLinePrefix('# ', 'Section Heading')}
                    title="Heading 1"
                    className="p-1.5 hover:bg-white border border-transparent hover:border-[#D8D0C1] text-[#0B192C] cursor-pointer"
                  >
                    <Heading1 size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={() => applyLinePrefix('## ', 'Subheading')}
                    title="Heading 2"
                    className="p-1.5 hover:bg-white border border-transparent hover:border-[#D8D0C1] text-[#0B192C] cursor-pointer"
                  >
                    <Heading2 size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={() => applyWrap('**', '**', 'bold emphasis')}
                    title="Bold"
                    className="p-1.5 hover:bg-white border border-transparent hover:border-[#D8D0C1] text-[#0B192C] cursor-pointer"
                  >
                    <Bold size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={() => applyWrap('*', '*', 'italic citation')}
                    title="Italic"
                    className="p-1.5 hover:bg-white border border-transparent hover:border-[#D8D0C1] text-[#0B192C] cursor-pointer"
                  >
                    <Italic size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={() => applyLinePrefix('> ', 'Notable judicial quote or pull quote')}
                    title="Block Quote"
                    className="p-1.5 hover:bg-white border border-transparent hover:border-[#D8D0C1] text-[#0B192C] cursor-pointer"
                  >
                    <Quote size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={() => applyLinePrefix('- ', 'List point')}
                    title="Bullet List"
                    className="p-1.5 hover:bg-white border border-transparent hover:border-[#D8D0C1] text-[#0B192C] cursor-pointer"
                  >
                    <List size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={() => applyLinePrefix('1. ', 'Numbered point')}
                    title="Numbered List"
                    className="p-1.5 hover:bg-white border border-transparent hover:border-[#D8D0C1] text-[#0B192C] cursor-pointer"
                  >
                    <ListOrdered size={14} />
                  </button>
                </div>
              )}

              {previewMode ? (
                <div className="min-h-[340px] border border-[#D8D0C1] bg-[#FAF8F3] p-6">
                  {intro && (
                    <p className="font-serif italic text-base text-[#333D4B] border-b border-[#E5DFD3] pb-4 mb-5">
                      {intro}
                    </p>
                  )}
                  <FormattedManuscriptRenderer
                    content={content}
                    emptyPlaceholder="Start writing your blog post to see a live editorial preview."
                  />
                </div>
              ) : (
                <textarea
                  ref={textareaRef}
                  id="blog-content"
                  rows={16}
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder="Write your complete legal commentary using headings (# / ##), **bold**, *italic*, > pull quotes, and lists..."
                  className="w-full px-4 py-3 text-sm leading-relaxed border border-[#D8D0C1] bg-white focus:outline-none focus:border-[#0B192C]"
                />
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-3 border-t border-[#E5DFD3]">
            <button
              type="button"
              disabled={savingStatus !== null || uploadingImage}
              onClick={() => void handleSave('published')}
              className="inline-flex items-center gap-2 px-6 py-2.5 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] hover:bg-[#132845] disabled:opacity-60 cursor-pointer"
            >
              <Send size={13} />
              <span>{savingStatus === 'published' ? 'Publishing...' : 'Publish Blog'}</span>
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

        {/* Right Metadata & Cover Image Column */}
        <aside className="lg:col-span-4 space-y-5">
          {/* Featured Image Upload */}
          <div className="bg-white border border-[#E5DFD3] p-5 space-y-3">
            <div className="text-xs font-mono uppercase tracking-[0.14em] text-[#8C6D2E]">
              Featured Image (JPG / PNG / WEBP)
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
                    alt={title || 'Blog featured image preview'}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="flex items-center justify-between gap-2 text-[11px] text-[#5B6676]">
                  <span className="truncate">{featuredImageName || 'Uploaded cover image'}</span>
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
                className="w-full aspect-[16/10] border border-dashed border-[#C8A45D] bg-[#FAF8F3] hover:bg-[#F3EDE0] flex flex-col items-center justify-center gap-2 p-4 text-center transition-colors cursor-pointer"
              >
                <ImagePlus size={24} className="text-[#8C6D2E]" />
                <span className="text-xs font-semibold text-[#0B192C]">
                  {uploadingImage
                    ? `Uploading image (${uploadProgress}%)...`
                    : 'Upload Featured Cover Image'}
                </span>
                <span className="text-[11px] text-[#5B6676]">Max 5 MB · JPG, PNG, or WEBP</span>
              </button>
            )}
          </div>

          {/* Blog Category & Author Profile */}
          <div className="bg-white border border-[#E5DFD3] p-5 space-y-4">
            <div>
              <label htmlFor="blog-category" className="block text-xs font-semibold text-[#0B192C] mb-1.5">
                Blog Category *
              </label>
              <select
                id="blog-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-[#D8D0C1] bg-[#FAF8F3] focus:outline-none focus:border-[#0B192C]"
              >
                {BLOG_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="blog-author" className="block text-xs font-semibold text-[#0B192C] mb-1.5">
                Author Name *
              </label>
              <input
                id="blog-author"
                type="text"
                maxLength={120}
                value={authorName}
                onChange={(e) => setAuthorName(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
              />
            </div>

            <div>
              <label htmlFor="blog-author-profile" className="block text-xs font-semibold text-[#0B192C] mb-1.5">
                Author Profile / Bio
              </label>
              <textarea
                id="blog-author-profile"
                rows={3}
                maxLength={600}
                value={authorProfile}
                onChange={(e) => setAuthorProfile(e.target.value)}
                placeholder="e.g., Advocate & LL.M. Candidate specializing in Constitutional Law"
                className="w-full px-3 py-2 text-xs border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
              />
            </div>

            <div>
              <label htmlFor="blog-tags" className="block text-xs font-semibold text-[#0B192C] mb-1.5">
                Tags &amp; Keywords (comma-separated)
              </label>
              <input
                id="blog-tags"
                type="text"
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
                placeholder="Privacy, Article 21, AI Regulation"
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
