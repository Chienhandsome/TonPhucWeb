import type {Metadata} from 'next';
import Link from 'next/link';
import {getTranslations} from 'next-intl/server';
import {LeftIcon as ArrowLeft, RightIcon as ArrowRight} from '@/components/FlatIcons';
import {getArticles} from '@/lib/catalog';
import PostCard from '@/components/PostCard';
import RevealOnScroll from '@/components/RevealOnScroll';
import {pageMetadata} from '@/lib/seo';
import {cmsMetadata} from '@/lib/cms/metadata';
export const dynamic = 'force-dynamic';
const PER_PAGE = 12;
type Props = {searchParams: Promise<{page?: string}>};
async function load(props: Props) {
  const [{page}, articles] = await Promise.all([props.searchParams, getArticles()]);
  const total = Math.max(1, Math.ceil(articles.length / PER_PAGE));
  const current = Math.min(total, Math.max(1, Number.parseInt(page || '1', 10) || 1));
  return {articles, total, current};
}
export async function generateMetadata(props: Props): Promise<Metadata> {
  const {current} = await load(props);
  const custom = current === 1 ? await cmsMetadata('seo', 'tin-tuc', '/tin-tuc') : null;
  const suffix = current > 1 ? ` — Trang ${current}` : '';
  return custom || pageMetadata({title: `Tin tức & kiến thức${suffix}`, description: `Tin tức và kiến thức về gas lạnh, vật tư điện lạnh tại Tôn Phúc. Đọc thông tin về các loại gas và ứng dụng trong ngành lạnh.${current > 1 ? ` Trang ${current}.` : ''}`, path: current > 1 ? `/tin-tuc?page=${current}` : '/tin-tuc'});
}
export default async function NewsPage(props: Props) {
  const [t, c, {articles, total, current}] = await Promise.all([getTranslations('News'), getTranslations('Catalog'), load(props)]);
  const href = (page: number) => page > 1 ? `/tin-tuc?page=${page}` : '/tin-tuc';
  return <><h1 className="sr-only">{t('title')}</h1><section className="section container"><div className="news-grid" data-reveal-group>{articles.slice((current - 1) * PER_PAGE, current * PER_PAGE).map(article => <PostCard key={article.slug} article={article}/>)}</div>{!articles.length && <p className="empty-state">{t('empty')}</p>}
    {total > 1 && <nav className="pagination" aria-label={c('page', {page: current, total})}>{current > 1 && <Link href={href(current - 1)}><ArrowLeft size={16}/>{c('previous')}</Link>}<span>{c('page', {page: current, total})}</span>{current < total && <Link href={href(current + 1)}>{c('next')}<ArrowRight size={16}/></Link>}</nav>}
  </section><RevealOnScroll key={current}/></>;
}
