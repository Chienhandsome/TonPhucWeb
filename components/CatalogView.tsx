import Link from 'next/link';
import {LeftIcon as ArrowLeft, RightIcon as ArrowRight, SearchIcon as Search, PhoneIcon as Phone, FilledFilterIcon as SlidersHorizontal} from '@/components/FlatIcons';
import {getTranslations} from 'next-intl/server';
import {getCatalog, getArticles} from '@/lib/catalog';
import {publicRecord} from '@/lib/cms/public';
import {getSiteInfo} from '@/lib/cms/site';
import GasIntro, {introOf} from '@/components/GasIntro';
import {matchesSearch} from '@/lib/search';
import {gasFacets, gasLabel, gasTypeOf, matchesGasFilter} from '@/lib/gas';
import CatalogGroup from '@/components/CatalogGroup';
import ProductCard from '@/components/ProductCard';
import ContentBlocks from '@/components/ContentBlocks';
import PageIntro from '@/components/PageIntro';
import JsonLd from '@/components/JsonLd';
import {breadcrumbData} from '@/lib/structured-data';

export type CatalogSearch = {q?: string; page?: string; gas?: string; brand?: string; kg?: string};

function GasFilters({t, facets, filter, query, action, active}: {t: (key: string, values?: Record<string, string>) => string; facets: ReturnType<typeof gasFacets>; filter: {gas: string; brand: string; kg: string}; query: string; action: string; active: boolean}) {
  const select = (name: 'gas' | 'brand' | 'kg', label: string, options: [string, string][]) => <label className="gas-filter-field"><span>{label}</span><select name={name} defaultValue={filter[name]}><option value="">{t('filterAll')}</option>{options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}</select></label>;
  return <form className="gas-filters" method="get" action={`${action}#ket-qua`} aria-label={t('filterTitle')}>
    {query && <input type="hidden" name="q" value={query}/>}
    {select('gas', t('filterGas'), facets.gas.map(([key, n]) => [key, `${gasLabel(key)} (${n})`]))}
    {select('brand', t('filterBrand'), facets.brand.map(([name, n]) => [name, `${name} (${n})`]))}
    {select('kg', t('filterKg'), facets.kg.map(([kg, n]) => [kg, `${t('kgOption', {kg})} (${n})`]))}
    <button className="button button-dark" type="submit">{t('filterApply')}</button>
    {active && <Link className="text-link" href={`${action}${query ? `?q=${encodeURIComponent(query)}` : ''}#ket-qua`}>{t('filterReset')}</Link>}
  </form>;
}

export default async function CatalogView({categorySlug, searchParams = {}, showIntro = false}: {categorySlug?: string; searchParams?: CatalogSearch; showIntro?: boolean}) {
  const t = await getTranslations('Catalog');
  const g = await getTranslations('Gas');
  const {products,categories,findCategory,productsInCategory}=await getCatalog();
  const category = categorySlug ? findCategory(categorySlug) : null;
  const query = (typeof searchParams.q === 'string' ? searchParams.q : '').trim();
  const one = (value: unknown) => typeof value === 'string' ? value.trim().slice(0, 60) : '';
  const filter = {gas: one(searchParams.gas), brand: one(searchParams.brand), kg: one(searchParams.kg)};
  const baseProducts = productsInCategory(categorySlug);
  const isGas = categorySlug === 'gas-lanh' || category?.parent?.slug === 'gas-lanh';
  const facets = isGas ? gasFacets(baseProducts) : null;
  const filtered = Boolean(filter.gas || filter.brand || filter.kg);
  const searchable = (product: typeof baseProducts[number]) => [product.title, product.brand, product.origin, gasLabel(gasTypeOf(product.title)), findCategory(product.category)?.title];
  const found = baseProducts.filter(product => matchesSearch(searchable(product), query) && matchesGasFilter(product, filter));
  // Số bên cạnh tên là số sản phẩm của đúng trang mà liên kết mở ra.
  const navLink = (to: string, title: string, count: number, selected: boolean) => <Link key={to} href={to} className={selected ? 'selected' : ''}><span>{title}</span><span className="catalog-count">{count}<span className="sr-only"> {t('productUnit')}</span></span></Link>;
  const showGasIntro = categorySlug === 'gas-lanh';
  const [site, articles, categoryRow] = await Promise.all([getSiteInfo(), showGasIntro ? getArticles() : [], categorySlug ? publicRecord('product_category', categorySlug) : null]);
  // Bài giới thiệu nhóm hàng: chỉ ở trang đầu, khi không tìm/lọc, và khi có nội dung thật (bỏ chữ giữ chỗ ngắn).
  const about = !query && !filtered && !(Number(searchParams.page) > 1) && introOf(categoryRow?.data.blocks) ? categoryRow : null;
  const total = Math.max(1, Math.ceil(found.length / 12));
  const page = Math.min(total, Math.max(1, Number.parseInt(searchParams.page || '1', 10) || 1));
  const href = (number: number) => `${categorySlug ? '/' + categorySlug : '/san-pham'}?${new URLSearchParams({...query ? {q:query} : {}, ...filter.gas ? {gas:filter.gas} : {}, ...filter.brand ? {brand:filter.brand} : {}, ...filter.kg ? {kg:filter.kg} : {}, page:String(number)})}`;
  return <><JsonLd data={breadcrumbData([{name:'Trang chủ',path:'/'},{name:t('title'),path:'/san-pham'},...(category?.parent?[{name:category.parent.title,path:`/${category.parent.slug}`}]:[]),...(category?[{name:category.title,path:`/${category.slug}`}]:[])])}/>{showIntro ? <PageIntro eyebrow={t('eyebrow')} title={category?.title || t('title')} description={t('description')}/> : <h1 className="sr-only">{category?.title || t('title')}</h1>}
    {showGasIntro && <GasIntro intro={introOf(categoryRow?.data.blocks)} products={baseProducts} articles={articles} contact={site.contact}/>}
    <section className="container catalog-layout section" id="danh-sach"><aside className="catalog-sidebar"><h2><SlidersHorizontal size={17}/>{t('title')}</h2>{navLink('/san-pham', t('all'), products.length, !categorySlug)}{categories.map(item => {
        const selected = categorySlug === item.slug || category?.parent?.slug === item.slug;
        const link = navLink(`/${item.slug}`, item.title, productsInCategory(item.slug).length, selected);
        if (!item.children?.length) return <div key={item.slug}>{link}</div>;
        return <CatalogGroup key={`${item.slug}-${selected}`} link={link} label={t('toggleGroup', {name: item.title})} open={selected}>{item.children.map(child => navLink(`/${child.slug}`, child.title, productsInCategory(child.slug).length, child.slug === categorySlug))}</CatalogGroup>;
      })}</aside>
      <div className="catalog-results">{facets && <GasFilters t={g} facets={facets} filter={filter} query={query} action={categorySlug ? '/' + categorySlug : '/san-pham'} active={filtered}/>}<div id="ket-qua">{filtered && <h2 className="result-heading">{[filter.gas && `Gas ${gasLabel(filter.gas)}`, filter.brand, filter.kg && g('kgOption', {kg: filter.kg})].filter(Boolean).join(' · ')}: {t('count', {count: found.length})}</h2>}</div>{!filtered && category?.children?.length > 0 && <div className="category-children">{category.children.map(child=><Link key={child.slug} href={`/${child.slug}`}>{child.title}</Link>)}</div>}<div className="catalog-toolbar"><span>{t('count',{count:found.length})}</span><form role="search"><Search size={17}/><input type="search" name="q" defaultValue={query} placeholder={t('title')} aria-label={t('title')}/><button type="submit" aria-label={t('search')}><ArrowRight size={18}/></button></form></div>{query && <p className="search-summary">{t('searchResults',{query})}</p>}
        {found.length > 0 ? <div className="product-grid catalog-product-grid">{found.slice((page-1)*12, page*12).map(product => <ProductCard key={product.slug} product={product}/>)}</div> : <div className="empty-state"><Search size={38}/><h2>{t('empty')}</h2><p>{t('emptyHelp')}</p><div className="empty-actions"><a className="button button-dark" href={`tel:${site.contact.phone}`}><Phone size={18} aria-hidden="true"/>{t('call', {phone: site.contact.phoneDisplay})}</a>{site.contact.zalo && <a className="button button-outline" href={site.contact.zalo} target="_blank" rel="noreferrer">{t('zalo')}</a>}</div><Link href="/san-pham" className="text-link">{t('clear')}<ArrowRight size={18}/></Link></div>}
        {total > 1 && <nav className="pagination" aria-label={t('page',{page,total})}>{page > 1 && <Link href={href(page-1)}><ArrowLeft size={16}/>{t('previous')}</Link>}<span>{t('page',{page,total})}</span>{page < total && <Link href={href(page+1)}>{t('next')}<ArrowRight size={16}/></Link>}</nav>}
        {about && <details className="category-about"><summary>{t('aboutCategory', {name: about.title})}</summary>{about.data.image && <img src={about.data.image} alt={about.title} loading="lazy"/>}<ContentBlocks blocks={about.data.blocks}/></details>}
      </div>
    </section></>;
}
