import {notFound, redirect} from 'next/navigation';
import type {Metadata} from 'next';
import {getTranslations} from 'next-intl/server';
import {getCatalog, getArticles, toProduct} from '@/lib/catalog';
import {getSiteInfo} from '@/lib/cms/site';
import {relatedProducts} from '@/lib/gas';
import {publicRecord, publicRecords} from '@/lib/cms/public';
import {hasDescription} from '@/lib/cms/config';
import {preferredSchema} from '@/lib/cms/validation';
import {cmsMetadata} from '@/lib/cms/metadata';
import CatalogView, {type CatalogSearch} from '@/components/CatalogView';
import ProductDetail from '@/components/ProductDetail';
import ArticleView from '@/components/ArticleView';
import JsonLd from '@/components/JsonLd';
import {catalogMetadata, pageMetadata} from '@/lib/seo';
import {blockText, breadcrumbData, productData} from '@/lib/structured-data';

type Props = {params: Promise<{slug: string}>; searchParams: Promise<CatalogSearch>};

/** Sản phẩm chưa có mô tả coi như chưa đăng: không có trang chi tiết. */
async function findProduct(slug: string) {
  const {products} = await getCatalog();
  const row = await publicRecord('product', slug);
  const cms = row && hasDescription(row.data) ? row : undefined;
  return {row, cms, product: products.find(item => item.slug === slug) || (cms ? toProduct(cms, '') : undefined)};
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const [{slug}, search] = await Promise.all([props.params, props.searchParams]);
  const [{findCategory, productsInCategory}, {contact}, {cms, product}] = await Promise.all([getCatalog(), getSiteInfo(), findProduct(slug)]);
  if (cms) return await cmsMetadata('product', slug, `/${slug}`) || {};
  const category = findCategory(slug);
  if (category) {
    const row = await publicRecord('product_category', slug);
    const base = catalogMetadata({title: row?.data.seo_title || category.title, path: `/${slug}`, count: productsInCategory(slug).length, query: search.q, page: search.page, phone: contact.phoneDisplay});
    const description = row?.data.seo_description;
    return {...base, ...(description && !search.q ? {description} : {}), ...(row?.data.seo_keywords ? {keywords: row.data.seo_keywords} : {})};
  }
  if (product) return pageMetadata({title: product.title, description: product.excerpt || blockText(product.blocks) || `${product.title} tại Tôn Phúc. Xem hình ảnh sản phẩm và liên hệ tư vấn qua hotline ${contact.phoneDisplay}.`, path: `/${slug}`, image: product.image});
  const article = (await getArticles()).find(item => item.slug === slug);
  if (article) return pageMetadata({title: article.title, description: article.excerpt || blockText(article.blocks) || article.title, path: article.href || `/${slug}`, image: article.image, type: 'article'});
  return pageMetadata({title: 'Không tìm thấy trang', description: 'Trang bạn tìm kiếm không tồn tại.', path: `/${slug}`, noindex: true});
}

export default async function SourcePage(props: Props) {
  const [{slug}, search] = await Promise.all([props.params, props.searchParams]);
  const {products, findCategory, productsInCategory} = await getCatalog();
  if (findCategory(slug)) return <CatalogView categorySlug={slug} searchParams={search}/>;
  const {row, cms, product} = await findProduct(slug);
  if (!product) {
    if (row) {
      // Tạm ẩn vì chưa có mô tả: chuyển tạm (307) về nhóm hàng để khách từ Google không gặp trang lỗi.
      const category = (await publicRecords()).find(r => r.id === row.data.category_id);
      redirect(category && productsInCategory(category.slug).length ? `/${category.slug}` : '/san-pham');
    }
    const article = (await getArticles()).find(item => item.slug === slug);
    if (article) return <ArticleView article={article}/>;
    notFound();
  }
  const n = await getTranslations('Nav');
  const parent = findCategory(product.category) || undefined;
  const generated = productData(product, parent?.title);
  return <>
    <JsonLd data={cms ? preferredSchema(cms.data.schema_json, [generated]) : generated}/>
    <JsonLd data={breadcrumbData([{name: n('home'), path: '/'}, {name: n('products'), path: '/san-pham'}, ...(parent ? [{name: parent.title, path: `/${parent.slug}`}] : []), {name: product.title, path: `/${slug}`}])}/>
    <ProductDetail product={product} parent={parent} related={parent ? relatedProducts(products, product) : []} data={cms?.data} imageAlt={cms?.data.image_alt}/>
  </>;
}
