import React, { useState } from 'react';
import { Check, Copy, ExternalLink, Landmark, QrCode, Smartphone } from 'lucide-react';
import { BRAND } from '../lib/constants';
import { resolveAssetUrl } from '../lib/api';
import { buildUpiPaymentLink, resolvePlatformPackageSelection } from '../lib/workflow';
import { copyTextToClipboard } from '../lib/publishingUtils';
import type { PlatformPackageId } from '../lib/constants';

const UPI_QR_SRC = resolveAssetUrl(BRAND.upiQrImage);

export function PaymentCheckoutPanel({
  packageId,
  selectedPlatforms,
  paymentInstructions,
  paymentNote = 'AILR Platform Assistance',
  compact = false,
}: {
  packageId?: PlatformPackageId | null;
  platformCount?: number;
  selectedPlatforms?: string[];
  paymentInstructions?: string;
  paymentNote?: string;
  compact?: boolean;
}) {
  const [copiedUpi, setCopiedUpi] = useState(false);
  const resolved = resolvePlatformPackageSelection({
    packageId,
    platforms: selectedPlatforms,
  });
  const amountInr = resolved.totalAmountInr;
  const effectiveCount = resolved.platformCount;
  const upiHref = amountInr > 0 ? buildUpiPaymentLink(amountInr, paymentNote) : '#';

  const handleCopyUpi = async () => {
    const ok = await copyTextToClipboard(BRAND.upiId);
    if (ok) {
      setCopiedUpi(true);
      window.setTimeout(() => setCopiedUpi(false), 2000);
    }
  };

  return (
    <div className="bg-[#FAF8F3] border border-[#C8A45D]/70 p-5 sm:p-6 space-y-5">
      <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-[#E5DFD3] pb-4">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-[0.18em] text-[#9C7932]">
            Direct Payment · Scan QR, Pay via UPI App, or Bank Transfer
          </p>
          <h4 className="font-serif text-xl sm:text-2xl font-semibold text-[#0B192C] mt-0.5">
            Pay ₹{amountInr.toLocaleString('en-IN')} Direct to {BRAND.upiPayeeName}
          </h4>
        </div>
        <div className="text-right font-mono text-xs tabular-nums">
          <div className="font-semibold text-[#0B192C]">
            {resolved.packageName
              ? `${resolved.packageName} = ₹${amountInr.toLocaleString('en-IN')}`
              : 'Select a service or package'}
          </div>
          <div className="text-[#5B6676]">
            {resolved.selectionKind === 'individual'
              ? 'Individual service · assistance charge'
              : effectiveCount > 0
                ? `${effectiveCount} included services · assistance charge`
                : 'Optional assistance charge'}
          </div>
        </div>
      </div>

      {resolved.packageName && (
        <div className="bg-white border border-[#E5DFD3] p-4 space-y-2 text-xs">
          <div className="text-[11px] font-mono uppercase tracking-wider text-[#9C7932]">
            {resolved.selectionKind === 'individual'
              ? `Selected Service — ${resolved.packageName}`
              : `${resolved.packageName} — Included Services (${resolved.platformCount})`}
          </div>
          <ul className="divide-y divide-[#EFECE2]">
            {resolved.selectedPlatforms.map((name) => (
              <li key={name} className="py-1.5 flex items-center justify-between gap-3">
                <span className="text-[#0B192C] font-medium">{name}</span>
                <span className="text-[10px] font-mono uppercase tracking-wider text-[#5B6676]">
                  Included
                </span>
              </li>
            ))}
          </ul>
          <div className="pt-2 border-t border-[#D8D0C1] flex items-center justify-between font-semibold text-[#0B192C]">
            <span>
              {resolved.selectionKind === 'individual'
                ? 'Total Service Assistance Charge'
                : 'Total Package Assistance Charge'}
            </span>
            <span className="font-mono text-sm tabular-nums">
              ₹{amountInr.toLocaleString('en-IN')}
            </span>
          </div>
        </div>
      )}

      <div className={`grid grid-cols-1 ${compact ? 'md:grid-cols-12' : 'lg:grid-cols-12'} gap-6 items-center`}>
        {/* Official UPI QR Code Card */}
        <div className={`${compact ? 'md:col-span-5' : 'lg:col-span-5'} flex flex-col items-center`}>
          <div className="bg-white border border-[#E5DFD3] p-3.5 w-full max-w-[260px] text-center space-y-2">
            <div className="flex items-center justify-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-[#5B6676]">
              <QrCode size={13} className="text-[#9C7932]" />
              <span>Official UPI QR Code</span>
            </div>
            <img
              src={UPI_QR_SRC}
              alt={`Scan to pay Kunal via UPI (${BRAND.upiId})`}
              referrerPolicy="no-referrer"
              className="w-full h-auto max-h-[260px] object-contain mx-auto border border-[#EFECE2]"
            />
            <p className="text-[11px] text-[#5B6676]">
              Scan with GPay, PhonePe, Paytm, BHIM, or any UPI app
            </p>
          </div>
        </div>

        {/* Direct UPI App & Bank Transfer Instructions */}
        <div className={`${compact ? 'md:col-span-7' : 'lg:col-span-7'} space-y-4 text-xs text-[#333D4B]`}>
          <div className="bg-white border border-[#E5DFD3] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-[11px] font-mono uppercase tracking-wider text-[#5B6676]">
                  Official UPI ID
                </div>
                <div className="font-mono text-sm font-semibold text-[#0B192C] select-all mt-0.5">
                  {BRAND.upiId}
                </div>
              </div>
              <button
                type="button"
                onClick={handleCopyUpi}
                className="inline-flex items-center gap-1.5 px-3 py-2 border border-[#0B192C]/30 bg-[#FAF8F3] hover:bg-[#EFECE2] text-xs font-medium text-[#0B192C] cursor-pointer"
              >
                {copiedUpi ? <Check size={13} className="text-[#0B192C]" /> : <Copy size={13} />}
                <span>{copiedUpi ? 'Copied UPI ID' : 'Copy UPI ID'}</span>
              </button>
            </div>

            <div className="pt-2 border-t border-[#EFECE2] flex flex-wrap items-center gap-3">
              <a
                href={upiHref}
                aria-disabled={amountInr <= 0}
                className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold transition-colors ${
                  amountInr > 0
                    ? 'bg-[#0B192C] text-[#FAF8F3] hover:bg-[#132845]'
                    : 'bg-[#CBD5E1] text-[#64748B] pointer-events-none'
                }`}
              >
                <Smartphone size={14} />
                <span>Pay ₹{amountInr.toLocaleString('en-IN')} Directly in UPI App</span>
                <ExternalLink size={12} />
              </a>
              <span className="text-[11px] text-[#5B6676]">
                Opens your UPI app with ₹{amountInr.toLocaleString('en-IN')} pre-filled on mobile.
              </span>
            </div>
          </div>

          <div className="bg-white border border-[#E5DFD3] p-4 space-y-2">
            <div className="flex items-center gap-2 font-semibold text-[#0B192C]">
              <Landmark size={14} className="text-[#9C7932]" />
              <span>Bank Transfer (IMPS / NEFT / RTGS) &amp; Confirmation Steps</span>
            </div>
            <p className="leading-relaxed text-[#333D4B]">
              {resolved.packageName
                ? `Complete ₹${amountInr.toLocaleString('en-IN')} (${resolved.packageName}) via the UPI QR code, direct UPI ID (${BRAND.upiId}), or IMPS/NEFT bank transfer. After paying, enter your 12-digit UTR / UPI Reference Number and upload your screenshot below.`
                : paymentInstructions ||
                  `Complete ₹${amountInr.toLocaleString('en-IN')} via the UPI QR code, direct UPI ID (${BRAND.upiId}), or IMPS/NEFT bank transfer. After paying, enter your 12-digit UTR / UPI Reference Number and upload your screenshot below.`}
            </p>
            <p className="text-[11px] text-[#5B6676]">
              For direct Bank Account / IFSC details for NEFT/RTGS, email{' '}
              <a
                href={`mailto:${BRAND.defaultEditorialEmail}?subject=${encodeURIComponent(
                  'Bank Transfer Details Request — Aequivara International Law Review'
                )}`}
                className="underline text-[#0B192C] font-medium"
              >
                {BRAND.defaultEditorialEmail}
              </a>
              .
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
