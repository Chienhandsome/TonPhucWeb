'use client';

import Link from 'next/link';
import {usePathname} from 'next/navigation';
import {useTranslations} from 'next-intl';
import {FormEvent, useEffect, useRef, useState} from 'react';
import {PhoneIcon as Phone, SmsIcon as Sms} from '@/components/FlatIcons';
import {useSiteInfo} from '@/components/SiteInfoProvider';
import {CHAT_LIMITS} from '@/lib/chat';

type ChatLinkItem = {title: string; url: string; kind: 'product' | 'article'};
type Msg = {role: 'user' | 'assistant'; text: string; links?: ChatLinkItem[]; offer?: boolean; error?: boolean};

// Hộp chat tư vấn. Lịch sử chỉ nằm trong tab (sessionStorage), máy chủ không lưu hội thoại.
export default function ChatWidget() {
  const t = useTranslations('Chat');
  const pathname = usePathname();
  const {contact} = useSiteInfo();
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<'chat' | 'lead'>('chat');
  const [messages, setMessages] = useState<Msg[]>([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [lead, setLead] = useState({name: '', phone: '', message: '', website: ''});
  const [leadError, setLeadError] = useState('');
  const [leadDone, setLeadDone] = useState(false);
  const bodyRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    try {
      const saved = sessionStorage.getItem('tp-chat');
      if (saved) setMessages(JSON.parse(saved));
    } catch {}
  }, []);
  useEffect(() => {
    try {
      sessionStorage.setItem('tp-chat', JSON.stringify(messages.slice(-30)));
    } catch {}
    bodyRef.current?.scrollTo({top: bodyRef.current.scrollHeight});
  }, [messages, open, mode]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  if (pathname === '/admin' || pathname.startsWith('/admin/')) return null;

  const used = messages.filter((m) => m.role === 'user').length;
  const full = used >= CHAT_LIMITS.userTurns;
  const phoneText = contact.phoneDisplay;

  async function send(event?: FormEvent) {
    event?.preventDefault();
    const question = text.trim();
    if (!question || busy || full) return;
    const next: Msg[] = [...messages, {role: 'user', text: question}];
    setMessages(next);
    setText('');
    setBusy(true);
    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({messages: next.filter((m) => !m.error).map(({role, text}) => ({role, text}))}),
      });
      const data = await res.json().catch(() => ({}));
      if (data.answer) setMessages([...next, {role: 'assistant', text: data.answer, links: data.links, offer: data.offerContact}]);
      else setMessages([...next, {role: 'assistant', text: data.error || t('networkError', {phone: phoneText}), offer: true, error: true}]);
    } catch {
      setMessages([...next, {role: 'assistant', text: t('networkError', {phone: phoneText}), offer: true, error: true}]);
    } finally {
      setBusy(false);
      inputRef.current?.focus();
    }
  }

  async function submitLead(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setLeadError('');
    try {
      const res = await fetch('/api/chat/lead', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({...lead, path: pathname}),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.ok) {
        setLeadDone(true);
        setLead({name: '', phone: '', message: '', website: ''});
      } else setLeadError(data.error || t('networkError', {phone: phoneText}));
    } catch {
      setLeadError(t('networkError', {phone: phoneText}));
    } finally {
      setBusy(false);
    }
  }

  function openLead() {
    const lastQuestion = [...messages].reverse().find((m) => m.role === 'user')?.text || '';
    setLead((l) => ({...l, message: l.message || lastQuestion}));
    setLeadDone(false);
    setLeadError('');
    setMode('lead');
  }

  const contactActions = (
    <div className="chat-actions">
      <a className="chat-action chat-action-call" href={`tel:${contact.phone}`}>
        <Phone size={20} aria-hidden="true" />
        {t('call', {phone: phoneText})}
      </a>
      {contact.zalo && (
        <a className="chat-action chat-action-zalo" href={contact.zalo} target="_blank" rel="noreferrer">
          {t('zalo')}
        </a>
      )}
      {mode === 'chat' && (
        <button type="button" className="chat-action chat-action-lead" onClick={openLead}>
          {t('leave')}
        </button>
      )}
    </div>
  );

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        className="chat-fab"
        aria-expanded={open}
        aria-controls="tp-chat"
        onClick={() => {
          setOpen(!open);
          setTimeout(() => inputRef.current?.focus(), 50);
        }}
      >
        <Sms size={26} aria-hidden="true" />
        <span>{t('open')}</span>
      </button>
      {open && (
        <section id="tp-chat" className="chat-panel" role="dialog" aria-label={t('title')}>
          <header className="chat-head">
            <strong>{t('title')}</strong>
            <button type="button" className="chat-close" onClick={() => {setOpen(false); buttonRef.current?.focus();}} aria-label={t('close')}>
              ×
            </button>
          </header>
          <p className="chat-notice">{t('notice')}</p>
          {mode === 'chat' ? (
            <>
              <div className="chat-body" ref={bodyRef} aria-live="polite">
                <p className="chat-msg chat-bot">{t('welcome')}</p>
                {messages.map((m, i) => (
                  <div key={i} className={`chat-row chat-row-${m.role}`}>
                    <p className={`chat-msg ${m.role === 'user' ? 'chat-user' : 'chat-bot'}`}>{m.text}</p>
                    {!!m.links?.length && (
                      <ul className="chat-links" aria-label={t('related')}>
                        {m.links.map((l) => (
                          <li key={l.url}>
                            <Link href={l.url}>
                              <small>{l.kind === 'product' ? t('product') : t('article')}</small>
                              {l.title}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    )}
                    {m.offer && i === messages.length - 1 && <p className="chat-offer">{t('offer')}</p>}
                  </div>
                ))}
                {busy && <p className="chat-msg chat-bot chat-typing">{t('thinking')}</p>}
                {full && <p className="chat-msg chat-bot">{t('limit', {max: CHAT_LIMITS.userTurns})}</p>}
              </div>
              {contactActions}
              <form className="chat-form" onSubmit={send}>
                <textarea
                  ref={inputRef}
                  value={text}
                  maxLength={CHAT_LIMITS.question}
                  rows={2}
                  disabled={full}
                  placeholder={t('placeholder', {max: CHAT_LIMITS.question})}
                  aria-label={t('placeholder', {max: CHAT_LIMITS.question})}
                  onChange={(e) => setText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) send(e);
                  }}
                />
                <button type="submit" disabled={busy || full || !text.trim()}>
                  {t('send')}
                </button>
              </form>
            </>
          ) : (
            <div className="chat-body chat-lead" ref={bodyRef}>
              {leadDone ? (
                <>
                  <p className="chat-msg chat-bot">{t('thanks', {phone: phoneText})}</p>
                  <button type="button" className="chat-action chat-action-lead" onClick={() => setMode('chat')}>
                    {t('back')}
                  </button>
                </>
              ) : (
                <form onSubmit={submitLead}>
                  <p className="chat-hint">{t('leaveHint')}</p>
                  <label>
                    {t('name')}
                    <input value={lead.name} maxLength={80} required autoComplete="name" onChange={(e) => setLead({...lead, name: e.target.value})} />
                  </label>
                  <label>
                    {t('phone')}
                    <input value={lead.phone} maxLength={20} required type="tel" inputMode="tel" autoComplete="tel" onChange={(e) => setLead({...lead, phone: e.target.value})} />
                  </label>
                  <label>
                    {t('need')}
                    <textarea value={lead.message} maxLength={1000} rows={3} required onChange={(e) => setLead({...lead, message: e.target.value})} />
                  </label>
                  {/* Ô bẫy cho bot: người thật không thấy và không điền. */}
                  <input className="chat-trap" tabIndex={-1} autoComplete="off" aria-hidden="true" name="website" value={lead.website} onChange={(e) => setLead({...lead, website: e.target.value})} />
                  {leadError && <p className="chat-error" role="alert">{leadError}</p>}
                  <div className="chat-lead-buttons">
                    <button type="submit" className="chat-submit" disabled={busy}>
                      {busy ? t('sending') : t('submit')}
                    </button>
                    <button type="button" className="chat-back" onClick={() => setMode('chat')}>
                      {t('back')}
                    </button>
                  </div>
                  {contactActions}
                </form>
              )}
            </div>
          )}
        </section>
      )}
    </>
  );
}
