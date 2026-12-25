import type {ReactNode} from 'react';

// Icon nét đơn cho trang giới thiệu và liên hệ, lấy màu theo chữ (currentColor) để dùng được trên cả nền sáng và nền đậm.
function icon(children: ReactNode) {
  return function Icon({size = 40}: {size?: number}) {
    return <svg viewBox="0 0 48 48" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">{children}</svg>;
  };
}

/** Block máy nén: thân tròn, chân đế và hai đầu ống. */
export const BlockIcon = icon(<><path d="M11 21a13 11 0 0 1 26 0v14a4 4 0 0 1-4 4H15a4 4 0 0 1-4-4z"/><path d="M11 25h26M8 43h32M16 39v4M32 39v4M19 10V4h-6M37 30h6v-7"/></>);
/** Bình ga: van, quai và thân bình. */
export const GasIcon = icon(<><path d="M13 20a7 7 0 0 1 7-7h8a7 7 0 0 1 7 7v19a4 4 0 0 1-4 4H17a4 4 0 0 1-4-4z"/><path d="M24 13V8M18 5h12M24 22v14M18 25.500l12 7M30 25.500l-12 7"/></>);
/** Cuộn ống đồng. */
export const PipeIcon = icon(<><circle cx="22" cy="25" r="17"/><circle cx="22" cy="25" r="11"/><circle cx="22" cy="25" r="5"/><path d="M22 8h22"/></>);
export const OilIcon = icon(<><path d="M24 5s14 15 14 25a14 14 0 0 1-28 0C10 20 24 5 24 5z"/><path d="M17 31a7 7 0 0 0 7 7"/></>);
/** Co nối ống 90 độ. */
export const FittingIcon = icon(<><path d="M8 11v14h9a6 6 0 0 1 6 6v9h14v-9a20 20 0 0 0-20-20z"/><path d="M4 8v20h4V8zM20 40v4h20v-4z"/></>);
export const PinIcon = icon(<><path d="M24 44S9 30 9 19a15 15 0 0 1 30 0c0 11-15 25-15 25z"/><circle cx="24" cy="19" r="5"/></>);
export const StoreIcon = icon(<><path d="M8 22v20h32V22M5 17l5-11h28l5 11a6 6 0 0 1-12.700 0 6 6 0 0 1-12.600 0A6 6 0 0 1 5 17z"/><path d="M19 42V30h10v12"/></>);
export const TruckIcon = icon(<><path d="M9 36H4V11h25v25H19M29 18h8l7 9v9h-4M30 36h-1"/><circle cx="14" cy="36" r="5"/><circle cx="35" cy="36" r="5"/></>);
export const CallIcon = icon(<path d="M16 6H9a4 4 0 0 0-4 4.500C6.500 28 20 41.500 37.500 43a4 4 0 0 0 4.500-4v-7l-9-4-5 5c-5.500-2.500-10-7-12.500-12.500l5-5z"/>);
export const ChatIcon = icon(<><path d="M10 8h28a5 5 0 0 1 5 5v17a5 5 0 0 1-5 5H23l-10 8v-8h-3a5 5 0 0 1-5-5V13a5 5 0 0 1 5-5z"/><path d="M15 18h18M15 26h11"/></>);
export const MailIcon = icon(<><rect x="5" y="10" width="38" height="28" rx="4"/><path d="M6 13l18 14 18-14"/></>);
