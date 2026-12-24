"use client";
import {useEffect} from 'react';
import {usePathname} from 'next/navigation';

function hit(kind: 'view' | 'call' | 'zalo') {
  try {
    navigator.sendBeacon('/api/track', JSON.stringify({kind, path: window.location.pathname}));
  } catch {}
}

/** Đếm lượt xem trang và lượt bấm Gọi/Zalo. Không cookie, không mã nhận dạng. */
export default function SiteStats() {
  const pathname = usePathname();
  useEffect(() => hit('view'), [pathname]);
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      const href = (event.target as Element)?.closest?.('a')?.getAttribute('href') || '';
      if (href.startsWith('tel:')) hit('call');
      else if (/^https:\/\/zalo\.me\//.test(href)) hit('zalo');
    };
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, []);
  return null;
}
