import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  Loader2,
  Lock,
  Upload,
} from 'lucide-react';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
} from 'firebase/auth';
import {
  BRAND,
  GOOGLE_SCHOLAR_ASSISTANCE,
  LEGAL_CATEGORIES,
  PLATFORM_ASSISTANCE_CATALOG,
  PLATFORM_ASSISTANCE_PACKAGES,
  PLATFORM_INDIVIDUAL_SERVICES,
  VISIBILITY_DISCLAIMER_POINTS,
  type LegalCategory,
  type PlatformPackageId,
} from '../lib/constants';
import { apiRequest } from '../lib/api';
import { submitAuthorManuscript } from '../lib/editorialService';
import { validateTextManuscriptInput } from '../lib/editorialUtils';
import { auth } from '../lib/firebase';
import { buildFirebaseUserProfile, mapFirebaseAuthError } from '../lib/firebaseAuthErrors';
import { resolvePlatformPackageSelection } from '../lib/workflow';
import { formatInr } from '../lib/submissionHelpers';
import { applySeoMetadata } from '../lib/seo';
import { useApp } from '../context/AppContext';
import { PaymentCheckoutPanel } from '../components/PaymentCheckoutPanel';
import { ManuscriptEditor } from '../components/editorial/ManuscriptEditor';
import { EmailManuscriptPanel } from '../components/editorial/EmailManuscriptPanel';
import { PlatformAssistanceSelector } from '../components/editorial/PlatformAssistanceSelector';

const CORE_ASSISTANCE_DETAILS = [
  {
    id: 'SSRN',
    label: 'A. SSRN',
    monogram: 'SSRN',
    subtitle: 'Social Science Research Network',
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
    label: `C. ${GOOGLE_SCHOLAR_ASSISTANCE.title}`,
    monogram: 'GS',
    subtitle: 'Not a Direct Upload or Paid Indexing Service',
    url: 'https://scholar.google.com/',
    bullets: [...GOOGLE_SCHOLAR_ASSISTANCE.points],
    note: GOOGLE_SCHOLAR_ASSISTANCE.disclaimer,
  },
];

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
  // Default null so the price summary clearly displays ₹0 until a package is selected.
  const [selectedPackageId, setSelectedPackageId] = useState<PlatformPackageId | null>(null);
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
    packageName?: string;
    amountInr: number;
    platformCount: number;
    selectedPlatforms: string[];
  } | null>(null);

  const pricing = useMemo(
    () => resolvePlatformPackageSelection({ packageId: selectedPackageId }),
    [selectedPackageId]
  );

  const activeCatalogCount = useMemo(
    () => PLATFORM_ASSISTANCE_CATALOG.filter((p) => !p.comingSoon).length,
    []
  );

  const minServicePrice = useMemo(
    () =>
      Math.min(
        ...PLATFORM_INDIVIDUAL_SERVICES.map((svc) => svc.priceInr),
        ...PLATFORM_ASSISTANCE_PACKAGES.map((pkg) => pkg.priceInr)
      ),
    []
  );

  const editorialEmail = bootstrap?.settings?.editorialEmail || BRAND.defaultEditorialEmail;

  useEffect(() => {
    if (user) {
      if (!authorName && user.fullName) setAuthorName(user.fullName);
      if (!email && user.email) setEmail(user.email);
      if (!institution && user.affiliation) setInstitution(user.affiliation);
    }
  }, [user, authorName, email, institution]);

  useEffect(() => {
    applySeoMetadata({
      title: 'Platform Assistance & Research Visibility — Aequivara International Law Review',
      description:
        'Optional individual platform services (₹249–₹599) and combined visibility packages (₹499–₹1,699) covering SSRN, Academia.edu, Scribd, Zenodo, Figshare, and Google Scholar Discoverability Guidance, plus Crossref DOI Registration Assistance (Coming Soon, publisher-level service).',
      path: '/visibility-assistance',
    });
  }, []);

  const handleChangeSelectedPackage = (next: PlatformPackageId | null) => {
    setError('');
    setSelectedPackageId(next);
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
    if (!pricing.selectionKind || !pricing.packageId) {
      setError(
        'Please select either an individual platform service or a combined visibility package above before proceeding.'
      );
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
    if (!pricing.selectionKind || !pricing.packageId) {
      setError('Select an individual service or a combined visibility package before submitting.');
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
      fd.append('packageId', pricing.packageId);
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
        packageName?: string;
        amountInr: number;
        platformCount: number;
        selectedPlatforms: string[];
        message: string;
      }>('/api/public/visibility-orders', { method: 'POST', formData: fd });
      savedManuscriptIdRef.current = null;
      setOrderResult({
        referenceId: res.referenceId,
        manuscriptId: savedManuscriptId,
        packageName: res.packageName || pricing.packageName || undefined,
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
              Choose either an individual platform service (₹249–₹599) or one of four combined
              visibility packages (₹499–₹1,699) across our six active platforms—plus upcoming
              Crossref DOI Registration Assistance (publisher-level service). Website publication on{' '}
              {BRAND.fullName} remains 100% free (₹0).
            </p>
            <div className="pt-2 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={scrollToPlatforms}
                className="px-6 py-3.5 text-sm font-semibold tracking-wide bg-[#C8A45D] text-[#0B192C] hover:bg-[#D7B877] transition-colors cursor-pointer"
              >
                Choose Service or Package
              </button>
              <span className="text-xs text-[#CBD5E1]">
                Strictly optional · Separate from {BRAND.abbreviation} peer review
              </span>
            </div>
          </div>

          <div className="lg:col-span-4 bg-[#07111F] border border-[#C8A45D]/50 p-6 space-y-3">
            <p className="text-xs font-mono uppercase tracking-[0.18em] text-[#C8A45D]">
              Individual Services &amp; Packages
            </p>
            <div className="flex items-baseline gap-2 font-serif text-5xl font-semibold text-[#FAF8F3] tabular-nums">
              <span>From {formatInr(minServicePrice)}</span>
            </div>
            <p className="text-xs text-[#CBD5E1] leading-relaxed">
              {activeCatalogCount} individual services · {PLATFORM_ASSISTANCE_PACKAGES.length}{' '}
              combined packages · Crossref Coming Soon (publisher-level). Current selection:{' '}
              <strong className="text-[#E8D9B5]">
                {pricing.packageName
                  ? `${pricing.packageName} (${formatInr(pricing.totalAmountInr)})`
                  : 'None (₹0)'}
              </strong>
              . Publication on {BRAND.fullName} remains 100% free (₹0).
            </p>
          </div>
        </div>
      </section>

      {/* PACKAGE SELECTION & PRICE SUMMARY */}
      <section
        id="choose-platforms"
        ref={platformsRef}
        className="scroll-mt-24"
      >
        <PlatformAssistanceSelector
          selectedPackageId={selectedPackageId}
          onChangeSelectedPackage={handleChangeSelectedPackage}
          layout="sidebar"
          onProceed={proceedToOrderForm}
          showProceedButton
          proceedButtonLabel="Proceed to Payment"
        />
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

      {/* Mandatory Service Disclaimers & Third-Party Platform Notice */}
      <section className="bg-white border border-[#0B192C]/25 p-6 sm:p-8 space-y-4">
        <h2 className="font-serif text-2xl font-semibold text-[#0B192C]">
          Service Disclaimers &amp; Transparency Notice
        </h2>
        <ul
          data-testid="visibility-disclaimer"
          className="space-y-2 text-sm text-[#1F2937] leading-relaxed"
        >
          {VISIBILITY_DISCLAIMER_POINTS.map((point) => (
            <li key={point} className="flex items-start gap-2.5">
              <span className="text-[#9C7932] font-mono mt-0.5">—</span>
              <span>{point}</span>
            </li>
          ))}
        </ul>
        <p className="text-xs text-[#5B6676] leading-relaxed pt-2 border-t border-[#EFECE2]">
          {BRAND.publisher} and {BRAND.fullName} are not affiliated with, endorsed by, or authorised
          representatives of SSRN, Google Scholar, Zenodo, Academia.edu, Scribd, Figshare, or
          Crossref. All trademarks belong to their respective owners.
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
                {orderResult.packageName ? (
                  <>
                    {' '}
                    for <strong>{orderResult.packageName}</strong>
                  </>
                ) : null}{' '}
                (<strong>{formatInr(orderResult.amountInr)}</strong>) has been recorded and an
                acknowledgement email has been dispatched to <strong>{email}</strong>. Our team at{' '}
                {BRAND.publisher} will verify your payment reference and begin assistance.
              </p>
              {orderResult.selectedPlatforms.length > 0 && (
                <div className="text-xs text-[#475569] bg-white border border-[#E5DFD3] p-3.5">
                  <strong className="text-[#0B192C]">Included Platforms:</strong>{' '}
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

              {/* Compact Selected Service / Package Summary Bar */}
              <div className="p-4 sm:p-5 bg-[#FAF8F3] border border-[#E5DFD3] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1 min-w-0">
                  <div className="text-xs font-mono uppercase tracking-wider text-[#9C7932]">
                    {pricing.packageName || 'No Service or Package Selected'} · Total Payable:{' '}
                    <span className="font-semibold text-[#0B192C] tabular-nums">
                      {formatInr(pricing.totalAmountInr)}
                    </span>
                  </div>
                  {!pricing.selectionKind ? (
                    <p className="text-xs text-[#5B6676]">
                      No option selected yet. Please choose either an individual platform service or
                      a combined visibility package above before continuing to payment.
                    </p>
                  ) : (
                    <p className="text-xs text-[#333D4B] leading-relaxed">
                      {pricing.selectedPlatforms.join(' · ')}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={scrollToPlatforms}
                  className="px-3.5 py-2 text-xs font-medium border border-[#0B192C]/30 text-[#0B192C] bg-white hover:border-[#0B192C] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Change Selection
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
                  <EmailManuscriptPanel
                    editorialEmail={editorialEmail}
                    authorName={authorName}
                    paperTitle={paperTitle}
                    contactEmail={email}
                    category={category}
                    onCategoryChange={setCategory}
                    categorySelectId="vis-email-category"
                    editorialRegistrationNote
                  />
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
                  hold copyright and co-author permission to submit this manuscript, grant
                  permission for assisted submission where applicable, understand that{' '}
                  <strong>{formatInr(pricing.totalAmountInr)}</strong>{' '}
                  {pricing.packageName ? `(${pricing.packageName})` : ''} represents{' '}
                  {BRAND.shortName}’s assistance charge (not official or mandatory third-party
                  platform fees), will follow each platform’s policies, and acknowledge that
                  repository submission is not peer-reviewed journal publication and publication,
                  acceptance, indexing, or Google Scholar listing cannot be guaranteed.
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
                packageId={pricing.packageId}
                selectedPlatforms={pricing.selectedPlatforms}
                paymentInstructions={bootstrap?.settings.paymentInstructions}
                paymentNote={`AILR ${pricing.packageName || 'Platform Assistance'}`}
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
