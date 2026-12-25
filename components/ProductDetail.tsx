import Link from 'next/link';
import {UpRightIcon as ArrowUpRight, NextIcon as ChevronRight, PhoneIcon as Phone, SmsIcon as MessageCircle} from '@/components/FlatIcons';
import {getTranslations} from 'next-intl/server';
import type {Category, Product} from '@/lib/catalog';
import {getSiteInfo} from '@/lib/cms/site';
import {gasTypeOf, gasLabel, kgOf, kgLabel} from '@/lib/gas';
import {CmsProductExtras} from '@/components/CmsContent';
import ContentBlocks from '@/components/ContentBlocks';
import ProductCard from '@/components/ProductCard';
import RevealOnScroll from '@/components/RevealOnScroll';
import CallbackForm from '@/components/CallbackForm';

/** Trang chi tiết sản phẩm; admin xem trước dùng chung để thấy đúng như khách. */
export default async function ProductDetail({product, parent, related = [], data, imageAlt}: {product: Product; parent?: Category; related?: Product[]; data?: Record<string, any>; imageAlt?: string}) {
  const [t, n, {contact}] = await Promise.all([getTranslations('Catalog'), getTranslations('Nav'), getSiteInfo()]);
  const gas = product.category === 'gas-lanh' ? gasTypeOf(product.title) : '';
  const kg = gas ? kgOf(product) : '';
  const stock = product.stock === 'available' ? t('inStock') : product.stock === 'unavailable' ? t('outOfStock') : '';
  const facts = [
    product.sku && [t('sku'), product.sku],
    gas && ['Loại ga', gasLabel(gas)],
    product.brand && ['Thương hiệu', product.brand],
    product.packaging ? ['Quy cách', product.packaging] : kg && ['Quy cách', `Bình ${kgLabel(kg)}`],
    product.origin && ['Xuất xứ', product.origin],
    product.usage && ['Ứng dụng', product.usage],
    stock && [t('stock'), stock],
  ].filter(Boolean) as string[][];
  const home = `/${parent?.slug || 'san-pham'}`;
  // Có mô tả ngắn thì hiện ngay cạnh ảnh; mô tả dài hoặc nhiều dòng để ở phần thông tin cho dễ đọc.
  const excerpt = product.excerpt || '';
  const short = excerpt.length <= 260 && !excerpt.includes('\n') ? excerpt : '';
  const extras = ['functions', 'origin_content', 'specs'].some(key => data?.[key]?.length > 0);
  return <div className="container"><div className="breadcrumb detail-breadcrumb"><Link href="/">{n('home')}</Link><ChevronRight size={13}/><Link href="/san-pham">{n('products')}</Link>{parent && <><ChevronRight size={13}/><Link href={home}>{parent.title}</Link></>}</div>
    <section className="product-detail"><div className="detail-image">{product.image ? <img src={product.image} alt={imageAlt || product.title} width={600} height={461}/> : <span>{t('imageMissing')}</span>}</div><div className="detail-copy">{parent && <Link href={home} className="eyebrow">{parent.title}</Link>}<h1>{product.title}</h1>{short && <p className="detail-excerpt">{short}</p>}{facts.length > 0 && <dl className="detail-facts">{facts.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>}<span className="detail-divider"/><p className="detail-label">{t('consult')}</p><a className="detail-phone" href={`tel:${contact.phone}`}>{contact.phoneDisplay}<ArrowUpRight size={25}/></a><div className="detail-actions"><a className="button button-dark" href={`tel:${contact.phone}`}><Phone size={18}/>{n('callNow')}</a>{contact.zalo && <a className="button button-outline" href={contact.zalo} target="_blank" rel="noreferrer"><MessageCircle size={18}/>Zalo</a>}</div><CallbackForm slug={product.slug} phoneText={contact.phoneDisplay}/><p className="detail-address">{contact.address}</p></div></section>
    <section className="detail-information"><h2>{t('information')}</h2>{excerpt && !short && <div className="prose-content"><p>{excerpt}</p></div>}{product.blocks.length > 0 ? <ContentBlocks blocks={product.blocks}/> : !excerpt && !extras ? <p>{t('noDescription')}</p> : null}{data && <CmsProductExtras data={data} title={product.title}/>}</section>
    {related.length > 0 && <section className="section"><div className="section-heading" data-reveal><h2>{t('related')}</h2><Link href={home} className="text-link">{t('all')}<ArrowUpRight size={17}/></Link></div><div className="product-grid related-grid" data-reveal-group>{related.map(item => <ProductCard key={item.slug} product={item}/>)}</div></section>}
    <RevealOnScroll key={product.slug}/>
  </div>;
}
