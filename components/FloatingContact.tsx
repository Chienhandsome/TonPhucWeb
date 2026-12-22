'use client';

import {PhoneIcon as Phone} from '@/components/FlatIcons';
import {usePathname} from 'next/navigation';
import {useTranslations} from 'next-intl';
import {useSiteInfo} from './SiteInfoProvider';

// Nút gọi và Zalo luôn hiện. Trên điện thoại là thanh cố định dưới màn hình;
// nội dung không bị che vì CSS chừa khoảng trống ở cuối trang (readability.css, body:has(.floating-contact)).
export default function FloatingContact() {
  const t = useTranslations('FloatingContact');
  const pathname = usePathname();
  const {contact} = useSiteInfo();
  if (pathname === '/admin' || pathname.startsWith('/admin/')) return null;

  return <aside className="floating-contact" aria-label={t('label')}>
    <a className="floating-contact-button floating-phone" href={`tel:${contact.phone}`} aria-label={t('phone', {number: contact.phoneDisplay})}>
      <span className="floating-contact-tooltip" aria-hidden="true">{t('phone', {number: contact.phoneDisplay})}</span>
      <Phone size={24} aria-hidden="true"/>
      <span className="floating-contact-label" aria-hidden="true">{contact.phoneDisplay}</span>
    </a>
    {contact.zalo && <a className="floating-contact-button floating-zalo" href={contact.zalo} target="_blank" rel="noreferrer" aria-label={t('zalo')}>
      <span className="floating-contact-tooltip" aria-hidden="true">{t('zalo')}</span>
      <span className="floating-zalo-wordmark" aria-hidden="true">Zalo</span>
      <span className="floating-contact-label" aria-hidden="true">{t('zaloShort')}</span>
    </a>}
  </aside>;
}
