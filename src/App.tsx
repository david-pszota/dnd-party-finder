import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { ArrowDown, ArrowUpRight, CalendarDays, Check, Clock3, Dices, HeartHandshake, MapPin, Sparkles, Users } from 'lucide-react';
import { Brand, Field, Footer, LanguageSwitch, Notice, RichText } from './components';
import { api, dateLabel } from './types';
import type { PublicAdventure, PublicState } from './types';
import { Admin } from './Admin';
import { authored, copy, publicError, useLanguage } from './locale';
import type { Locale } from './locale';

export function App() {
  const isAdmin = location.pathname.replace(/\/$/, '') === '/admin';
  return isAdmin ? <Admin /> : <PublicBoard />;
}

function PublicBoard() {
  const { locale, chooseLanguage } = useLanguage();
  const t = copy[locale];
  const [state, setState] = useState<PublicState | null>(null);
  const [error, setError] = useState<{ cause: unknown; initial: boolean } | null>(null);
  const requestId = useRef(0);
  useEffect(() => {
    document.documentElement.lang = locale;
    document.title = t.title;
  }, [locale, t.title]);
  async function load(initial = false) {
    const id = ++requestId.current;
    try {
      const next = await api<PublicState>('/api/tavern/public');
      if (id === requestId.current) { setState(next); setError(null); }
    } catch (err) {
      if (id !== requestId.current) return;
      setError({ cause: err, initial });
    }
  }
  useEffect(() => {
    void load(true);
    const timer = setInterval(() => { if (!document.hidden) void load(); }, 30000);
    return () => clearInterval(timer);
  }, []);
  function updateTable(table: PublicAdventure) {
    setState((old) => old ? { ...old, tables: old.tables.map((item) => item.id === table.id ? table : item) } : old);
    void load();
  }
  const totalSeats = state?.tables.reduce((sum, t) => sum + t.free, 0) ?? 0;
  return <>
    <a className="skip-link" href="#adventures">{t.skip}</a>
    {state?.demo && <div className="demo-strip">{t.demo} <a href="/admin">{t.staffDemo} <ArrowUpRight size={12} /></a></div>}
    <header className="site-header"><div className="container header-inner"><Brand label={t.home} /><nav aria-label={t.nav}><a href="#how-it-works">{t.how}</a><a href="#adventures" className="nav-cta">{t.findSeat} <ArrowUpRight size={16} /></a><LanguageSwitch locale={locale} chooseLanguage={chooseLanguage} /></nav></div></header>
    <main>
      <section className="hero container" aria-labelledby="hero-title">
        <div className="hero-copy"><div className="eyebrow"><span className="little-star">✦</span> {t.guild}</div>
          <h1 id="hero-title">{t.heroFirst}<br />{t.heroSecond}<em>{t.heroEm}</em></h1>
          <p>{t.heroCopy}<br className="desktop-break" /> {t.heroCopyEnd}</p>
          <a className="button primary" href="#adventures">{t.findAdventure} <ArrowDown size={17} /></a>
          <div className="hero-footnote"><span className="avatar-stack" aria-hidden="true"><span>M</span><span>R</span><span>J</span></span><span>{t.heroNote}</span></div>
        </div>
        <div className="hero-art"><img src="/art/tavern.svg" alt={t.artAlt} /><span className="hero-stamp"><Dices size={21} /><span>{t.stamp}<br /><strong>{t.company}</strong></span></span><span className="art-caption">{t.artCaption}</span></div>
      </section>
      <section id="how-it-works" className="how-strip" aria-label={t.how}><div className="container how-inner">
        <div><span className="step-no">01</span><Dices size={22} /><span>{t.step1}<span>{t.step1Note}</span></span></div>
        <div><span className="step-no">02</span><Users size={22} /><span>{t.step2}<span>{t.step2Note}</span></span></div>
        <div><span className="step-no">03</span><HeartHandshake size={22} /><span>{t.step3}<span>{t.step3Note}</span></span></div>
      </div></section>
      <section className="container gathering" id="adventures" aria-labelledby="gathering-title">
        <div className="section-top"><div><div className="eyebrow"><span className="little-star">✦</span> {t.board}</div><h2 id="gathering-title">{authored(locale, state?.event?.title, state?.event?.titleHu) || t.next}</h2></div><span className="handwritten">{t.together} <span>↙</span></span></div>
        {error && <Notice error>{!error.initial && `${t.refreshError} `}{publicError(error.cause, locale)} <button className="text-button" onClick={() => void load(!state)}>{state ? t.refresh : t.retry}</button></Notice>}
        {!state && !error && <div className="loading" role="status"><Dices size={25} /> {t.loading}</div>}
        {state && <>
          <div className="welcome"><RichText>{authored(locale, state.welcome, state.welcomeHu)}</RichText>{state.facebook && <a className="external-link" target="_blank" rel="noopener noreferrer" href={state.facebook}>{t.facebook} <ArrowUpRight size={16} /></a>}</div>
          {state.event ? <>
            <div className="event-ticket"><div><CalendarDays size={20} /><span>{dateLabel(state.event.date, false, locale)}</span></div><div><Clock3 size={20} /><span>{authored(locale, state.event.time, state.event.timeHu)}</span></div><div><MapPin size={20} /><span>{authored(locale, state.event.venue, state.event.venueHu)}</span></div><span className="ticket-seats"><span className="live-dot" />{t.total(totalSeats)}</span></div>
            <div className="board-heading"><h3>{t.choose}</h3><span>{t.adventures(state.tables.length)}</span></div>
            <div className="adventure-grid">{state.tables.map((table, i) => <AdventureCard key={table.id} locale={locale} table={table} index={i} onTableChanged={updateTable} refresh={() => void load()} />)}</div>
            {!state.tables.length && <Notice>{t.noTables}</Notice>}
            <div className="newcomer-note"><span className="note-icon"><Sparkles size={26} /></span><div><h3>{t.firstTime}</h3><p>{t.newcomer}</p></div><span className="tiny-dice"><Dices size={42} strokeWidth={1} /></span></div>
          </> : <div className="empty-board"><Dices size={40} strokeWidth={1} /><h3>{t.emptyTitle}</h3><p>{t.empty}</p></div>}
        </>}
      </section>
    </main><Footer text={t} />
  </>;
}

function AdventureCard({ table, index, onTableChanged, refresh, locale }: { table: PublicAdventure; index: number; onTableChanged: (table: PublicAdventure) => void; refresh: () => void; locale: Locale }) {
  const t = copy[locale];
  const title = authored(locale, table.title, table.titleHu);
  const keywords = authored(locale, table.keywords, table.keywordsHu).split(',').filter(Boolean);
  const [expanded, setExpanded] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<{ cause: unknown } | null>(null);
  const [invalid, setInvalid] = useState<'invalid_fields' | 'invalid_email' | null>(null);
  const [confirmed, setConfirmed] = useState<{ nickname: string; email: string } | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const confirmationRef = useRef<HTMLDivElement>(null);
  const full = table.free === 0;
  useEffect(() => { if (expanded) formRef.current?.querySelector('input')?.focus(); }, [expanded]);
  useEffect(() => { if (confirmed) confirmationRef.current?.focus(); }, [confirmed]);
  async function reserve(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    setError(null);
    const invalidField = Array.from(form.querySelectorAll('input')).find((field) => !field.validity.valid || (field.required && !field.value.trim()));
    if (invalidField) {
      setInvalid(invalidField.type === 'email' ? 'invalid_email' : 'invalid_fields');
      invalidField.focus();
      return;
    }
    setInvalid(null); setPending(true);
    try {
      const result = await api<{ table: PublicAdventure }>('/api/tavern/reserve', { method: 'POST', body: JSON.stringify({ table: table.id, nickname: data.get('nickname'), realName: data.get('realName'), email: data.get('email') }) });
      setConfirmed({ nickname: String(data.get('nickname')).trim(), email: String(data.get('email')).trim().toLowerCase() });
      form.reset();
      onTableChanged(result.table);
    } catch (err) { setError({ cause: err }); refresh(); }
    finally { setPending(false); }
  }
  return <article className={`adventure-card art-${table.art}`}>
    <div className="card-art"><img src={table.image || `/art/${table.art}.svg`} alt="" loading="lazy" /><span className="table-number">{t.table} {String(index + 1).padStart(2, '0')}</span><span className="system-tag">{authored(locale, table.system, table.systemHu)}</span></div>
    <div className="card-body"><div className="card-kicker"><span className="level">{authored(locale, table.level, table.levelHu) || t.allWelcome}</span><span className={`availability ${full ? 'is-full' : table.free <= 2 ? 'is-low' : ''}`}><span className="live-dot" />{full ? t.complete : t.free(table.free, table.capacity)}</span></div>
      <h3>{title}</h3><p className="card-gm">{t.gm} · {table.gm}</p><p className="card-intro">{authored(locale, table.intro, table.introHu)}</p>
      {keywords.length > 0 && <ul className="table-keywords" role="list" aria-label={t.keywords}>{keywords.map((keyword) => <li key={keyword}>{keyword}</li>)}</ul>}
      <div className="card-description"><RichText>{authored(locale, table.details, table.detailsHu) || t.noDetails}</RichText></div>
      <div className="card-actions"><button type="button" className="button small primary full-width" aria-expanded={expanded} aria-controls={`registration-${table.id}`} onClick={() => { if (!expanded) refresh(); setExpanded(!expanded); }}>{t.registration}</button></div>
      <div id={`registration-${table.id}`} hidden={!expanded} className="registration-details">
        <div className="table-party">
          <h4>{t.party}</h4>
          {table.nicknames.length ? <ul role="list">{table.nicknames.map((nickname, i) => <li key={`${i}:${nickname}`}>{nickname}</li>)}</ul> : <p>{t.noNicknames}</p>}
        </div>
        {!full && !confirmed && <div className="reservation-panel">
        <div className="form-heading"><h4>{t.formTitle}</h4></div>
        <p>{t.privacy}</p>
        <form ref={formRef} onSubmit={reserve} noValidate>
          <Field label={t.nickname}><input name="nickname" autoComplete="nickname" required maxLength={60} placeholder={t.nicknamePlaceholder} aria-describedby={`nickname-help-${table.id}`} /></Field>
          <p className="nickname-help" id={`nickname-help-${table.id}`}>{t.nicknameHelp}</p>
          <Field label={t.realName}><input name="realName" autoComplete="name" maxLength={100} /></Field>
          <Field label={t.email}><input name="email" type="email" autoComplete="email" required maxLength={254} placeholder={t.emailPlaceholder} /></Field>
          <p className="form-help">{t.formHelp}</p>
          {invalid && <Notice error>{t[invalid]}</Notice>}
          {error && <Notice error>{publicError(error.cause, locale)}</Notice>}
          <button type="submit" className="button primary full-width" disabled={pending}>{pending ? t.saving : t.submit}</button>
        </form>
        </div>}
        {full && !confirmed && <p className="registration-full">{t.full}</p>}
        {confirmed && <div className="confirmation" role="status" tabIndex={-1} ref={confirmationRef}><Check size={26} /><div><h4>{t.confirmed(confirmed.nickname)}</h4><p>{t.confirmation(title)}</p></div></div>}
        <CancelReservation table={table} locale={locale} onCancelled={(next, email) => {
          setConfirmed((previous) => previous?.email === email ? null : previous);
          onTableChanged(next);
        }} />
      </div>
    </div>
  </article>;
}

function CancelReservation({ table, locale, onCancelled }: { table: PublicAdventure; locale: Locale; onCancelled: (table: PublicAdventure, email: string) => void }) {
  const t = copy[locale];
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<{ cause: unknown } | null>(null);
  const [cancelled, setCancelled] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => { if (open) inputRef.current?.focus(); }, [open]);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!email.trim() || pending) return;
    setPending(true);
    setError(null);
    try {
      const { table: next } = await api<{ table: PublicAdventure }>('/api/tavern/cancel', {
        method: 'POST', body: JSON.stringify({ table: table.id, email }),
      });
      setEmail('');
      setOpen(false);
      setCancelled(true);
      onCancelled(next, email.trim().toLowerCase());
    } catch (cause) {
      setError({ cause });
    } finally { setPending(false); }
  }
  if (!cancelled && table.free === table.capacity) return null;
  return <div className="cancellation-panel">
    {cancelled && <Notice>{t.cancelled}</Notice>}
    {table.free < table.capacity && (open ? <form onSubmit={submit} noValidate>
      <Field label={t.cancellationEmail}><input ref={inputRef} type="email" autoComplete="email" maxLength={254} required disabled={pending} value={email} onChange={(e) => { setEmail(e.target.value); setError(null); }} /></Field>
      {error && <Notice error>{publicError(error.cause, locale)}</Notice>}
      <button type="submit" className="button outline full-width" disabled={!email.trim() || pending}>{pending ? t.cancelling : t.confirmCancellation}</button>
    </form> : <button type="button" className="button outline full-width" onClick={() => { setOpen(true); setCancelled(false); }}>{t.cancelReservation}</button>)}
  </div>;
}
