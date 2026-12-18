import React from 'react';
import {
  parseInlineFormatting,
  parseManuscriptBlocks,
  type InlineSegment,
} from '../../lib/editorialUtils';

function renderInlineSegments(segments: InlineSegment[]) {
  return segments.map((seg, idx) => {
    if (seg.type === 'bold') {
      return (
        <strong key={idx} className="font-semibold text-[#0B192C]">
          {seg.text}
        </strong>
      );
    }
    if (seg.type === 'italic') {
      return (
        <em key={idx} className="italic text-[#1E293B]">
          {seg.text}
        </em>
      );
    }
    if (seg.type === 'underline') {
      return (
        <u key={idx} className="underline underline-offset-2 decoration-[#0B192C]/70 text-[#1E293B]">
          {seg.text}
        </u>
      );
    }
    return <React.Fragment key={idx}>{seg.text}</React.Fragment>;
  });
}

interface FormattedManuscriptRendererProps {
  content: string;
  emptyPlaceholder?: string;
}

export function FormattedManuscriptRenderer({
  content,
  emptyPlaceholder = 'No manuscript text has been written yet.',
}: FormattedManuscriptRendererProps) {
  const trimmed = (content || '').trim();
  if (!trimmed) {
    return (
      <p className="text-sm italic text-[#5B6676] py-6 text-center">{emptyPlaceholder}</p>
    );
  }

  const blocks = parseManuscriptBlocks(trimmed);

  return (
    <div className="space-y-4 text-[#1F2937] max-w-prose leading-[1.8]">
      {blocks.map((block, index) => {
        switch (block.type) {
          case 'h1':
            return (
              <h2
                key={index}
                className="font-serif text-2xl sm:text-3xl font-semibold text-[#0B192C] pt-4 pb-1 border-b border-[#E5DFD3]"
              >
                {renderInlineSegments(parseInlineFormatting(block.text))}
              </h2>
            );
          case 'h2':
            return (
              <h3
                key={index}
                className="font-serif text-xl sm:text-2xl font-semibold text-[#0B192C] pt-3"
              >
                {renderInlineSegments(parseInlineFormatting(block.text))}
              </h3>
            );
          case 'h3':
            return (
              <h4
                key={index}
                className="font-serif text-lg font-semibold text-[#0B192C] pt-2"
              >
                {renderInlineSegments(parseInlineFormatting(block.text))}
              </h4>
            );
          case 'quote':
            return (
              <blockquote
                key={index}
                className="my-4 py-3 px-4 border-y border-[#D8D0C1] bg-[#FAF8F3] font-serif italic text-base text-[#0B192C]"
              >
                {renderInlineSegments(parseInlineFormatting(block.text))}
              </blockquote>
            );
          case 'ul':
            return (
              <ul key={index} className="list-disc pl-6 space-y-1.5 text-sm sm:text-[15px]">
                {block.items.map((item, i) => (
                  <li key={i}>{renderInlineSegments(parseInlineFormatting(item))}</li>
                ))}
              </ul>
            );
          case 'ol':
            return (
              <ol key={index} className="list-decimal pl-6 space-y-1.5 text-sm sm:text-[15px]">
                {block.items.map((item, i) => (
                  <li key={i}>{renderInlineSegments(parseInlineFormatting(item))}</li>
                ))}
              </ol>
            );
          case 'p':
          default:
            return (
              <p key={index} className="text-sm sm:text-[15px] text-[#27303F]">
                {renderInlineSegments(parseInlineFormatting(block.text))}
              </p>
            );
        }
      })}
    </div>
  );
}
