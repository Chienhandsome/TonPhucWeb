import Link from 'next/link';
import {UpRightIcon as ArrowUpRight, PackageIcon as Package, PhoneIcon as Phone} from '@/components/FlatIcons';
import {getTranslations} from 'next-intl/server';
import type {Product} from '@/lib/catalog';
import {getSiteInfo} from '@/lib/cms/site';
import {gasTypeOf, gasLabel, kgOf, kgLabel} from '@/lib/gas';

export default async function ProductCard({product}: {product: Product}) {
  const [t, {contact}] = await Promise.all([getTranslations('Catalog'), getSiteInfo()]);
  const gas = product.category === 'gas-lanh' ? gasTypeOf(product.title) : '';
  const kg = gas ? kgOf(product) : '';
  const facts = [
    gas && ['Loại ga', gasLabel(gas)],
    kg && ['Quy cách', `Bình ${kgLabel(kg)}`],
    product.origin && ['Xuất xứ', product.origin],
  ].filter(Boolean) as string[][];
  return <article className="product-card">
    <Link href={`/${product.slug}`} className="product-image" tabIndex={-1} aria-hidden="true">
      {product.image ? <img src={product.image} alt="" loading="lazy" width={600} height={461} /> : <Package size={56} />}
      <span className="product-image-arrow"><ArrowUpRight size={20} /></span>
    </Link>
    <div className="product-card-content"><span className="product-type">{product.brand || 'TÔN PHÚC'}</span><h3><Link href={`/${product.slug}`}>{product.title}</Link></h3>
      {facts.length > 0 && <dl className="product-facts">{facts.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>}
      <Link className="product-card-bottom" href={`/${product.slug}`}><span>{product.price!==null&&product.price!==undefined?`${Number(product.price).toLocaleString('vi-VN')} ₫`:t('consult')}</span><ArrowUpRight size={17} /></Link>
      <div className="product-card-actions">
        <a className="product-action product-action-call" href={`tel:${contact.phone}`} aria-label={`Gọi ${contact.phoneDisplay} hỏi ${product.title}`}><Phone size={16} aria-hidden="true"/>Gọi</a>
        {contact.zalo && <a className="product-action product-action-zalo" href={contact.zalo} target="_blank" rel="noreferrer" aria-label={`Nhắn Zalo hỏi ${product.title}`}>Zalo</a>}
      </div>
    </div>
  </article>;
}
