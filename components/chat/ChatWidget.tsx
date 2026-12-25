'use client';

import Link from 'next/link';
import {usePathname} from 'next/navigation';
import {useTranslations} from 'next-intl';
import {FormEvent, useEffect, useRef, useState} from 'react';
import {PhoneIcon as Phone} from '@/components/FlatIcons';
import {useSiteInfo} from '@/components/SiteInfoProvider';
import {CHAT_LIMITS, chatPayload} from '@/lib/chat';
import {motionAllowed} from '@/lib/motion';

type ChatLinkItem = {title: string; url: string; kind: 'product' | 'article'};
type Msg = {role: 'user' | 'assistant'; text: string; links?: ChatLinkItem[]; offer?: boolean; error?: boolean; streaming?: boolean};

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
  const [tab, setTab] = useState<number | null>(0);
  const [lead, setLead] = useState({name: '', phone: '', message: '', website: ''});
  const [leadError, setLeadError] = useState('');
  const [leadDone, setLeadDone] = useState(false);
  const bodyRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);
  // Bong bóng mời hỏi: hiện lần lượt từng câu rồi tự ẩn; khách bấm đóng hoặc đã mở chat thì thôi trong phiên.
  const [teaser, setTeaser] = useState(-1);
  const [teaserHeld, setTeaserHeld] = useState(false);
  const teaserCount = (t.raw('teasers') as string[]).length;
  // Nút Gọi gây chú ý: chạy một lần mỗi phiên, chỉ khi admin bật.
  const [ringing, setRinging] = useState(false);
  useEffect(() => {
    try {
      if (!motionAllowed('call') || sessionStorage.getItem('tp-call-ring')) return;
    } catch {
      return;
    }
    const start = setTimeout(() => {
      setRinging(true);
      try {
        sessionStorage.setItem('tp-call-ring', '1');
      } catch {}
    }, 2000);
    const stop = setTimeout(() => setRinging(false), 5000);
    return () => { clearTimeout(start); clearTimeout(stop); };
  }, []);

  useEffect(() => {
    if (teaserHeld || teaser >= teaserCount) return;
    try {
      if (sessionStorage.getItem('tp-chat-teaser')) return;
    } catch {}
    const timer = setTimeout(() => setTeaser((i) => i + 1), teaser < 0 ? 3000 : 8000);
    return () => clearTimeout(timer);
  }, [teaser, teaserHeld, teaserCount]);

  function endTeaser() {
    setTeaser(teaserCount);
    try {
      sessionStorage.setItem('tp-chat-teaser', '1');
    } catch {}
  }

  function openChat() {
    endTeaser();
    setTeaserHeld(false);
    setOpen(true);
    setTimeout(() => inputRef.current?.focus(), 50);
  }

  useEffect(() => {
    try {
      const saved = sessionStorage.getItem('tp-chat');
      if (saved) setMessages(JSON.parse(saved));
    } catch {}
  }, []);
  useEffect(() => {
    try {
      sessionStorage.setItem('tp-chat', JSON.stringify(messages.filter((m) => !m.streaming).slice(-30)));
    } catch {}
    bodyRef.current?.scrollTo({top: bodyRef.current.scrollHeight});
  }, [messages, open, mode]);
  useEffect(() => {
    // Cụm liên hệ bị ẩn khi hộp chat mở; đóng hộp thì trả focus về nút Bé Ga Lạnh.
    if (!open && wasOpen.current) buttonRef.current?.focus();
    wasOpen.current = open;
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  if (pathname === '/admin' || pathname.startsWith('/admin/')) return null;

  const tabs = t.raw('tabs') as {label: string; q: string[]}[];
  const used = messages.filter((m) => m.role === 'user').length;
  const full = used >= CHAT_LIMITS.userTurns;
  const phoneText = contact.phoneDisplay;

  async function send(event?: FormEvent, preset?: string) {
    event?.preventDefault();
    const question = (preset ?? text).trim();
    if (!question || busy || full) return;
    const next: Msg[] = [...messages, {role: 'user', text: question}];
    setMessages(next);
    setText('');
    setTab(null);
    setBusy(true);
    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: {'Content-Type': 'application/json', Accept: 'text/event-stream'},
        body: JSON.stringify(chatPayload(next.filter((m) => !m.error))),
      });
      if (res.body && (res.headers.get('content-type') || '').includes('text/event-stream')) {
        await readStream(res.body, next);
      } else {
        // Lỗi trước khi bắt đầu trả lời (quá nhanh, sai yêu cầu…) vẫn là JSON.
        const data = await res.json().catch(() => ({}));
        if (data.answer) setMessages([...next, {role: 'assistant', text: data.answer, links: data.links, offer: data.offerContact}]);
        else setMessages([...next, {role: 'assistant', text: data.error || t('networkError', {phone: phoneText}), offer: true, error: true}]);
      }
    } catch {
      setMessages([...next, {role: 'assistant', text: t('networkError', {phone: phoneText}), offer: true, error: true}]);
    } finally {
      setBusy(false);
      inputRef.current?.focus();
    }
  }

  // Đọc SSE: các câu đã qua kiểm tra hiện dần như đang gõ; sự kiện `done` mang bản chính thức (có liên kết) thay cho chữ đang hiện.
  async function readStream(body: ReadableStream<Uint8Array>, base: Msg[]) {
    let queue = '';
    let shown = '';
    let ended = false;
    let final: {answer: string; links?: ChatLinkItem[]; offerContact?: boolean} | null = null;
    const revealed = new Promise<void>((resolve) => {
      const tick = () => {
        if (queue) {
          const n = Math.max(2, Math.ceil(queue.length / 15));
          shown += queue.slice(0, n);
          queue = queue.slice(n);
          setMessages([...base, {role: 'assistant', text: shown, streaming: true}]);
          setTimeout(tick, 22);
        } else if (ended) resolve();
        else setTimeout(tick, 22);
      };
      tick();
    });
    const reader = body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    try {
      for (;;) {
        const {done, value} = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, {stream: true});
        let end: number;
        while ((end = buffer.indexOf('\n\n')) >= 0) {
          const block = buffer.slice(0, end);
          buffer = buffer.slice(end + 2);
          const event = /^event: (.+)$/m.exec(block)?.[1];
          const raw = /^data: (.*)$/m.exec(block)?.[1];
          if (!raw) continue;
          let data: any;
          try {
            data = JSON.parse(raw);
          } catch {
            continue;
          }
          if (event === 'delta' && typeof data.text === 'string') queue += data.text;
          else if (event === 'done' && typeof data.answer === 'string') final = data;
        }
      }
    } catch {}
    ended = true;
    await revealed;
    if (final) setMessages([...base, {role: 'assistant', text: final.answer, links: final.links, offer: final.offerContact}]);
    else if (shown) setMessages([...base, {role: 'assistant', text: shown, offer: true}]);
    else setMessages([...base, {role: 'assistant', text: t('networkError', {phone: phoneText}), offer: true, error: true}]);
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
      {!open && (
        <aside className="contact-cluster" aria-label={t('cluster')}>
          <a className={`cluster-item cluster-call${ringing ? ' is-ringing' : ''}`} href={`tel:${contact.phone}`} aria-label={t('callAria', {phone: phoneText})}>
            <span className="cluster-circle" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="26" height="26" fill="#fff"><path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25c1.1.37 2.3.57 3.6.57a1 1 0 0 1 1 1V20a1 1 0 0 1-1 1C10.6 21 3 13.4 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.6a1 1 0 0 1-.25 1z"/></svg>
            </span>
            <span className="cluster-label" aria-hidden="true">{t('callLabel')}</span>
          </a>
          {contact.zalo && (
            <a className="cluster-item cluster-zalo" href={contact.zalo} target="_blank" rel="noreferrer" aria-label={t('zaloAria')}>
              <span className="cluster-circle" aria-hidden="true">
                <span className="cluster-zalo-mark">Zalo</span>
              </span>
              <span className="cluster-label" aria-hidden="true">{t('zaloLabel')}</span>
            </a>
          )}
          <div
            className="cluster-ask-wrap"
            onMouseEnter={() => setTeaserHeld(true)}
            onMouseLeave={() => setTeaserHeld(false)}
            onFocus={() => setTeaserHeld(true)}
            onBlur={() => setTeaserHeld(false)}
          >
            {teaser >= 0 && teaser < teaserCount && (
              <div className="chat-teaser">
                <button type="button" className="chat-teaser-text" onClick={openChat}>
                  {(t.raw('teasers') as string[])[teaser]}
                </button>
                <button type="button" className="chat-teaser-close" aria-label={t('teaserClose')} onClick={() => { endTeaser(); setTeaserHeld(false); }}>
                  ×
                </button>
              </div>
            )}
            <button
              ref={buttonRef}
              type="button"
              className={`cluster-item cluster-ask${teaser === 0 ? ' is-hello' : ''}`}
              aria-label={t('askAria')}
              aria-expanded={open}
              aria-controls="tp-chat"
              onClick={openChat}
            >
              <span className="cluster-circle" aria-hidden="true">
                <img src="/chat/be-ga-lanh.png" alt="" width={72} height={72} />
                <span className="cluster-ai">AI</span>
              </span>
              <span className="cluster-label" aria-hidden="true">{t('askLabel')}</span>
            </button>
          </div>
        </aside>
      )}
      {open && (
        <section id="tp-chat" className="chat-panel" role="dialog" aria-label={t('title')}>
          <header className="chat-head">
            <div className="chat-id">
              <span className="chat-avatar"><img src="/chat/be-ga-lanh.png" alt="" width={44} height={44} /><i aria-hidden="true" /></span>
              <span><strong>{t('title')}</strong><small>{t('subtitle')}</small></span>
            </div>
            <button type="button" className="chat-close" onClick={() => setOpen(false)} aria-label={t('close')}>
              ×
            </button>
          </header>
          {mode === 'chat' ? (
            <>
              <div className="chat-body" ref={bodyRef} aria-live="polite" aria-busy={busy}>
                <div className="chat-bot-line"><img className="chat-mini" src="/chat/be-ga-lanh.png" alt="" width={28} height={28} /><p className="chat-msg chat-bot">{t('welcome')}</p></div>
                {messages.map((m, i) => (
                  <div key={i} className={`chat-row chat-row-${m.role}`}>
                    {m.role === 'user' ? (
                      <p className="chat-msg chat-user">{m.text}</p>
                    ) : (
                      <div className="chat-bot-line"><img className="chat-mini" src="/chat/be-ga-lanh.png" alt="" width={28} height={28} /><p className="chat-msg chat-bot">{m.text}</p></div>
                    )}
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
                {busy && !messages[messages.length - 1]?.streaming && <p className="chat-msg chat-bot chat-typing">{t('thinking')}</p>}
                {full && <p className="chat-msg chat-bot">{t('limit', {max: CHAT_LIMITS.userTurns})}</p>}
              </div>
              <div className="chat-suggest">
                <div className="chat-tabs" role="tablist" aria-label={t('suggestToggle')}>
                  {tabs.map((item, i) => (
                    <button key={item.label} type="button" role="tab" aria-selected={tab === i} className={tab === i ? 'is-active' : ''} onClick={() => setTab(tab === i ? null : i)}>
                      {item.label}
                    </button>
                  ))}
                </div>
                {tab !== null && tabs[tab] && (
                  <div className="chat-chips" role="tabpanel">
                    {tabs[tab].q.map((q) => (
                      <button key={q} type="button" disabled={busy || full} onClick={() => send(undefined, q)}>
                        {q}
                      </button>
                    ))}
                  </div>
                )}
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
                  <p className="chat-hint">{t('leaveHint')} <Link href="/chinh-sach-bao-mat">{t('privacy')}</Link></p>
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
