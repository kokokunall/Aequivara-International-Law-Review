import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, ExternalLink, Lock, ShieldAlert, Upload } from 'lucide-react';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
} from 'firebase/auth';
import {
  ACADEMIC_PLATFORMS_21,
  BRAND,
  LEGAL_CATEGORIES,
  VISIBILITY_DISCLAIMER,
  type AcademicPlatformItem,
  type LegalCategory,
} from '../lib/constants';
import { apiRequest } from '../lib/api';
import { submitAuthorManuscript } from '../lib/editorialService';
import { validateTextManuscriptInput } from '../lib/editorialUtils';
import { auth } from '../lib/firebase';
import { buildFirebaseUserProfile, mapFirebaseAuthError } from '../lib/firebaseAuthErrors';
import { calculateVisibilityFee } from '../lib/workflow';
import { applySeoMetadata } from '../lib/seo';
import { useApp } from '../context/AppContext';
import { PaymentCheckoutPanel } from '../components/PaymentCheckoutPanel';
import { ManuscriptEditor } from '../components/editorial/ManuscriptEditor';

const CORE_ASSISTANCE_DETAILS = [
  {
    id: 'SSRN (Elsevier)',
    label: 'A. SSRN – Elsevier',
    monogram: 'SSRN',
    subtitle: 'Social Science Research Network · Elsevier',
    url: 'https://www.ssrn.com/',
    bullets: [
      'Preparing paper submission details.',
      'Formatting title, abstract and author information.',
      'Helping authors create or complete their SSRN profiles.',
      'Guiding authors through the official SSRN submission process.',
      'Providing submission confirmation details when available.',
    ],
  },
  {
    id: 'Academia.edu',
    label: 'B. Academia.edu',
    monogram: 'A',
    subtitle: 'Academic Research Sharing Platform',
    url: 'https://www.academia.edu/',
    bullets: [
      'Preparing research paper metadata.',
      'Helping authors create or update their profiles.',
      'Uploading eligible research papers with author permission.',
      'Adding abstracts, keywords and author information.',
      'Sharing the resulting publication/profile link.',
    ],
  },
  {
    id: 'Google Scholar',
    label: 'C. Google Scholar',
    monogram: 'GS',
    subtitle: 'Automated Scholarly Indexing Readiness',
    url: 'https://scholar.google.com/',
    bullets: [
      'Preparing Google Scholar-compatible research paper metadata.',
      'Structuring individual article webpages.',
      'Preparing searchable PDF documents.',
      'Adding appropriate author and publication information.',
      'Helping authors understand Google Scholar profile setup.',
      'Checking discoverability and providing guidance on indexing eligibility.',
    ],
    note: 'IMPORTANT: Google Scholar indexing is automated and controlled by Google’s systems. Aequivara International Law Review and Koko Legal Publications cannot directly submit papers for guaranteed inclusion, guarantee indexing or sell Google Scholar listings.',
  },
];

function PlatformBrandTile({ platform }: { platform: AcademicPlatformItem }) {
  return (
    <a
      href={platform.url}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`${platform.name} — Visit official platform website`}
      className="group bg-white border border-[#E5DFD3] hover:border-[#C8A45D] hover:-translate-y-0.5 hover:shadow-md transition-all duration-200 p-4 flex flex-col items-center text-center justify-between gap-3"
    >
      <div
        className="w-full h-20 border border-[#EFECE2] group-hover:bg-white transition-colors flex flex-col items-center justify-center px-3 py-2 relative overflow-hidden"
        style={{ backgroundColor: platform.bgTint }}
      >
        <div
          className="absolute top-0 inset-x-0 h-[3px]"
          style={{ backgroundColor: platform.accentHex }}
          aria-hidden="true"
        />
        <span
          className={`${platform.serifWordmark ? 'font-serif' : 'font-sans'} text-base sm:text-lg font-bold tracking-tight leading-none select-none`}
          style={{ color: platform.accentHex }}
        >
          {platform.wordmark}
        </span>
        <span className="mt-1.5 text-[10px] font-mono uppercase tracking-[0.12em] text-[#5B6676] truncate max-w-full">
          {platform.sublabel}
        </span>
      </div>

      <div className="w-full space-y-0.5">
        <div className="text-xs font-semibold text-[#0B192C] group-hover:text-[#9C7932] transition-colors leading-snug flex items-center justify-center gap-1">
          <span>{platform.name}</span>
          <ExternalLink size={10} className="opacity-50 group-hover:opacity-100 shrink-0" />
        </div>
        <div className="text-[10px] font-mono text-[#64748B] tabular-nums">
          #{String(platform.id).padStart(2, '0')}
        </div>
      </div>
    </a>
  );
}

export function VisibilityPage() {
  const { user, bootstrap, setSession, showNotice } = useApp();
  const formRef = useRef<HTMLDivElement>(null);
  const savedManuscriptIdRef = useRef<string | null>(null);

  const [showOrderForm, setShowOrderForm] = useState(true);
  const [checkoutStep, setCheckoutStep] = useState<1 | 2>(1);
  const [authorName, setAuthorName] = useState(user?.fullName || '');
  const [email, setEmail] = useState(user?.email || '');
  const [contactNumber, setContactNumber] = useState('');
  const [paperTitle, setPaperTitle] = useState('');
  const [abstract, setAbstract] = useState('');
  const [submissionMode, setSubmissionMode] = useState<'written' | 'upload'>('written');
  const [manuscriptContent, setManuscriptContent] = useState('');
  const [category, setCategory] = useState<LegalCategory>(LEGAL_CATEGORIES[0]);
  const [institution, setInstitution] = useState(user?.affiliation || '');
  const [keywords, setKeywords] = useState('');
  const [coAuthors, setCoAuthors] = useState('');
  const [selectedPlatforms, setSelectedPlatforms] = useState<string[]>(() =>
    ACADEMIC_PLATFORMS_21.slice(0, 7).map((p) => p.name)
  );
  const [consentConfirmed, setConsentConfirmed] = useState(false);
  const [paymentReference, setPaymentReference] = useState('');
  const [paperFile, setPaperFile] = useState<File | null>(null);
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Inline registration / sign-in state for Paid Visibility Step 2
  const [visAuthMode, setVisAuthMode] = useState<'register' | 'login'>('register');
  const [visAuthPassword, setVisAuthPassword] = useState('');
  const [visAuthBusy, setVisAuthBusy] = useState(false);
  const [visAuthError, setVisAuthError] = useState('');

  const [orderResult, setOrderResult] = useState<{
    referenceId: string;
    manuscriptId?: string;
    amountInr: number;
    platformCount: number;
    batchCount: number;
  } | null>(null);

  const pricing = calculateVisibilityFee(selectedPlatforms.length);

  useEffect(() => {
    if (user) {
      if (!authorName && user.fullName) setAuthorName(user.fullName);
      if (!email && user.email) setEmail(user.email);
      if (!institution && user.affiliation) setInstitution(user.affiliation);
    }
  }, [user, authorName, email, institution]);

  useEffect(() => {
    applySeoMetadata({
      title: 'Research Visibility Assistance — 9 Academic Platforms',
      description:
        'Optional assistance with scholarly profiles, academic repositories, and discovery metadata across 9 academic platforms — ₹399 for every 7 platforms.',
      path: '/visibility-assistance',
    });
  }, []);

  const togglePlatform = (name: string) => {
    setSelectedPlatforms((prev) =>
      prev.includes(name) ? prev.filter((p) => p !== name) : [...prev, name]
    );
  };

  const selectBatchPreset = (count: 7 | 9) => {
    setSelectedPlatforms(ACADEMIC_PLATFORMS_21.slice(0, count).map((p) => p.name));
  };

  const openOrderForm = (presetCount?: 7 | 9) => {
    if (presetCount) {
      selectBatchPreset(presetCount);
    }
    setCheckoutStep(1);
    setShowOrderForm(true);
    setTimeout(() => {
      formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  const handleProceedToFinalStep = (e?: React.FormEvent | React.MouseEvent) => {
    e?.preventDefault();
    setError('');
    if (selectedPlatforms.length === 0) {
      setError('Please select at least one preferred academic platform.');
      return;
    }
    if (!authorName.trim() || !email.trim() || !contactNumber.trim() || !paperTitle.trim() || !abstract.trim()) {
      setError('Please complete all required author and manuscript details before proceeding.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    if (!consentConfirmed) {
      setError('Please confirm author consent and copyright compliance to continue.');
      return;
    }
    if (submissionMode === 'written') {
      const validation = validateTextManuscriptInput({
        title: paperTitle,
        authorName,
        authorEmail: email,
        abstract,
        keywords,
        category,
        institution,
        manuscriptContent,
        declarationAccepted: consentConfirmed,
        hasUploadedDocument: false,
        isDraft: false,
      });
      if (!validation.ok) {
        setError(validation.error);
        return;
      }
    }
    setCheckoutStep(2);
    setTimeout(() => {
      formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 40);
  };

  const handleVisCompleteAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setVisAuthError('');
    setVisAuthBusy(true);
    try {
      if (visAuthMode === 'register') {
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), visAuthPassword);
        setSession(null, buildFirebaseUserProfile(cred.user));
        showNotice('success', 'Account created and signed in.');
      } else {
        const cred = await signInWithEmailAndPassword(auth, email.trim(), visAuthPassword);
        setSession(null, buildFirebaseUserProfile(cred.user));
        showNotice('success', 'Signed in successfully.');
      }
    } catch (err) {
      setVisAuthError(mapFirebaseAuthError(err));
    } finally {
      setVisAuthBusy(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!user) {
      setError('Please register or sign in first before confirming your paid visibility request.');
      return;
    }
    if (!consentConfirmed) {
      setError('You must confirm author consent and copyright compliance before submitting.');
      return;
    }
    if (selectedPlatforms.length === 0) {
      setError('Select at least one preferred academic platform.');
      return;
    }

    setSubmitting(true);
    try {
      let savedManuscriptId: string | undefined = savedManuscriptIdRef.current || undefined;
      if (submissionMode === 'written' && !savedManuscriptId) {
        const authorUid = auth.currentUser?.uid || user.firebaseUid;
        if (!authorUid) {
          throw new Error('Please sign in again to save your written manuscript.');
        }
        const submission = await submitAuthorManuscript({
          authorUid,
          authorName,
          authorEmail: email,
          title: paperTitle,
          abstract,
          keywords,
          category,
          contentType: 'research_paper',
          coAuthors,
          institution,
          publicationTier: 'paid_visibility',
          manuscriptContent,
          declarationAccepted: consentConfirmed,
        });
        savedManuscriptId = submission.manuscriptId;
        savedManuscriptIdRef.current = savedManuscriptId;
      }

      const fd = new FormData();
      fd.append('authorName', authorName);
      fd.append('email', email);
      fd.append('contactNumber', contactNumber);
      fd.append('paperTitle', paperTitle);
      fd.append('abstract', abstract);
      fd.append('platforms', JSON.stringify(selectedPlatforms));
      fd.append('consentConfirmed', 'true');
      fd.append('paymentReference', paymentReference);
      if (submissionMode === 'written' && manuscriptContent.trim()) {
        fd.append('manuscriptContent', manuscriptContent);
      }
      if (savedManuscriptId) {
        fd.append('manuscriptId', savedManuscriptId);
      }
      if (submissionMode === 'upload' && paperFile) {
        fd.append('paperFile', paperFile);
      }
      if (receiptFile) {
        fd.append('paymentReceipt', receiptFile);
      }

      const res = await apiRequest<{
        referenceId: string;
        amountInr: number;
        platformCount: number;
        batchCount: number;
        message: string;
      }>('/api/public/visibility-orders', { method: 'POST', formData: fd });
      savedManuscriptIdRef.current = null;
      setOrderResult({
        referenceId: res.referenceId,
        manuscriptId: savedManuscriptId,
        amountInr: res.amountInr,
        platformCount: res.platformCount,
        batchCount: res.batchCount,
      });
      showNotice(
        'success',
        savedManuscriptId
          ? `Order & manuscript saved! Order Ref: ${res.referenceId} · Tracking ID: ${savedManuscriptId}`
          : `Order received! Reference Number: ${res.referenceId}`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit order.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-14">
      {/* Top Hero Presentation */}
      <section className="bg-[#0B192C] text-[#FAF8F3] border border-[#C8A45D]/60 p-8 sm:p-12 space-y-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-8 space-y-4">
            <div className="flex flex-wrap items-center gap-x-2 text-xs font-mono uppercase tracking-[0.2em] text-[#C8A45D]">
              <span>Optional Research Visibility Service</span>
              <span aria-hidden="true">·</span>
              <span>{BRAND.publisher}</span>
              <span aria-hidden="true">·</span>
              <span>Website Publication Is Free (₹0)</span>
            </div>
            <h1 className="font-serif text-4xl sm:text-5xl font-semibold text-[#FAF8F3] leading-tight">
              Expand Your Research Visibility
            </h1>
            <p className="text-base sm:text-lg text-[#E2E8F0] max-w-3xl leading-relaxed">
              Get structured assistance with scholarly profiles, academic repositories, and
              discovery metadata across 9 international platforms—priced transparently at{' '}
              <strong className="text-[#E8D9B5]">₹399 for every 7 platforms</strong>.
            </p>
            <div className="pt-2 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => openOrderForm()}
                className="px-6 py-3.5 text-sm font-semibold tracking-wide bg-[#C8A45D] text-[#0B192C] hover:bg-[#D7B877] transition-colors cursor-pointer"
              >
                Request Visibility Assistance
              </button>
              <span className="text-xs text-[#CBD5E1]">
                Strictly optional · Separate from {BRAND.abbreviation} peer review
              </span>
            </div>
          </div>

          <div className="lg:col-span-4 bg-[#07111F] border border-[#C8A45D]/50 p-6 space-y-3">
            <p className="text-xs font-mono uppercase tracking-[0.18em] text-[#C8A45D]">
              Transparent Batch Pricing
            </p>
            <div className="flex items-baseline gap-2 font-serif text-5xl font-semibold text-[#FAF8F3] tabular-nums">
              <span>₹399</span>
              <span className="text-base font-sans font-normal text-[#CBD5E1]">
                / 7 Platforms
              </span>
            </div>
            <p className="text-xs text-[#94A3B8] leading-relaxed">
              Pay only for the platform batches you choose: 1–7 platforms = ₹399, or all 9
              platforms = ₹798. Publication on {BRAND.fullName} itself remains 100% free.
            </p>
          </div>
        </div>

        {/* Simple Pricing Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-6 border-t border-white/15">
          {[
            {
              count: 7 as const,
              title: '01. Starter Batch',
              range: 'Up to 7 Platforms',
              price: '₹399',
              desc: 'Choose any 7 repositories or academic directories.',
            },
            {
              count: 9 as const,
              title: '02. Full 9-Platform Network',
              range: '8 to 9 Platforms',
              price: '₹798',
              desc: 'Two batches (2 × ₹399) covering all 9 listed platforms.',
            },
          ].map((tier) => (
            <button
              key={tier.count}
              type="button"
              onClick={() => openOrderForm(tier.count)}
              className={`text-left p-5 border transition-colors cursor-pointer ${
                (tier.count === 7
                  ? selectedPlatforms.length <= 7
                  : selectedPlatforms.length > 7)
                  ? 'bg-[#122642] border-[#C8A45D]'
                  : 'bg-[#07111F]/70 border-white/15 hover:border-[#C8A45D]/70'
              }`}
            >
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-xs font-mono uppercase tracking-wider text-[#E8D9B5]">
                  {tier.title}
                </span>
                <span className="font-serif text-2xl font-semibold text-[#FAF8F3] tabular-nums">
                  {tier.price}
                </span>
              </div>
              <div className="text-sm font-semibold text-[#FAF8F3] mt-1">{tier.range}</div>
              <p className="text-xs text-[#CBD5E1] mt-1">{tier.desc}</p>
            </button>
          ))}
        </div>
      </section>

      {/* 21 ACADEMIC PLATFORMS VISUAL LOGO GALLERY */}
      <section className="space-y-6">
        <div className="border-b border-[#E5DFD3] pb-5 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-mono uppercase tracking-[0.2em] text-[#9C7932]">
              Scholarly Discovery &amp; Academic Repository Network
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#0B192C] mt-1">
              9 Supported Academic &amp; Research Discovery Platforms
            </h2>
          </div>
          <p className="text-xs font-mono text-[#5B6676] tabular-nums">
            {ACADEMIC_PLATFORMS_21.length} Platforms · ₹399 per every 7 platforms
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
          {ACADEMIC_PLATFORMS_21.map((platform) => (
            <PlatformBrandTile key={platform.id} platform={platform} />
          ))}
        </div>

        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-white border border-[#E5DFD3] p-5">
          <div className="flex items-start gap-3 text-xs text-[#333D4B] leading-relaxed max-w-3xl">
            <ShieldAlert size={18} className="text-[#9C7932] shrink-0 mt-0.5" />
            <p>
              <strong>Platform Non-Affiliation &amp; Eligibility Notice:</strong> Displaying a
              platform name or brand tile does not imply any partnership, endorsement, sponsorship,
              guaranteed listing, or guaranteed indexing. Each academic repository and indexing
              service operates independently under its own editorial and technical eligibility
              criteria.
            </p>
          </div>
          <button
            type="button"
            onClick={() => openOrderForm()}
            className="px-5 py-2.5 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] hover:bg-[#132845] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Start Visibility Request
          </button>
        </div>
      </section>

      {/* Core Assistance Scope + Sticky Summary Card */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        <div className="lg:col-span-7 space-y-8">
          {CORE_ASSISTANCE_DETAILS.map((platform) => (
            <section
              key={platform.id}
              className="bg-white border border-[#E5DFD3] p-6 sm:p-8 space-y-4"
            >
              <div className="flex items-start justify-between gap-4 border-b border-[#E5DFD3] pb-4">
                <div className="flex items-center gap-4">
                  <div
                    className="w-12 h-12 bg-[#0B192C] text-[#E8D9B5] font-serif text-lg font-semibold flex items-center justify-center border border-[#C8A45D]/50 shrink-0"
                    aria-hidden="true"
                  >
                    {platform.monogram}
                  </div>
                  <div>
                    <h3 className="font-serif text-2xl font-semibold text-[#0B192C]">
                      {platform.label}
                    </h3>
                    <p className="text-xs font-mono text-[#5B6676]">{platform.subtitle}</p>
                  </div>
                </div>
                <a
                  href={platform.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#0B192C] hover:text-[#9C7932] underline underline-offset-4 whitespace-nowrap shrink-0"
                >
                  <span>Official Site</span>
                  <ExternalLink size={12} />
                </a>
              </div>

              <ul className="space-y-2 text-sm text-[#333D4B]">
                {platform.bullets.map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <span className="text-[#9C7932] font-mono mt-0.5">—</span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>

              {platform.note && (
                <p className="text-xs text-[#5B6676] bg-[#FAF8F3] border border-[#E5DFD3] p-3.5 leading-relaxed">
                  {platform.note}
                </p>
              )}
            </section>
          ))}
        </div>

        {/* Sticky Service Card */}
        <aside className="lg:col-span-5 lg:sticky lg:top-24 space-y-6">
          <div className="bg-[#0B192C] text-[#FAF8F3] border border-[#C8A45D]/60 p-8 space-y-6">
            <div className="space-y-2 border-b border-white/15 pb-5">
              <p className="text-xs font-mono tracking-[0.2em] uppercase text-[#C8A45D]">
                Research Visibility Assistance
              </p>
              <div className="flex items-baseline gap-2 font-serif text-5xl font-semibold text-[#FAF8F3] tabular-nums">
                <span>₹{pricing.amountInr}</span>
                <span className="text-base font-sans font-normal text-[#CBD5E1]">
                  ({selectedPlatforms.length} selected)
                </span>
              </div>
              <p className="text-xs text-[#CBD5E1]">
                ₹399 per every 7 academic platforms · Direct UPI QR, UPI App, or Bank Transfer
              </p>
            </div>

            <div className="space-y-3 text-sm text-[#E2E8F0]">
              <p className="text-xs font-mono uppercase tracking-wider text-[#E8D9B5]">
                Service Includes:
              </p>
              <ul className="space-y-2">
                {[
                  'Academic repository & profile setup guidance (₹399 per 7 platforms).',
                  'SSRN & Academia.edu metadata & submission assistance.',
                  'Google Scholar & Semantic Scholar indexing-readiness metadata.',
                  'Structured title, abstract, keyword & citation preparation.',
                  'Fee settlement appears only at the final step after entering your details.',
                ].map((line) => (
                  <li key={line} className="flex items-start gap-2.5">
                    <CheckCircle2 size={16} className="text-[#C8A45D] shrink-0 mt-0.5" />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </div>

            <button
              type="button"
              onClick={() => openOrderForm()}
              className="w-full py-3.5 px-6 text-sm font-semibold tracking-wide bg-[#C8A45D] text-[#0B192C] hover:bg-[#D7B877] transition-colors cursor-pointer"
            >
              Begin Visibility Request
            </button>

            <p className="text-[11px] text-[#94A3B8] leading-relaxed">
              This service is completely optional and strictly separate from {BRAND.fullName}’s
              peer-review and editorial acceptance decisions. Payment never guarantees journal
              acceptance or third-party indexing.
            </p>
          </div>
        </aside>
      </div>

      {/* Mandatory Transparency & Third-Party Platform Disclaimer */}
      <section className="bg-white border border-[#0B192C]/25 p-6 sm:p-8 space-y-3">
        <h2 className="font-serif text-2xl font-semibold text-[#0B192C]">
          Transparency &amp; Third-Party Platform Disclaimer
        </h2>
        <p className="text-sm text-[#1F2937] leading-relaxed font-medium">
          {VISIBILITY_DISCLAIMER}
        </p>
        <p className="text-xs text-[#5B6676] leading-relaxed">
          {BRAND.publisher} and {BRAND.fullName} are not affiliated with, endorsed by, or authorised
          representatives of Academia.edu, Google Scholar, Clarivate / Web of Science,
          ResearchGate, Issuu, Scribd, Zenodo, Mendeley, Elsevier / SSRN, or Semantic Scholar. All
          trademarks belong to their respective owners.
        </p>
      </section>

      {/* 2-Step Application Workflow (Payment Strictly at Final Step) */}
      <div id="visibility-order-form" ref={formRef} className="scroll-mt-24">
        {showOrderForm && (
          <section className="bg-white border border-[#C8A45D]/70 p-6 sm:p-10 space-y-6">
            <div className="border-b border-[#E5DFD3] pb-5 flex flex-wrap items-baseline justify-between gap-4">
              <div>
                <p className="text-xs font-mono uppercase tracking-[0.2em] text-[#9C7932]">
                  {checkoutStep === 1
                    ? 'Step 1 of 2 · Platforms & Manuscript Details'
                    : 'Step 2 of 2 · Final Review & Direct Payment'}
                </p>
                <h2 className="font-serif text-3xl font-semibold text-[#0B192C] mt-1">
                  {checkoutStep === 1
                    ? 'Request Research Visibility Assistance'
                    : 'Final Step — Confirm Payment & Submit'}
                </h2>
              </div>
              <div className="flex items-center gap-3 text-xs font-mono">
                <span
                  className={
                    checkoutStep === 1
                      ? 'font-semibold text-[#0B192C] underline underline-offset-4'
                      : 'text-[#5B6676]'
                  }
                >
                  01. Details
                </span>
                <span className="text-[#CBD5E1]">/</span>
                <span
                  className={
                    checkoutStep === 2
                      ? 'font-semibold text-[#0B192C] underline underline-offset-4'
                      : 'text-[#5B6676]'
                  }
                >
                  02. Final Payment
                </span>
              </div>
            </div>

            {orderResult ? (
              <div className="bg-[#FAF8F3] border border-[#0B192C] p-6 space-y-4">
                <h3 className="font-serif text-2xl font-semibold text-[#0B192C]">
                  Order Reference Generated: <span className="font-mono">{orderResult.referenceId}</span>
                </h3>
                {orderResult.manuscriptId && (
                  <p className="text-xs font-mono text-[#0B192C] bg-white border border-[#D8D0C1] px-3 py-2 inline-block">
                    Manuscript Tracking ID: <strong>{orderResult.manuscriptId}</strong>
                  </p>
                )}
                <p className="text-sm text-[#333D4B]">
                  Thank you, <strong>{authorName}</strong>. Your optional Research Visibility
                  Assistance request (<strong>₹{orderResult.amountInr}</strong> for{' '}
                  <strong>{orderResult.platformCount} platforms</strong>) has been recorded and an
                  acknowledgement email has been dispatched to <strong>{email}</strong>. Our team at{' '}
                  {BRAND.publisher} will verify your payment reference and begin metadata
                  preparation.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setOrderResult(null);
                    setCheckoutStep(1);
                    setPaperTitle('');
                    setAbstract('');
                    setManuscriptContent('');
                    setKeywords('');
                    setCoAuthors('');
                    setPaymentReference('');
                    setPaperFile(null);
                    setReceiptFile(null);
                    setConsentConfirmed(false);
                  }}
                  className="px-4 py-2 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] cursor-pointer"
                >
                  Submit Another Request
                </button>
              </div>
            ) : checkoutStep === 1 ? (
              <div className="space-y-6">
                {error && (
                  <div className="p-3.5 bg-[#FEF2F2] border border-[#991B1B] text-xs text-[#991B1B]">
                    {error}
                  </div>
                )}

                {/* Platform Selection */}
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span className="block text-xs font-semibold text-[#0B192C]">
                      1. Select Target Academic Platforms ({selectedPlatforms.length} selected · ₹399 per every 7 platforms = ₹{pricing.amountInr}) *
                    </span>
                    <div className="flex flex-wrap gap-2 text-[11px]">
                      <button
                        type="button"
                        onClick={() => selectBatchPreset(7)}
                        className="px-2.5 py-1 border border-[#D8D0C1] bg-[#FAF8F3] hover:border-[#0B192C] cursor-pointer"
                      >
                        7 Platforms (₹399)
                      </button>
                      <button
                        type="button"
                        onClick={() => selectBatchPreset(9)}
                        className="px-2.5 py-1 border border-[#D8D0C1] bg-[#FAF8F3] hover:border-[#0B192C] cursor-pointer"
                      >
                        All 9 Platforms (₹798)
                      </button>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5 p-4 bg-[#FAF8F3] border border-[#E5DFD3] text-xs">
                    {ACADEMIC_PLATFORMS_21.map((p) => (
                      <label key={p.id} className="flex items-center gap-2 text-[#333D4B] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={selectedPlatforms.includes(p.name)}
                          onChange={() => togglePlatform(p.name)}
                          className="accent-[#0B192C]"
                        />
                        <span className="truncate">{p.name}</span>
                      </label>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                  <div>
                    <label htmlFor="vis-name" className="block text-xs font-medium text-[#0B192C] mb-1.5">
                      Author Name *
                    </label>
                    <input
                      id="vis-name"
                      required
                      value={authorName}
                      onChange={(e) => setAuthorName(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
                    />
                  </div>
                  <div>
                    <label htmlFor="vis-email" className="block text-xs font-medium text-[#0B192C] mb-1.5">
                      Email Address *
                    </label>
                    <input
                      id="vis-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
                    />
                  </div>
                  <div>
                    <label htmlFor="vis-phone" className="block text-xs font-medium text-[#0B192C] mb-1.5">
                      Contact Number *
                    </label>
                    <input
                      id="vis-phone"
                      required
                      value={contactNumber}
                      onChange={(e) => setContactNumber(e.target.value)}
                      placeholder="+91 ..."
                      className="w-full px-3.5 py-2.5 text-sm border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="vis-title" className="block text-xs font-medium text-[#0B192C] mb-1.5">
                    Research Paper Title *
                  </label>
                  <input
                    id="vis-title"
                    required
                    value={paperTitle}
                    onChange={(e) => setPaperTitle(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
                  />
                </div>

                <div>
                  <label htmlFor="vis-abstract" className="block text-xs font-medium text-[#0B192C] mb-1.5">
                    Abstract *
                  </label>
                  <textarea
                    id="vis-abstract"
                    required
                    rows={4}
                    value={abstract}
                    onChange={(e) => setAbstract(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
                  />
                </div>

                {/* Submission Method: Manuscript Written (same editor as Free Version) or Optional Document Upload */}
                <div className="space-y-4">
                  <div className="space-y-2">
                    <span className="block text-xs font-semibold text-[#0B192C]">
                      Manuscript Submission Option *
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <label
                        className={`p-3.5 border cursor-pointer transition-colors space-y-1 ${
                          submissionMode === 'written'
                            ? 'border-[#0B192C] bg-[#FAF8F3]'
                            : 'border-[#E5DFD3] bg-white hover:border-[#C8A45D]'
                        }`}
                      >
                        <div className="flex items-center gap-2 text-xs font-semibold text-[#0B192C]">
                          <input
                            type="radio"
                            name="visSubmissionMode"
                            checked={submissionMode === 'written'}
                            onChange={() => {
                              setSubmissionMode('written');
                              setError('');
                            }}
                            className="accent-[#0B192C]"
                          />
                          <span>Manuscript Written (Online Editor)</span>
                        </div>
                        <p className="text-[11px] text-[#5B6676] pl-5 leading-relaxed">
                          Type, paste, and format your complete manuscript directly — no PDF or DOC upload required.
                        </p>
                      </label>

                      <label
                        className={`p-3.5 border cursor-pointer transition-colors space-y-1 ${
                          submissionMode === 'upload'
                            ? 'border-[#0B192C] bg-[#FAF8F3]'
                            : 'border-[#E5DFD3] bg-white hover:border-[#C8A45D]'
                        }`}
                      >
                        <div className="flex items-center gap-2 text-xs font-semibold text-[#0B192C]">
                          <input
                            type="radio"
                            name="visSubmissionMode"
                            checked={submissionMode === 'upload'}
                            onChange={() => {
                              setSubmissionMode('upload');
                              setError('');
                            }}
                            className="accent-[#0B192C]"
                          />
                          <span>Upload Document (PDF, DOC, DOCX)</span>
                        </div>
                        <p className="text-[11px] text-[#5B6676] pl-5 leading-relaxed">
                          Attach an existing manuscript document file instead of writing online.
                        </p>
                      </label>
                    </div>
                  </div>

                  {submissionMode === 'written' ? (
                    <div className="space-y-4">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                          <label htmlFor="vis-category" className="block text-xs font-medium text-[#0B192C] mb-1.5">
                            Legal Research Category *
                          </label>
                          <select
                            id="vis-category"
                            required
                            value={category}
                            onChange={(e) => setCategory(e.target.value as LegalCategory)}
                            className="w-full px-3.5 py-2.5 text-sm border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
                          >
                            {LEGAL_CATEGORIES.map((cat) => (
                              <option key={cat} value={cat}>
                                {cat}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label htmlFor="vis-institution" className="block text-xs font-medium text-[#0B192C] mb-1.5">
                            Institution / University / Law Firm *
                          </label>
                          <input
                            id="vis-institution"
                            required
                            value={institution}
                            onChange={(e) => setInstitution(e.target.value)}
                            placeholder="University, Law School, Chamber, or Firm"
                            className="w-full px-3.5 py-2.5 text-sm border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                          <label htmlFor="vis-keywords" className="block text-xs font-medium text-[#0B192C] mb-1.5">
                            Keywords (comma-separated) *
                          </label>
                          <input
                            id="vis-keywords"
                            required
                            value={keywords}
                            onChange={(e) => setKeywords(e.target.value)}
                            placeholder="e.g. Constitutional Morality, Judicial Review, Federalism"
                            className="w-full px-3.5 py-2.5 text-sm border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
                          />
                        </div>
                        <div>
                          <label htmlFor="vis-coauthors" className="block text-xs font-medium text-[#0B192C] mb-1.5">
                            Co-Authors (comma-separated, optional)
                          </label>
                          <input
                            id="vis-coauthors"
                            value={coAuthors}
                            onChange={(e) => setCoAuthors(e.target.value)}
                            placeholder="e.g. A. Sharma, R. Nair"
                            className="w-full px-3.5 py-2.5 text-sm border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
                          />
                        </div>
                      </div>

                      <ManuscriptEditor
                        id="vis-manuscript-editor"
                        label="Full Manuscript Content *"
                        value={manuscriptContent}
                        onChange={setManuscriptContent}
                        titleForPreview={paperTitle}
                        authorForPreview={authorName}
                        coAuthorsForPreview={coAuthors}
                        institutionForPreview={institution}
                        categoryForPreview={category}
                        abstractForPreview={abstract}
                        keywordsForPreview={keywords}
                      />
                    </div>
                  ) : (
                    <div>
                      <label htmlFor="vis-file" className="block text-xs font-medium text-[#0B192C] mb-1.5">
                        Research Paper Upload (PDF, DOC, DOCX)
                      </label>
                      <div className="border border-dashed border-[#B89242] bg-[#FAF8F3] p-4 flex items-center gap-3">
                        <Upload size={18} className="text-[#9C7932] shrink-0" />
                        <input
                          id="vis-file"
                          type="file"
                          accept=".pdf,.doc,.docx"
                          onChange={(e) => setPaperFile(e.target.files?.[0] || null)}
                          className="text-xs text-[#333D4B] w-full"
                        />
                      </div>
                    </div>
                  )}
                </div>

                <label className="flex items-start gap-3 p-4 bg-[#FAF8F3] border border-[#E5DFD3] text-xs text-[#333D4B] leading-relaxed">
                  <input
                    type="checkbox"
                    checked={consentConfirmed}
                    onChange={(e) => setConsentConfirmed(e.target.checked)}
                    className="mt-0.5 accent-[#0B192C]"
                  />
                  <span>
                    <strong>Author Consent &amp; Disclaimer Acknowledgement:</strong> I confirm that
                    I hold copyright and co-author permission to upload this manuscript, understand
                    that ₹{pricing.amountInr} (₹399 per 7 academic platforms) is an optional
                    assistance fee charged by {BRAND.publisher} (not by any third-party academic
                    platform), and acknowledge that displaying platform visuals does not imply
                    partnership or guarantee listing, indexing, or journal acceptance.
                  </span>
                </label>

                <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-[#E5DFD3]">
                  <span className="text-xs text-[#5B6676]">
                    No payment is taken here. Review &amp; payment options appear at the final step.
                  </span>
                  <button
                    type="button"
                    onClick={handleProceedToFinalStep}
                    className="px-6 py-3.5 text-sm font-semibold bg-[#0B192C] text-[#FAF8F3] hover:bg-[#132845] transition-colors cursor-pointer"
                  >
                    Continue to Final Step →
                  </button>
                </div>
              </div>
            ) : !user ? (
              <div className="space-y-6">
                <div className="p-5 bg-[#FAF8F3] border border-[#C8A45D] space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5DFD3] pb-3">
                    <div>
                      <p className="text-xs font-mono uppercase tracking-[0.16em] text-[#9C7932]">
                        Author Authentication Required for Paid Visibility (₹{pricing.amountInr})
                      </p>
                      <h3 className="font-serif text-2xl font-semibold text-[#0B192C]">
                        Sign Up or Sign In with Email &amp; Password
                      </h3>
                    </div>
                    <div className="flex gap-1 bg-white p-1 border border-[#E5DFD3] text-xs">
                      <button
                        type="button"
                        onClick={() => {
                          setVisAuthMode('register');
                          setVisAuthError('');
                        }}
                        className={`px-3 py-1.5 cursor-pointer ${
                          visAuthMode === 'register'
                            ? 'bg-[#0B192C] text-[#FAF8F3]'
                            : 'text-[#333D4B]'
                        }`}
                      >
                        Sign Up
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setVisAuthMode('login');
                          setVisAuthError('');
                        }}
                        className={`px-3 py-1.5 cursor-pointer ${
                          visAuthMode === 'login'
                            ? 'bg-[#0B192C] text-[#FAF8F3]'
                            : 'text-[#333D4B]'
                        }`}
                      >
                        Sign In
                      </button>
                    </div>
                  </div>

                  {visAuthError && (
                    <div className="p-3 bg-[#FEF2F2] border border-[#991B1B] text-xs text-[#991B1B]">
                      {visAuthError}
                    </div>
                  )}

                  <form onSubmit={handleVisCompleteAuth} className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-medium text-[#0B192C] mb-1">
                          Email Address *
                        </label>
                        <input
                          type="email"
                          required
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          className="w-full px-3.5 py-2.5 text-sm border border-[#D8D0C1] bg-white focus:outline-none focus:border-[#0B192C]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#0B192C] mb-1">
                          {visAuthMode === 'register' ? 'Create Password * (min 6 chars)' : 'Password *'}
                        </label>
                        <input
                          type="password"
                          required
                          minLength={6}
                          value={visAuthPassword}
                          onChange={(e) => setVisAuthPassword(e.target.value)}
                          className="w-full px-3.5 py-2.5 text-sm border border-[#D8D0C1] bg-white focus:outline-none focus:border-[#0B192C]"
                        />
                      </div>
                    </div>
                    <button
                      type="submit"
                      disabled={visAuthBusy}
                      className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] hover:bg-[#132845] cursor-pointer"
                    >
                      <Lock size={13} />
                      <span>
                        {visAuthBusy
                          ? 'Authenticating...'
                          : visAuthMode === 'register'
                            ? 'Sign Up & Proceed to Payment'
                            : 'Sign In & Proceed to Payment'}
                      </span>
                    </button>
                  </form>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setError('');
                    setCheckoutStep(1);
                  }}
                  className="px-4 py-2.5 text-xs font-medium border border-[#D8D0C1] text-[#333D4B] hover:border-[#0B192C] cursor-pointer"
                >
                  ← Back to Edit Details
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-6">
                {error && (
                  <div className="p-3.5 bg-[#FEF2F2] border border-[#991B1B] text-xs text-[#991B1B]">
                    {error}
                  </div>
                )}

                {/* Summary of Step 1 Details */}
                <div className="p-5 bg-[#FAF8F3] border border-[#E5DFD3] flex flex-wrap items-start justify-between gap-4 text-xs">
                  <div className="space-y-1 max-w-2xl">
                    <div className="font-mono uppercase tracking-wider text-[#9C7932]">
                      Request Summary
                    </div>
                    <div className="font-serif text-lg font-semibold text-[#0B192C]">
                      {paperTitle}
                    </div>
                    <p className="text-[#5B6676]">
                      Author: <strong className="text-[#0B192C]">{authorName}</strong> ({email}) ·{' '}
                      <strong>{selectedPlatforms.length} selected platforms</strong> ({pricing.batchCount} × ₹399 ={' '}
                      <strong className="text-[#0B192C]">₹{pricing.amountInr}</strong>)
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setError('');
                      setCheckoutStep(1);
                    }}
                    className="px-3.5 py-2 text-xs font-medium border border-[#0B192C]/30 text-[#0B192C] bg-white hover:bg-[#FAF8F3] cursor-pointer"
                  >
                    ← Edit Manuscript Details
                  </button>
                </div>

                {/* Official UPI QR Code, Direct UPI App, & Bank Transfer Panel — ONLY ON FINAL STEP */}
                <PaymentCheckoutPanel
                  platformCount={selectedPlatforms.length}
                  paymentInstructions={bootstrap?.settings.paymentInstructions}
                  paymentNote={`AILR ${selectedPlatforms.length} Platforms`}
                />

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div>
                    <label htmlFor="vis-payref" className="block text-xs font-medium text-[#0B192C] mb-1.5">
                      UPI / UTR / Bank Transaction Reference (₹{pricing.amountInr}) *
                    </label>
                    <input
                      id="vis-payref"
                      required
                      value={paymentReference}
                      onChange={(e) => setPaymentReference(e.target.value)}
                      placeholder="e.g. 12-digit UTR / UPI Ref Number"
                      className="w-full px-3.5 py-2.5 text-sm border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
                    />
                  </div>
                  <div>
                    <label htmlFor="vis-receipt" className="block text-xs font-medium text-[#0B192C] mb-1.5">
                      Payment Screenshot / Receipt (Optional — JPG, PNG, PDF)
                    </label>
                    <div className="border border-dashed border-[#0B192C]/40 bg-[#FAF8F3] p-3 flex items-center gap-3">
                      <Upload size={16} className="text-[#0B192C] shrink-0" />
                      <input
                        id="vis-receipt"
                        type="file"
                        accept=".pdf,.jpg,.jpeg,.png,.webp"
                        onChange={(e) => setReceiptFile(e.target.files?.[0] || null)}
                        className="text-xs text-[#333D4B] w-full"
                      />
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-[#E5DFD3]">
                  <button
                    type="button"
                    onClick={() => {
                      setError('');
                      setCheckoutStep(1);
                    }}
                    className="px-4 py-3 text-xs font-medium border border-[#D8D0C1] text-[#333D4B] hover:border-[#0B192C] cursor-pointer"
                  >
                    ← Back to Details
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-6 py-3.5 text-sm font-semibold bg-[#0B192C] text-[#FAF8F3] hover:bg-[#132845] disabled:opacity-60 transition-colors cursor-pointer"
                  >
                    {submitting
                      ? 'Submitting Request...'
                      : `Confirm & Submit Visibility Request (₹${pricing.amountInr})`}
                  </button>
                </div>
              </form>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
