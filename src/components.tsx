import { useId, useRef } from 'react';
import type { ReactNode } from 'react';
import ReactMarkdown from 'react-markdown';
import { Dices, ArrowUpRight, Bold, Italic, List, Heading2 } from 'lucide-react';
import { copy } from './locale';
import type { Locale } from './locale';

export function LanguageSwitch({ locale, chooseLanguage }: { locale: Locale; chooseLanguage: (locale: Locale) => void }) {
  return <div className="language-switch" role="group" aria-label={copy[locale].language}><button type="button" lang="hu" aria-pressed={locale === 'hu'} onClick={() => chooseLanguage('hu')}>Magyar</button><button type="button" lang="en" aria-pressed={locale === 'en'} onClick={() => chooseLanguage('en')}>English</button></div>;
}

export function Brand({ label = 'The Rolling Tavern home' }: { label?: string }) {
  return <a className="brand" href="/" aria-label={label}><span className="brand-mark"><Dices size={27} strokeWidth={1.5} /></span><span>THE ROLLING<span>TAVERN</span></span></a>;
}

export function RichText({ children }: { children: string }) {
  return <div className="rich-text"><ReactMarkdown
    skipHtml
    allowedElements={['p', 'strong', 'em', 'ul', 'ol', 'li', 'a', 'h2', 'h3', 'h4', 'blockquote', 'br', 'hr', 'code']}
    unwrapDisallowed
    components={{ a: ({ href, children }) => {
      if (!href || !/^https?:\/\//i.test(href)) return <span>{children}</span>;
      return <a href={href} target="_blank" rel="noopener noreferrer">{children}<ArrowUpRight size={13} aria-hidden="true" /></a>;
    } }}
  >{children}</ReactMarkdown></div>;
}

export function MarkdownEditor({ name, label, initial = '', maxLength = 12000, locale = 'en' }: { name: string; label: string; initial?: string; maxLength?: number; locale?: Locale }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const id = useId();
  function insert(before: string, after = '') {
    const el = ref.current;
    if (!el) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const next = el.value.slice(0, start) + before + el.value.slice(start, end) + after + el.value.slice(end);
    if (next.length > maxLength) return;
    el.value = next;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.focus();
    el.setSelectionRange(start + before.length, end + before.length);
  }
  return <fieldset className="markdown-editor">
    <legend>{label}</legend>
    <div className="editor-tools" aria-label={locale === 'hu' ? 'Formázás' : 'Formatting'}>
      <button type="button" onClick={() => insert('**', '**')} aria-label={locale === 'hu' ? 'Félkövér' : 'Bold'}><Bold size={16} /></button>
      <button type="button" onClick={() => insert('*', '*')} aria-label={locale === 'hu' ? 'Dőlt' : 'Italic'}><Italic size={16} /></button>
      <button type="button" onClick={() => insert('\n### ')} aria-label={locale === 'hu' ? 'Címsor' : 'Heading'}><Heading2 size={16} /></button>
      <button type="button" onClick={() => insert('\n- ')} aria-label={locale === 'hu' ? 'Felsorolás' : 'Bullet list'}><List size={16} /></button>
      <span>{locale === 'hu' ? 'Markdown · HTML és képek nélkül' : 'Markdown · no HTML or images'}</span>
    </div>
    <label className="sr-only" htmlFor={id}>{label}</label>
    <textarea id={id} ref={ref} name={name} defaultValue={initial} rows={6} maxLength={maxLength} />
    <small>{locale === 'hu' ? 'Használj **félkövér**, *dőlt* szöveget, felsorolást vagy [hivatkozást](https://…). A formázás a nyilvános oldalon jelenik meg.' : 'Use **bold**, *italic*, lists, or [link text](https://…). Formatting appears on the public board.'}</small>
  </fieldset>;
}

export function Notice({ children, error = false }: { children: ReactNode; error?: boolean }) {
  return <div className={`notice ${error ? 'notice-error' : ''}`} role={error ? 'alert' : 'status'}>{children}</div>;
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="field"><span>{label}</span>{children}</label>;
}

export function Footer({ text }: { text: { home: string; tagline: string; staff: string; independent: string } }) {
  return <footer><Brand label={text.home} /><p>{text.tagline}</p><a href="/admin">{text.staff} <ArrowUpRight size={14} /></a><small>{text.independent}</small></footer>;
}
