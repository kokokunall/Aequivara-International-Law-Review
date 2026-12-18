import React, { useCallback, useEffect, useState } from 'react';
import { Megaphone, Plus, RefreshCw, Save, Trash2 } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import {
  FirebaseDependencyBanner,
  WorkspaceSkeleton,
} from '../dashboard/DashboardModal';
import {
  formatFounderApiError,
  type WebsiteAnnouncementItem,
  type WebsiteSettingsPayload,
} from './founderTypes';

interface FounderWebsiteSettingsPanelProps {
  onToast: (type: 'success' | 'error', text: string) => void;
  onSaved?: () => void;
}

export function FounderWebsiteSettingsPanel({
  onToast,
  onSaved,
}: FounderWebsiteSettingsPanelProps) {
  const [form, setForm] = useState<WebsiteSettingsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [isIamError, setIsIamError] = useState(false);

  const [newAnnTitle, setNewAnnTitle] = useState('');
  const [newAnnBody, setNewAnnBody] = useState('');

  const loadSettings = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest<{ settings: WebsiteSettingsPayload }>(
        '/api/founder/admin/website-settings'
      );
      setForm(res.settings);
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
    void loadSettings();
  }, [loadSettings]);

  const addAnnouncement = () => {
    if (!form || !newAnnTitle.trim() || !newAnnBody.trim()) return;
    const nextItem: WebsiteAnnouncementItem = {
      id: `ann-${Date.now()}`,
      title: newAnnTitle.trim(),
      body: newAnnBody.trim(),
      status: 'published',
      createdAt: new Date().toISOString(),
    };
    setForm({
      ...form,
      announcements: [nextItem, ...form.announcements],
    });
    setNewAnnTitle('');
    setNewAnnBody('');
  };

  const toggleAnnouncementStatus = (id: string) => {
    if (!form) return;
    setForm({
      ...form,
      announcements: form.announcements.map((a) =>
        a.id === id ? { ...a, status: a.status === 'published' ? 'draft' : 'published' } : a
      ),
    });
  };

  const removeAnnouncement = (id: string) => {
    if (!form) return;
    setForm({
      ...form,
      announcements: form.announcements.filter((a) => a.id !== id),
    });
  };

  const handleSaveAll = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;
    setSaving(true);
    try {
      const res = await apiRequest<{ message: string; settings: WebsiteSettingsPayload }>(
        '/api/founder/admin/website-settings',
        {
          method: 'PUT',
          body: form,
        }
      );
      setForm(res.settings);
      onToast('success', res.message || 'Website settings saved.');
      onSaved?.();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Unable to save website settings.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-[#E5DFD3] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#9C7932]">
            Platform Settings &amp; Editorial Announcements
          </p>
          <h2 className="font-serif text-2xl font-semibold text-[#0B192C]">
            Website Management
          </h2>
        </div>
        <button
          type="button"
          onClick={() => void loadSettings()}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-[#D8D0C1] text-[#0B192C] hover:bg-[#FAF8F3] cursor-pointer"
        >
          <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
          <span>Reload Settings</span>
        </button>
      </div>

      {error && (
        <FirebaseDependencyBanner
          message={
            isIamError
              ? `${error} — Saving platformSettings/website to Firestore requires the dedicated Cloud Run service account.`
              : error
          }
        />
      )}

      {loading && !form ? (
        <WorkspaceSkeleton rows={3} />
      ) : form ? (
        <form onSubmit={handleSaveAll} className="space-y-6 text-xs">
          {/* Announcements Manager */}
          <section className="bg-white border border-[#E5DFD3] p-6 space-y-4">
            <div className="flex items-center gap-2 border-b border-[#E5DFD3] pb-3">
              <Megaphone size={15} className="text-[#9C7932]" />
              <h3 className="font-serif text-xl font-semibold text-[#0B192C]">
                Website Announcements ({form.announcements.length})
              </h3>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-3 bg-[#FAF8F3] border border-[#E5DFD3] p-4">
              <div className="md:col-span-4">
                <input
                  value={newAnnTitle}
                  onChange={(e) => setNewAnnTitle(e.target.value)}
                  placeholder="Announcement headline"
                  className="w-full px-3 py-2 border border-[#D8D0C1] bg-white"
                />
              </div>
              <div className="md:col-span-6">
                <input
                  value={newAnnBody}
                  onChange={(e) => setNewAnnBody(e.target.value)}
                  placeholder="Announcement details for journal readers..."
                  className="w-full px-3 py-2 border border-[#D8D0C1] bg-white"
                />
              </div>
              <div className="md:col-span-2">
                <button
                  type="button"
                  onClick={addAnnouncement}
                  className="w-full h-full inline-flex items-center justify-center gap-1 px-3 py-2 bg-[#0B192C] text-[#FAF8F3] font-semibold cursor-pointer"
                >
                  <Plus size={13} />
                  <span>Add</span>
                </button>
              </div>
            </div>

            <div className="space-y-2.5">
              {form.announcements.map((ann) => (
                <div
                  key={ann.id}
                  className="p-3.5 border border-[#E5DFD3] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-[#0B192C]">{ann.title}</span>
                      <span className="font-mono text-[10px] uppercase px-1.5 py-0.5 bg-[#FAF8F3] border border-[#E5DFD3]">
                        {ann.status}
                      </span>
                    </div>
                    <p className="text-[#5B6676]">{ann.body}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => toggleAnnouncementStatus(ann.id)}
                      className="px-2.5 py-1.5 border border-[#0B192C] text-[#0B192C] cursor-pointer"
                    >
                      {ann.status === 'published' ? 'Move to Draft' : 'Publish'}
                    </button>
                    <button
                      type="button"
                      onClick={() => removeAnnouncement(ann.id)}
                      aria-label="Delete announcement"
                      className="p-1.5 border border-[#991B1B] text-[#991B1B] cursor-pointer"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Homepage & Call for Papers */}
          <section className="bg-white border border-[#E5DFD3] p-6 space-y-4">
            <h3 className="font-serif text-xl font-semibold text-[#0B192C] border-b border-[#E5DFD3] pb-3">
              Homepage Content &amp; Call for Papers
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block font-semibold text-[#0B192C] mb-1">Hero Title</label>
                <input
                  value={form.homepage.heroTitle}
                  onChange={(e) =>
                    setForm({ ...form, homepage: { ...form.homepage, heroTitle: e.target.value } })
                  }
                  className="w-full px-3 py-2 border border-[#D8D0C1] bg-[#FAF8F3]"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#0B192C] mb-1">Hero Tagline</label>
                <input
                  value={form.homepage.heroSubtitle}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      homepage: { ...form.homepage, heroSubtitle: e.target.value },
                    })
                  }
                  className="w-full px-3 py-2 border border-[#D8D0C1] bg-[#FAF8F3]"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
              <div>
                <label className="block font-semibold text-[#0B192C] mb-1">
                  Call for Papers Deadline
                </label>
                <input
                  value={form.homepage.callForPapersDeadline}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      homepage: { ...form.homepage, callForPapersDeadline: e.target.value },
                    })
                  }
                  className="w-full px-3 py-2 border border-[#D8D0C1] bg-[#FAF8F3]"
                />
              </div>
              <label className="flex items-center gap-2 pt-5 font-semibold text-[#0B192C] cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.homepage.callForPapersActive}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      homepage: { ...form.homepage, callForPapersActive: e.target.checked },
                    })
                  }
                  className="accent-[#0B192C]"
                />
                <span>Display Call for Papers Active Banner</span>
              </label>
            </div>
            <div>
              <label className="block font-semibold text-[#0B192C] mb-1">
                Homepage Call for Papers Summary
              </label>
              <textarea
                rows={3}
                value={form.homepage.callForPapersSummary}
                onChange={(e) =>
                  setForm({
                    ...form,
                    homepage: { ...form.homepage, callForPapersSummary: e.target.value },
                  })
                }
                className="w-full px-3 py-2 border border-[#D8D0C1] bg-[#FAF8F3]"
              />
            </div>
          </section>

          {/* Publication Info, Submission Guidelines & Contact */}
          <section className="bg-white border border-[#E5DFD3] p-6 space-y-4">
            <h3 className="font-serif text-xl font-semibold text-[#0B192C] border-b border-[#E5DFD3] pb-3">
              Publication Metadata, Submission Guidelines &amp; Contact
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block font-semibold text-[#0B192C] mb-1">Journal Name</label>
                <input
                  value={form.publicationInfo.journalName}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      publicationInfo: { ...form.publicationInfo, journalName: e.target.value },
                    })
                  }
                  className="w-full px-3 py-2 border border-[#D8D0C1] bg-[#FAF8F3]"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#0B192C] mb-1">Publisher</label>
                <input
                  value={form.publicationInfo.publisher}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      publicationInfo: { ...form.publicationInfo, publisher: e.target.value },
                    })
                  }
                  className="w-full px-3 py-2 border border-[#D8D0C1] bg-[#FAF8F3]"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#0B192C] mb-1">ISSN Notice</label>
                <input
                  value={form.publicationInfo.issnNotice}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      publicationInfo: { ...form.publicationInfo, issnNotice: e.target.value },
                    })
                  }
                  className="w-full px-3 py-2 border border-[#D8D0C1] bg-[#FAF8F3]"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold text-[#0B192C] mb-1">
                Submission Guidelines
              </label>
              <textarea
                rows={4}
                value={form.submissionGuidelines}
                onChange={(e) => setForm({ ...form, submissionGuidelines: e.target.value })}
                className="w-full px-3 py-2 border border-[#D8D0C1] bg-[#FAF8F3]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block font-semibold text-[#0B192C] mb-1">Editorial Email</label>
                <input
                  type="email"
                  value={form.contactInfo.editorialEmail}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      contactInfo: { ...form.contactInfo, editorialEmail: e.target.value },
                    })
                  }
                  className="w-full px-3 py-2 border border-[#D8D0C1] bg-[#FAF8F3]"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#0B192C] mb-1">Office Address</label>
                <input
                  value={form.contactInfo.officeAddress}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      contactInfo: { ...form.contactInfo, officeAddress: e.target.value },
                    })
                  }
                  className="w-full px-3 py-2 border border-[#D8D0C1] bg-[#FAF8F3]"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#0B192C] mb-1">Response Window</label>
                <input
                  value={form.contactInfo.responseWindow}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      contactInfo: { ...form.contactInfo, responseWindow: e.target.value },
                    })
                  }
                  className="w-full px-3 py-2 border border-[#D8D0C1] bg-[#FAF8F3]"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-6 pt-2 border-t border-[#E5DFD3]">
              <label className="flex items-center gap-2 font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.settings.allowGuestSubmissions}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      settings: { ...form.settings, allowGuestSubmissions: e.target.checked },
                    })
                  }
                  className="accent-[#0B192C]"
                />
                <span>Allow Direct Free Website Submissions (No Login)</span>
              </label>
              <label className="flex items-center gap-2 font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.settings.requireDoubleBlindReview}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      settings: { ...form.settings, requireDoubleBlindReview: e.target.checked },
                    })
                  }
                  className="accent-[#0B192C]"
                />
                <span>Enforce Double-Blind Peer Review</span>
              </label>
              <label className="flex items-center gap-2 font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.settings.maintenanceMode}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      settings: { ...form.settings, maintenanceMode: e.target.checked },
                    })
                  }
                  className="accent-[#991B1B]"
                />
                <span>Maintenance Mode Banner</span>
              </label>
            </div>
          </section>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-6 py-3 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] hover:bg-[#132845] disabled:opacity-60 cursor-pointer"
            >
              <Save size={14} />
              <span>{saving ? 'Saving Website Settings...' : 'Save All Website Settings'}</span>
            </button>
          </div>
        </form>
      ) : null}
    </div>
  );
}
