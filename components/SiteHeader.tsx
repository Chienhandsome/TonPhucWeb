"use client";
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import {UpRightIcon as ArrowUpRight, GlobeIcon as MapPin, MenuIcon as Menu, PhoneIcon as Phone, SearchIcon as Search, CollapseIcon as ChevronUp} from '@/components/FlatIcons';
import siteInfo from '@/data/site-info.json';
import {useSiteInfo} from './SiteInfoProvider';
import {safeUrl} from '@/lib/cms/validation';
import location from '@/data/location.json';

export default function SiteHeader() {
  const {brand,contact}=useSiteInfo();
  const t = useTranslations('Nav');
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  // Điện thoại: cuộn xuống thì thu ô hotline cho đầu trang thấp lại (đã có thanh Gọi/Zalo ở đáy). Hai ngưỡng khác nhau để không nhấp nháy.
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(was => (was ? window.scrollY > 20 : window.scrollY > 120));
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  const links = [{ href: '/', label: t('home') }, { href: '/gioi-thieu', label: t('about') }, { href: '/san-pham', label: t('products') }, { href: '/tin-tuc', label: t('news') }, { href: '/lien-he', label: t('contact') }];
  return <><a href="#main-content" className="skip-link">{t('skip')}</a>
    <div className="utility-bar"><div className="container"><span><MapPin size={13} />{t('business')}</span><a href={contact.zalo} target="_blank" rel="noreferrer">Zalo: {contact.zaloDisplay}<ArrowUpRight size={12} /></a></div></div>
    <header className={`site-header${scrolled && !open ? ' is-scrolled' : ''}`} onKeyDown={event => { if (event.key === 'Escape' && open) { setOpen(false); menuButton.current?.focus(); } }}><div className="container header-main">
      <Link href="/" className="brand" onClick={() => setOpen(false)}>{brand.logo && <img src={brand.logo} alt="" width={72} height={48} />}<span><strong>TÔN PHÚC</strong><small>VẬT TƯ ĐIỆN LẠNH</small></span></Link>
      <form action="/san-pham" className="header-search" role="search"><Search size={19} /><input type="search" name="q" placeholder={t('search')} aria-label={t('searchLabel')} /><button type="submit" aria-label={t('searchLabel')}><ArrowUpRight size={20} /></button></form>
      <a className="header-phone" href={`tel:${contact.phone}`}><span className="phone-disc"><Phone size={20} /></span><span><small>{t('hotline')}</small><strong>{contact.phoneDisplay}</strong></span></a>
      <button ref={menuButton} className="mobile-toggle" onClick={() => setOpen(!open)} aria-expanded={open} aria-controls="main-navigation" aria-label={open ? t('close') : t('menu')}>{open ? <ChevronUp /> : <Menu />}</button>
    </div><div className="nav-border"><div className="container navigation-row">
      <nav id="main-navigation" className={`main-navigation ${open ? 'is-open' : ''}`} aria-label={t('menu')}>
        {links.map(link => <Link key={link.href} href={link.href} onClick={() => setOpen(false)} className={(link.href === '/' ? pathname === '/' : pathname.startsWith(link.href)) ? 'active' : ''}>{link.label}</Link>)}
        <form action="/san-pham" className="mobile-search" role="search"><input type="search" name="q" placeholder={t('search')} aria-label={t('searchLabel')} /><button aria-label={t('searchLabel')}><Search size={20} /></button></form>
      </nav>
    </div></div></header></>;
}

export function SiteFooter() {
  const {brand,contact,footer,social}=useSiteInfo();
  const t = useTranslations('Footer');
  const n = useTranslations('Nav');
  return <footer className="site-footer" style={brand.footerColor?{backgroundColor:brand.footerColor}:undefined}><div className="container footer-grid">
    <div className="footer-brand">{brand.footerLogo&&<img src={safeUrl(brand.footerLogo)} alt="Tôn Phúc" width={180} height={130}/>}<Link href="/" className="footer-wordmark">TÔN PHÚC<span>®</span></Link>{footer?.excerpt&&<p>{footer.excerpt}</p>}<a href={contact.zalo} target="_blank" rel="noreferrer" className="footer-zalo">Zalo<ArrowUpRight size={15} /></a>{social?.map((link:any)=><a key={link.url} href={safeUrl(link.url)} target="_blank" rel="noreferrer">{link.title}</a>)}</div>
    {footer?.link_groups?footer.link_groups.map((group:any,index:number)=><div key={index}><h3>{group.title}</h3>{group.links?.map((link:any,i:number)=><a key={i} href={safeUrl(link.href)}>{link.label}</a>)}</div>):<>    <div><h3>{t('explore')}</h3><Link href="/gioi-thieu">{n('about')}</Link><Link href="/san-pham">{n('products')}</Link><Link href="/tin-tuc">{n('news')}</Link><Link href="/lien-he">{n('contact')}</Link></div>
    <div><h3>{t('products')}</h3><Link href="/gas-lanh">Gas lạnh</Link><Link href="/ong-dong-phu-kien-dong">Ống đồng & phụ kiện</Link><Link href="/block-cum-may-nen-dan-ngung">Block & máy nén</Link><Link href="/vat-tu-thiet-bi-kho-lanh-may-da-chiller">Vật tư kho lạnh</Link></div>
</>}
    <div className="footer-contact"><h3>{t('contact')}</h3><p>{contact.address}</p><a href={`tel:${contact.phone}`} className="footer-phone">{contact.phoneDisplay}</a>{contact.landline&&<a href={`tel:${contact.landline.replace(/[^\d+]/g,'')}`}>{t('landline')}: {contact.landline}</a>}{contact.mobile&&<a href={`tel:${contact.mobile.replace(/[^\d+]/g,'')}`}>{t('mobile')}: {contact.mobile}</a>}<a href={`mailto:${contact.email}`}>{contact.email}</a>{contact.opening_hours&&<p>{t('hours')}: {contact.opening_hours}</p>}</div>
  </div><section className="container footer-location" aria-labelledby="footer-map-heading"><div className="footer-location-copy"><span className="footer-location-icon"><MapPin size={24} /></span><p className="eyebrow">{t('locationLabel')}</p><h3 id="footer-map-heading">{t('locationTitle')}</h3><p>{contact.address}</p><a href={location.directionsUrl} target="_blank" rel="noreferrer" className="footer-directions">{t('directions')}<ArrowUpRight size={16} /></a></div><div className="footer-map"><iframe src={contact.map_embed_url||location.embedUrl} title={t('mapTitle')} width="800" height="280" loading="lazy" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen /></div></section><div className="container footer-bottom"><span>{footer?.copyright||`© ${new Date().getFullYear()} ${t('copyright')}`}</span><Link href="/chinh-sach-bao-mat">{t('privacy')}</Link></div></footer>;
}
