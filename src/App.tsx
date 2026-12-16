import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { ArrowDown, ArrowRight, ArrowUpRight, CalendarDays, Check, ChevronDown, Clock3, Dices, HeartHandshake, MapPin, Sparkles, Users, X } from 'lucide-react';
import { Brand, Field, Footer, Notice, RichText } from './components';
import { api, dateLabel } from './types';
import type { PublicAdventure, PublicState } from './types';
import { Admin } from './Admin';
import { authored, copy, localeKey, publicError } from './locale';
import type { Locale } from './locale';

export function App() {
  const isAdmin = location.pathname.replace(/\/$/, '') === '/admin';
  useEffect(() => {
    if (isAdmin) { document.documentElement.lang = 'en'; document.title = 'The Rolling Tavern · Staff'; }
  }, [isAdmin]);
  return isAdmin ? <Admin /> : <PublicBoard />;
}

function PublicBoard() {
  const [locale, setLocale] = useState<Locale>(() => {
    try { return localStorage.getItem(localeKey) === 'en' ? 'en' : 'hu'; } catch { return 'hu'; }
  });
  const t = copy[locale];
  const [state, setState] = useState<PublicState | null>(null);
  const [error, setError] = useState<{ cause: unknown; initial: boolean } | null>(null);
  const requestId = useRef(0);
  useEffect(() => {
    document.documentElement.lang = locale;
    document.title = t.title;
  }, [locale, t.title]);
  function chooseLanguage(next: Locale) {
    setLocale(next);
    try { localStorage.setItem(localeKey, next); } catch { /* Switching still works when storage is disabled. */ }
  }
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
    <header className="site-header"><div className="container header-inner"><Brand label={t.home} /><nav aria-label={t.nav}><a href="#how-it-works">{t.how}</a><a href="#adventures" className="nav-cta">{t.findSeat} <ArrowUpRight size={16} /></a><div className="language-switch" role="group" aria-label={t.language}><button type="button" lang="hu" aria-pressed={locale === 'hu'} onClick={() => chooseLanguage('hu')}>Magyar</button><button type="button" lang="en" aria-pressed={locale === 'en'} onClick={() => chooseLanguage('en')}>English</button></div></nav></div></header>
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
            <div className="adventure-grid">{state.tables.map((table, i) => <AdventureCard key={table.id} locale={locale} table={table} index={i} onBooked={updateTable} refresh={() => void load()} />)}</div>
            {!state.tables.length && <Notice>{t.noTables}</Notice>}
            <div className="newcomer-note"><span className="note-icon"><Sparkles size={26} /></span><div><h3>{t.firstTime}</h3><p>{t.newcomer}</p></div><span className="tiny-dice"><Dices size={42} strokeWidth={1} /></span></div>
          </> : <div className="empty-board"><Dices size={40} strokeWidth={1} /><h3>{t.emptyTitle}</h3><p>{t.empty}</p></div>}
        </>}
      </section>
    </main><Footer text={t} />
  </>;
}

function AdventureCard({ table, index, onBooked, refresh, locale }: { table: PublicAdventure; index: number; onBooked: (table: PublicAdventure) => void; refresh: () => void; locale: Locale }) {
  const t = copy[locale];
  const title = authored(locale, table.title, table.titleHu);
  const [expanded, setExpanded] = useState(false);
  const [reserving, setReserving] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<{ cause: unknown } | null>(null);
  const [invalid, setInvalid] = useState<'invalid_fields' | 'invalid_email' | null>(null);
  const [confirmed, setConfirmed] = useState('');
  const formRef = useRef<HTMLFormElement>(null);
  const confirmationRef = useRef<HTMLDivElement>(null);
  const full = table.free === 0;
  useEffect(() => { if (reserving) formRef.current?.querySelector('input')?.focus(); }, [reserving]);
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
      setConfirmed(String(data.get('nickname')).trim());
      form.reset();
      setReserving(false);
      onBooked(result.table);
    } catch (err) { setError({ cause: err }); refresh(); }
    finally { setPending(false); }
  }
  return <article className={`adventure-card art-${table.art}`}>
    <div className="card-art"><img src={table.image || `/art/${table.art}.svg`} alt="" loading="lazy" /><span className="table-number">{t.table} {String(index + 1).padStart(2, '0')}</span><span className="system-tag">{authored(locale, table.system, table.systemHu)}</span></div>
    <div className="card-body"><div className="card-kicker"><span>{t.gm} · {table.gm}</span><span className={`availability ${full ? 'is-full' : table.free <= 2 ? 'is-low' : ''}`}><span className="live-dot" />{full ? t.complete : t.free(table.free, table.capacity)}</span></div>
      <h3>{title}</h3><p className="card-intro">{authored(locale, table.intro, table.introHu)}</p>
      <div className="level"><Sparkles size={14} />{authored(locale, table.level, table.levelHu) || t.allWelcome}</div>
      <div className="card-actions"><button className="details-toggle" aria-expanded={expanded} aria-controls={`details-${table.id}`} onClick={() => { if (!expanded) refresh(); setExpanded(!expanded); }}>{t.details} <ChevronDown size={16} className={expanded ? 'rotated' : ''} /></button><button className={`button small ${full ? 'muted' : 'primary'}`} disabled={full || !!confirmed} onClick={() => setReserving(!reserving)} aria-expanded={reserving} aria-controls={`reserve-${table.id}`}>{confirmed ? <><Check size={16} /> {t.saved}</> : full ? t.full : <>{t.saveSeat} <ArrowRight size={15} /></>}</button></div>
      <div id={`details-${table.id}`} hidden={!expanded} className="table-details">
        {expanded && <>
          <RichText>{authored(locale, table.details, table.detailsHu) || t.noDetails}</RichText>
          <div className="table-party">
            <h4>{t.party}</h4>
            {table.nicknames.length ? <ul role="list">{table.nicknames.map((nickname, i) => <li key={`${i}:${nickname}`}>{nickname}</li>)}</ul> : <p>{t.noNicknames}</p>}
          </div>
        </>}
      </div>
      <div id={`reserve-${table.id}`} hidden={!reserving} className="reservation-panel">
        <div className="form-heading"><h4>{t.formTitle}</h4><button type="button" className="icon-button" aria-label={t.closeForm} onClick={() => setReserving(false)}><X size={18} /></button></div>
        <p>{t.privacy}</p>
        <form ref={formRef} onSubmit={reserve} noValidate>
          <Field label={t.nickname}><input name="nickname" autoComplete="nickname" required maxLength={60} placeholder={t.nicknamePlaceholder} aria-describedby={`nickname-help-${table.id}`} /></Field>
          <p className="nickname-help" id={`nickname-help-${table.id}`}>{t.nicknameHelp}</p>
          <Field label={t.realName}><input name="realName" autoComplete="name" maxLength={100} /></Field>
          <Field label={t.email}><input name="email" type="email" autoComplete="email" required maxLength={254} placeholder={t.emailPlaceholder} /></Field>
          <p className="form-help">{t.formHelp}</p>
          {invalid && <Notice error>{t[invalid]}</Notice>}
          {error && <Notice error>{publicError(error.cause, locale)}</Notice>}
          <button type="submit" className="button primary full-width" disabled={pending}>{pending ? t.saving : t.submit}<ArrowRight size={16} /></button>
        </form>
      </div>
      {confirmed && <div className="confirmation" role="status" tabIndex={-1} ref={confirmationRef}><Check size={26} /><div><h4>{t.confirmed(confirmed)}</h4><p>{t.confirmation(title)}</p></div></div>}
    </div>
  </article>;
}
