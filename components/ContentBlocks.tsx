import Link from 'next/link';
import type {ContentBlock} from '@/lib/catalog';
import {getCatalog} from '@/lib/catalog';
import {publicRecords} from '@/lib/cms/public';
import {publicPath} from '@/lib/cms/config';
import {linkSegments, resolveHref} from '@/lib/links';

/** Các địa chỉ đang mở được trên web, để không gắn link tới trang đã mất. */
async function knownPaths() {
  const [rows, {products}] = await Promise.all([publicRecords(), getCatalog()]);
  const shown = new Set(products.map(p => p.slug));
  return new Set([
    '/', '/san-pham', '/tin-tuc', '/gioi-thieu', '/lien-he', '/chinh-sach-bao-mat',
    ...rows.filter(r => ['product_category', 'article', 'tag'].includes(r.kind) || r.kind === 'product' && shown.has(r.slug)).map(publicPath),
    ...rows.filter(r => r.kind === 'redirect').map(r => r.data.from),
  ]);
}

export default async function ContentBlocks({blocks, reveal = false}: {blocks: ContentBlock[]; reveal?: boolean}) {
  const known = blocks.some(block => block.links?.length) ? await knownPaths() : new Set<string>();
  const rich = (block: ContentBlock) => block.links?.length
    ? linkSegments(block.text || '', block.links, href => resolveHref(href, known)).map((part, i) => !part.href ? part.text : part.href.startsWith('/')
      ? <Link key={i} href={part.href}>{part.text}</Link>
      : <a key={i} href={part.href} {...(part.href.startsWith('http') ? {target: '_blank', rel: 'noreferrer'} : {})}>{part.text}</a>)
    : block.text;
  return <div className="prose-content" data-reveal-group={reveal ? '' : undefined}>{blocks.map((block, index) => {
    if (block.type === 'image') return block.src ? <figure key={index}><img src={block.src} alt={block.alt || block.text || ''} loading="lazy" />{block.text && <figcaption>{block.text}</figcaption>}</figure> : null;
    if (block.type === 'heading') return <h2 key={index}>{rich(block)}</h2>;
    if (block.type === 'list') return <p className="content-list-item" key={index}>{rich(block)}</p>;
    if (block.type === 'table') return <div className="table-scroll" key={index}><table><tbody>{block.rows?.map((row, rowIndex) => <tr key={rowIndex}>{row.map((cell, cellIndex) => <td key={cellIndex}>{cell}</td>)}</tr>)}</tbody></table></div>;
    return <p key={index}>{rich(block)}</p>;
  })}</div>;
}
