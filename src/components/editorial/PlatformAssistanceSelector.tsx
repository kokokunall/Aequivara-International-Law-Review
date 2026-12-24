import React, { useMemo } from 'react';
import { Check, ExternalLink, ShieldAlert, Sparkles, X } from 'lucide-react';
import {
  PLATFORM_ASSISTANCE_CATALOG,
  RECOMMENDED_PLATFORM_COMBO,
  VISIBILITY_DISCLAIMER,
  type PlatformAssistanceItem,
} from '../../lib/constants';
import { calculatePlatformSelectionFee } from '../../lib/workflow';
import { formatInr } from '../../lib/submissionHelpers';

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

        <div className="p-4 space-y-2">
          <div className="flex items-start justify-between gap-3">
            <h4 className="font-serif text-lg font-semibold text-[#0B192C] leading-snug">
              {platform.name}
            </h4>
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

export interface PlatformAssistanceSelectorProps {
  selectedPlatforms: string[];
  onChangeSelectedPlatforms: React.Dispatch<React.SetStateAction<string[]>>;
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
  selectedPlatforms,
  onChangeSelectedPlatforms,
  layout = 'sidebar',
  eyebrow = 'Research Publishing & Profile Services',
  subtitle = 'Select the platforms where you need assistance. Your total service fee will be calculated automatically based on your selection.',
  showDisclaimer = false,
  showProceedButton = true,
  proceedButtonLabel = 'Proceed to Payment',
  onProceed,
  summaryFootnote = 'Payment is only requested at the final step after you review your details. Direct UPI QR, UPI App, or Bank Transfer.',
  compactHeader = false,
}: PlatformAssistanceSelectorProps) {
  const pricing = useMemo(
    () => calculatePlatformSelectionFee(selectedPlatforms),
    [selectedPlatforms]
  );

  const recommendedComboPricing = useMemo(
    () => calculatePlatformSelectionFee(RECOMMENDED_PLATFORM_COMBO.platforms),
    []
  );

  const isRecommendedComboSelected = useMemo(
    () =>
      RECOMMENDED_PLATFORM_COMBO.platforms.every((name) =>
        pricing.selectedPlatforms.includes(name)
      ),
    [pricing.selectedPlatforms]
  );

  const togglePlatform = (name: string) => {
    onChangeSelectedPlatforms((prev) => {
      const normalized = calculatePlatformSelectionFee(prev).selectedPlatforms;
      if (normalized.includes(name)) {
        return normalized.filter((p) => p !== name);
      }
      return Array.from(new Set([...normalized, name]));
    });
  };

  const applyRecommendedCombo = () => {
    onChangeSelectedPlatforms((prev) => {
      const normalized = calculatePlatformSelectionFee(prev).selectedPlatforms;
      return Array.from(new Set([...normalized, ...RECOMMENDED_PLATFORM_COMBO.platforms]));
    });
  };

  const clearSelection = () => {
    onChangeSelectedPlatforms([]);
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

      <div className="space-y-2.5">
        <p className="text-[11px] font-mono uppercase tracking-wider text-[#E8D9B5]">
          Individual Service Charges
        </p>
        {pricing.items.length === 0 ? (
          <div className="bg-[#07111F] border border-white/10 p-4 text-xs text-[#94A3B8] leading-relaxed">
            No platforms selected yet. Choose one or more platforms to see your itemized service
            fee.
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

      {showProceedButton && onProceed && (
        <>
          <button
            type="button"
            onClick={onProceed}
            disabled={pricing.platformCount === 0}
            data-testid="proceed-to-payment-btn"
            className="w-full py-3.5 px-5 text-sm font-semibold tracking-wide bg-[#C8A45D] text-[#0B192C] hover:bg-[#D7B877] disabled:bg-[#C8A45D]/35 disabled:text-[#CBD5E1] disabled:cursor-not-allowed transition-colors cursor-pointer"
          >
            {proceedButtonLabel}
          </button>
          {pricing.platformCount === 0 && (
            <p className="text-[11px] text-[#CBD5E1] text-center">
              Select at least one platform to proceed.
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

      {/* Special Researcher Combination Highlight Card */}
      <div className="bg-[#FAF8F3] border-2 border-[#C8A45D] p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1.5 max-w-3xl">
          <div className="flex items-start gap-2 text-xs font-mono uppercase tracking-[0.16em] text-[#9C7932]">
            <Sparkles size={14} className="shrink-0 mt-0.5" />
            <span>Recommended · Special Researcher Combination</span>
          </div>
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h3 className="font-serif text-xl sm:text-2xl font-semibold text-[#0B192C]">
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
          <p className="text-xs text-[#333D4B] leading-relaxed">
            {RECOMMENDED_PLATFORM_COMBO.description}
          </p>
        </div>

        <button
          type="button"
          onClick={applyRecommendedCombo}
          disabled={isRecommendedComboSelected}
          data-testid="select-recommended-combo"
          className={`px-4 py-2.5 text-xs sm:text-sm font-semibold border whitespace-nowrap shrink-0 transition-colors ${
            isRecommendedComboSelected
              ? 'bg-[#0B192C] text-[#E8D9B5] border-[#0B192C] cursor-default'
              : 'bg-[#0B192C] text-[#FAF8F3] border-[#0B192C] hover:bg-[#132845] cursor-pointer'
          }`}
        >
          {isRecommendedComboSelected ? (
            <span className="inline-flex items-center gap-2">
              <Check size={14} />
              Combination Selected
            </span>
          ) : (
            `Select ${RECOMMENDED_PLATFORM_COMBO.label} (${formatInr(recommendedComboPricing.totalAmountInr)})`
          )}
        </button>
      </div>

      {layout === 'sidebar' ? (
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

          <aside className="lg:col-span-4 lg:sticky lg:top-24">{summaryPanel}</aside>
        </div>
      ) : (
        <div className="space-y-5">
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

          {summaryPanel}
        </div>
      )}

      {showDisclaimer && (
        <div className="bg-white border border-[#0B192C]/25 p-5 space-y-2">
          <h4 className="font-serif text-lg font-semibold text-[#0B192C]">
            Service Disclaimer
          </h4>
          <p data-testid="visibility-disclaimer" className="text-xs text-[#1F2937] leading-relaxed">
            {VISIBILITY_DISCLAIMER}
          </p>
        </div>
      )}
    </div>
  );
}
