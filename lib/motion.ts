// Hiệu ứng trang web, bật/tắt ở admin → Cài đặt → Banner và hiệu ứng (bản ghi slider_settings).
// Bản ghi cũ chưa có các ô này thì dùng mặc định bên dưới.
export const motionDefaults = {
  motion: true,
  motion_reveal: true,
  motion_cards: true,
  motion_panels: true,
  motion_mascot: true,
  motion_banner_zoom: false,
  motion_call: false,
};
export type MotionPart = 'reveal' | 'cards' | 'panels' | 'mascot' | 'banner_zoom' | 'call';
const parts: MotionPart[] = ['reveal', 'cards', 'panels', 'mascot', 'banner_zoom', 'call'];

export function motionEnabled(data: Record<string, any> = {}) {
  return (data.motion ?? motionDefaults.motion) === true;
}

/** Giá trị data-motion trên thẻ html: tên các hiệu ứng đang bật, hoặc "off" khi tắt tất cả. */
export function motionValue(data: Record<string, any> = {}) {
  if (!motionEnabled(data)) return 'off';
  return ['on', ...parts.filter(part => (data[`motion_${part}`] ?? motionDefaults[`motion_${part}`]) === true)].join(' ');
}

/** Dùng ở trình duyệt: hiệu ứng này có được chạy không (admin bật và khách không chọn giảm chuyển động). */
export function motionAllowed(part: MotionPart) {
  return (document.documentElement.dataset.motion || '').split(' ').includes(part)
    && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}
