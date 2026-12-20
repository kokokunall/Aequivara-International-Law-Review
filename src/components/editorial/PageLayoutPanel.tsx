import React from 'react';
import { FilePlus2, X } from 'lucide-react';
import {
  MARGIN_PRESETS,
  clampMargin,
  type DocumentPageLayout,
} from '../../lib/pagination';

interface PageLayoutPanelProps {
  layout: DocumentPageLayout;
  pageCount: number;
  onChange: (next: DocumentPageLayout) => void;
  onInsertPageBreak: () => void;
  onClose: () => void;
}

export function PageLayoutPanel({
  layout,
  pageCount,
  onChange,
  onInsertPageBreak,
  onClose,
}: PageLayoutPanelProps) {
  const update = (patch: Partial<DocumentPageLayout>) => {
    onChange({ ...layout, ...patch });
  };

  return (
    <div
      className="bg-[#FAF8F3] border-b border-[#D8D0C1] px-3 sm:px-4 py-3 text-xs text-[#0B192C]"
      role="region"
      aria-label="Page Layout Controls"
    >
      <div className="flex items-center justify-between gap-2 pb-2 mb-2.5 border-b border-[#E5DFD3]">
        <div className="flex items-center gap-3 flex-wrap">
          <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#9C7932] font-semibold">
            Page Layout · A4 {layout.orientation === 'landscape' ? 'Landscape (297 × 210 mm)' : 'Portrait (210 × 297 mm)'}
          </span>
          <span className="font-mono text-[10px] text-[#5B6676]">
            {pageCount} {pageCount === 1 ? 'Page' : 'Pages'}
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Page Layout"
          className="p-1 text-[#5B6676] hover:text-[#0B192C] cursor-pointer"
        >
          <X size={14} />
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-3.5">
        {/* Column 1: Orientation, Paper Size & Quick Options */}
        <div className="space-y-3">
          <div>
            <div className="text-[11px] font-medium text-[#333D4B] mb-1.5">Paper Size &amp; Orientation</div>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="px-2.5 py-1 text-[11px] bg-white border border-[#D8D0C1] text-[#0B192C] font-medium">
                A4
              </span>
              <button
                type="button"
                onClick={() => update({ orientation: 'portrait' })}
                className={`px-3 py-1 text-[11px] border cursor-pointer ${
                  layout.orientation === 'portrait'
                    ? 'bg-[#0B192C] text-[#FAF8F3] border-[#0B192C]'
                    : 'bg-white text-[#0B192C] border-[#D8D0C1] hover:border-[#0B192C]'
                }`}
              >
                Portrait
              </button>
              <button
                type="button"
                onClick={() => update({ orientation: 'landscape' })}
                className={`px-3 py-1 text-[11px] border cursor-pointer ${
                  layout.orientation === 'landscape'
                    ? 'bg-[#0B192C] text-[#FAF8F3] border-[#0B192C]'
                    : 'bg-white text-[#0B192C] border-[#D8D0C1] hover:border-[#0B192C]'
                }`}
              >
                Landscape
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-1.5 cursor-pointer text-[11px]">
              <input
                type="checkbox"
                checked={layout.showPageNumbers}
                onChange={(e) => update({ showPageNumbers: e.target.checked })}
                className="accent-[#0B192C]"
              />
              <span>Show Page Numbers</span>
            </label>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={onInsertPageBreak}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium bg-white border border-[#D8D0C1] text-[#0B192C] hover:border-[#0B192C] cursor-pointer"
            >
              <FilePlus2 size={12} />
              <span>Insert Page Break</span>
            </button>
          </div>
        </div>

        {/* Column 2: Margins (mm) with generous input width */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium text-[#333D4B]">Margins (mm)</span>
            <select
              aria-label="Margin preset"
              value=""
              onChange={(e) => {
                const preset = MARGIN_PRESETS.find((p) => p.id === e.target.value);
                if (preset) {
                  update({
                    marginTopMm: preset.top,
                    marginBottomMm: preset.bottom,
                    marginLeftMm: preset.left,
                    marginRightMm: preset.right,
                  });
                }
              }}
              className="text-[10px] bg-white border border-[#D8D0C1] px-2 py-0.5 text-[#0B192C] max-w-[165px]"
            >
              <option value="">Presets...</option>
              {MARGIN_PRESETS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-4 gap-2">
            {([
              ['Top', 'marginTopMm'],
              ['Bottom', 'marginBottomMm'],
              ['Left', 'marginLeftMm'],
              ['Right', 'marginRightMm'],
            ] as const).map(([label, key]) => (
              <label key={key} className="block min-w-0">
                <span className="block text-[10px] text-[#5B6676] mb-0.5">{label}</span>
                <input
                  type="number"
                  min={10}
                  max={55}
                  step={0.5}
                  value={layout[key]}
                  onChange={(e) => update({ [key]: clampMargin(parseFloat(e.target.value)) })}
                  className="w-full min-w-[52px] px-1.5 py-1 text-[11px] bg-white border border-[#D8D0C1] focus:outline-none focus:border-[#0B192C] font-mono tabular-nums"
                />
              </label>
            ))}
          </div>
        </div>

        {/* Full-Width Row: Headers & Footers */}
        <div className="md:col-span-2 pt-2.5 border-t border-[#E5DFD3] space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-medium text-[#333D4B]">Header &amp; Footer</span>
            <label className="inline-flex items-center gap-1.5 cursor-pointer text-[11px] text-[#333D4B]">
              <input
                type="checkbox"
                checked={layout.differentFirstPage}
                onChange={(e) => update({ differentFirstPage: e.target.checked })}
                className="accent-[#0B192C]"
              />
              <span>Different 1st page</span>
            </label>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            <input
              type="text"
              value={layout.headerText}
              onChange={(e) => update({ headerText: e.target.value })}
              placeholder="Header text (e.g. Aequivara International Law Review)"
              className="w-full px-2.5 py-1.5 text-[11px] bg-white border border-[#D8D0C1] focus:outline-none focus:border-[#0B192C]"
            />
            <input
              type="text"
              value={layout.footerText}
              onChange={(e) => update({ footerText: e.target.value })}
              placeholder="Footer text (optional)"
              className="w-full px-2.5 py-1.5 text-[11px] bg-white border border-[#D8D0C1] focus:outline-none focus:border-[#0B192C]"
            />
          </div>
          {layout.differentFirstPage && (
            <input
              type="text"
              value={layout.firstPageHeaderText}
              onChange={(e) => update({ firstPageHeaderText: e.target.value })}
              placeholder="First-page header (leave blank for none)"
              className="w-full px-2.5 py-1.5 text-[11px] bg-white border border-[#D8D0C1] focus:outline-none focus:border-[#0B192C]"
            />
          )}
        </div>
      </div>
    </div>
  );
}
