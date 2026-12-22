import Link from 'next/link';
import {PhoneIcon as Phone} from '@/components/FlatIcons';
import {getTranslations} from 'next-intl/server';
import type {Article, ContentBlock, Product} from '@/lib/catalog';
import {GAS_TYPES, GUIDE_ARTICLES, gasTypeOf, usageForType} from '@/lib/gas';

/** Đoạn mở đầu thật của danh mục (đoạn văn đầu tiên), cắt ở cuối câu nếu quá dài. */
export function introOf(blocks: ContentBlock[] = []) {
  const first = blocks.find(b => b.type === 'paragraph' && (b.text || '').trim().length > 40)?.text?.trim() || '';
  if (first.length <= 300) return first;
  const cut = first.slice(0, 300);
  const end = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('! '), cut.lastIndexOf('? '));
  return end > 120 ? cut.slice(0, end + 1) : cut.replace(/\s+\S*$/, '') + '…';
}

export default async function GasIntro({intro, products, articles, contact}: {intro: string; products: Product[]; articles: Article[]; contact: {phone: string; phoneDisplay: string; zalo?: string}}) {
  const t = await getTranslations('Gas');
  // Chỉ liên kết bài đã có nội dung (bài rỗng không giúp khách chọn ga).
  const bySlug = new Map(articles.filter(a => a.blocks?.length > 0).map(a => [a.slug, a]));
  const guides = GUIDE_ARTICLES.map(slug => bySlug.get(slug)).filter(Boolean) as Article[];
  const types = GAS_TYPES.map(type => {
    const items = products.filter(p => gasTypeOf(p.title) === type.key);
    return {...type, count: items.length, usage: usageForType(items), article: type.article ? bySlug.get(type.article) : undefined};
  }).filter(type => type.popular || type.count > 0);
  return <section className="container gas-intro" aria-labelledby="gas-types-title">
    {intro && <p className="gas-intro-text">{intro}</p>}
    <h2 id="gas-types-title">{t('typesTitle')}</h2>
    <p className="gas-intro-hint">{t('typesHint')}</p>
    <ul className="gas-type-grid">{types.map(type => <li className="gas-type-card" key={type.key}>
      <h3>{type.count > 0 ? <Link href={`/gas-lanh?gas=${type.key}#ket-qua`}>Gas {type.label}</Link> : <>Gas {type.label}</>}</h3>
      <span className="gas-type-count">{type.count > 0 ? t('productCount', {count: type.count}) : t('noProducts')}</span>
      {type.usage ? <p className="gas-type-usage">{type.usage}<small>{t('usageSource')}</small></p> : <p className="gas-type-usage gas-type-usage-empty">{t('usageMissing')}</p>}
      <div className="gas-type-actions">
        {type.count > 0 && <Link className="button button-dark" href={`/gas-lanh?gas=${type.key}#ket-qua`}>{t('viewProducts')}</Link>}
        {type.article && <Link className="text-link" href={type.article.href || `/${type.article.slug}`}>{t('readArticle')}</Link>}
        {type.count === 0 && <a className="button button-outline" href={`tel:${contact.phone}`}><Phone size={16} aria-hidden="true"/>{t('askShop')} {contact.phoneDisplay}</a>}
      </div>
    </li>)}</ul>
    {guides.length > 0 && <div className="gas-guide"><h2>{t('guideTitle')}</h2><p className="gas-intro-hint">{t('guideHint')}</p>
      <ul>{guides.map(a => <li key={a.slug}><Link href={a.href || `/${a.slug}`}>{a.title}</Link></li>)}</ul></div>}
    <p className="gas-help">{t('helpLine')}</p>
  </section>;
}
