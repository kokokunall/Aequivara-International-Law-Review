import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ExternalLink,
  Loader2,
  Lock,
  Mail,
  ShieldAlert,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
} from 'firebase/auth';
import {
  BRAND,
  LEGAL_CATEGORIES,
  PLATFORM_ASSISTANCE_CATALOG,
  RECOMMENDED_PLATFORM_COMBO,
  VISIBILITY_DISCLAIMER,
  type LegalCategory,
  type PlatformAssistanceItem,
} from '../lib/constants';
import { apiRequest } from '../lib/api';
import { submitAuthorManuscript } from '../lib/editorialService';
import { validateTextManuscriptInput } from '../lib/editorialUtils';
import { auth } from '../lib/firebase';
import { buildFirebaseUserProfile, mapFirebaseAuthError } from '../lib/firebaseAuthErrors';
import { calculatePlatformSelectionFee } from '../lib/workflow';
import { applySeoMetadata } from '../lib/seo';
import { useApp } from '../context/AppContext';
import { PaymentCheckoutPanel } from '../components/PaymentCheckoutPanel';
import { ManuscriptEditor } from '../components/editorial/ManuscriptEditor';

const CORE_ASSISTANCE_DETAILS = [
  {
    id: 'SSRN',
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

function formatInr(amount: number): string {
  return `₹${amount.toLocaleString('en-IN')}`;
}

function PlatformSelectableCard({
  platform,
  selected,
  onToggle,
}: {
  platform: PlatformAssistanceItem;
  selected: boolean;
  onToggle: (name: string) => void;
}) {
  return (
    <div
      role="checkbox"
      aria-checked={selected}
      tabIndex={0}
      onClick={() => onToggle(platform.name)}
      onKeyDown={(e) => {
        if (e.key === ' ' || e.key === 'Enter') {
          e.preventDefault();
          onToggle(platform.name);
        }
      }}
      data-testid={`platform-card-${platform.id}`}
      className={`group flex flex-col justify-between border transition-all duration-200 cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#C8A45D] ${
        selected
          ? 'bg-[#FAF8F3] border-[#0B192C] ring-1 ring-[#C8A45D]/70 shadow-sm'
          : 'bg-white border-[#E5DFD3] hover:border-[#C8A45D] hover:shadow-sm'
      }`}
    >
      {/* Top branded wordmark strip */}
      <div>
        <div
          className="relative px-4 py-3 border-b border-[#EFECE2] flex items-center justify-between gap-3"
          style={{ backgroundColor: platform.bgTint }}
        >
          <div
            className="absolute top-0 inset-x-0 h-[3px]"
            style={{ backgroundColor: platform.accentHex }}
            aria-hidden="true"
          />
          <div className="min-w-0">
            <span
              className={`${platform.serifWordmark ? 'font-serif' : 'font-sans'} text-sm font-bold tracking-tight leading-none block truncate`}
              style={{ color: platform.accentHex }}
            >
              {platform.wordmark}
            </span>
            <span className="mt-1 text-[10px] font-mono uppercase tracking-[0.1em] text-[#5B6676] block truncate">
              {platform.sublabel}
            </span>
          </div>
          <a
            href={platform.url}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            aria-label={`Visit official ${platform.name} website`}
            className="p-1.5 text-[#5B6676] hover:text-[#0B192C] transition-colors shrink-0"
          >
            <ExternalLink size={13} />
          </a>
        </div>

        {/* Details */}
        <div className="p-4 space-y-2">
          <div className="flex items-start justify-between gap-3">
            <h3 className="font-serif text-lg font-semibold text-[#0B192C] leading-snug">
              {platform.name}
            </h3>
            <span className="font-serif text-xl font-semibold text-[#0B192C] tabular-nums shrink-0">
              {formatInr(platform.priceInr)}
            </span>
          </div>
          <p className="text-xs text-[#475569] leading-relaxed">{platform.description}</p>
          {platform.disclaimerNote && (
            <p className="text-[11px] text-[#7A5D20] bg-[#FAF6EC] border border-[#E5D7B5] px-2.5 py-1.5 leading-snug">
              {platform.disclaimerNote}
            </p>
          )}
        </div>
      </div>

      {/* Footer toggle control */}
      <div className="px-4 pb-4 pt-2 flex items-center justify-between gap-3 border-t border-[#F1EDE4]">
        <span className="text-[11px] font-mono text-[#5B6676]">
          Service Fee · {formatInr(platform.priceInr)}
        </span>
        <span
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border transition-colors ${
            selected
              ? 'bg-[#0B192C] text-[#FAF8F3] border-[#0B192C]'
              : 'bg-white text-[#0B192C] border-[#D8D0C1] group-hover:border-[#0B192C]'
          }`}
        >
          {selected && <Check size={13} strokeWidth={2.5} />}
          <span>{selected ? 'Selected' : 'Select'}</span>
        </span>
      </div>
    </div>
  );
}

export function VisibilityPage() {
  const { user, bootstrap, setSession, showNotice } = useApp();
  const platformsRef = useRef<HTMLElement>(null);
  const formRef = useRef<HTMLDivElement>(null);
  const savedManuscriptIdRef = useRef<string | null>(null);

  const [checkoutStep, setCheckoutStep] = useState<1 | 2>(1);
  const [authorName, setAuthorName] = useState(user?.fullName || '');
  const [email, setEmail] = useState(user?.email || '');
  const [contactNumber, setContactNumber] = useState('');
  const [paperTitle, setPaperTitle] = useState('');
  const [abstract, setAbstract] = useState('');
  const [submissionMode, setSubmissionMode] = useState<'written' | 'email'>('written');
  const [manuscriptContent, setManuscriptContent] = useState('');
  const [category, setCategory] = useState<LegalCategory>(LEGAL_CATEGORIES[0]);
  const [institution, setInstitution] = useState(user?.affiliation || '');
  const [keywords, setKeywords] = useState('');
  const [coAuthors, setCoAuthors] = useState('');
  // Default empty so the price summary clearly displays ₹0 when no platform is selected.
  const [selectedPlatforms, setSelectedPlatforms] = useState<string[]>([]);
  const [consentConfirmed, setConsentConfirmed] = useState(false);
  const [paymentReference, setPaymentReference] = useState('');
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
    selectedPlatforms: string[];
  } | null>(null);

  const pricing = useMemo(
    () => calculatePlatformSelectionFee(selectedPlatforms),
    [selectedPlatforms]
  );

  const recommendedComboPricing = useMemo(
    () => calculatePlatformSelectionFee(RECOMMENDED_PLATFORM_COMBO.platforms),
    []
  );

  const isRecommendedComboSelected = useMemo(
    () => RECOMMENDED_PLATFORM_COMBO.platforms.every((name) => pricing.selectedPlatforms.includes(name)),
    [pricing.selectedPlatforms]
  );

  const minCatalogPrice = useMemo(
    () => Math.min(...PLATFORM_ASSISTANCE_CATALOG.map((p) => p.priceInr)),
    []
  );

  const editorialEmail = bootstrap?.settings?.editorialEmail || BRAND.defaultEditorialEmail;

  const emailSubmissionLinks = useMemo(() => {
    const subject = 'Manuscript Submission – Aequivara International Law Review';
    const bodyLines = [
      'Dear Editorial Team,',
      '',
      'Please find my completed manuscript attached for submission to Aequivara International Law Review.',
      '',
      `Author Name: ${authorName.trim() || '[Enter your full name]'}`,
      `Manuscript Title: ${paperTitle.trim() || '[Enter your manuscript title]'}`,
      `Research Area: ${category || '[Enter your research area]'}`,
      `Contact Email: ${email.trim() || '[Enter your contact email]'}`,
      'Short Submission Message: [Write a brief note about your manuscript]',
      '',
      'Note: I have attached my completed manuscript file to this email.',
      '',
      'Regards,',
      authorName.trim() || '[Your Name]',
    ];
    const body = bodyLines.join('\n');
    const gmailUrl = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(
      editorialEmail
    )}&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    const mailtoUrl = `mailto:${encodeURIComponent(
      editorialEmail
    )}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    return { gmailUrl, mailtoUrl };
  }, [editorialEmail, authorName, paperTitle, category, email]);

  useEffect(() => {
    if (user) {
      if (!authorName && user.fullName) setAuthorName(user.fullName);
      if (!email && user.email) setEmail(user.email);
      if (!institution && user.affiliation) setInstitution(user.affiliation);
    }
  }, [user, authorName, email, institution]);

  useEffect(() => {
    applySeoMetadata({
      title: 'Choose Your Research Platforms — Individual Assistance Pricing',
      description:
        'Select the exact research platforms where you need assistance across Academia.edu, SSRN, Google Scholar, Zenodo, ResearchGate, Semantic Scholar, Web of Science, Mendeley, Scribd, and Elsevier submission assistance.',
      path: '/visibility-assistance',
    });
  }, []);

  const togglePlatform = (name: string) => {
    setError('');
    setSelectedPlatforms((prev) => {
      if (prev.includes(name)) {
        return prev.filter((p) => p !== name);
      }
      return Array.from(new Set([...prev, name]));
    });
  };

  const applyRecommendedCombo = () => {
    setError('');
    setSelectedPlatforms((prev) =>
      Array.from(new Set([...prev, ...RECOMMENDED_PLATFORM_COMBO.platforms]))
    );
  };

  const clearSelection = () => {
    setError('');
    setSelectedPlatforms([]);
  };

  const scrollToPlatforms = () => {
    platformsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const proceedToOrderForm = () => {
    setError('');
    setCheckoutStep(1);
    setTimeout(() => {
      formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 50);
  };

  const handleProceedToFinalStep = (e?: React.FormEvent | React.MouseEvent) => {
    e?.preventDefault();
    setError('');
    if (pricing.platformCount === 0) {
      setError('Please select at least one research platform above before proceeding.');
      scrollToPlatforms();
      return;
    }
    if (
      !authorName.trim() ||
      !email.trim() ||
      !contactNumber.trim() ||
      !paperTitle.trim() ||
      !abstract.trim()
    ) {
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
      setError('Please register or sign in first before confirming your platform assistance request.');
      return;
    }
    if (!consentConfirmed) {
      setError('You must confirm author consent and copyright compliance before submitting.');
      return;
    }
    if (pricing.platformCount === 0) {
      setError('Select at least one research platform before submitting.');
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
      fd.append('platforms', JSON.stringify(pricing.selectedPlatforms));
      fd.append('expectedAmountInr', String(pricing.totalAmountInr));
      fd.append('consentConfirmed', 'true');
      fd.append('paymentReference', paymentReference);
      if (submissionMode === 'written' && manuscriptContent.trim()) {
        fd.append('manuscriptContent', manuscriptContent);
      }
      if (savedManuscriptId) {
        fd.append('manuscriptId', savedManuscriptId);
      }
      if (receiptFile) {
        fd.append('paymentReceipt', receiptFile);
      }

      const res = await apiRequest<{
        referenceId: string;
        amountInr: number;
        platformCount: number;
        selectedPlatforms: string[];
        message: string;
      }>('/api/public/visibility-orders', { method: 'POST', formData: fd });
      savedManuscriptIdRef.current = null;
      setOrderResult({
        referenceId: res.referenceId,
        manuscriptId: savedManuscriptId,
        amountInr: res.amountInr,
        platformCount: res.platformCount,
        selectedPlatforms: res.selectedPlatforms || pricing.selectedPlatforms,
      });
      showNotice(
        'success',
        savedManuscriptId
          ? `Order & manuscript saved! Order Ref: ${res.referenceId} · Tracking ID: ${savedManuscriptId}`
          : `Order received! Reference Number: ${res.referenceId}`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit order.');
      setTimeout(() => {
        formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 40);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-14">
      {/* Top Hero Banner */}
      <section className="bg-[#0B192C] text-[#FAF8F3] border border-[#C8A45D]/60 p-8 sm:p-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-8 space-y-4">
            <div className="flex flex-wrap items-center gap-x-2 text-xs font-mono uppercase tracking-[0.2em] text-[#C8A45D]">
              <span>Optional Platform Assistance Services</span>
              <span aria-hidden="true">·</span>
              <span>{BRAND.publisher}</span>
              <span aria-hidden="true">·</span>
              <span>Website Publication Is Free (₹0)</span>
            </div>
            <h1 className="font-serif text-4xl sm:text-5xl font-semibold text-[#FAF8F3] leading-tight">
              Expand Your Research Visibility
            </h1>
            <p className="text-base sm:text-lg text-[#E2E8F0] max-w-3xl leading-relaxed">
              Choose only the individual academic platforms and submission services where you need
              assistance. Your total fee updates automatically from each platform’s individual
              service charge—no fixed bundles required.
            </p>
            <div className="pt-2 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={scrollToPlatforms}
                className="px-6 py-3.5 text-sm font-semibold tracking-wide bg-[#C8A45D] text-[#0B192C] hover:bg-[#D7B877] transition-colors cursor-pointer"
              >
                Choose Your Platforms
              </button>
              <span className="text-xs text-[#CBD5E1]">
                Strictly optional · Separate from {BRAND.abbreviation} peer review
              </span>
            </div>
          </div>

          <div className="lg:col-span-4 bg-[#07111F] border border-[#C8A45D]/50 p-6 space-y-3">
            <p className="text-xs font-mono uppercase tracking-[0.18em] text-[#C8A45D]">
              Individual Service Pricing
            </p>
            <div className="flex items-baseline gap-2 font-serif text-5xl font-semibold text-[#FAF8F3] tabular-nums">
              <span>From {formatInr(minCatalogPrice)}</span>
            </div>
            <p className="text-xs text-[#CBD5E1] leading-relaxed">
              {PLATFORM_ASSISTANCE_CATALOG.length} individual platforms available. Current
              selection:{' '}
              <strong className="text-[#E8D9B5]">
                {pricing.platformCount} selected ({formatInr(pricing.totalAmountInr)})
              </strong>
              . Publication on {BRAND.fullName} itself remains 100% free (₹0).
            </p>
          </div>
        </div>
      </section>

      {/* DYNAMIC PLATFORM SELECTION & PRICE SUMMARY */}
      <section
        id="choose-platforms"
        ref={platformsRef}
        className="scroll-mt-24 space-y-8"
      >
        <div className="border-b border-[#E5DFD3] pb-5 space-y-2">
          <p className="text-xs font-mono uppercase tracking-[0.2em] text-[#9C7932]">
            Research Publishing &amp; Profile Services
          </p>
          <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#0B192C]">
            Choose Your Research Platforms
          </h2>
          <p className="text-sm sm:text-base text-[#475569] max-w-3xl leading-relaxed">
            Select the platforms where you need assistance. Your total service fee will be
            calculated automatically based on your selection.
          </p>
        </div>

        {/* Special Researcher Combination Highlight Card */}
        <div className="bg-[#FAF8F3] border-2 border-[#C8A45D] p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="space-y-2 max-w-3xl">
            <div className="flex items-start gap-2 text-xs font-mono uppercase tracking-[0.16em] text-[#9C7932]">
              <Sparkles size={14} className="shrink-0 mt-0.5" />
              <span>Recommended · Special Researcher Combination</span>
            </div>
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <h3 className="font-serif text-2xl sm:text-3xl font-semibold text-[#0B192C]">
                {RECOMMENDED_PLATFORM_COMBO.label}
              </h3>
              <span className="font-serif text-2xl font-semibold text-[#0B192C] tabular-nums">
                {formatInr(recommendedComboPricing.totalAmountInr)}
              </span>
              <span className="text-xs font-mono text-[#5B6676]">
                (
                {recommendedComboPricing.items
                  .map((item) => `${item.name} ${formatInr(item.priceInr)}`)
                  .join(' + ')}
                )
              </span>
            </div>
            <p className="text-xs sm:text-sm text-[#333D4B] leading-relaxed">
              {RECOMMENDED_PLATFORM_COMBO.description}
            </p>
          </div>

          <button
            type="button"
            onClick={applyRecommendedCombo}
            disabled={isRecommendedComboSelected}
            data-testid="select-recommended-combo"
            className={`px-5 py-3 text-sm font-semibold border whitespace-nowrap shrink-0 transition-colors ${
              isRecommendedComboSelected
                ? 'bg-[#0B192C] text-[#E8D9B5] border-[#0B192C] cursor-default'
                : 'bg-[#0B192C] text-[#FAF8F3] border-[#0B192C] hover:bg-[#132845] cursor-pointer'
            }`}
          >
            {isRecommendedComboSelected ? (
              <span className="inline-flex items-center gap-2">
                <Check size={15} />
                Combination Selected
              </span>
            ) : (
              `Select ${RECOMMENDED_PLATFORM_COMBO.label} (${formatInr(recommendedComboPricing.totalAmountInr)})`
            )}
          </button>
        </div>

        {/* Cards Grid + Sticky Price Summary Panel */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-8 space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {PLATFORM_ASSISTANCE_CATALOG.map((platform) => (
                <PlatformSelectableCard
                  key={platform.id}
                  platform={platform}
                  selected={pricing.selectedPlatforms.includes(platform.name)}
                  onToggle={togglePlatform}
                />
              ))}
            </div>

            <div className="flex items-start gap-3 bg-white border border-[#E5DFD3] p-4 text-xs text-[#333D4B] leading-relaxed">
              <ShieldAlert size={18} className="text-[#9C7932] shrink-0 mt-0.5" />
              <p>
                <strong>Platform Non-Affiliation &amp; Eligibility Notice:</strong> Displaying a
                platform name or brand strip does not imply any partnership, endorsement,
                sponsorship, guaranteed listing, or guaranteed indexing. Each academic repository,
                profile service, and journal operates independently under its own editorial and
                technical eligibility criteria.
              </p>
            </div>
          </div>

          {/* Sticky Price Summary Panel */}
          <aside className="lg:col-span-4 lg:sticky lg:top-24">
            <div
              data-testid="price-summary-panel"
              className="bg-[#0B192C] text-[#FAF8F3] border border-[#C8A45D]/70 p-6 space-y-5"
            >
              <div className="border-b border-white/15 pb-4 space-y-1">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-[11px] font-mono uppercase tracking-[0.18em] text-[#C8A45D]">
                    Price Summary
                  </p>
                  {pricing.platformCount > 0 && (
                    <button
                      type="button"
                      onClick={clearSelection}
                      className="text-[11px] font-mono text-[#CBD5E1] hover:text-[#E8D9B5] underline underline-offset-4 cursor-pointer shrink-0"
                    >
                      Clear Selection
                    </button>
                  )}
                </div>
                <h3 className="font-serif text-2xl font-semibold text-[#FAF8F3]">
                  Your Selected Platforms
                </h3>
              </div>

              <div className="flex items-center justify-between text-xs border-b border-white/10 pb-3">
                <span className="text-[#CBD5E1]">Number of Selected Platforms</span>
                <span
                  data-testid="selected-platform-count"
                  className="font-mono font-semibold text-[#FAF8F3] tabular-nums"
                >
                  {pricing.platformCount}
                </span>
              </div>

              {/* Selected Platforms & Individual Charges */}
              <div className="space-y-2.5">
                <p className="text-[11px] font-mono uppercase tracking-wider text-[#E8D9B5]">
                  Individual Service Charges
                </p>
                {pricing.items.length === 0 ? (
                  <div className="bg-[#07111F] border border-white/10 p-4 text-xs text-[#94A3B8] leading-relaxed">
                    No platforms selected yet. Choose one or more platforms on the left to see
                    your itemized service fee.
                  </div>
                ) : (
                  <ul className="divide-y divide-white/10 max-h-72 overflow-y-auto pr-1">
                    {pricing.items.map((item) => (
                      <li
                        key={item.id}
                        className="py-2.5 flex items-center justify-between gap-3 text-xs"
                      >
                        <span className="text-[#E2E8F0] leading-snug">{item.name}</span>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-mono text-[#FAF8F3] tabular-nums">
                            {formatInr(item.priceInr)}
                          </span>
                          <button
                            type="button"
                            onClick={() => togglePlatform(item.name)}
                            aria-label={`Remove ${item.name}`}
                            className="p-0.5 text-[#94A3B8] hover:text-[#FAF8F3] transition-colors cursor-pointer"
                          >
                            <X size={13} />
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Total Amount Payable */}
              <div className="border-t border-[#C8A45D]/40 pt-4 space-y-1">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-xs font-mono uppercase tracking-[0.14em] text-[#E8D9B5]">
                    Total Amount Payable
                  </span>
                  <span
                    data-testid="summary-total-amount"
                    className="font-serif text-4xl font-semibold text-[#FAF8F3] tabular-nums"
                  >
                    {formatInr(pricing.totalAmountInr)}
                  </span>
                </div>
                <p className="text-[11px] text-[#94A3B8]">
                  Exact sum of selected individual assistance fees. No hidden charges.
                </p>
              </div>

              <button
                type="button"
                onClick={proceedToOrderForm}
                disabled={pricing.platformCount === 0}
                data-testid="proceed-to-payment-btn"
                className="w-full py-3.5 px-5 text-sm font-semibold tracking-wide bg-[#C8A45D] text-[#0B192C] hover:bg-[#D7B877] disabled:bg-[#C8A45D]/35 disabled:text-[#CBD5E1] disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                Proceed to Payment
              </button>

              {pricing.platformCount === 0 && (
                <p className="text-[11px] text-[#CBD5E1] text-center">
                  Select at least one platform to proceed.
                </p>
              )}

              <p className="text-[11px] text-[#94A3B8] leading-relaxed border-t border-white/10 pt-3">
                Payment is only requested at the final step after you enter your manuscript and
                author details. Direct UPI QR, UPI App, or Bank Transfer.
              </p>
            </div>
          </aside>
        </div>
      </section>

      {/* Core Assistance Scope */}
      <section className="space-y-6">
        <div className="border-b border-[#E5DFD3] pb-4">
          <p className="text-xs font-mono uppercase tracking-[0.2em] text-[#9C7932]">
            What Our Assistance Covers
          </p>
          <h2 className="font-serif text-3xl font-semibold text-[#0B192C] mt-1">
            Key Platform Assistance Scope
          </h2>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {CORE_ASSISTANCE_DETAILS.map((platform) => (
            <div
              key={platform.id}
              className="bg-white border border-[#E5DFD3] p-6 space-y-4 flex flex-col"
            >
              <div className="flex items-start justify-between gap-3 border-b border-[#E5DFD3] pb-4">
                <div className="flex items-center gap-3">
                  <div
                    className="w-11 h-11 bg-[#0B192C] text-[#E8D9B5] font-serif text-base font-semibold flex items-center justify-center border border-[#C8A45D]/50 shrink-0"
                    aria-hidden="true"
                  >
                    {platform.monogram}
                  </div>
                  <div>
                    <h3 className="font-serif text-xl font-semibold text-[#0B192C]">
                      {platform.label}
                    </h3>
                    <p className="text-[11px] font-mono text-[#5B6676]">{platform.subtitle}</p>
                  </div>
                </div>
                <a
                  href={platform.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-[#0B192C] hover:text-[#9C7932] underline underline-offset-4 whitespace-nowrap shrink-0"
                >
                  <span>Official</span>
                  <ExternalLink size={11} />
                </a>
              </div>

              <ul className="space-y-2 text-xs text-[#333D4B] flex-1">
                {platform.bullets.map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <span className="text-[#9C7932] font-mono mt-0.5">—</span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>

              {platform.note && (
                <p className="text-[11px] text-[#5B6676] bg-[#FAF8F3] border border-[#E5DFD3] p-3 leading-relaxed">
                  {platform.note}
                </p>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Mandatory Transparency & Third-Party Platform Disclaimer */}
      <section className="bg-white border border-[#0B192C]/25 p-6 sm:p-8 space-y-3">
        <h2 className="font-serif text-2xl font-semibold text-[#0B192C]">
          Transparency &amp; Third-Party Platform Disclaimer
        </h2>
        <p data-testid="visibility-disclaimer" className="text-sm text-[#1F2937] leading-relaxed font-medium">
          {VISIBILITY_DISCLAIMER}
        </p>
        <p className="text-xs text-[#5B6676] leading-relaxed">
          {BRAND.publisher} and {BRAND.fullName} are not affiliated with, endorsed by, or authorised
          representatives of Academia.edu, Google Scholar, Clarivate / Web of Science,
          ResearchGate, Scribd, Zenodo, Mendeley, Elsevier / SSRN, or Semantic Scholar. All
          trademarks belong to their respective owners.
        </p>
      </section>

      {/* 2-Step Application Workflow (Payment Strictly at Final Step) */}
      <div id="visibility-order-form" ref={formRef} className="scroll-mt-24">
        <section className="bg-white border border-[#C8A45D]/70 p-6 sm:p-10 space-y-6">
          <div className="border-b border-[#E5DFD3] pb-5 flex flex-wrap items-baseline justify-between gap-4">
            <div>
              <p className="text-xs font-mono uppercase tracking-[0.2em] text-[#9C7932]">
                {checkoutStep === 1
                  ? 'Step 1 of 2 · Author & Manuscript Details'
                  : 'Step 2 of 2 · Final Review & Direct Payment'}
              </p>
              <h2 className="font-serif text-3xl font-semibold text-[#0B192C] mt-1">
                {checkoutStep === 1
                  ? 'Complete Your Assistance Request'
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
              <div className="flex items-center gap-2 text-[#0B192C]">
                <CheckCircle2 size={20} className="text-[#9C7932]" />
                <h3 className="font-serif text-2xl font-semibold">
                  Order Reference Generated:{' '}
                  <span className="font-mono">{orderResult.referenceId}</span>
                </h3>
              </div>
              {orderResult.manuscriptId && (
                <p className="text-xs font-mono text-[#0B192C] bg-white border border-[#D8D0C1] px-3 py-2 inline-block">
                  Manuscript Tracking ID: <strong>{orderResult.manuscriptId}</strong>
                </p>
              )}
              <p className="text-sm text-[#333D4B]">
                Thank you, <strong>{authorName}</strong>. Your optional Platform Assistance request
                (<strong>{formatInr(orderResult.amountInr)}</strong> for{' '}
                <strong>
                  {orderResult.platformCount}{' '}
                  {orderResult.platformCount === 1 ? 'platform' : 'platforms'}
                </strong>
                ) has been recorded and an acknowledgement email has been dispatched to{' '}
                <strong>{email}</strong>. Our team at {BRAND.publisher} will verify your payment
                reference and begin assistance.
              </p>
              {orderResult.selectedPlatforms.length > 0 && (
                <div className="text-xs text-[#475569] bg-white border border-[#E5DFD3] p-3.5">
                  <strong className="text-[#0B192C]">Selected Platforms:</strong>{' '}
                  {orderResult.selectedPlatforms.join(', ')}
                </div>
              )}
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

              {/* Compact Selected Platforms Summary Bar */}
              <div className="p-4 sm:p-5 bg-[#FAF8F3] border border-[#E5DFD3] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1 min-w-0">
                  <div className="text-xs font-mono uppercase tracking-wider text-[#9C7932]">
                    Selected Platforms ({pricing.platformCount}) · Total Payable:{' '}
                    <span className="font-semibold text-[#0B192C] tabular-nums">
                      {formatInr(pricing.totalAmountInr)}
                    </span>
                  </div>
                  {pricing.items.length === 0 ? (
                    <p className="text-xs text-[#5B6676]">
                      No platforms selected yet. Please choose at least one platform above before
                      continuing to payment.
                    </p>
                  ) : (
                    <p className="text-xs text-[#333D4B] leading-relaxed">
                      {pricing.items
                        .map((item) => `${item.name} (${formatInr(item.priceInr)})`)
                        .join(' · ')}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={scrollToPlatforms}
                  className="px-3.5 py-2 text-xs font-medium border border-[#0B192C]/30 text-[#0B192C] bg-white hover:border-[#0B192C] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Edit Selection
                </button>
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

              {/* Submission Method: Manuscript Written (Online Editor) or Submit Manuscript via Email */}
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
                        Type, paste, and format your complete manuscript directly — no PDF or DOC
                        upload required.
                      </p>
                    </label>

                    <label
                      className={`p-3.5 border cursor-pointer transition-colors space-y-1 ${
                        submissionMode === 'email'
                          ? 'border-[#0B192C] bg-[#FAF8F3]'
                          : 'border-[#E5DFD3] bg-white hover:border-[#C8A45D]'
                      }`}
                    >
                      <div className="flex items-center gap-2 text-xs font-semibold text-[#0B192C]">
                        <input
                          type="radio"
                          name="visSubmissionMode"
                          checked={submissionMode === 'email'}
                          onChange={() => {
                            setSubmissionMode('email');
                            setError('');
                          }}
                          className="accent-[#0B192C]"
                        />
                        <span>Submit Manuscript via Email</span>
                      </div>
                      <p className="text-[11px] text-[#5B6676] pl-5 leading-relaxed">
                        Prefer submitting your completed manuscript personally? Send it directly to
                        the Aequivara editorial team through your Gmail account.
                      </p>
                    </label>
                  </div>
                </div>

                {submissionMode === 'written' ? (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label
                          htmlFor="vis-category"
                          className="block text-xs font-medium text-[#0B192C] mb-1.5"
                        >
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
                        <label
                          htmlFor="vis-institution"
                          className="block text-xs font-medium text-[#0B192C] mb-1.5"
                        >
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
                        <label
                          htmlFor="vis-keywords"
                          className="block text-xs font-medium text-[#0B192C] mb-1.5"
                        >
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
                        <label
                          htmlFor="vis-coauthors"
                          className="block text-xs font-medium text-[#0B192C] mb-1.5"
                        >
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
                  <div
                    data-testid="email-submission-panel"
                    className="bg-[#FAF8F3] border border-[#C8A45D]/70 p-5 sm:p-6 space-y-4"
                  >
                    <div className="flex items-start gap-3">
                      <div className="w-10 h-10 bg-[#0B192C] text-[#E8D9B5] border border-[#C8A45D]/50 flex items-center justify-center shrink-0">
                        <Mail size={18} />
                      </div>
                      <div className="space-y-1 min-w-0">
                        <h3 className="font-serif text-xl font-semibold text-[#0B192C]">
                          Submit Manuscript via Email
                        </h3>
                        <p className="text-xs text-[#333D4B] leading-relaxed">
                          Prefer submitting your completed manuscript personally? Send it directly
                          to the Aequivara editorial team through your Gmail account at{' '}
                          <span className="font-mono font-semibold text-[#0B192C] inline-block break-words">
                            {editorialEmail}
                          </span>
                          .
                        </p>
                      </div>
                    </div>

                    <div className="max-w-md">
                      <label
                        htmlFor="vis-email-category"
                        className="block text-xs font-medium text-[#0B192C] mb-1.5"
                      >
                        Research Area (Pre-filled in Email)
                      </label>
                      <select
                        id="vis-email-category"
                        value={category}
                        onChange={(e) => setCategory(e.target.value as LegalCategory)}
                        className="w-full px-3.5 py-2 text-sm border border-[#D8D0C1] bg-white focus:outline-none focus:border-[#0B192C]"
                      >
                        {LEGAL_CATEGORIES.map((cat) => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="bg-white border border-[#E5DFD3] p-4 space-y-2 text-xs text-[#333D4B]">
                      <div className="text-[11px] font-mono uppercase tracking-wider text-[#9C7932]">
                        Pre-filled Email Preview
                      </div>
                      <div>
                        <strong className="text-[#0B192C]">To:</strong>{' '}
                        <span className="font-mono">{editorialEmail}</span>
                      </div>
                      <div>
                        <strong className="text-[#0B192C]">Subject:</strong> Manuscript Submission –
                        Aequivara International Law Review
                      </div>
                      <div>
                        <strong className="text-[#0B192C]">Included Fields:</strong> Author Name,
                        Manuscript Title, Research Area, Contact Email, and Short Submission
                        Message.
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-3">
                      <a
                        href={emailSubmissionLinks.gmailUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        data-testid="open-gmail-submit-btn"
                        className="inline-flex items-center justify-center gap-2 px-5 py-3 text-xs sm:text-sm font-semibold bg-[#0B192C] text-[#FAF8F3] hover:bg-[#132845] transition-colors whitespace-nowrap"
                      >
                        <Mail size={15} className="shrink-0" />
                        <span>Open Gmail &amp; Submit Manuscript</span>
                        <ExternalLink size={13} className="shrink-0" />
                      </a>
                      <a
                        href={emailSubmissionLinks.mailtoUrl}
                        data-testid="mailto-fallback-link"
                        className="inline-flex items-center justify-center gap-1.5 px-4 py-3 text-xs font-medium border border-[#0B192C]/30 bg-white text-[#0B192C] hover:border-[#0B192C] transition-colors whitespace-nowrap"
                      >
                        <span>Use Default Email App Instead</span>
                      </a>
                    </div>

                    <p className="text-xs text-[#7A5D20] bg-[#FAF6EC] border border-[#E5D7B5] px-3.5 py-2.5 leading-relaxed">
                      <strong>Important:</strong> Clicking the button opens a pre-filled email
                      draft — your manuscript is <strong>not</strong> submitted until you attach
                      your completed manuscript file and send the email.
                    </p>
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
                  <strong>Author Consent &amp; Disclaimer Acknowledgement:</strong> I confirm that I
                  hold copyright and co-author permission to submit this manuscript, understand that{' '}
                  <strong>{formatInr(pricing.totalAmountInr)}</strong> ({pricing.platformCount}{' '}
                  selected {pricing.platformCount === 1 ? 'platform' : 'platforms'}) represents{' '}
                  {BRAND.shortName}’s optional service and assistance charges (not official
                  third-party platform fees), and acknowledge that Google Scholar indexing and
                  journal publication cannot be guaranteed.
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
                      Author Authentication Required ({formatInr(pricing.totalAmountInr)})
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
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold bg-[#0B192C] text-[#FAF8F3] hover:bg-[#132845] disabled:opacity-60 cursor-pointer"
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
                    <strong>
                      {pricing.platformCount}{' '}
                      {pricing.platformCount === 1 ? 'platform' : 'platforms'}
                    </strong>{' '}
                    · Total:{' '}
                    <strong className="text-[#0B192C] tabular-nums">
                      {formatInr(pricing.totalAmountInr)}
                    </strong>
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
                selectedPlatforms={pricing.selectedPlatforms}
                paymentInstructions={bootstrap?.settings.paymentInstructions}
                paymentNote={`AILR ${pricing.platformCount} Platform${pricing.platformCount === 1 ? '' : 's'}`}
              />

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div>
                  <label htmlFor="vis-payref" className="block text-xs font-medium text-[#0B192C] mb-1.5">
                    UPI / UTR / Bank Transaction Reference ({formatInr(pricing.totalAmountInr)}) *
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
                  disabled={submitting || pricing.platformCount === 0}
                  className="inline-flex items-center justify-center gap-2 px-6 py-3.5 text-sm font-semibold bg-[#0B192C] text-[#FAF8F3] hover:bg-[#132845] disabled:opacity-60 transition-colors cursor-pointer"
                >
                  {submitting && <Loader2 size={15} className="animate-spin shrink-0" />}
                  <span>
                    {submitting
                      ? 'Submitting Request...'
                      : `Confirm & Submit Assistance Request (${formatInr(pricing.totalAmountInr)})`}
                  </span>
                </button>
              </div>
            </form>
          )}
        </section>
      </div>
    </div>
  );
}
