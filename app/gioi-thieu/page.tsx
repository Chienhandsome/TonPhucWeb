import {displayFont} from '@/lib/display-font';
import {aboutBlocks,brand} from '@/lib/catalog';
import AboutView from '@/components/AboutView';
import ContactBand from '@/components/ContactBand';
import {pageMetadata} from '@/lib/seo';
import {publicRecord} from '@/lib/cms/public';
import CmsContent from '@/components/CmsContent';
import RevealOnScroll from '@/components/RevealOnScroll';
import {cmsMetadata} from '@/lib/cms/metadata';
import './about.css';
export async function generateMetadata(){return await cmsMetadata('page','gioi-thieu','/gioi-thieu')||pageMetadata({title:'Giới thiệu',description:aboutBlocks.find(block=>block.type==='paragraph')?.text||'Giới thiệu Công ty TNHH Điện Lạnh Tôn Phúc.',path:'/gioi-thieu',image:brand.photo});}
export default async function AboutPage(){
  const cms=await publicRecord('page','gioi-thieu');if(cms)return <><CmsContent record={cms} reveal/><div data-reveal><ContactBand/></div><RevealOnScroll/></>;
  return <div className={displayFont.variable}><AboutView/><div data-reveal><ContactBand/></div><RevealOnScroll/></div>;
}
