'use client';
import Link from 'next/link';
import {useEffect, useRef, useState, type FormEvent} from 'react';
import {usePathname} from 'next/navigation';
import {useTranslations} from 'next-intl';

/** Khách để lại số ngay ở trang sản phẩm. Máy chủ tự lấy tên và quy cách sản phẩm theo slug. */
export default function CallbackForm({slug, phoneText}: {slug: string; phoneText: string}) {
  const t = useTranslations('Callback');
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState('');
  const [values, setValues] = useState({phone: '', name: '', website: ''});
  const phoneRef = useRef<HTMLInputElement>(null);
  const doneRef = useRef<HTMLParagraphElement>(null);
  useEffect(() => { if (open) phoneRef.current?.focus(); }, [open]);
  useEffect(() => { if (done) doneRef.current?.focus(); }, [done]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    // Trang xem trước trong admin dùng chung giao diện này, không tạo khách giả.
    if (pathname.startsWith('/admin')) return setError(t('preview'));
    setBusy(true);
    setError('');
    try {
      const res = await fetch('/api/chat/lead', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({...values, product: slug, path: pathname}),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.ok) setDone(t(data.duplicate ? 'duplicate' : 'thanks', {phone: phoneText}));
      else setError(data.error || t('failed', {phone: phoneText}));
    } catch {
      setError(t('failed', {phone: phoneText}));
    } finally {
      setBusy(false);
    }
  }

  if (done) return <p className="callback-done" role="status" tabIndex={-1} ref={doneRef}><svg className="callback-check" viewBox="0 0 24 24" width="28" height="28" aria-hidden="true"><circle cx="12" cy="12" r="11"/><path d="M7 12.5l3.4 3.4L17.2 9" pathLength={1}/></svg><span>{done}</span></p>;
  return <div className="callback">
    <button type="button" className="button callback-open" aria-expanded={open} aria-controls="callback-form" onClick={() => setOpen(!open)}>{t('open')}</button>
    {open && <form id="callback-form" className="callback-form" onSubmit={submit}>
      <p>{t('hint')}</p>
      <label>{t('phone')}<input ref={phoneRef} type="tel" inputMode="tel" autoComplete="tel" maxLength={20} required value={values.phone} aria-invalid={!!error} aria-describedby={error ? 'callback-error' : undefined} onChange={e => setValues({...values, phone: e.target.value})}/></label>
      <label>{t('name')}<input autoComplete="name" maxLength={80} value={values.name} onChange={e => setValues({...values, name: e.target.value})}/></label>
      {/* Ô bẫy cho bot: người thật không thấy và không điền. */}
      <input className="chat-trap" tabIndex={-1} autoComplete="off" aria-hidden="true" name="website" value={values.website} onChange={e => setValues({...values, website: e.target.value})}/>
      {error && <p id="callback-error" className="callback-error" role="alert">{error}</p>}
      <button type="submit" className="button button-dark" disabled={busy}>{busy ? t('sending') : t('submit')}</button>
      <p className="callback-note">{t('note')} <Link href="/chinh-sach-bao-mat">{t('privacy')}</Link></p>
    </form>}
  </div>;
}
