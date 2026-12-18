import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Award,
  CheckCircle2,
  ExternalLink,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { BRAND } from '../lib/constants';
import { verifyCertificateById } from '../lib/publicationService';
import {
  formatPublicationDateLabel,
  type PublicationCertificateRecord,
} from '../lib/publicationUtils';
import { applySeoMetadata } from '../lib/seo';
import { useApp } from '../context/AppContext';
import { AequivaraMonogram } from '../components/BrandMark';

export function VerifyCertificatePage({ certificateId }: { certificateId?: string }) {
  const { navigate } = useApp();
  const [inputId, setInputId] = useState(certificateId || '');
  const [loading, setLoading] = useState(Boolean(certificateId));
  const [checkedId, setCheckedId] = useState(certificateId || '');
  const [record, setRecord] = useState<PublicationCertificateRecord | null>(null);
  const [notFound, setNotFound] = useState(false);

  const runVerification = useCallback(async (rawId: string) => {
    const clean = rawId.trim().toUpperCase();
    if (!clean) return;
    setLoading(true);
    setNotFound(false);
    setRecord(null);
    setCheckedId(clean);

    try {
      const result = await verifyCertificateById(clean);
      if (result) {
        setRecord(result);
      } else {
        setNotFound(true);
      }
    } catch {
      setNotFound(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    applySeoMetadata({
      title: certificateId
        ? `Verify Certificate ${certificateId.toUpperCase()}`
        : 'Certificate Verification',
      description: `Verify the authenticity of official Publication Certificates and Article IDs issued by ${BRAND.fullName} (${BRAND.abbreviation}).`,
      path: certificateId ? `/verify/${certificateId.toLowerCase()}` : '/verify',
    });
  }, [certificateId]);

  useEffect(() => {
    if (certificateId) {
      setInputId(certificateId.toUpperCase());
      void runVerification(certificateId);
    } else {
      setRecord(null);
      setNotFound(false);
      setCheckedId('');
      setLoading(false);
    }
  }, [certificateId, runVerification]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = inputId.trim().toUpperCase();
    if (!clean) return;
    navigate(`/verify/${encodeURIComponent(clean.toLowerCase())}`);
  };

  return (
    <div className="bg-[#FBF9F5] min-h-[75vh]">
      <section className="bg-[#0B192C] text-[#FAF8F3] border-b border-[#C8A45D]/40">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-14 text-center space-y-4">
          <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-[0.2em] text-[#E8D9B5]">
            <ShieldCheck size={15} className="text-[#C8A45D]" />
            <span>Official Publication Registry · {BRAND.abbreviation}</span>
          </div>
          <h1 className="font-serif text-3xl sm:text-5xl font-semibold tracking-tight">
            Certificate Verification
          </h1>
          <p className="text-sm text-[#CBD5E1] max-w-xl mx-auto leading-relaxed">
            Verify any official Certificate of Publication issued by {BRAND.fullName}. Enter a
            Certificate Verification ID (e.g., <span className="font-mono text-[#E8D9B5]">AILR-CERT-2026-001</span>)
            or an Article ID (e.g., <span className="font-mono text-[#E8D9B5]">AILR-2026-001</span>).
          </p>

          <form
            onSubmit={handleSubmit}
            className="max-w-xl mx-auto pt-4 flex flex-col sm:flex-row gap-3"
          >
            <div className="relative flex-1">
              <Search
                size={16}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#64748B]"
              />
              <input
                type="text"
                value={inputId}
                onChange={(e) => setInputId(e.target.value)}
                placeholder="AILR-CERT-2026-001 or AILR-2026-001"
                aria-label="Certificate Verification ID or Article ID"
                className="w-full pl-10 pr-4 py-3 text-sm font-mono uppercase bg-white text-[#0B192C] border border-[#C8A45D]/60 focus:outline-none focus:border-[#C8A45D]"
              />
            </div>
            <button
              type="submit"
              disabled={loading || !inputId.trim()}
              className="px-6 py-3 text-xs font-semibold uppercase tracking-wider bg-[#C8A45D] text-[#0B192C] hover:bg-[#D5B574] disabled:opacity-60 whitespace-nowrap cursor-pointer"
            >
              {loading ? 'Verifying...' : 'Verify Certificate'}
            </button>
          </form>
        </div>
      </section>

      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        {loading && (
          <div className="bg-white border border-[#E5DFD3] p-10 text-center text-sm text-[#5B6676]">
            Checking official publication registry for <strong className="font-mono">{checkedId}</strong>...
          </div>
        )}

        {!loading && record && (
          <div className="bg-white border-2 border-[#0B192C] p-6 sm:p-10 space-y-6 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E5DFD3] pb-5">
              <div className="flex items-center gap-3">
                <AequivaraMonogram size={44} variant="navy" />
                <div>
                  <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#166534]">
                    <CheckCircle2 size={15} />
                    <span>Authentic Publication Verified</span>
                  </div>
                  <p className="font-mono text-xs text-[#5B6676] mt-0.5">{record.certificateId}</p>
                </div>
              </div>
              <span className="font-mono text-xs font-bold text-[#0B192C] bg-[#FAF8F3] border border-[#C8A45D] px-3 py-1.5">
                {record.articleId}
              </span>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-mono uppercase tracking-wider text-[#9C7932]">
                {record.journalName} · Volume {record.volumeNumber}, Issue {record.issueNumber} (
                {record.publicationYear})
              </p>
              <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#0B192C] leading-snug">
                {record.title}
              </h2>
              <p className="text-sm text-[#333D4B]">
                Authored by{' '}
                <strong className="text-[#0B192C]">
                  {[record.authorName, ...(record.coAuthors || [])].join(', ')}
                </strong>
                {record.institution ? ` — ${record.institution}` : ''}
              </p>
            </div>

            <dl className="grid grid-cols-1 sm:grid-cols-3 gap-4 bg-[#FAF8F3] border border-[#E5DFD3] p-5 text-xs">
              <div>
                <dt className="font-mono uppercase text-[#5B6676] text-[10px]">Article ID</dt>
                <dd className="font-mono font-bold text-[#0B192C] mt-1">{record.articleId}</dd>
              </div>
              <div>
                <dt className="font-mono uppercase text-[#5B6676] text-[10px]">Category</dt>
                <dd className="font-semibold text-[#0B192C] mt-1">{record.category}</dd>
              </div>
              <div>
                <dt className="font-mono uppercase text-[#5B6676] text-[10px]">Publication Date</dt>
                <dd className="font-semibold text-[#0B192C] mt-1">
                  {formatPublicationDateLabel(record.publishedAt) || record.publicationYear}
                </dd>
              </div>
            </dl>

            <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-[#E5DFD3]">
              <div className="text-xs text-[#5B6676]">
                Issued by <strong className="text-[#0B192C]">{record.publisherName}</strong>
              </div>
              <button
                type="button"
                onClick={() => navigate(record.canonicalPath)}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] hover:bg-[#132845] cursor-pointer"
              >
                <span>Open Published Article</span>
                <ExternalLink size={13} />
              </button>
            </div>
          </div>
        )}

        {!loading && notFound && (
          <div className="bg-white border border-[#E5DFD3] p-10 text-center space-y-4">
            <AlertCircle size={32} className="mx-auto text-[#991B1B]" />
            <h2 className="font-serif text-2xl font-semibold text-[#0B192C]">
              Certificate Not Found
            </h2>
            <p className="text-sm text-[#5B6676] max-w-md mx-auto leading-relaxed">
              No verified publication certificate matches{' '}
              <strong className="font-mono text-[#0B192C]">{checkedId}</strong>. Certificates are
              issued exclusively for formally approved and published articles.
            </p>
            <div className="flex flex-wrap justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => navigate('/research')}
                className="px-5 py-2.5 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] cursor-pointer"
              >
                Browse Published Research
              </button>
            </div>
          </div>
        )}

        {!loading && !record && !notFound && (
          <div className="bg-white border border-[#E5DFD3] p-8 sm:p-10 space-y-4 text-sm text-[#333D4B]">
            <div className="flex items-center gap-2 text-[#0B192C] font-serif text-xl font-semibold">
              <Award size={20} className="text-[#9C7932]" />
              <span>How Certificate Verification Works</span>
            </div>
            <p className="leading-relaxed text-[#5B6676]">
              Every research paper accepted and published by {BRAND.fullName} receives an immutable
              Certificate Verification ID (<span className="font-mono text-[#0B192C]">AILR-CERT-YYYY-NNN</span>)
              linked directly to its sequential Article ID (<span className="font-mono text-[#0B192C]">AILR-YYYY-NNN</span>).
              Enter either ID above to confirm authorship, volume, issue, and publication status
              against the official journal registry.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
