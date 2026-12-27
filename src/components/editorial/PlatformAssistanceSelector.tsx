import React, { useMemo } from 'react';
import { Check, Clock, ExternalLink, Info, ShieldAlert, Sparkles } from 'lucide-react';
import {
  GOOGLE_SCHOLAR_ASSISTANCE,
  PLATFORM_ASSISTANCE_CATALOG,
  PLATFORM_ASSISTANCE_PACKAGES,
  PLATFORM_INDIVIDUAL_SERVICES,
  VISIBILITY_DISCLAIMER_POINTS,
  type PlatformAssistancePackage,
  type PlatformIndividualService,
  type PlatformPackageId,
} from '../../lib/constants';
import { getPackageSavingsInr, resolvePlatformPackageSelection } from '../../lib/workflow';
import { formatInr } from '../../lib/submissionHelpers';

function IndividualServiceCard({
  service,
  selected,
  onSelect,
}: {
  service: PlatformIndividualService;
  selected: boolean;
  onSelect: (id: PlatformPackageId) => void;
}) {
  return (
    <div
      role="radio"
      aria-checked={selected}
      tabIndex={0}
      onClick={() => onSelect(service.id)}
      onKeyDown={(e) => {
        if (e.key === ' ' || e.key === 'Enter') {
          e.preventDefault();
          onSelect(service.id);
        }
      }}
      data-testid={`individual-service-card-${service.id}`}
      className={`group flex flex-col justify-between transition-all duration-200 cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#C8A45D] ${
        selected
          ? 'bg-[#FAF8F3] border-2 border-[#0B192C] ring-1 ring-[#C8A45D]/70 shadow-sm'
          : 'bg-white border border-[#E5DFD3] hover:border-[#C8A45D] hover:shadow-sm'
      }`}
    >
      <div>
        <div
          className="relative px-4 py-2.5 border-b border-[#EFECE2] flex items-center justify-between gap-2"
          style={{ backgroundColor: service.bgTint }}
        >
          <div
            className="absolute top-0 inset-x-0 h-[3px]"
            style={{ backgroundColor: service.accentHex }}
            aria-hidden="true"
          />
          <span className="text-[10px] font-mono uppercase tracking-[0.12em] text-[#5B6676] truncate">
            {service.sublabel}
          </span>
          <a
            href={service.url}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="inline-flex items-center gap-1 text-[10px] font-mono text-[#5B6676] hover:text-[#0B192C] underline underline-offset-2 shrink-0"
            aria-label={`Visit official ${service.platformName} website`}
          >
            <span>Site</span>
            <ExternalLink size={10} />
          </a>
        </div>

        <div className="p-4 space-y-2.5">
          <div className="flex items-start justify-between gap-3">
            <h4 className="font-serif text-lg font-semibold text-[#0B192C] leading-snug">
              {service.name}
            </h4>
            <div className="text-right shrink-0">
              <div className="font-serif text-2xl font-semibold text-[#0B192C] tabular-nums leading-none">
                {formatInr(service.priceInr)}
              </div>
              <div className="text-[9px] font-mono uppercase tracking-wider text-[#5B6676] mt-1">
                Assistance
              </div>
            </div>
          </div>

          <p className="text-xs text-[#475569] leading-relaxed">{service.description}</p>

          {service.disclaimerNote && (
            <p className="text-[11px] text-[#7A5D20] bg-[#FAF6EC] border border-[#E5D7B5] px-2.5 py-1.5 leading-snug">
              {service.disclaimerNote}
            </p>
          )}
        </div>
      </div>

      <div className="px-4 pb-4 pt-2.5 flex items-center justify-between gap-2 border-t border-[#F1EDE4]">
        <span className="text-[11px] font-mono text-[#5B6676]">
          Single service · {formatInr(service.priceInr)}
        </span>
        <span
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border transition-colors ${
            selected
              ? 'bg-[#0B192C] text-[#FAF8F3] border-[#0B192C]'
              : 'bg-white text-[#0B192C] border-[#D8D0C1] group-hover:border-[#0B192C]'
          }`}
        >
          {selected && <Check size={12} strokeWidth={2.5} />}
          <span>{selected ? 'Selected' : 'Select'}</span>
        </span>
      </div>
    </div>
  );
}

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
  const savingsInr = getPackageSavingsInr(pkg);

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
          {isRecommended ? (
            <span className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.14em] text-[#E8D9B5]">
              <Sparkles size={12} className="shrink-0" />
              <span>Recommended</span>
            </span>
          ) : savingsInr > 0 ? (
            <span className="text-[10px] font-mono uppercase tracking-[0.12em] text-[#7A5D20]">
              Save {formatInr(savingsInr)}
            </span>
          ) : null}
        </div>

        <div className="p-5 space-y-4">
          <div className="flex items-start justify-between gap-3 border-b border-[#EFECE2] pb-3.5">
            <h4 className="font-serif text-xl sm:text-2xl font-semibold text-[#0B192C] leading-snug">
              {pkg.name}
            </h4>
            <div className="text-right shrink-0">
              <div className="font-serif text-3xl font-semibold text-[#0B192C] tabular-nums leading-none">
                {formatInr(pkg.priceInr)}
              </div>
              <div className="text-[10px] font-mono uppercase tracking-wider text-[#5B6676] mt-1">
                {savingsInr > 0 && isRecommended ? `Save ${formatInr(savingsInr)}` : 'Bundle Fee'}
              </div>
            </div>
          </div>

          <p className="text-xs text-[#475569] leading-relaxed">{pkg.description}</p>

          <div className="space-y-2">
            <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#5B6676]">
              Included Services ({pkg.platforms.length})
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
          Combined Package · {formatInr(pkg.priceInr)}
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
}

export function PlatformAssistanceSelector({
  selectedPackageId,
  onChangeSelectedPackage,
  layout = 'sidebar',
  eyebrow = 'Optional Research Visibility Services',
  subtitle = 'Select either one individual platform service (₹249–₹599) or one combined visibility package (₹499–₹1,699). All prices represent Aequivara’s assistance charges — never official third-party platform fees.',
  showDisclaimer = false,
  showProceedButton = true,
  proceedButtonLabel = 'Proceed to Payment',
  onProceed,
  summaryFootnote = 'Payment is only requested at the final step after you review your details. Direct UPI QR, UPI App, or Bank Transfer. No hidden fees.',
  compactHeader = false,
}: PlatformAssistanceSelectorProps) {
  const pricing = useMemo(
    () => resolvePlatformPackageSelection({ packageId: selectedPackageId }),
    [selectedPackageId]
  );

  const crossrefPlatform = useMemo(
    () => PLATFORM_ASSISTANCE_CATALOG.find((item) => item.comingSoon),
    []
  );

  const hasSelection = Boolean(pricing.selectionKind && pricing.packageId);

  const handleSelectOption = (id: PlatformPackageId) => {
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
          <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#C8A45D] whitespace-nowrap">
            {pricing.selectionKind === 'individual'
              ? 'Individual Service'
              : pricing.selectionKind === 'package'
                ? 'Combined Package'
                : 'Price Summary'}
          </p>
          {hasSelection && (
            <button
              type="button"
              onClick={clearSelection}
              data-testid="clear-selection-btn"
              className="text-[11px] font-mono text-[#CBD5E1] hover:text-[#E8D9B5] underline underline-offset-4 cursor-pointer shrink-0"
            >
              Clear Selection
            </button>
          )}
        </div>
        <h3 className="font-serif text-2xl font-semibold text-[#FAF8F3]">
          {pricing.packageName || 'Select a Service or Package'}
        </h3>
      </div>

      <div className="flex items-center justify-between text-xs border-b border-white/10 pb-3">
        <span className="text-[#CBD5E1]">
          {pricing.selectionKind === 'individual' ? 'Selected Service' : 'Included Services'}
        </span>
        <span
          data-testid="selected-platform-count"
          className="font-mono font-semibold text-[#FAF8F3] tabular-nums"
        >
          {pricing.platformCount}
        </span>
      </div>

      <div className="space-y-2.5">
        <p className="text-[11px] font-mono uppercase tracking-wider text-[#E8D9B5]">
          {pricing.selectionKind === 'individual' ? 'Service Details' : 'Included Platforms'}
        </p>
        {!hasSelection ? (
          <div className="bg-[#07111F] border border-white/10 p-4 text-xs text-[#94A3B8] leading-relaxed">
            No option selected yet. Choose either an individual platform service or a combined
            visibility package to see the exact assistance charge.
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
          Aequivara’s assistance charge only — not an official platform fee. No hidden charges.
        </p>
      </div>

      {showProceedButton && onProceed && (
        <>
          <button
            type="button"
            onClick={onProceed}
            disabled={!hasSelection}
            data-testid="proceed-to-payment-btn"
            className="w-full py-3.5 px-5 text-sm font-semibold tracking-wide bg-[#C8A45D] text-[#0B192C] hover:bg-[#D7B877] disabled:bg-[#C8A45D]/35 disabled:text-[#CBD5E1] disabled:cursor-not-allowed transition-colors cursor-pointer"
          >
            {proceedButtonLabel}
          </button>
          {!hasSelection && (
            <p className="text-[11px] text-[#CBD5E1] text-center">
              Select a service or package to proceed.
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
    <section
      aria-labelledby="publisher-level-heading"
      data-testid="publisher-level-section"
      className="space-y-3 pt-2"
    >
      <div className="border-b border-[#E5DFD3] pb-2.5 flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#9C7932]">
            Publisher-Level Service
          </p>
          <h3
            id="publisher-level-heading"
            className="font-serif text-xl sm:text-2xl font-semibold text-[#0B192C]"
          >
            Journal Infrastructure (Not an Individual Author Upload Service)
          </h3>
        </div>
        <span className="text-[11px] font-mono uppercase tracking-wider text-[#7A5D20]">
          Coming Soon
        </span>
      </div>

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
              Publisher-Level Service · Not an Individual Upload Service
            </span>
          </div>
          <span className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.14em] text-[#7A5D20] bg-[#FAF6EC] border border-[#C8A45D]/80 px-2.5 py-1 whitespace-nowrap shrink-0">
            <Clock size={12} />
            <span>Coming Soon</span>
          </span>
        </div>

        <div className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-2 max-w-3xl">
            <h4 className="font-serif text-xl font-semibold text-[#0B192C]">
              Crossref DOI Registration Assistance
            </h4>
            <p className="text-xs text-[#475569] leading-relaxed">{crossrefPlatform.description}</p>
            <p className="text-[11px] text-[#7A5D20] bg-[#FAF6EC] border border-[#E5D7B5] px-3 py-1.5 leading-snug inline-block">
              Publisher-level service — not an individual author upload service. Not included in any
              paid package and no price is assigned yet.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row md:flex-col items-start sm:items-center md:items-end gap-2 shrink-0">
            <span className="px-3.5 py-2 text-xs font-medium border border-[#D8D0C1] bg-[#F3EFE6] text-[#5B6676] whitespace-nowrap">
              Coming Soon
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
    </section>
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

  const selectionSections = (
    <div className="space-y-8">
      <div
        role="radiogroup"
        aria-label="Choose an individual platform service or a combined visibility package"
        className="space-y-8"
      >
        {/* SECTION 1: INDIVIDUAL SERVICES */}
        <section
          aria-labelledby="individual-services-heading"
          data-testid="individual-services-section"
          className="space-y-4"
        >
          <div className="border-b border-[#E5DFD3] pb-2.5 flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#9C7932]">
                Section 1 · Individual Services
              </p>
              <h3
                id="individual-services-heading"
                className="font-serif text-xl sm:text-2xl font-semibold text-[#0B192C]"
              >
                Individual Platform Services
              </h3>
            </div>
            <span className="text-[11px] font-mono text-[#5B6676]">
              6 single-platform options · ₹249–₹599
            </span>
          </div>

          <div
            className={`grid grid-cols-1 sm:grid-cols-2 ${layout === 'stacked' ? 'lg:grid-cols-3' : ''} gap-4`}
          >
            {PLATFORM_INDIVIDUAL_SERVICES.map((service) => (
              <IndividualServiceCard
                key={service.id}
                service={service}
                selected={pricing.packageId === service.id}
                onSelect={handleSelectOption}
              />
            ))}
          </div>
        </section>

        {/* SECTION 2: COMBINED PACKAGES */}
        <section
          aria-labelledby="combined-packages-heading"
          data-testid="combined-packages-section"
          className="space-y-4"
        >
          <div className="border-b border-[#E5DFD3] pb-2.5 flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#9C7932]">
                Section 2 · Combined Packages
              </p>
              <h3
                id="combined-packages-heading"
                className="font-serif text-xl sm:text-2xl font-semibold text-[#0B192C]"
              >
                Combined Visibility Packages
              </h3>
            </div>
            <span className="text-[11px] font-mono text-[#5B6676]">
              4 bundled packages · ₹499–₹1,699
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {PLATFORM_ASSISTANCE_PACKAGES.map((pkg) => (
              <PackageCard
                key={pkg.id}
                pkg={pkg}
                selected={pricing.packageId === pkg.id}
                onSelect={handleSelectOption}
              />
            ))}
          </div>
        </section>
      </div>

      {/* SECTION 3: PUBLISHER-LEVEL SERVICE (NON-BILLABLE) */}
      {crossrefBlock}

      {googleScholarBox}

      <div className="flex items-start gap-3 bg-white border border-[#E5DFD3] p-4 text-xs text-[#333D4B] leading-relaxed">
        <ShieldAlert size={18} className="text-[#9C7932] shrink-0 mt-0.5" />
        <p>
          <strong>Platform Policy &amp; Non-Affiliation Notice:</strong> All prices represent
          Aequivara’s assistance charges, not official third-party platform fees. Displaying a
          platform name does not imply any partnership, endorsement, sponsorship, guaranteed
          publication, acceptance, indexing, or Google Scholar listing. All submissions must follow
          the respective platform’s policies and eligibility criteria.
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
          Choose an Individual Service or Combined Package
        </h2>
        <p className="text-xs sm:text-sm text-[#475569] max-w-3xl leading-relaxed">{subtitle}</p>
      </div>

      {layout === 'sidebar' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-8">{selectionSections}</div>
          <aside className="lg:col-span-4 lg:sticky lg:top-24">{summaryPanel}</aside>
        </div>
      ) : (
        <div className="space-y-5">
          {selectionSections}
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
