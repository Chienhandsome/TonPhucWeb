import type {Metadata} from 'next';
import CatalogView, {type CatalogSearch} from '@/components/CatalogView';
import {catalogMetadata} from '@/lib/seo';
import {getCatalog} from '@/lib/catalog';
import {cmsMetadata} from '@/lib/cms/metadata';
import {getSiteInfo} from '@/lib/cms/site';
type Props = {searchParams: Promise<CatalogSearch>};
export async function generateMetadata(props: Props): Promise<Metadata> {
  const search = await props.searchParams;
  const [{products}, {contact}] = await Promise.all([getCatalog(), getSiteInfo()]);
  // Tiêu đề/mô tả nhập trong admin áp dụng cho trang đầu; trang sau và tìm kiếm giữ metadata riêng.
  const custom = !search.q && !(Number(search.page) > 1) ? await cmsMetadata('seo', 'san-pham', '/san-pham') : null;
  return custom || catalogMetadata({title: 'Sản phẩm', path: '/san-pham', count: products.length, query: search.q, page: search.page, phone: contact.phoneDisplay});
}
export default async function ProductsPage(props: Props) {
  return <CatalogView searchParams={await props.searchParams} showIntro={false}/>;
}
