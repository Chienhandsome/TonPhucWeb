import {CallIcon,ChatIcon,MailIcon,PinIcon} from '@/components/LineIcons';
import {getTranslations} from 'next-intl/server';
import {brand} from '@/lib/catalog';
import {pageMetadata} from '@/lib/seo';
import {getSiteInfo} from '@/lib/cms/site';
import {publicRecord} from '@/lib/cms/public';
import {cmsMetadata} from '@/lib/cms/metadata';
import {safeUrl} from '@/lib/cms/validation';
import ContentBlocks from '@/components/ContentBlocks';
import RevealOnScroll from '@/components/RevealOnScroll';
import {displayFont} from '@/lib/display-font';
import location from '@/data/location.json';
import './contact.css';
export async function generateMetadata(){const {contact}=await getSiteInfo();return await cmsMetadata('page','lien-he','/lien-he')||pageMetadata({title:'Liên hệ',description:`Liên hệ Tôn Phúc: ${contact.address}. Hotline ${contact.phoneDisplay}, Zalo ${contact.zaloDisplay}, email ${contact.email}.`,path:'/lien-he',image:brand.photo});}
export default async function ContactPage(){
  const {contact}=await getSiteInfo();
  const page=await publicRecord('page','lien-he');
  const seal=safeUrl((await publicRecord('system_image','seal'))?.data.image);
  const t=await getTranslations('Contact');
  const blocks=page?.data.blocks?.length?page.data.blocks:null;
  const tel=(value:string)=>`tel:${value.replace(/[^\d+]/g,'')}`;
  return <div className={`lh ${displayFont.variable}`}>
    <section className="lh-hero"><div className="container lh-hero-inner">
      <div>
      <h1 className="lh-display">{t('title')}</h1>
      {!blocks&&<p>{t('intro')}</p>}
      <a href={`mailto:${contact.email}`} className="lh-mail"><MailIcon size={30}/><span>{t('email')}: <strong>{contact.email}</strong></span></a>
      </div>
      <div className="lh-main">
        <a href={tel(contact.phone)} className="lh-tile lh-call"><CallIcon size={54}/><span>{t('phone')}<strong className="lh-display">{contact.phoneDisplay}</strong></span></a>
        <a href={contact.zalo} target="_blank" rel="noreferrer" className="lh-tile lh-zalo"><ChatIcon size={54}/><span>{t('zalo')}<strong className="lh-display">{contact.zaloDisplay}</strong></span></a>
      </div>
    </div></section>
    {blocks&&<div className="container lh-blocks"><ContentBlocks blocks={blocks}/></div>}
    <section className="container lh-visit" data-reveal>
      {brand.photo&&<img src={brand.photo} alt={t('photoAlt')} width={1360} height={1020}/>}
      <div>
        <h2 className="lh-display">{t('visitTitle')}</h2>
        <p className="lh-address"><PinIcon size={36}/><span>{contact.address}</span></p>
        <a href={safeUrl(page?.data.maps_url)||location.directionsUrl} target="_blank" rel="noreferrer" className="button">{t('directions')}</a>
        <dl>
          <div><dt>{t('company')}</dt><dd>{contact.name}</dd></div>
          <div><dt>{t('tax')}</dt><dd>{contact.taxId}</dd></div>
          {contact.landline&&<div><dt>{t('landline')}</dt><dd><a href={tel(contact.landline)}>{contact.landline}</a></dd></div>}
          {contact.mobile&&<div><dt>{t('mobile')}</dt><dd><a href={tel(contact.mobile)}>{contact.mobile}</a></dd></div>}
          {contact.opening_hours&&<div><dt>{t('hours')}</dt><dd>{contact.opening_hours}</dd></div>}
        </dl>
        {seal&&<img className="lh-seal" src={seal} alt={t('seal')} width={150} height={150} loading="lazy"/>}
      </div>
    </section>
    <RevealOnScroll/>
  </div>;
}
