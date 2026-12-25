import Link from 'next/link';
import {getTranslations} from 'next-intl/server';
import {BlockIcon, FittingIcon, GasIcon, OilIcon, PinIcon, PipeIcon, StoreIcon, TruckIcon} from '@/components/LineIcons';
import {getCatalog} from '@/lib/catalog';
import {getSiteInfo} from '@/lib/cms/site';
import location from '@/data/location.json';

// Theo thứ tự trong bài giới thiệu gốc. Nhóm đang ẩn hoặc đã đổi đường dẫn thì ô dẫn về trang tất cả sản phẩm.
const GOODS = [
  {key: 'block', slug: 'block-cum-may-nen-dan-ngung', Icon: BlockIcon},
  {key: 'gas', slug: 'gas-lanh', Icon: GasIcon},
  {key: 'pipe', slug: 'ong-dong-phu-kien-dong', Icon: PipeIcon},
  {key: 'oil', slug: 'nhot-lanh', Icon: OilIcon},
  {key: 'fitting', slug: 'ong-dong-phu-kien-dong', Icon: FittingIcon},
] as const;
// Lấy từ bài giới thiệu gốc. Số bàn nhập trong admin (Thông tin công ty) được ưu tiên.
const LANDLINE = '02838.106.567';
const WEBSITE = 'tonphuc.id.vn';

/** Mỗi thông tin chỉ nêu một lần: số năm và "miễn phí" ở banner, khu vực ở tuyến đường, hotline ở dải tư vấn cuối trang. */
export default async function AboutView() {
  const [t, {categories}, {brand, contact}] = await Promise.all([getTranslations('About'), getCatalog(), getSiteInfo()]);
  const landline = contact.landline || LANDLINE;
  const shown = new Set(categories.map(category => category.slug));
  return <div className="gt">
    <section className="gt-hero"><div className="container gt-hero-inner">
      <div><h1 className="gt-display">{t('title')}</h1>
        <ul className="gt-facts" aria-label={t('highlights')}>
          <li><strong className="gt-display">{t('years')}</strong> {t('yearsText')}</li>
          <li><strong className="gt-display">{t('free')}</strong> {t('freeText')}</li>
        </ul>
        <Link className="button" href="/san-pham">{t('viewProducts')}</Link></div>
      {brand.photo && <img src={brand.photo} alt={t('photoAlt')} width={1360} height={1020}/>}
    </div></section>
    <div className="container gt-body">
      <section className="gt-area" data-reveal>
        <h2 className="gt-display"><TruckIcon size={42}/>{t('areaTitle')}</h2>
        <ol className="gt-route">
          <li><span className="gt-stop"><PinIcon size={34}/></span>{t('areaNorth')}</li>
          <li><span className="gt-stop gt-stop-shop"><StoreIcon size={34}/></span>{t('areaShop')}<small>{t('areaShopNote')}</small></li>
          <li><span className="gt-stop"><PinIcon size={34}/></span>{t('areaSouth')}</li>
        </ol>
      </section>
      <section className="gt-sell">
        <h2 className="gt-display" data-reveal>{t('sellTitle')}</h2><p data-reveal>{t('sellText')}</p>
        <ul className="gt-goods" data-reveal-group>{GOODS.map(({key, slug, Icon}) => <li key={key}><Link href={shown.has(slug) ? `/${slug}` : '/san-pham'}><Icon size={50}/>{t(key)}</Link></li>)}</ul>
      </section>
      <div className="gt-story">
        <div className="gt-points" data-reveal-group>
          <section><h2>{t('qualityTitle')}</h2><p>{t('qualityText')}</p></section>
          <section><h2>{t('adviceTitle')}</h2><p>{t('adviceText')}</p></section>
          <section><h2>{t('customersTitle')}</h2><p>{t('customersText')}</p></section>
        </div>
        <section className="gt-visit" data-reveal>
          <h2><PinIcon size={28}/>{t('visitTitle')}</h2>
          <p>{contact.address}</p>
          <dl>
            <div><dt>{t('landline')}</dt><dd><a href={`tel:${landline.replace(/[^\d+]/g, '')}`}>{landline}</a></dd></div>
            <div><dt>Email</dt><dd><a href={`mailto:${contact.email}`}>{contact.email}</a></dd></div>
            <div><dt>Website</dt><dd>{WEBSITE}</dd></div>
          </dl>
          <a className="button" href={location.directionsUrl} target="_blank" rel="noopener noreferrer">{t('directions')}</a>
        </section>
      </div>
      <p className="gt-promise" data-reveal>{t('promise')}</p>
    </div>
  </div>;
}
