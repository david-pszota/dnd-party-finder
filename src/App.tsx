import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { ArrowDown, ArrowRight, ArrowUpRight, CalendarDays, Check, ChevronDown, Clock3, Dices, HeartHandshake, MapPin, Sparkles, Users, X } from 'lucide-react';
import { Brand, Field, Footer, Notice, RichText } from './components';
import { api, dateLabel } from './types';
import type { PublicAdventure, PublicState } from './types';
import { Admin } from './Admin';

export function App() {
  return location.pathname.replace(/\/$/, '') === '/admin' ? <Admin /> : <PublicBoard />;
}

function PublicBoard() {
  const [state, setState] = useState<PublicState | null>(null);
  const [error, setError] = useState('');
  const [refreshError, setRefreshError] = useState('');
  const requestId = useRef(0);
  async function load(initial = false) {
    const id = ++requestId.current;
    try {
      const next = await api<PublicState>('/api/tavern/public');
      if (id === requestId.current) { setState(next); setError(''); setRefreshError(''); }
    } catch (err) {
      if (id !== requestId.current) return;
      const message = (err as Error).message;
      if (initial) setError(message); else setRefreshError(message);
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
    <a className="skip-link" href="#adventures">Skip to adventures</a>
    {state?.demo && <div className="demo-strip">A little make-believe: this is a synthetic demo. No real events or reservations. <a href="/admin">Explore the staff room <ArrowUpRight size={12} /></a></div>}
    <header className="site-header"><div className="container header-inner"><Brand /><nav aria-label="Main navigation"><a href="#how-it-works">How it works</a><a href="#adventures" className="nav-cta">Find a seat <ArrowUpRight size={16} /></a></nav></div></header>
    <main>
      <section className="hero container" aria-labelledby="hero-title">
        <div className="hero-copy"><div className="eyebrow"><span className="little-star">✦</span> YOUR LOCAL ADVENTURING GUILD</div>
          <h1 id="hero-title">Strangers today.<br />A party <em>by tonight.</em></h1>
          <p>One evening. A handful of dice.<br className="desktop-break" /> A whole new story to get lost in.</p>
          <a className="button primary" href="#adventures">Find your next adventure <ArrowDown size={17} /></a>
          <div className="hero-footnote"><span className="avatar-stack"><span>M</span><span>R</span><span>J</span></span><span>A table for every kind of adventurer.</span></div>
        </div>
        <div className="hero-art"><img src="/art/tavern.svg" alt="An inviting lantern-lit tavern nestled among pine trees and rolling hills" /><span className="hero-stamp"><Dices size={21} /><span>EST. FOR<br /><strong>GOOD COMPANY</strong></span></span><span className="art-caption">THE ADVENTURE BEGINS AT THE TABLE</span></div>
      </section>
      <section id="how-it-works" className="how-strip" aria-label="How it works"><div className="container how-inner">
        <div><span className="step-no">01</span><Dices size={22} /><span>Pick a one-shot<span>Big adventures. One evening.</span></span></div>
        <div><span className="step-no">02</span><Users size={22} /><span>Save your seat<span>No account. No fuss.</span></span></div>
        <div><span className="step-no">03</span><HeartHandshake size={22} /><span>Meet your party<span>New faces, familiar dice.</span></span></div>
      </div></section>
      <section className="container gathering" id="adventures" aria-labelledby="gathering-title">
        <div className="section-top"><div><div className="eyebrow"><span className="little-star">✦</span> THE QUEST BOARD</div><h2 id="gathering-title">{state?.event?.title || 'Your next gathering'}</h2></div><span className="handwritten">Adventure is better together <span>↙</span></span></div>
        {error && <Notice error>{error} <button className="text-button" onClick={() => void load(true)}>Try again</button></Notice>}
        {!state && !error && <div className="loading" role="status"><Dices size={25} /> Setting out the dice…</div>}
        {state && <>
          <div className="welcome"><RichText>{state.welcome}</RichText>{state.facebook && <a className="external-link" target="_blank" rel="noopener noreferrer" href={state.facebook}>Meet us on Facebook <ArrowUpRight size={16} /></a>}</div>
          {state.event ? <>
            <div className="event-ticket"><div><CalendarDays size={20} /><span>{dateLabel(state.event.date)}</span></div><div><Clock3 size={20} /><span>{state.event.time}</span></div><div><MapPin size={20} /><span>{state.event.venue}</span></div><span className="ticket-seats"><span className="live-dot" />{totalSeats} seats waiting</span></div>
            <div className="board-heading"><h3>Choose your story</h3><span>{state.tables.length} one-shots · One unforgettable evening</span></div>
            {refreshError && <Notice error>Availability could not be refreshed. {refreshError} <button className="text-button" onClick={() => void load()}>Refresh</button></Notice>}
            <div className="adventure-grid">{state.tables.map((table, i) => <AdventureCard key={table.id} table={table} index={i} onBooked={updateTable} refresh={() => void load()} />)}</div>
            {!state.tables.length && <Notice>The GMs are putting the finishing touches on their adventures. Check back soon.</Notice>}
            <div className="newcomer-note"><span className="note-icon"><Sparkles size={26} /></span><div><h3>First time rolling the dice?</h3><p>You're exactly who we hoped would come. Our GMs bring the characters, explain the rules, and make sure everyone has a moment to shine.</p></div><span className="tiny-dice"><Dices size={42} strokeWidth={1} /></span></div>
          </> : <div className="empty-board"><Dices size={40} strokeWidth={1} /><h3>The next chapter is on its way.</h3><p>Our hosts are planning the next gathering. Come back soon for fresh adventures and open seats.</p></div>}
        </>}
      </section>
    </main><Footer />
  </>;
}

function AdventureCard({ table, index, onBooked, refresh }: { table: PublicAdventure; index: number; onBooked: (table: PublicAdventure) => void; refresh: () => void }) {
  const [expanded, setExpanded] = useState(false);
  const [reserving, setReserving] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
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
    setPending(true); setError('');
    try {
      const result = await api<{ table: PublicAdventure }>('/api/tavern/reserve', { method: 'POST', body: JSON.stringify({ table: table.id, nickname: data.get('nickname'), realName: data.get('realName'), email: data.get('email') }) });
      setConfirmed(String(data.get('nickname')).trim());
      form.reset();
      setReserving(false);
      onBooked(result.table);
    } catch (err) { setError((err as Error).message); refresh(); }
    finally { setPending(false); }
  }
  return <article className={`adventure-card art-${table.art}`}>
    <div className="card-art"><img src={table.image || `/art/${table.art}.svg`} alt="" loading="lazy" /><span className="table-number">TABLE {String(index + 1).padStart(2, '0')}</span><span className="system-tag">{table.system}</span></div>
    <div className="card-body"><div className="card-kicker"><span>YOUR GM · {table.gm}</span><span className={`availability ${full ? 'is-full' : table.free <= 2 ? 'is-low' : ''}`}><span className="live-dot" />{full ? 'Party complete' : `${table.free} of ${table.capacity} seats free`}</span></div>
      <h3>{table.title}</h3><p className="card-intro">{table.intro}</p>
      <div className="level"><Sparkles size={14} />{table.level || 'All adventurers welcome'}</div>
      <div className="card-actions"><button className="details-toggle" aria-expanded={expanded} aria-controls={`details-${table.id}`} onClick={() => { if (!expanded) refresh(); setExpanded(!expanded); }}>The finer details <ChevronDown size={16} className={expanded ? 'rotated' : ''} /></button><button className={`button small ${full ? 'muted' : 'primary'}`} disabled={full || !!confirmed} onClick={() => setReserving(!reserving)} aria-expanded={reserving} aria-controls={`reserve-${table.id}`}>{confirmed ? <><Check size={16} /> Seat saved</> : full ? 'Table full' : <>Save my seat <ArrowRight size={15} /></>}</button></div>
      <div id={`details-${table.id}`} hidden={!expanded} className="table-details">
        {expanded && <>
          <RichText>{table.details || 'Your GM will share the details at the table.'}</RichText>
          <div className="table-party">
            <h4>Who's at the table</h4>
            {table.nicknames.length ? <ul role="list">{table.nicknames.map((nickname, i) => <li key={`${i}:${nickname}`}>{nickname}</li>)}</ul> : <p>No public nicknames yet.</p>}
          </div>
        </>}
      </div>
      <div id={`reserve-${table.id}`} hidden={!reserving} className="reservation-panel">
        <div className="form-heading"><h4>A place in the party</h4><button type="button" className="icon-button" aria-label="Close reservation form" onClick={() => setReserving(false)}><X size={18} /></button></div>
        <p>Just the essentials. Your real name and email stay with the hosts, never on the quest board.</p>
        <form ref={formRef} onSubmit={reserve}>
          <Field label="Nickname"><input name="nickname" autoComplete="nickname" required maxLength={60} placeholder="What should your party call you?" aria-describedby={`nickname-help-${table.id}`} /></Field>
          <p className="nickname-help" id={`nickname-help-${table.id}`}>Your nickname will be visible in the public table details. Choose a name you’re comfortable sharing.</p>
          <Field label="Real name (optional)"><input name="realName" autoComplete="name" maxLength={100} /></Field>
          <Field label="Email"><input name="email" type="email" autoComplete="email" required maxLength={254} placeholder="you@example.com" /></Field>
          <p className="form-help">One table per person per gathering. No emails are sent. If plans change, contact the event hosts to cancel.</p>
          {error && <Notice error>{error}</Notice>}
          <button type="submit" className="button primary full-width" disabled={pending}>{pending ? 'Saving your seat…' : 'Count me in'}<ArrowRight size={16} /></button>
        </form>
      </div>
      {confirmed && <div className="confirmation" role="status" tabIndex={-1} ref={confirmationRef}><Check size={26} /><div><h4>You're in, {confirmed}!</h4><p>Your seat at <strong>{table.title}</strong> is saved. Note the date and venue above — no confirmation email will follow. See you at the table!</p></div></div>}
    </div>
  </article>;
}
