import { createContext, useContext, useEffect, useRef, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { ArrowLeft, ArrowUpRight, Check, ChevronRight, Dices, Eye, LockKeyhole, LogOut, Plus, Save, Users } from 'lucide-react';
import { Brand, Field, LanguageSwitch, MarkdownEditor, Notice, RichText } from './components';
import { api, dateLabel, RequestError } from './types';
import type { Adventure, Booking, Gathering, StaffState } from './types';
import { authored, copy, useLanguage } from './locale';
import type { Locale } from './locale';
import { adminError, adminText } from './adminLocale';

type Mutate = <T>(path: string, options: RequestInit) => Promise<T>;

export function Admin() {
  const { locale, chooseLanguage } = useLanguage();
  useEffect(() => {
    document.documentElement.lang = locale;
    document.title = locale === 'hu' ? 'The Rolling Tavern · Szervezők' : 'The Rolling Tavern · Staff';
  }, [locale]);
  return <AdminLocale.Provider value={locale}><AdminContent locale={locale} chooseLanguage={chooseLanguage} /></AdminLocale.Provider>;
}

const AdminLocale = createContext<Locale>('hu');
function useAdminText() {
  const locale = useContext(AdminLocale);
  return { locale, t: (text: string) => adminText(locale, text) };
}

function AdminContent({ locale, chooseLanguage }: { locale: Locale; chooseLanguage: (locale: Locale) => void }) {
  const { t } = useAdminText();
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    root.current?.querySelectorAll('input, textarea, select').forEach((input) => {
      if (input instanceof HTMLInputElement || input instanceof HTMLTextAreaElement || input instanceof HTMLSelectElement) input.setCustomValidity('');
    });
  }, [locale]);
  const [token, setToken] = useState(() => sessionStorage.getItem('tavern-staff') || '');
  const [state, setState] = useState<StaffState | null>(null);
  const [error, setError] = useState<{ cause: unknown; login?: boolean; refresh?: boolean } | null>(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState('');
  const [tab, setTab] = useState<'events' | 'welcome'>('events');
  function logout() { sessionStorage.removeItem('tavern-staff'); setToken(''); setState(null); setMessage(''); }
  async function load(auth: string) {
    try {
      const next = await api<StaffState>('/api/tavern/staff', {}, auth);
      setState(next); setError(null);
      setSelected((value) => value || next.events[0]?.id || 'new');
    } catch (err) { if (err instanceof RequestError && err.status === 401) logout(); setError({ cause: err }); }
  }
  useEffect(() => { if (token) void load(token); }, [token]);
  async function login(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); setError(null);
    const data = new FormData(e.currentTarget);
    try {
      const auth = await api<{ token: string }>('/api/collections/staff/auth-with-password', { method: 'POST', body: JSON.stringify({ identity: data.get('username'), password: data.get('password') }) });
      sessionStorage.setItem('tavern-staff', auth.token); setToken(auth.token);
    } catch (err) { setError({ cause: err, login: true }); } finally { setBusy(false); }
  }
  const mutate: Mutate = async (path, options) => {
    setBusy(true); setError(null); setMessage('');
    try {
      const result = await api(path, options, token);
      setMessage((result as { message?: string }).message || 'Changes saved.');
      try {
        setState(await api<StaffState>('/api/tavern/staff', {}, token));
      } catch (err) {
        setError({ cause: err, refresh: true });
      }
      return result as never;
    } catch (err) {
      if (err instanceof RequestError && err.status === 401) logout();
      setError({ cause: err });
      throw err;
    } finally { setBusy(false); }
  };
  const event = state?.events.find((item) => item.id === selected);
  return <div className="admin-page" ref={root} onInvalidCapture={(e) => {
    const input = e.target;
    if (input instanceof HTMLInputElement || input instanceof HTMLTextAreaElement || input instanceof HTMLSelectElement) input.setCustomValidity(t('Please check this field.'));
  }} onInputCapture={(e) => {
    const input = e.target;
    if (input instanceof HTMLInputElement || input instanceof HTMLTextAreaElement || input instanceof HTMLSelectElement) input.setCustomValidity('');
  }}><header className="site-header"><div className="container header-inner"><Brand label={copy[locale].home} /><nav aria-label={copy[locale].nav}><a href="/"><ArrowUpRight size={16} /> {t("Public board")}</a>{token && <button className="text-button" onClick={logout}><LogOut size={15} /> {t("Sign out")}</button>}<LanguageSwitch locale={locale} chooseLanguage={chooseLanguage} /></nav></div></header>
    {!token ? <main className="login-wrap"><div className="login-art"><img src="/art/tavern.svg" alt="" /><span>{t("The stories start here.")}</span></div><section className="login-card"><span className="eyebrow"><LockKeyhole size={15} /> {t("STAFF ENTRANCE")}</span><h1>{t("Behind the bar.")}</h1><p>{t("A little preparation. A lot of adventure.")}<br />{t("Sign in to get the next gathering ready.")}</p><form onSubmit={login}><Field label={t("Username")}><input name="username" required autoComplete="username" maxLength={60} /></Field><Field label={t("Password")}><input name="password" type="password" required autoComplete="current-password" /></Field>{error && <Notice error>{adminError(locale, error.cause, error.login)}</Notice>}<button className="button primary full-width" disabled={busy}>{busy ? t("Opening the door…") : t("Enter the staff room")}<ChevronRight size={17} /></button></form><small>{t("For invited admins and GMs only. Need access? Ask your event host. There is no public registration.")}</small><a className="back-link" href="/"><ArrowLeft size={14} /> {t("Back to the quest board")}</a></section></main>
      : <main className="container admin-main"><div className="section-top"><div><span className="eyebrow">{t("THE INNKEEPER'S DESK")}</span><h1>{t("Make room for adventure.")}</h1></div><span className="staff-badge"><LockKeyhole size={14} /> {t("Trusted staff")}</span></div>
        {state?.demo && <Notice>{t("Synthetic demo · All hosts, attendees, and events are fictional. Demo login: innkeeper / DemoOnly!Tavern2027.")}</Notice>}
        {error && <Notice error>{error.refresh && `${t('Your change was saved, but the ledger could not be refreshed. Reload before making further changes.')} `}{adminError(locale, error.cause, error.login)} {!state && <button className="text-button" onClick={() => void load(token)}>{t("Try again")}</button>}</Notice>}
        {message && <Notice><Check size={16} /> {t(message)}</Notice>}
        {!state && !error && <p role="status">{t("Opening the ledger…")}</p>}
        {state && <><div className="admin-tabs" role="group" aria-label={t("Staff sections")}><button aria-pressed={tab === 'events'} onClick={() => setTab('events')}><Dices size={17} /> {t("Gatherings & rosters")}</button><button aria-pressed={tab === 'welcome'} onClick={() => setTab('welcome')}><Eye size={17} /> {t("Welcome board")}</button></div>
          {tab === 'welcome' ? <WelcomeForm state={state} mutate={mutate} busy={busy} /> : <div className="admin-layout"><aside className="event-sidebar"><h2>{t("The gathering ledger")}</h2><button className="button outline full-width" onClick={() => setSelected('new')}><Plus size={16} /> {t("New gathering")}</button><div className="event-list">{state.events.map((item) => <button key={item.id} className={selected === item.id ? 'selected' : ''} onClick={() => setSelected(item.id)}><span className={`status-tag ${item.published ? 'published' : ''}`}>{item.published ? t("Public now") : t("Staff only")}</span><strong>{authored(locale, item.title, item.titleHu)}</strong><span>{dateLabel(item.date, true, locale)}</span></button>)}</div><p className="form-help">{t("Only one gathering can be public. Publishing another keeps this one's tables and rosters safely in the ledger.")}</p></aside>
            <section className="event-workspace" aria-label={t("Selected gathering")}><EventForm key={selected} event={event} mutate={mutate} busy={busy} onCreated={setSelected} />
              {event && <><div className="board-heading"><h2>{t("Tables & guest lists")}</h2><span><Users size={14} /> {state.bookings.filter((b) => b.event === event.id).length} {t('reservations')}</span></div><p className="form-help">{t("Guest contact details are private to staff. Cancelling removes the reservation and immediately frees the seat.")}</p>
                {state.tables.filter((t) => t.event === event.id).map((table) => <StaffTable key={table.id} table={table} bookings={state.bookings.filter((b) => b.table === table.id)} mutate={mutate} busy={busy} />)}
                <details className="staff-panel new-table"><summary><Plus size={18} /> {t("Add an adventure")}</summary><TableForm key={`${event.id}-${state.tables.length}`} eventId={event.id} mutate={mutate} busy={busy} /></details>
              </>}
            </section></div>}
        </>}
      </main>}
    <div className="admin-footer">THE ROLLING TAVERN <span>·</span> {t("A good story takes a good host.")}</div>
  </div>;
}

function WelcomeForm({ state, mutate, busy }: { state: StaffState; mutate: Mutate; busy: boolean }) {
  const { locale, t } = useAdminText();
  const [preview, setPreview] = useState({ en: state.welcome, hu: state.welcomeHu });
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    try { await mutate('/api/tavern/settings', { method: 'PUT', body: JSON.stringify(Object.fromEntries(data)) }); } catch { /* Shared error banner reports the failure. */ }
  }
  return <section className="welcome-editor staff-panel"><div><h2>{t("The welcome board")}</h2><p>{t("English is optional. When it is missing, guests see the Hungarian message.")}</p></div><form onSubmit={submit} onInput={(e) => { const data = new FormData(e.currentTarget); setPreview({ en: String(data.get('welcome') || ''), hu: String(data.get('welcomeHu') || '') }); }}>
    <MarkdownEditor locale={locale} name="welcomeHu" label={t("Welcome message (Hungarian)")} initial={state.welcomeHu} />
    <MarkdownEditor locale={locale} name="welcome" label={t("Welcome message (English, optional)")} initial={state.welcome} />
    <Field label={t("Facebook event link (optional)")}><input name="facebook" type="url" defaultValue={state.facebook} maxLength={500} placeholder="https://www.facebook.com/events/…" /></Field><button className="button primary" disabled={busy}><Save size={16} /> {t("Save welcome board")}</button>
  </form><div className="welcome-preview"><span className="eyebrow">{t("FORMATTED PREVIEW · HUNGARIAN")}</span><RichText>{preview.hu || preview.en}</RichText></div><div className="welcome-preview"><span className="eyebrow">{t("FORMATTED PREVIEW · ENGLISH")}</span><RichText>{preview.en || preview.hu}</RichText></div></section>;
}

function EventForm({ event, mutate, busy, onCreated }: { event?: Gathering; mutate: Mutate; busy: boolean; onCreated: (id: string) => void }) {
  const { locale, t } = useAdminText();
  const [editing, setEditing] = useState(!event);
  const [publishConfirm, setPublishConfirm] = useState(false);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget));
    try {
      const result = await mutate<Gathering>(`/api/tavern/events${event ? `/${event.id}` : ''}`, { method: event ? 'PUT' : 'POST', body: JSON.stringify(data) });
      setEditing(false);
      onCreated(result.id);
    } catch { /* Shared error banner reports the failure. */ }
  }
  async function publish() {
    try { await mutate(`/api/tavern/events/${event!.id}/publish`, { method: 'POST', body: JSON.stringify({ published: !event!.published }) }); setPublishConfirm(false); } catch { /* Shared error banner reports the failure. */ }
  }
  return <div className="staff-panel"><div className="panel-title"><h2>{event ? t("Gathering details") : t("A new chapter")}</h2><span className={`status-tag ${event?.published ? 'published' : ''}`}>{event?.published ? t("Public now") : t("Staff only")}</span></div>
    {event && !editing && <dl className="form-columns gathering-details">
      {[
        ["Date", dateLabel(event.date, true, locale)],
        ["Gathering name (Hungarian)", event.titleHu],
        ["Gathering name (English, optional)", event.title],
        ["Time (Hungarian)", event.timeHu],
        ["Time (English, optional)", event.time],
        ["Venue (Hungarian)", event.venueHu],
        ["Venue (English, optional)", event.venue],
      ].map(([label, value]) => <div key={label}><dt>{t(label)}</dt><dd>{value || '—'}</dd></div>)}
    </dl>}
    <form onSubmit={submit}>
      <div id="gathering-details-fields" hidden={!editing}>{editing && <>
      <p className="form-help">{t("English is optional. Guests see Hungarian when an English field is blank. Existing English-only copy is still used when Hungarian is missing.")}</p>
      <Field label={t("Date")}><input name="date" type="date" defaultValue={event?.date} required /></Field>
      <div className="form-columns">
        <Field label={t("Gathering name (Hungarian)")}><input name="titleHu" defaultValue={event?.titleHu} maxLength={120} /></Field>
        <Field label={t("Gathering name (English, optional)")}><input name="title" defaultValue={event?.title} maxLength={120} /></Field>
        <Field label={t("Time (Hungarian)")}><input name="timeHu" defaultValue={event?.timeHu} maxLength={80} placeholder="16:00 – 21:00 CET" /></Field>
        <Field label={t("Time (English, optional)")}><input name="time" defaultValue={event?.time} maxLength={80} /></Field>
        <Field label={t("Venue (Hungarian)")}><input name="venueHu" defaultValue={event?.venueHu} maxLength={160} /></Field>
        <Field label={t("Venue (English, optional)")}><input name="venue" defaultValue={event?.venue} maxLength={160} /></Field>
      </div>
      </>}</div>
      <div className="form-buttons"><button className="button primary" type={editing ? 'submit' : 'button'} disabled={busy} aria-expanded={editing} aria-controls="gathering-details-fields" onClick={(e) => {
        if (!editing) { e.preventDefault(); setEditing(true); }
      }}><Save size={16} />{event ? t(editing ? "Save details" : "Edit details") : t("Create draft")}</button>{event && <button type="button" className="button outline" disabled={busy} onClick={() => setPublishConfirm(!publishConfirm)}><Eye size={16} />{event.published ? t("Unpublish") : t("Publish gathering")}</button>}</div>
    </form>
    {publishConfirm && <div className="inline-confirm"><p>{event?.published ? t("Hide this gathering from guests? Existing reservations are kept.") : t("Publish the saved gathering and its tables? Any current public gathering becomes staff-only. Save any edited details first.")}</p><button className="button primary small" disabled={busy} onClick={() => void publish()}>{t(event?.published ? 'Confirm unpublish' : 'Confirm publish')}</button><button className="text-button" onClick={() => setPublishConfirm(false)}>{t("Never mind")}</button></div>}
  </div>;
}

function StaffTable({ table, bookings, mutate, busy }: { table: Adventure; bookings: Booking[]; mutate: Mutate; busy: boolean }) {
  const { locale, t } = useAdminText();
  return <div className="staff-panel"><div className="panel-title"><div><span className="eyebrow">{authored(locale, table.system, table.systemHu)} · {t('GM')} {table.gm}</span><h3>{authored(locale, table.title, table.titleHu)}</h3></div><span className="seat-pill">{table.free}/{table.capacity} {t('free')}</span></div><details className="table-edit"><summary>{t("Edit adventure")} <ChevronRight size={16} /></summary><TableForm key={`${table.id}-${table.title}-${table.capacity}-${table.image}`} table={table} eventId={table.event} mutate={mutate} busy={busy} /></details>
    <details className="roster-details" open><summary><Users size={16} /> {t("Private roster")} <span>{bookings.length}</span></summary>{!bookings.length ? <p className="form-help">{t("A fresh party is waiting to happen. No reservations yet.")}</p> : <ul className="roster-list">{bookings.map((booking) => <RosterRow key={booking.id} booking={booking} mutate={mutate} busy={busy} />)}</ul>}</details>
  </div>;
}

function RosterRow({ booking, mutate, busy }: { booking: Booking; mutate: Mutate; busy: boolean }) {
  const { t } = useAdminText();
  const [confirm, setConfirm] = useState(false);
  async function cancel() {
    try { await mutate(`/api/tavern/bookings/${booking.id}`, { method: 'DELETE' }); } catch { /* Shared error banner reports the failure. */ }
  }
  return <li><div><strong>{booking.nickname}</strong>{booking.realName && <span>{booking.realName}</span>}<a href={`mailto:${booking.email}`}>{booking.email}</a></div><div>{confirm ? <><span className="cancel-question">{t("Free this seat?")}</span><button className="text-button danger" disabled={busy} onClick={() => void cancel()}>{t("Yes, cancel")}</button><button className="text-button" onClick={() => setConfirm(false)}>{t("Keep")}</button></> : <button className="text-button danger" onClick={() => setConfirm(true)}>{t("Cancel seat")}</button>}</div></li>;
}

function TableForm({ table, eventId, mutate, busy }: { table?: Adventure; eventId: string; mutate: Mutate; busy: boolean }) {
  const { locale, t } = useAdminText();
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    data.set('event', eventId);
    try {
      await mutate(`/api/tavern/tables${table ? `/${table.id}` : ''}`, { method: table ? 'PUT' : 'POST', body: data });
      if (!table) form.reset();
    } catch { /* Shared error banner reports the failure. */ }
  }
  const wrap = (label: string, children: ReactNode) => <Field label={label}>{children}</Field>;
  return <form className="table-form" onSubmit={submit}>
    <p className="form-help">{t("English is optional. Guests see Hungarian when an English field is blank. Existing English-only copy is still used when Hungarian is missing.")}</p>
    <div className="form-columns">
      {wrap(t("Adventure title (Hungarian)"), <input name="titleHu" defaultValue={table?.titleHu} maxLength={120} />)}
      {wrap(t("Adventure title (English, optional)"), <input name="title" defaultValue={table?.title} maxLength={120} />)}
      {wrap(t("Game system / type (Hungarian)"), <input name="systemHu" defaultValue={table?.systemHu ?? 'D&D 5e'} maxLength={80} />)}
      {wrap(t("Game system / type (English, optional)"), <input name="system" defaultValue={table?.system} maxLength={80} />)}
      {wrap(t("Short introduction (Hungarian)"), <textarea name="introHu" defaultValue={table?.introHu} maxLength={400} rows={3} />)}
      {wrap(t("Short introduction (English, optional)"), <textarea name="intro" defaultValue={table?.intro} maxLength={400} rows={3} />)}
      {wrap(t("Level & experience (Hungarian)"), <input name="levelHu" defaultValue={table?.levelHu} maxLength={80} />)}
      {wrap(t("Level & experience (English, optional)"), <input name="level" defaultValue={table?.level} maxLength={80} />)}
    </div>
    <div className="form-columns">
      {wrap(t('Keywords (Hungarian, optional)'), <input name="keywordsHu" defaultValue={table?.keywordsHu} maxLength={240} />)}
      {wrap(t('Keywords (English, optional)'), <input name="keywords" defaultValue={table?.keywords} maxLength={240} />)}
    </div>
    <p className="form-help">{t('Separate keywords with commas. They appear on the public adventure card.')}</p>
    {wrap(t("GM name"), <input name="gm" required defaultValue={table?.gm} maxLength={80} />)}
    <div className="form-columns">{wrap(t("Seats (1–20)"), <input name="capacity" type="number" min={1} max={20} required defaultValue={table?.capacity || 6} />)}{wrap(t("Board order (0–99)"), <input name="position" type="number" min={0} max={99} required defaultValue={table?.position || 0} />)}</div>
    <MarkdownEditor locale={locale} name="detailsHu" label={t("Expanded adventure details (Hungarian)")} initial={table?.detailsHu} />
    <MarkdownEditor locale={locale} name="details" label={t("Expanded adventure details (English, optional)")} initial={table?.details} />
    {wrap(t("House illustration"), <select name="art" defaultValue={table?.art || 'forest'}><option value="forest">{t("The whispering woods")}</option><option value="moon">{t("The peculiar moon")}</option><option value="dragon">{t("The dragon's supper")}</option><option value="sea">{t("The salt & stars")}</option><option value="tower">{t("The old watchtower")}</option></select>)}
    {wrap(t("Or upload an illustration (JPEG, PNG, WebP · 5 MB max)"), <input name="image" type="file" accept="image/jpeg,image/png,image/webp" />)}
    {table?.image && <label className="checkbox-field"><input name="removeImage" type="checkbox" value="true" /> {t("Remove uploaded image and use the house illustration")}</label>}
    <p className="form-help">{t("Uploaded images stay private until their gathering is published. Only upload images you have permission to use.")}</p>
    <button className="button primary" disabled={busy}><Save size={16} />{table ? t("Save adventure") : t('Add adventure')}</button>
  </form>;
}
