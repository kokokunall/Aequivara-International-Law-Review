import React, { useEffect, useState } from 'react';
import { Camera, CheckCircle2, Save, User } from 'lucide-react';
import { apiRequest, getAuthToken, type UserProfile } from '../lib/api';
import { useApp } from '../context/AppContext';
import { AequivaraMonogram } from './BrandMark';

interface ProfileSettingsPanelProps {
  heading?: string;
  description?: string;
  publicVisibilityNote?: string;
}

export function ProfileSettingsPanel({
  heading = 'Academic Profile, Biography & Portrait Photograph',
  description = 'Maintain your scholarly biography and institutional details.',
  publicVisibilityNote,
}: ProfileSettingsPanelProps) {
  const { user, setSession, refreshBootstrap, showNotice } = useApp();
  const [fullName, setFullName] = useState(user?.fullName || '');
  const [affiliation, setAffiliation] = useState(user?.affiliation || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [savedFlag, setSavedFlag] = useState(false);

  useEffect(() => {
    if (!user) return;
    setFullName(user.fullName || '');
    setAffiliation(user.affiliation || '');
    setBio(user.bio || '');
  }, [user?.id, user?.fullName, user?.affiliation, user?.bio]);

  if (!user) return null;

  const isEditorialRole = ['founder', 'managing_editor', 'editor', 'reviewer'].includes(user.role);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedFlag(false);
    try {
      const res = await apiRequest<{ user: UserProfile; message: string }>('/api/profile', {
        method: 'PUT',
        body: { fullName, affiliation, bio },
      });
      setSession(getAuthToken(), res.user);
      await refreshBootstrap();
      setSavedFlag(true);
      showNotice('success', res.message);
    } catch (err) {
      showNotice('error', err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleUploadPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    try {
      const fd = new FormData();
      fd.append('photo', file);
      const res = await apiRequest<{ fileId: string; user: UserProfile; message: string }>(
        '/api/profile/photo',
        { method: 'POST', formData: fd }
      );
      setSession(getAuthToken(), res.user);
      await refreshBootstrap();
      showNotice('success', res.message);
    } catch (err) {
      showNotice('error', err instanceof Error ? err.message : 'Unable to upload photograph.');
    } finally {
      setUploadingPhoto(false);
      e.target.value = '';
    }
  };

  return (
    <div className="bg-white border border-[#E5DFD3] p-6 sm:p-8 space-y-6">
      <div className="border-b border-[#E5DFD3] pb-4 space-y-1">
        <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-[0.18em] text-[#9C7932]">
          <User size={14} />
          <span>Account Profile &amp; Public Attribution</span>
        </div>
        <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#0B192C]">{heading}</h2>
        <p className="text-xs sm:text-sm text-[#5B6676]">{description}</p>
      </div>

      {publicVisibilityNote && (
        <div className="p-4 bg-[#FAF8F3] border border-[#C8A45D]/60 text-xs text-[#333D4B] leading-relaxed">
          <strong className="text-[#0B192C]">Public Display Notice:</strong> {publicVisibilityNote}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Portrait Photo Uploader */}
        <div className="lg:col-span-4 space-y-4">
          <div className="aspect-[3/4] max-w-[220px] bg-[#0B192C] border border-[#C8A45D]/60 flex flex-col items-center justify-center overflow-hidden">
            {user.photoFileId ? (
              <img
                src={`/api/files/${user.photoFileId}`}
                alt={user.fullName}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="p-5 text-center space-y-3">
                <AequivaraMonogram size={88} variant="navy" className="mx-auto" />
                <div className="text-[11px] font-mono uppercase tracking-widest text-[#E8D9B5]">
                  {user.fullName}
                </div>
                <div className="text-[11px] text-[#94A3B8]">No Portrait Uploaded</div>
              </div>
            )}
          </div>

          <div className="space-y-2 max-w-[220px]">
            <label className="inline-flex items-center justify-center gap-2 w-full px-4 py-2.5 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] hover:bg-[#132845] cursor-pointer">
              <Camera size={14} />
              <span>{uploadingPhoto ? 'Uploading Photo...' : user.photoFileId ? 'Replace Photograph' : 'Upload Photograph'}</span>
              <input
                type="file"
                accept=".jpg,.jpeg,.png,.webp"
                disabled={uploadingPhoto}
                onChange={handleUploadPhoto}
                className="sr-only"
              />
            </label>
            <p className="text-[11px] text-[#5B6676] leading-relaxed">
              JPG, PNG, or WEBP up to 5 MB.{' '}
              {isEditorialRole
                ? 'Displayed automatically on the Editorial Board & Homepage.'
                : 'Displayed alongside your Author Bio on published papers.'}
            </p>
          </div>
        </div>

        {/* Right: Name, Affiliation & Bio Form */}
        <form onSubmit={handleSaveProfile} className="lg:col-span-8 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="prof-name" className="block text-xs font-medium text-[#0B192C] mb-1">
                Full Name *
              </label>
              <input
                id="prof-name"
                required
                minLength={2}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
              />
            </div>
            <div>
              <label htmlFor="prof-affil" className="block text-xs font-medium text-[#0B192C] mb-1">
                Institution / Designation
              </label>
              <input
                id="prof-affil"
                value={affiliation}
                onChange={(e) => setAffiliation(e.target.value)}
                placeholder="University, Law School, Chamber, or Editorial Title"
                className="w-full px-3.5 py-2.5 text-sm border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
              />
            </div>
          </div>

          <div>
            <label htmlFor="prof-bio" className="block text-xs font-medium text-[#0B192C] mb-1">
              {isEditorialRole ? 'Editorial Board Biography' : 'Author / Publisher Biography'}
            </label>
            <textarea
              id="prof-bio"
              rows={6}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder={
                isEditorialRole
                  ? 'Write your academic qualifications, areas of legal specialisation, published works, and editorial experience (50–250 words)...'
                  : 'Introduce your academic background, published articles or books, institutional role, and legal research interests (50–200 words)...'
              }
              className="w-full px-3.5 py-2.5 text-sm border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
            />
            <p className="text-[11px] text-[#5B6676] mt-1">
              {isEditorialRole
                ? 'Your saved biography and portrait photo automatically appear on the public Editorial Board page and Homepage.'
                : 'Your saved bio automatically pre-fills manuscript uploads and appears in the “About the Author” box on your published articles.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4 pt-1">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-6 py-2.5 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] hover:bg-[#132845] disabled:opacity-60 cursor-pointer"
            >
              <Save size={14} />
              <span>{saving ? 'Saving Profile...' : 'Save Biography & Profile'}</span>
            </button>

            {savedFlag && (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0B192C]">
                <CheckCircle2 size={14} className="text-[#9C7932]" />
                <span>Saved and synced</span>
              </span>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
