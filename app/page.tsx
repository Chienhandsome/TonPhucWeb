import Link from 'next/link';
import {UpRightIcon as ArrowUpRight, NextIcon as ChevronRight, BiomassIcon as Snowflake, EngineeringIcon as Wind, SupportIcon as Wrench, ServicesIcon as Layers3, ElectronicsIcon as Component, FactoryIcon as Droplets, PackageIcon as Box} from '@/components/FlatIcons';
import {getTranslations} from 'next-intl/server';
import {aboutBlocks, getCatalog, getArticles} from '@/lib/catalog';
import ProductCard from '@/components/ProductCard';
import ContactBand from '@/components/ContactBand';
import HomeBanner from '@/components/HomeBanner';
import banners from '@/data/home-banners.json';
import {publicRecords,sliderConfigured} from '@/lib/cms/public';
import {safeUrl} from '@/lib/cms/validation';
import RevealOnScroll from '@/components/RevealOnScroll';
import {motionEnabled} from '@/lib/motion';
import {cmsMetadata} from '@/lib/cms/metadata';
import {homeHeadings} from '@/lib/cms/config';
import {SITE_HOSTS} from '@/lib/links';
export async function generateMetadata(){return await cmsMetadata('seo','trang-chu','/')||{};}

export const dynamic = 'force-dynamic';
// Slider nhập từ web cũ lưu URL đầy đủ tonphuc.com; đổi thành đường dẫn nội bộ để nút không rời khỏi web mới.
function internalHref(value:unknown){const raw=String(value||'').trim();if(!raw)return '/san-pham';try{const url=new URL(raw);if(SITE_HOSTS.includes(url.hostname))return `${url.pathname||'/'}${url.search}${url.hash}`;}catch{}return raw;}
const bannerSlides = banners.map(({sourceUrl, sourcePage, ...slide}) => slide);

export default async function HomePage() {
  const [t,articles] = await Promise.all([getTranslations('Home'),getArticles()]);
  const {products,categories}=await getCatalog();
  const cms=await publicRecords();
  const {h1,h2,h3}=homeHeadings(cms.find(r=>r.kind==='seo'&&r.slug==='trang-chu')?.data);
  const config=cms.find(r=>r.kind==='slider_settings')?.data;
  const dbSlides=cms.filter(r=>r.kind==='slider').sort((a,b)=>(a.data.sort_order||0)-(b.data.sort_order||0)).map(r=>({id:r.id,image:r.data.image,width:1366,height:576,title:r.title,description:r.data.description||'',href:internalHref(r.data.href),buttonLabel:r.data.button_label||''}));
  const configured=await sliderConfigured();
  const slot=(name:string)=>cms.find(r=>r.kind==='system_image'&&r.slug===name)?.data;
  const mobileBanner=safeUrl(slot('mobile-banner')?.image),bannerBackground=safeUrl(slot('banner-background')?.image);
  const icons=[Snowflake,Component,Layers3,Wrench,Wind,Box,Droplets,Box];
  const featured=products.filter(product=>product.category==='gas-lanh'&&(product.featured||product.source!=='cms')).slice(0,6);
  return <>
    {!h1&&<h1 className="sr-only">{`${t('title')} ${t('titleAccent')}`}</h1>}
    {mobileBanner&&<img className="home-mobile-banner" src={mobileBanner} alt={slot('mobile-banner')?.image_alt||''} width={750} height={138}/>}
    <HomeBanner background={bannerBackground} slides={configured?dbSlides:bannerSlides} delay={Math.max(2,Number(config?.delay)||6)*1000} autoplayEnabled={config?.autoplay!==false} animated={motionEnabled(config)}/>
    {(h1||h2||h3)&&<div className="container home-headings">{h1&&<h1>{h1}</h1>}{h2&&<h2>{h2}</h2>}{h3&&<h3>{h3}</h3>}</div>}
    <section className="section container"><div className="section-heading" data-reveal><div><p className="eyebrow">{t('catalogEyebrow')}</p><h2>{t('catalogTitle')}</h2></div><Link href="/san-pham" className="text-link">{t('allProducts')}<ArrowUpRight size={17}/></Link></div>
      <div className="category-grid" data-reveal-group>{categories.map((category,index)=>{const Icon=icons[index%icons.length];return <Link href={`/${category.slug}`} key={category.slug} className="category-tile"><span className="category-icon"><Icon size={29}/></span><span>{category.title}</span><ChevronRight size={16}/></Link>;})}</div>
    </section>
    <section className="section section-soft"><div className="container"><div className="section-heading" data-reveal><div><p className="eyebrow">{t('featuredEyebrow')}</p><h2>{t('featuredTitle')}</h2></div><Link href="/gas-lanh" className="text-link">{t('viewAll')}<ArrowUpRight size={17}/></Link></div><div className="product-grid" data-reveal-group>{featured.map(product=><ProductCard key={product.slug} product={product}/>)}</div></div></section>
    <div data-reveal><ContactBand/></div>
    <section className="container home-secondary" data-reveal-group>
      <div><h2>{t('aboutTitle')}</h2><p>{aboutBlocks.find(block=>block.type==='paragraph')?.text}</p><Link href="/gioi-thieu" className="text-link">{t('aboutLink')}<ArrowUpRight size={18}/></Link></div>
      <div><h2>{t('newsTitle')}</h2><ul className="home-news-list">{articles.slice(0,3).map(article=><li key={article.slug}><Link href={article.href||`/${article.slug}`}><span>{article.title}</span><ArrowUpRight size={18}/></Link></li>)}</ul><Link href="/tin-tuc" className="text-link">{t('newsLink')}<ArrowUpRight size={18}/></Link></div>
    </section>
    <RevealOnScroll/>
  </>;
}
