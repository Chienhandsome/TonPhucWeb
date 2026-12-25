"use client";
import {useEffect} from 'react';
import {motionAllowed} from '@/lib/motion';

/**
 * Khối [data-reveal] và từng con của [data-reveal-group] hiện dần một lần khi cuộn tới.
 * Chỉ ẩn những khối đang nằm dưới màn hình sau khi JavaScript chạy, nên JS lỗi thì nội dung vẫn hiện đủ.
 */
export default function RevealOnScroll() {
  useEffect(() => {
    if (!('IntersectionObserver' in window) || !motionAllowed('reveal')) return;
    const items: HTMLElement[] = Array.from(document.querySelectorAll<HTMLElement>('[data-reveal]'));
    document.querySelectorAll('[data-reveal-group]').forEach(group => items.push(...(Array.from(group.children) as HTMLElement[])));
    const waiting = items.filter(item => item.getBoundingClientRect().top > window.innerHeight);
    const show = (item: HTMLElement, order = 0) => {
      item.style.setProperty('--reveal-delay', `${Math.min(order, 5) * 120}ms`);
      item.classList.replace('reveal-wait', 'reveal-in');
    };
    const observer = new IntersectionObserver(entries => {
      entries.filter(entry => entry.isIntersecting).forEach((entry, order) => {
        observer.unobserve(entry.target);
        show(entry.target as HTMLElement, order);
      });
      // Cuộn quá nhanh hoặc máy chậm: khối đã bị vượt qua thì hiện luôn, không để trống khi cuộn ngược lại.
      waiting.forEach(item => {
        if (!item.classList.contains('reveal-wait') || item.getBoundingClientRect().bottom > 0) return;
        observer.unobserve(item);
        item.classList.remove('reveal-wait');
      });
    }, {rootMargin: '0px 0px -6% 0px'});
    const done = (event: AnimationEvent) => {
      if (event.animationName === 'reveal-up') (event.target as HTMLElement).classList.remove('reveal-in');
    };
    waiting.forEach(item => { item.classList.add('reveal-wait'); observer.observe(item); });
    // Đi bằng phím Tab tới khối chưa hiện thì hiện ngay.
    const focus = (event: FocusEvent) => {
      const item = (event.target as HTMLElement).closest?.<HTMLElement>('.reveal-wait');
      if (item) { observer.unobserve(item); show(item); }
    };
    document.addEventListener('animationend', done);
    document.addEventListener('focusin', focus);
    return () => {
      observer.disconnect();
      document.removeEventListener('animationend', done);
      document.removeEventListener('focusin', focus);
      waiting.forEach(item => item.classList.remove('reveal-wait', 'reveal-in'));
    };
  }, []);
  return null;
}
