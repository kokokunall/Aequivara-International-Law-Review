import React from 'react';
import {
  extractDocumentState,
  parseManuscriptNodes,
  parseNoteInlineNodes,
  type InlineTextStyle,
  type ManuscriptNote,
  type RichBlockNode,
  type RichInlineNode,
  type RichListItemNode,
  type TextAlignment,
} from '../../lib/manuscriptHtml';
import { toRomanLower } from '../../lib/pagination';

function alignmentClass(align?: TextAlignment): string {
  if (align === 'center') return 'text-center';
  if (align === 'right') return 'text-right';
  if (align === 'justify') return 'text-justify';
  return '';
}

function toReactInlineStyle(st: InlineTextStyle): React.CSSProperties {
  const style: React.CSSProperties = {};
  if (st.color) style.color = st.color;
  if (st.backgroundColor) style.backgroundColor = st.backgroundColor;
  if (st.fontFamily) style.fontFamily = `'${st.fontFamily}', serif`;
  if (st.fontSizePt) style.fontSize = `${st.fontSizePt}pt`;
  return style;
}

function renderInlineNodes(nodes: RichInlineNode[], keyPrefix: string): React.ReactNode {
  return nodes.map((node, idx) => {
    const key = `${keyPrefix}-${idx}`;
    switch (node.type) {
      case 'text':
        return <React.Fragment key={key}>{node.text}</React.Fragment>;
      case 'br':
        return <br key={key} />;
      case 'strong':
        return <strong key={key}>{renderInlineNodes(node.children, key)}</strong>;
      case 'em':
        return <em key={key}>{renderInlineNodes(node.children, key)}</em>;
      case 'u':
        return <u key={key}>{renderInlineNodes(node.children, key)}</u>;
      case 's':
        return <s key={key}>{renderInlineNodes(node.children, key)}</s>;
      case 'sup':
        return <sup key={key}>{renderInlineNodes(node.children, key)}</sup>;
      case 'sub':
        return <sub key={key}>{renderInlineNodes(node.children, key)}</sub>;
      case 'code':
        return <code key={key}>{renderInlineNodes(node.children, key)}</code>;
      case 'span':
        return (
          <span key={key} style={toReactInlineStyle(node.style)}>
            {renderInlineNodes(node.children, key)}
          </span>
        );
      case 'img':
        return (
          <img
            key={key}
            src={node.src}
            alt={node.alt}
            loading="lazy"
            className="inline-block max-w-full h-auto my-2 border border-[#e5e7eb]"
          />
        );
      case 'footnoteRef':
        return (
          <sup
            key={key}
            id={`fnref-${node.id}`}
            data-footnote-id={node.id}
            data-note-type={node.noteType}
          >
            <a
              href={`#note-${node.id}`}
              className="no-underline"
              aria-label={`${node.noteType === 'endnote' ? 'Endnote' : 'Footnote'} ${node.label}`}
            >
              {node.label}
            </a>
          </sup>
        );
      case 'a':
        return (
          <a
            key={key}
            href={node.href}
            target="_blank"
            rel="noopener noreferrer"
            data-align={undefined}
          >
            {renderInlineNodes(node.children, key)}
          </a>
        );
      default:
        return null;
    }
  });
}

function renderListItems(items: RichListItemNode[], keyPrefix: string): React.ReactNode {
  return items.map((item, idx) => {
    const key = `${keyPrefix}-li-${idx}`;
    return (
      <li key={key} className={alignmentClass(item.align)} data-align={item.align}>
        {renderInlineNodes(item.children, key)}
        {item.nestedLists.length > 0 && renderBlocks(item.nestedLists, `${key}-nested`)}
      </li>
    );
  });
}

function renderBlocks(blocks: RichBlockNode[], keyPrefix: string): React.ReactNode {
  return blocks.map((block, idx) => {
    const key = `${keyPrefix}-b-${idx}`;
    switch (block.type) {
      case 'h1':
        return (
          <h2
            key={key}
            className={`${block.role === 'title' ? 'ms-title' : 'ms-h1'} ${alignmentClass(block.align)}`.trim()}
            data-align={block.align}
            data-role={block.role}
            data-line-spacing={block.lineSpacing}
            data-indent={block.indent}
          >
            {renderInlineNodes(block.children, key)}
          </h2>
        );
      case 'h2':
        return (
          <h3
            key={key}
            className={`ms-h2 ${alignmentClass(block.align)}`.trim()}
            data-align={block.align}
            data-role={block.role}
            data-line-spacing={block.lineSpacing}
            data-indent={block.indent}
          >
            {renderInlineNodes(block.children, key)}
          </h3>
        );
      case 'h3':
        return (
          <h4
            key={key}
            className={`ms-h3 ${alignmentClass(block.align)}`.trim()}
            data-align={block.align}
            data-role={block.role}
            data-line-spacing={block.lineSpacing}
            data-indent={block.indent}
          >
            {renderInlineNodes(block.children, key)}
          </h4>
        );
      case 'blockquote':
        return (
          <blockquote
            key={key}
            className={alignmentClass(block.align)}
            data-align={block.align}
            data-line-spacing={block.lineSpacing}
            data-indent={block.indent}
          >
            {renderInlineNodes(block.children, key)}
          </blockquote>
        );
      case 'figure':
        return (
          <figure key={key} data-align={block.align}>
            <img src={block.src} alt={block.alt} loading="lazy" />
            {block.caption.length > 0 && (
              <figcaption>{renderInlineNodes(block.caption, `${key}-cap`)}</figcaption>
            )}
          </figure>
        );
      case 'pre':
        return <pre key={key}>{block.text}</pre>;
      case 'pageBreak':
        return (
          <div key={key} className="academic-manuscript-page-break" aria-label="Page break">
            <span>Page Break</span>
          </div>
        );
      case 'hr':
        return <hr key={key} />;
      case 'ul':
        return <ul key={key}>{renderListItems(block.items, key)}</ul>;
      case 'ol':
        return <ol key={key}>{renderListItems(block.items, key)}</ol>;
      case 'table':
        return (
          <div key={key} className="academic-manuscript-table-wrap">
            <table>
              {block.head.length > 0 && (
                <thead>
                  {block.head.map((row, rIdx) => (
                    <tr key={`${key}-hr-${rIdx}`}>
                      {row.cells.map((cell, cIdx) => {
                        const Tag = cell.tag;
                        return (
                          <Tag
                            key={`${key}-hc-${rIdx}-${cIdx}`}
                            colSpan={cell.colspan}
                            rowSpan={cell.rowspan}
                            className={alignmentClass(cell.align)}
                            data-align={cell.align}
                          >
                            {renderInlineNodes(cell.children, `${key}-hc-${rIdx}-${cIdx}`)}
                          </Tag>
                        );
                      })}
                    </tr>
                  ))}
                </thead>
              )}
              {block.body.length > 0 && (
                <tbody>
                  {block.body.map((row, rIdx) => (
                    <tr key={`${key}-br-${rIdx}`}>
                      {row.cells.map((cell, cIdx) => {
                        const Tag = cell.tag;
                        return (
                          <Tag
                            key={`${key}-bc-${rIdx}-${cIdx}`}
                            colSpan={cell.colspan}
                            rowSpan={cell.rowspan}
                            className={alignmentClass(cell.align)}
                            data-align={cell.align}
                          >
                            {renderInlineNodes(cell.children, `${key}-bc-${rIdx}-${cIdx}`)}
                          </Tag>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              )}
            </table>
          </div>
        );
      case 'p':
      default:
        return (
          <p
            key={key}
            className={alignmentClass(block.align)}
            data-align={block.align}
            data-role={block.role}
            data-line-spacing={block.lineSpacing}
            data-indent={block.indent}
          >
            {renderInlineNodes(block.children, key)}
          </p>
        );
    }
  });
}

/**
 * Pure React inline renderer for footnote & endnote content. Preserves clickable
 * external hyperlinks, auto-linked URLs/DOIs, bold, italic, underline, sup, sub,
 * and code with zero dangerouslySetInnerHTML.
 */
export function InlineNoteContent({
  note,
  onLinkClick,
}: {
  note: Pick<ManuscriptNote, 'text' | 'html'>;
  onLinkClick?: (e: React.MouseEvent<HTMLAnchorElement>) => void;
}) {
  const nodes = parseNoteInlineNodes(note);
  if (!onLinkClick) {
    return <>{renderInlineNodes(nodes, 'note')}</>;
  }
  return (
    <span
      onClick={(e) => {
        const target = e.target as HTMLElement | null;
        if (target?.closest('a')) {
          onLinkClick(e as unknown as React.MouseEvent<HTMLAnchorElement>);
        }
      }}
    >
      {renderInlineNodes(nodes, 'note')}
    </span>
  );
}

interface FormattedManuscriptRendererProps {
  content: string;
  emptyPlaceholder?: string;
  className?: string;
  /** Used by PrintLayoutPreview when footnotes are placed directly at bottom of each A4 page. */
  hideNotesSection?: boolean;
}

/**
 * Safely renders rich academic manuscripts (HTML, Markdown, or plain text)
 * as pure React elements — zero dangerouslySetInnerHTML.
 * Preserves headings, paragraphs, bold, italic, underline, colors, highlights,
 * fonts, sizes, line spacing, indentation, lists, tables, images, page breaks,
 * footnotes, endnotes, and clickable external links.
 */
export function FormattedManuscriptRenderer({
  content,
  emptyPlaceholder = 'No manuscript text has been written yet.',
  className = '',
  hideNotesSection = false,
}: FormattedManuscriptRendererProps) {
  const trimmed = (content || '').trim();
  if (!trimmed) {
    return (
      <p className="text-sm italic text-[#5B6676] py-6 text-center">{emptyPlaceholder}</p>
    );
  }

  const docState = extractDocumentState(trimmed);
  const blocks = parseManuscriptNodes(docState.bodyHtml);

  return (
    <div className={`academic-manuscript w-full max-w-[816px] mx-auto ${className}`}>
      {renderBlocks(blocks, 'ms')}

      {!hideNotesSection && docState.footnotes.length > 0 && (
        <section className="mt-8 pt-4 border-t border-[#d1d5db]" aria-label="Footnotes">
          <h2 className="ms-h1">Footnotes</h2>
          {docState.footnotes.map((fn) => (
            <p key={fn.id} id={`note-${fn.id}`} data-role="footnotes">
              <sup className="font-bold text-[#1e3a8a] mr-1">
                <a href={`#fnref-${fn.id}`} className="no-underline">
                  {fn.number}
                </a>
              </sup>
              <InlineNoteContent note={fn} />
            </p>
          ))}
        </section>
      )}

      {!hideNotesSection && docState.endnotes.length > 0 && (
        <section className="mt-6 pt-4 border-t border-[#d1d5db]" aria-label="Endnotes">
          <h2 className="ms-h1">Endnotes</h2>
          {docState.endnotes.map((en) => (
            <p key={en.id} id={`note-${en.id}`} data-role="footnotes">
              <sup className="font-bold italic text-[#4b5563] mr-1">
                <a href={`#fnref-${en.id}`} className="no-underline">
                  {toRomanLower(en.number)}
                </a>
              </sup>
              <InlineNoteContent note={en} />
            </p>
          ))}
        </section>
      )}
    </div>
  );
}
