import {Anton} from 'next/font/google';

/** Phông tiêu đề lớn, chỉ dùng ở trang giới thiệu và liên hệ qua biến --font-display. */
export const displayFont = Anton({weight: '400', subsets: ['vietnamese', 'latin'], variable: '--font-display', display: 'swap'});
