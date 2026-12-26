import React, { useMemo } from 'react';
import { Check, Clock, ExternalLink, Info, ShieldAlert, Sparkles } from 'lucide-react';
import {
  GOOGLE_SCHOLAR_ASSISTANCE,
  PLATFORM_ASSISTANCE_CATALOG,
  PLATFORM_ASSISTANCE_PACKAGES,
  VISIBILITY_DISCLAIMER_POINTS,
  type PlatformAssistancePackage,
  type PlatformPackageId,
} from '../../lib/constants';
import { resolvePlatformPackageSelection } from '../../lib/workflow';
import { formatInr } from '../../lib/submissionHelpers';

function PackageCard({
  pkg,
  selected,
  onSelect,
}: {
  pkg: PlatformAssistancePackage;
  selected: boolean;
  onSelect: (id: PlatformPackageId) => void;
}) {
  const isRecommended = Boolean(pkg.recommended);

  return (
    <div
      role="radio"
      aria-checked={selected}
      tabIndex={0}
      onClick={() => onSelect(pkg.id)}
      onKeyDown={(e) => {
        if (e.key === ' ' || e.key === 'Enter') {
          e.preventDefault();
          onSelect(pkg.id);
        }
      }}
      data-testid={`package-card-${pkg.id}`}
      data-recommended={isRecommended ? 'true' : undefined}
      className={`group flex flex-col justify-between transition-all duration-200 cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#C8A45D] ${
        selected
          ? 'bg-[#FAF8F3] border-2 border-[#0B192C] ring-1 ring-[#C8A45D]/70 shadow-sm'
          : isRecommended
            ? 'bg-[#FAF8F3] border-2 border-[#C8A45D] hover:shadow-sm'
            : 'bg-white border border-[#E5DFD3] hover:border-[#C8A45D] hover:shadow-sm'
      }`}
    >
      <div>
        <div
          className={`px-5 py-3 border-b flex items-center justify-between gap-3 ${
            isRecommended
              ? 'bg-[#0B192C] border-[#C8A45D]/60 text-[#FAF8F3]'
              : 'bg-[#FAF8F3] border-[#EFECE2] text-[#0B192C]'
          }`}
        >
          <span
            className={`text-[11px] font-mono uppercase tracking-[0.16em] ${
              isRecommended ? 'text-[#E8D9B5]' : 'text-[#9C7932]'
            }`}
          >
            {pkg.code}
          </span>
          {isRecommended && (
            <span className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.14em] text-[#E8D9B5]">
              <Sparkles size={12} className="shrink-0" />
              <span>Recommended</span>
            </span>
          )}
        </div>

        <div className="p-5 space-y-4">
          <div className="flex items-start justify-between gap-3 border-b border-[#EFECE2] pb-3.5">
            <h3 className="font-serif text-xl sm:text-2xl font-semibold text-[#0B192C] leading-snug">
              {pkg.name}
            </h3>
            <div className="text-right shrink-0">
              <div className="font-serif text-3xl font-semibold text-[#0B192C] tabular-nums leading-none">
                {formatInr(pkg.priceInr)}
              </div>
              <div className="text-[10px] font-mono uppercase tracking-wider text-[#5B6676] mt-1">
                Service Fee
              </div>
            </div>
          </div>

          <p className="text-xs text-[#475569] leading-relaxed">{pkg.description}</p>

          <div className="space-y-2">
            <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#5B6676]">
              Included Platforms ({pkg.platforms.length})
            </p>
            <ul className="space-y-1.5">
              {pkg.platforms.map((platformName) => (
                <li
                  key={platformName}
                  className="flex items-start gap-2 text-xs text-[#0B192C] font-medium leading-snug"
                >
                  <Check size={14} className="text-[#9C7932] shrink-0 mt-0.5" strokeWidth={2.5} />
                  <span>{platformName}</span>
                </li>
              ))}
            </ul>
          </div>

          {pkg.googleScholarNote && (
            <p className="text-[11px] text-[#7A5D20] bg-[#FAF6EC] border border-[#E5D7B5] px-3 py-2 leading-snug">
              {pkg.googleScholarNote}
            </p>
          )}
        </div>
      </div>

      <div className="px-5 pb-5 pt-3 flex items-center justify-between gap-3 border-t border-[#F1EDE4]">
        <span className="text-[11px] font-mono text-[#5B6676]">
          Assistance Fee · {formatInr(pkg.priceInr)}
        </span>
        <span
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border transition-colors ${
            selected
              ? 'bg-[#0B192C] text-[#FAF8F3] border-[#0B192C]'
              : isRecommended
                ? 'bg-[#0B192C] text-[#FAF8F3] border-[#0B192C] group-hover:bg-[#132845]'
                : 'bg-white text-[#0B192C] border-[#D8D0C1] group-hover:border-[#0B192C]'
          }`}
        >
          {selected && <Check size={13} strokeWidth={2.5} />}
          <span>{selected ? 'Selected' : 'Select Package'}</span>
        </span>
      </div>
    </div>
  );
}

export interface PlatformAssistanceSelectorProps {
  selectedPackageId: PlatformPackageId | null;
  onChangeSelectedPackage: (packageId: PlatformPackageId | null) => void;
  layout?: 'sidebar' | 'stacked';
  eyebrow?: string;
  subtitle?: string;
  showDisclaimer?: boolean;
  showProceedButton?: boolean;
  proceedButtonLabel?: string;
  onProceed?: () => void;
  summaryFootnote?: string;
  compactHeader?: boolean;
  showPlatformDirectory?: boolean;
}

export function PlatformAssistanceSelector({
  selectedPackageId,
  onChangeSelectedPackage,
  layout = 'sidebar',
  eyebrow = 'Research Publishing & Profile Services',
  subtitle = 'Choose one of our four optional Platform Assistance packages below. All displayed prices are Aequivara’s service and assistance fees — never mandatory third-party platform charges.',
  showDisclaimer = false,
  showProceedButton = true,
  proceedButtonLabel = 'Proceed to Payment',
  onProceed,
  summaryFootnote = 'Payment is only requested at the final step after you review your details. Direct UPI QR, UPI App, or Bank Transfer. No hidden fees.',
  compactHeader = false,
  showPlatformDirectory = true,
}: PlatformAssistanceSelectorProps) {
  const pricing = useMemo(
    () => resolvePlatformPackageSelection({ packageId: selectedPackageId }),
    [selectedPackageId]
  );

  const crossrefPlatform = useMemo(
    () => PLATFORM_ASSISTANCE_CATALOG.find((item) => item.comingSoon),
    []
  );

  const handleSelectPackage = (id: PlatformPackageId) => {
    onChangeSelectedPackage(id);
  };

  const clearSelection = () => {
    onChangeSelectedPackage(null);
  };

  const summaryPanel = (
    <div
      data-testid="price-summary-panel"
      className="bg-[#0B192C] text-[#FAF8F3] border border-[#C8A45D]/70 p-6 space-y-5"
    >
      <div className="border-b border-white/15 pb-4 space-y-1">
        <div className="flex items-center justify-between gap-3">
          <p className="text-[11px] font-mono uppercase tracking-[0.18em] text-[#C8A45D]">
            Price Summary
          </p>
          {pricing.selectedPackage && (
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
          {pricing.selectedPackage ? pricing.selectedPackage.name : 'Select a Package'}
        </h3>
      </div>

      <div className="flex items-center justify-between text-xs border-b border-white/10 pb-3">
        <span className="text-[#CBD5E1]">Included Active Platforms</span>
        <span
          data-testid="selected-platform-count"
          className="font-mono font-semibold text-[#FAF8F3] tabular-nums"
        >
          {pricing.platformCount}
        </span>
      </div>

      <div className="space-y-2.5">
        <p className="text-[11px] font-mono uppercase tracking-wider text-[#E8D9B5]">
          Package Contents
        </p>
        {!pricing.selectedPackage ? (
          <div className="bg-[#07111F] border border-white/10 p-4 text-xs text-[#94A3B8] leading-relaxed">
            No package selected yet. Choose one of the four official packages to see its included
            platforms and service fee.
          </div>
        ) : (
          <ul className="divide-y divide-white/10">
            {pricing.selectedPlatforms.map((name) => (
              <li
                key={name}
                className="py-2 flex items-start gap-2 text-xs text-[#E2E8F0] leading-snug"
              >
                <Check size={13} className="text-[#C8A45D] shrink-0 mt-0.5" />
                <span>{name}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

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
          Aequivara’s service and assistance fee only — not an official platform fee. No hidden
          charges.
        </p>
      </div>

      {showProceedButton && onProceed && (
        <>
          <button
            type="button"
            onClick={onProceed}
            disabled={!pricing.selectedPackage}
            data-testid="proceed-to-payment-btn"
            className="w-full py-3.5 px-5 text-sm font-semibold tracking-wide bg-[#C8A45D] text-[#0B192C] hover:bg-[#D7B877] disabled:bg-[#C8A45D]/35 disabled:text-[#CBD5E1] disabled:cursor-not-allowed transition-colors cursor-pointer"
          >
            {proceedButtonLabel}
          </button>
          {!pricing.selectedPackage && (
            <p className="text-[11px] text-[#CBD5E1] text-center">
              Select a package to proceed.
            </p>
          )}
        </>
      )}

      {summaryFootnote && (
        <p className="text-[11px] text-[#94A3B8] leading-relaxed border-t border-white/10 pt-3">
          {summaryFootnote}
        </p>
      )}
    </div>
  );

  const crossrefBlock = crossrefPlatform && (
    <article
      data-testid="crossref-coming-soon-card"
      data-coming-soon="true"
      aria-disabled="true"
      className="bg-[#FAF9F6] border border-[#D8D0C1] border-dashed"
    >
      <div
        className="relative px-5 py-3 border-b border-[#EFECE2] flex items-center justify-between gap-3"
        style={{ backgroundColor: crossrefPlatform.bgTint }}
      >
        <div
          className="absolute top-0 inset-x-0 h-[3px]"
          style={{ backgroundColor: crossrefPlatform.accentHex }}
          aria-hidden="true"
        />
        <div className="min-w-0">
          <span
            className="font-sans text-sm font-bold tracking-tight leading-none block truncate"
            style={{ color: crossrefPlatform.accentHex }}
          >
            {crossrefPlatform.wordmark}
          </span>
          <span className="mt-1 text-[10px] font-mono uppercase tracking-[0.1em] text-[#5B6676] block truncate">
            {crossrefPlatform.sublabel}
          </span>
        </div>
        <span className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.14em] text-[#7A5D20] bg-[#FAF6EC] border border-[#C8A45D]/80 px-2.5 py-1 whitespace-nowrap shrink-0">
          <Clock size={12} />
          <span>Coming Soon</span>
        </span>
      </div>

      <div className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-2 max-w-3xl">
          <h3 className="font-serif text-xl font-semibold text-[#0B192C]">
            Crossref – Publisher-Level DOI Registration
          </h3>
          <p className="text-xs text-[#475569] leading-relaxed">{crossrefPlatform.description}</p>
          <p className="text-[11px] text-[#7A5D20] bg-[#FAF6EC] border border-[#E5D7B5] px-3 py-1.5 leading-snug inline-block">
            Not included in any paid package · No price assigned yet · Aequivara is not currently a
            Crossref member.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row md:flex-col items-start sm:items-center md:items-end gap-2 shrink-0">
          <span className="px-3.5 py-2 text-xs font-medium border border-[#D8D0C1] bg-[#F3EFE6] text-[#5B6676] whitespace-nowrap">
            Status: Coming Soon
          </span>
          <a
            href={crossrefPlatform.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-[11px] font-medium text-[#5B6676] hover:text-[#0B192C] underline underline-offset-4"
          >
            <span>Official Crossref Info</span>
            <ExternalLink size={11} />
          </a>
        </div>
      </div>
    </article>
  );

  const googleScholarBox = (
    <div
      data-testid="google-scholar-clarification"
      className="bg-white border border-[#E5DFD3] p-5 space-y-3"
    >
      <div className="flex items-start gap-2.5">
        <Info size={18} className="text-[#1A73E8] shrink-0 mt-0.5" />
        <div className="space-y-1">
          <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#9C7932]">
            Service Clarification
          </p>
          <h3 className="font-serif text-lg sm:text-xl font-semibold text-[#0B192C]">
            {GOOGLE_SCHOLAR_ASSISTANCE.title}
          </h3>
          <p className="text-xs text-[#333D4B] font-medium">{GOOGLE_SCHOLAR_ASSISTANCE.intro}</p>
        </div>
      </div>
      <ul className="space-y-1.5 pl-7 text-xs text-[#475569]">
        {GOOGLE_SCHOLAR_ASSISTANCE.points.map((point) => (
          <li key={point} className="flex items-start gap-2">
            <span className="text-[#9C7932] font-mono">—</span>
            <span>{point}</span>
          </li>
        ))}
      </ul>
      <p className="text-[11px] text-[#7A5D20] bg-[#FAF6EC] border border-[#E5D7B5] px-3 py-2 leading-relaxed">
        {GOOGLE_SCHOLAR_ASSISTANCE.disclaimer}
      </p>
    </div>
  );

  const platformDirectory = showPlatformDirectory && (
    <div className="bg-white border border-[#E5DFD3] p-5 space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#EFECE2] pb-2.5">
        <h3 className="font-serif text-lg font-semibold text-[#0B192C]">
          Our 7 Listed Research Platforms
        </h3>
        <span className="text-[11px] font-mono text-[#5B6676]">
          6 Active in Packages · 1 Coming Soon
        </span>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
        {PLATFORM_ASSISTANCE_CATALOG.map((platform) => (
          <a
            key={platform.id}
            href={platform.url}
            target="_blank"
            rel="noopener noreferrer"
            data-testid={`platform-directory-${platform.id}`}
            className="flex items-center justify-between gap-2 px-3 py-2.5 border border-[#E5DFD3] bg-[#FAF9F6] hover:border-[#C8A45D] transition-colors text-xs"
          >
            <div className="min-w-0">
              <div className="font-semibold text-[#0B192C] truncate">{platform.name}</div>
              <div className="text-[10px] font-mono text-[#5B6676] truncate">
                {platform.comingSoon ? 'Coming Soon' : platform.sublabel}
              </div>
            </div>
            <ExternalLink size={12} className="text-[#5B6676] shrink-0" />
          </a>
        ))}
      </div>
    </div>
  );

  const packagesAndInfo = (
    <div className="space-y-5">
      <div
        role="radiogroup"
        aria-label="Platform Assistance Packages"
        className="grid grid-cols-1 sm:grid-cols-2 gap-4"
      >
        {PLATFORM_ASSISTANCE_PACKAGES.map((pkg) => (
          <PackageCard
            key={pkg.id}
            pkg={pkg}
            selected={pricing.packageId === pkg.id}
            onSelect={handleSelectPackage}
          />
        ))}
      </div>

      {crossrefBlock}
      {googleScholarBox}
      {platformDirectory}

      <div className="flex items-start gap-3 bg-white border border-[#E5DFD3] p-4 text-xs text-[#333D4B] leading-relaxed">
        <ShieldAlert size={18} className="text-[#9C7932] shrink-0 mt-0.5" />
        <p>
          <strong>Platform Non-Affiliation &amp; Eligibility Notice:</strong> Displaying a platform
          name does not imply any partnership, endorsement, sponsorship, guaranteed listing, or
          guaranteed indexing. Each academic repository, profile service, and scholarly platform
          operates independently under its own editorial, moderation, copyright, and technical
          eligibility criteria.
        </p>
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="border-b border-[#E5DFD3] pb-4 space-y-1.5">
        <p className="text-xs font-mono uppercase tracking-[0.2em] text-[#9C7932]">{eyebrow}</p>
        <h2
          className={`font-serif ${compactHeader ? 'text-2xl sm:text-3xl' : 'text-3xl sm:text-4xl'} font-semibold text-[#0B192C]`}
        >
          Choose Your Research Platforms
        </h2>
        <p className="text-xs sm:text-sm text-[#475569] max-w-3xl leading-relaxed">{subtitle}</p>
      </div>

      {layout === 'sidebar' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-8">{packagesAndInfo}</div>
          <aside className="lg:col-span-4 lg:sticky lg:top-24">{summaryPanel}</aside>
        </div>
      ) : (
        <div className="space-y-5">
          {packagesAndInfo}
          {summaryPanel}
        </div>
      )}

      {showDisclaimer && (
        <div
          data-testid="visibility-disclaimer"
          className="bg-white border border-[#0B192C]/25 p-5 space-y-2.5"
        >
          <h4 className="font-serif text-lg font-semibold text-[#0B192C]">
            Service Disclaimers
          </h4>
          <ul className="space-y-1.5 text-xs text-[#1F2937] leading-relaxed">
            {VISIBILITY_DISCLAIMER_POINTS.map((point) => (
              <li key={point} className="flex items-start gap-2">
                <span className="text-[#9C7932] font-mono">—</span>
                <span>{point}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
