import {notFound} from 'next/navigation';
import {getTranslations} from 'next-intl/server';
import {publicRecord, publicRecords} from '@/lib/cms/public';
import {cmsMetadata} from '@/lib/cms/metadata';
import {getCatalog} from '@/lib/catalog';
import PageIntro from '@/components/PageIntro';
import ProductCard from '@/components/ProductCard';
type Props = {params: Promise<{slug: string}>};
export async function generateMetadata({params}: Props) {
  const {slug} = await params;
  return await cmsMetadata('tag', slug, `/tag/${slug}`) || {robots: {index: false}};
}
export default async function Tag({params}: Props) {
  const {slug} = await params;
  const tag = await publicRecord('tag', slug);
  if (!tag) notFound();
  const [t, rows, {products}] = await Promise.all([getTranslations('Catalog'), publicRecords(), getCatalog()]);
  const tagged = new Set(rows.filter(r => r.kind === 'product' && (r.data.tag_ids || []).includes(tag.id)).map(r => r.slug));
  const items = products.filter(p => tagged.has(p.slug));
  return <><PageIntro eyebrow={t('eyebrow')} title={tag.title}/><section className="container section">{items.length ? <div className="product-grid">{items.map(p => <ProductCard key={p.slug} product={p}/>)}</div> : <p className="empty-state">{t('empty')}</p>}</section></>;
}
