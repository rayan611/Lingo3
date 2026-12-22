import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../auth/supabase'
import { MINUTES, MODES } from '../practice/model'
import { BANK_LEVELS, parseBankInput, type BankFormat, type BankLevel } from '../practice/bankImport'
import { askConfirm } from './AcademyDialogs'
import { AcademyField } from './AcademyField'
import { loadSections, sectionName, sectionTree, type PostSection } from './postSections'
import {
  DEFAULT_SETTINGS,
  PRACTICE_THEMES,
  PREMIUM_MODELS,
  SECTION_IDS,
  loadSiteSettings,
  saveSiteSettings,
  type SiteSettings
} from './siteSettings'
import type { Locale } from './types'

/**
 * Admin Studio panels added in v0.8.8: Academy sections on/off and practice options, premium AI options, article
 * sections with sub-sections, and the practice word bank (paste text, JSON or a JavaScript array). Admin-only
 * screens; every write goes through an admin-checked database function.
 */
type W = { fa: string; en: string; sv?: string; de?: string }
const say = (locale: Locale, w: W) => w[locale] ?? w.en

const SECTION_LABEL: Record<(typeof SECTION_IDS)[number], W> = {
  practice: { fa: 'تمرین امروز', en: "Today's practice", sv: 'Dagens övning', de: 'Heutige Übung' },
  path: { fa: 'تعیین سطح', en: 'Level check', sv: 'Nivåtest', de: 'Einstufungstest' },
  posts: { fa: 'مطالب آموزشی', en: 'Learning articles', sv: 'Lärartiklar', de: 'Lernartikel' },
  about: { fa: 'درباره / روش کار', en: 'About / how it works', sv: 'Om / så fungerar det', de: 'Über / so funktioniert es' },
  contact: { fa: 'تماس', en: 'Contact', sv: 'Kontakt', de: 'Kontakt' }
}
const MODE_LABEL: Record<(typeof MODES)[number], W> = {
  today: { fa: 'آزمون روزانه (همیشه روشن)', en: 'Daily test (always on)' },
  sentence: { fa: 'تمرین جمله', en: 'Sentence practice' },
  writing: { fa: 'نوشتن', en: 'Writing' },
  reading: { fa: 'درک مطلب', en: 'Reading' },
  grammar: { fa: 'گرامر', en: 'Grammar' },
  vocabulary: { fa: 'واژگان', en: 'Vocabulary' },
  review: { fa: 'مرور', en: 'Review' },
  assess: { fa: 'تعیین سطح ۵ جمله‌ای', en: 'Five-sentence level check' }
}

function useSettings() {
  const [settings, setSettings] = useState<SiteSettings | null>(null)
  useEffect(() => {
    void loadSiteSettings(true).then(setSettings)
  }, [])
  return [settings, setSettings] as const
}

function Toggle({ label, on, onChange, disabled }: { label: string; on: boolean; onChange: (on: boolean) => void; disabled?: boolean }) {
  return (
    <label className="academy-admin-toggle">
      <input type="checkbox" checked={on} disabled={disabled} onChange={e => onChange(e.target.checked)} />
      {label}
    </label>
  )
}

function SaveBar({ locale, busy, notice, onSave }: { locale: Locale; busy: boolean; notice: string; onSave: () => void }) {
  return (
    <div className="academy-card-actions">
      <button type="button" className="academy-primary" disabled={busy} onClick={onSave}>
        {say(locale, { fa: 'ذخیره', en: 'Save', sv: 'Spara', de: 'Speichern' })}
      </button>
      {notice && (
        <span className="academy-inline-success" role="status">
          {notice}
        </span>
      )}
    </div>
  )
}

function useSaver(locale: Locale) {
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  async function save(next: SiteSettings) {
    setBusy(true)
    setNotice('')
    setError('')
    try {
      await saveSiteSettings(next)
      setNotice(say(locale, { fa: 'ذخیره شد', en: 'Saved', sv: 'Sparat', de: 'Gespeichert' }))
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }
  return { busy, notice, error, save }
}

/** Which Academy sections are visible, and which practice modes, topics and lengths learners can choose. */
export function AdminSiteControls({ locale }: { locale: Locale }) {
  const [s, setS] = useSettings()
  const { busy, notice, error, save } = useSaver(locale)
  if (!s) return <p role="status">…</p>
  const set = (fn: (x: SiteSettings) => SiteSettings) => setS(fn(s))
  return (
    <section className="academy-card academy-admin-controls">
      <h3>{say(locale, { fa: 'بخش‌های آکادمی', en: 'Academy sections', sv: 'Academy-delar', de: 'Academy-Bereiche' })}</h3>
      <p className="ac-muted">
        {say(locale, {
          fa: 'بخش خاموش از منو و صفحهٔ اصلی برداشته می‌شود و آدرسش به خانهٔ آکادمی می‌رود. ادمین‌ها همچنان آن را می‌بینند.',
          en: 'A section that is off leaves the menus and the home page, and its address opens the Academy home. Admins still see it.'
        })}
      </p>
      <div className="academy-admin-toggles">
        {SECTION_IDS.map(id => (
          <Toggle
            key={id}
            label={say(locale, SECTION_LABEL[id])}
            on={s.sections[id]}
            onChange={on => set(x => ({ ...x, sections: { ...x.sections, [id]: on } }))}
          />
        ))}
      </div>
      <h3>{say(locale, { fa: 'تمرین امروز: حالت‌ها', en: "Today's practice: modes" })}</h3>
      <div className="academy-admin-toggles">
        {MODES.map(m => (
          <Toggle
            key={m}
            label={say(locale, MODE_LABEL[m])}
            on={s.practice.modes[m]}
            disabled={m === 'today'}
            onChange={on => set(x => ({ ...x, practice: { ...x.practice, modes: { ...x.practice.modes, [m]: on } } }))}
          />
        ))}
      </div>
      <h3>{say(locale, { fa: 'موضوع‌های تمرین', en: 'Practice topics' })}</h3>
      <div className="academy-admin-toggles">
        {PRACTICE_THEMES.map(t => (
          <Toggle
            key={t}
            label={t}
            on={s.practice.themes[t]}
            onChange={on => set(x => ({ ...x, practice: { ...x.practice, themes: { ...x.practice.themes, [t]: on } } }))}
          />
        ))}
      </div>
      <h3>{say(locale, { fa: 'مدت تمرین قابل انتخاب', en: 'Session lengths learners can pick' })}</h3>
      <div className="academy-admin-toggles">
        {MINUTES.map(m => (
          <Toggle
            key={m}
            label={`${m} ${say(locale, { fa: 'دقیقه', en: 'min' })}`}
            on={s.practice.minutes[String(m)]}
            onChange={on =>
              set(x => ({ ...x, practice: { ...x.practice, minutes: { ...x.practice.minutes, [String(m)]: on } } }))
            }
          />
        ))}
      </div>
      {error && <p role="alert">{error}</p>}
      <SaveBar locale={locale} busy={busy} notice={notice} onSave={() => void save(s)} />
      <button type="button" className="academy-text-link" onClick={() => setS(DEFAULT_SETTINGS)}>
        {say(locale, { fa: 'بازگشت به حالت پیش‌فرض (همه روشن)', en: 'Back to defaults (everything on)' })}
      </button>
    </section>
  )
}

/** Premium AI: which Claude model premium learners get first, and whether the AI analysis is offered. */
export function AdminAiSettings({ locale, onUsers }: { locale: Locale; onUsers: () => void }) {
  const [s, setS] = useSettings()
  const { busy, notice, error, save } = useSaver(locale)
  if (!s) return <p role="status">…</p>
  return (
    <section className="academy-card academy-admin-controls">
      <h3>{say(locale, { fa: 'هوش مصنوعی ویژه (پولی)', en: 'Premium AI (paid plan)' })}</h3>
      <p className="ac-muted">
        {say(locale, {
          fa: 'کاربر ویژه در تمرین امروز اول از Claude با مدل انتخاب‌شده جواب می‌گیرد (سریع‌تر و دقیق‌تر) و «تحلیل هوش مصنوعی» دفتر تمرین را دارد؛ مدل‌های رایگان پشتیبان می‌مانند. کاربر عادی مثل قبل از مدل‌های رایگان استفاده می‌کند. ادمین‌ها همیشه ویژه‌اند. ویژه کردن هر کاربر در «کاربران» انجام می‌شود؛ پرداخت آنلاین هنوز وصل نیست.',
          en: "Premium learners get Claude with the model below first in Today's practice (faster, more careful) plus the AI analysis of their journal; the free models stay as backup. Free learners keep the free models. Admins always count as premium. Turn premium on per user under Users; online payment is not connected yet."
        })}
      </p>
      <AcademyField locale={locale}>
        <label>
          {say(locale, { fa: 'مدل ویژه', en: 'Premium model' })}
          <select
            value={s.ai.premiumModel}
            onChange={e => setS({ ...s, ai: { ...s.ai, premiumModel: e.target.value as SiteSettings['ai']['premiumModel'] } })}
          >
            {PREMIUM_MODELS.map(m => (
              <option key={m} value={m}>
                {m === 'claude-haiku-5-5'
                  ? 'Claude Haiku 5.5 — ' + say(locale, { fa: 'سریع‌ترین، ارزان‌ترین', en: 'fastest, cheapest' })
                  : m === 'claude-sonnet-5-5'
                    ? 'Claude Sonnet 5.5 — ' + say(locale, { fa: 'تعادل سرعت و کیفیت', en: 'balanced (recommended)' })
                    : 'Claude Opus 5.5 — ' + say(locale, { fa: 'دقیق‌ترین، گران‌ترین', en: 'most careful, most expensive' })}
              </option>
            ))}
          </select>
        </label>
      </AcademyField>
      <Toggle
        label={say(locale, { fa: 'تحلیل هوش مصنوعی دفتر تمرین برای کاربران ویژه', en: 'AI analysis of the practice journal for premium learners' })}
        on={s.ai.analysis}
        onChange={on => setS({ ...s, ai: { ...s.ai, analysis: on } })}
      />
      {error && <p role="alert">{error}</p>}
      <SaveBar locale={locale} busy={busy} notice={notice} onSave={() => void save(s)} />
      <button type="button" className="academy-text-link" onClick={onUsers}>
        {say(locale, { fa: 'ویژه کردن کاربران ←', en: 'Give users premium →' })}
      </button>
    </section>
  )
}

const LOCALES: Locale[] = ['fa', 'en', 'sv', 'de']
const blankSection = { id: '', parent_id: '', slug: '', name: { fa: '', en: '', sv: '', de: '' } as Record<Locale, string>, sort: 0, status: 'active' as 'active' | 'hidden' }

/** Article sections (Grammar, Vocabulary, …) and their sub-sections. */
export function AdminSectionsEditor({ locale, onChanged }: { locale: Locale; onChanged: () => void }) {
  const [list, setList] = useState<PostSection[] | null | undefined>(undefined)
  const [form, setForm] = useState(blankSection)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [revision, setRevision] = useState(0)
  useEffect(() => {
    void loadSections().then(setList)
  }, [revision])
  if (list === undefined) return <p role="status">…</p>
  if (list === null)
    return (
      <p role="alert">
        {say(locale, {
          fa: 'جدول بخش‌ها هنوز در پایگاه داده ساخته نشده است.',
          en: 'The sections table does not exist in the database yet.'
        })}
      </p>
    )
  const tree = sectionTree(list)
  const edit = (s: PostSection | null, parent = '') =>
    setForm(
      s
        ? {
            id: s.id,
            parent_id: s.parent_id ?? '',
            slug: s.slug,
            name: { fa: s.name_i18n.fa ?? '', en: s.name_i18n.en ?? '', sv: s.name_i18n.sv ?? '', de: s.name_i18n.de ?? '' },
            sort: s.sort_order,
            status: s.status
          }
        : { ...blankSection, parent_id: parent, sort: (list.filter(x => (x.parent_id ?? '') === parent).length + 1) * 10 }
    )
  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError('')
    const slug =
      form.slug.trim() ||
      (form.name.en || form.name.sv || form.name.de || '')
        .toLowerCase()
        .normalize('NFKD')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 48) ||
      'section-' + Date.now().toString(36)
    try {
      const { error } = await supabase().rpc('academy_admin_save_section', {
        p_id: form.id || null,
        p_parent: form.parent_id || null,
        p_slug: slug,
        p_name: Object.fromEntries(Object.entries(form.name).filter(([, v]) => v.trim())),
        p_description: {},
        p_sort: form.sort,
        p_status: form.status
      })
      if (error) throw error
      setForm(blankSection)
      setRevision(n => n + 1)
      onChanged()
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(false)
    }
  }
  async function remove(s: PostSection) {
    if (!(await askConfirm(say(locale, { fa: `«${sectionName(s, locale)}» حذف شود؟`, en: `Delete "${sectionName(s, locale)}"?` }), { danger: true })))
      return
    const { error } = await supabase().rpc('academy_admin_delete_section', { p_id: s.id })
    if (error) setError(error.message)
    else {
      setRevision(n => n + 1)
      onChanged()
    }
  }
  const row = (s: PostSection, sub: boolean) => (
    <li key={s.id} className={sub ? 'academy-admin-subsection' : ''}>
      <span>
        {sub ? '— ' : ''}
        <strong>{sectionName(s, locale)}</strong> <small dir="ltr">/{s.slug}</small>
        {s.status === 'hidden' && <small> · {say(locale, { fa: 'پنهان', en: 'hidden' })}</small>}
      </span>
      <span className="academy-card-actions">
        <button type="button" onClick={() => edit(s)}>
          {say(locale, { fa: 'ویرایش', en: 'Edit' })}
        </button>
        {!sub && (
          <button type="button" onClick={() => edit(null, s.id)}>
            {say(locale, { fa: '+ زیرمجموعه', en: '+ Sub-section' })}
          </button>
        )}
        <button type="button" onClick={() => void remove(s)}>
          {say(locale, { fa: 'حذف', en: 'Delete' })}
        </button>
      </span>
    </li>
  )
  return (
    <section className="academy-card academy-admin-controls">
      <h3>{say(locale, { fa: 'بخش‌ها و زیرمجموعه‌های مطالب', en: 'Article sections and sub-sections' })}</h3>
      <ul className="academy-admin-sections">
        {tree.map(({ section, children }) => [row(section, false), ...children.map(c => row(c, true))])}
      </ul>
      <button type="button" onClick={() => edit(null)}>
        {say(locale, { fa: '+ بخش اصلی جدید', en: '+ New main section' })}
      </button>
      <form onSubmit={submit} className="academy-admin-section-form">
        <h4>
          {form.id
            ? say(locale, { fa: 'ویرایش بخش', en: 'Edit section' })
            : form.parent_id
              ? say(locale, { fa: 'زیرمجموعهٔ جدید', en: 'New sub-section' })
              : say(locale, { fa: 'بخش جدید', en: 'New section' })}
        </h4>
        <fieldset disabled={busy}>
          <label>
            {say(locale, { fa: 'زیرِ بخش', en: 'Under section' })}
            <select value={form.parent_id} onChange={e => setForm({ ...form, parent_id: e.target.value })}>
              <option value="">{say(locale, { fa: '— بخش اصلی —', en: '— main section —' })}</option>
              {tree
                .filter(t => t.section.id !== form.id)
                .map(t => (
                  <option key={t.section.id} value={t.section.id}>
                    {sectionName(t.section, locale)}
                  </option>
                ))}
            </select>
          </label>
          {LOCALES.map(l => (
            <label key={l} lang={l} dir={l === 'fa' ? 'rtl' : 'ltr'}>
              {say(locale, { fa: 'نام', en: 'Name' })} ({l.toUpperCase()})
              <input
                maxLength={80}
                required={l === locale}
                value={form.name[l]}
                onChange={e => setForm({ ...form, name: { ...form.name, [l]: e.target.value } })}
              />
            </label>
          ))}
          <label>
            {say(locale, { fa: 'نشانی کوتاه (لاتین، اختیاری)', en: 'Short address (latin, optional)' })}
            <input
              dir="ltr"
              pattern="[a-z0-9][a-z0-9\-]{0,47}"
              value={form.slug}
              onChange={e => setForm({ ...form, slug: e.target.value.toLowerCase() })}
            />
          </label>
          <label>
            {say(locale, { fa: 'ترتیب', en: 'Order' })}
            <input type="number" value={form.sort} onChange={e => setForm({ ...form, sort: Number(e.target.value) || 0 })} />
          </label>
          <Toggle
            label={say(locale, { fa: 'نمایش به همه', en: 'Visible to everyone' })}
            on={form.status === 'active'}
            onChange={on => setForm({ ...form, status: on ? 'active' : 'hidden' })}
          />
          {error && <p role="alert">{error}</p>}
          <div className="academy-card-actions">
            <button type="submit" className="academy-primary">
              {say(locale, { fa: 'ذخیره', en: 'Save' })}
            </button>
            {(form.id || form.parent_id) && (
              <button type="button" onClick={() => setForm(blankSection)}>
                {say(locale, { fa: 'انصراف', en: 'Cancel' })}
              </button>
            )}
          </div>
        </fieldset>
      </form>
    </section>
  )
}

type BankWordRow = { id: string; word: string; en: string; fa: string; level: string; pos: string }
const EXAMPLES: Record<Exclude<BankFormat, 'auto'>, string> = {
  text: 'bil; car; A1; ماشین; noun\nspringa; run; A2; دویدن; verb',
  json: '[{"word":"bil","en":"car","fa":"ماشین","level":"A1","pos":"noun","forms":["en bil","bilen","bilar","bilarna"]}]',
  js: "export default [\n  { word: 'springa', en: 'run', level: 'A2', pos: 'verb', forms: ['springer', 'sprang', 'sprungit'] },\n]"
}

/** The practice word bank: paste text, JSON or a JavaScript array; preview; import; browse and delete. */
export function AdminWordBank({ locale }: { locale: Locale }) {
  const [input, setInput] = useState('')
  const [format, setFormat] = useState<BankFormat>('auto')
  const [fallback, setFallback] = useState<BankLevel | ''>('')
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [rows, setRows] = useState<BankWordRow[]>([])
  const [total, setTotal] = useState<number | null>(null)
  const [query, setQuery] = useState('')
  const [revision, setRevision] = useState(0)
  const parsed = useMemo(() => (input.trim() ? parseBankInput(input, format, fallback) : null), [input, format, fallback])
  useEffect(() => {
    let live = true
    const timer = setTimeout(async () => {
      try {
        let q = supabase()
          .from('practice_bank_words')
          .select('id,word,en,fa,level,pos', { count: 'exact' })
          .eq('lang', 'sv')
          .order('updated_at', { ascending: false })
          .limit(50)
        const term = query.trim()
        if (term) q = q.ilike('word', '%' + term.replace(/[\\%_]/g, '\\$&') + '%')
        const r = await q
        if (!live) return
        if (r.error) {
          setTotal(null)
          return
        }
        setRows((r.data ?? []) as BankWordRow[])
        setTotal(r.count ?? null)
      } catch {
        if (live) setTotal(null)
      }
    }, 250)
    return () => {
      live = false
      clearTimeout(timer)
    }
  }, [query, revision])
  async function importRows() {
    if (!parsed?.rows.length) return
    setBusy(true)
    setNotice('')
    setError('')
    try {
      const { data, error } = await supabase().rpc('academy_admin_import_words', { p_lang: 'sv', p_rows: parsed.rows })
      if (error) throw error
      const d = data as { added: number; updated: number; skipped: number }
      setNotice(
        say(locale, {
          fa: `${d.added} واژهٔ جدید، ${d.updated} به‌روزرسانی، ${d.skipped} رد شد`,
          en: `${d.added} added, ${d.updated} updated, ${d.skipped} skipped`
        })
      )
      setInput('')
      setRevision(n => n + 1)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }
  async function remove(r: BankWordRow) {
    if (!(await askConfirm(say(locale, { fa: `«${r.word}» از بانک حذف شود؟`, en: `Delete "${r.word}" from the bank?` }), { danger: true })))
      return
    const { error } = await supabase().rpc('academy_admin_delete_words', { p_ids: [r.id] })
    if (error) setError(error.message)
    else setRevision(n => n + 1)
  }
  return (
    <section className="academy-card academy-admin-controls">
      <h3>{say(locale, { fa: 'بانک واژه‌ها (سوئدی)', en: 'Word bank (Swedish)' })}</h3>
      <p className="ac-muted">
        {say(locale, {
          fa: 'واژه‌هایی که اینجا اضافه می‌کنید کنار ۵۰۰۰ واژهٔ بانک اصلی به فهرست تمرین امروز اضافه می‌شوند (برای هر سطح). اگر واژه‌ای در بانک اصلی هم باشد، نسخهٔ شما جایگزین می‌شود.',
          en: "Words added here join the 5000 shipped bank words that fill Today's practice word list at each level. A word that is also in the shipped bank replaces it."
        })}
      </p>
      <div className="editor-two">
        <label>
          {say(locale, { fa: 'قالب ورودی', en: 'Input format' })}
          <select value={format} onChange={e => setFormat(e.target.value as BankFormat)}>
            <option value="auto">{say(locale, { fa: 'تشخیص خودکار', en: 'Detect automatically' })}</option>
            <option value="text">{say(locale, { fa: 'متن (هر خط یک واژه)', en: 'Text (one word per line)' })}</option>
            <option value="json">JSON</option>
            <option value="js">JavaScript</option>
          </select>
        </label>
        <label>
          {say(locale, { fa: 'سطح برای ردیف‌های بدون سطح', en: 'Level for rows without one' })}
          <select value={fallback} onChange={e => setFallback(e.target.value as BankLevel | '')}>
            <option value="">—</option>
            {BANK_LEVELS.map(l => (
              <option key={l}>{l}</option>
            ))}
          </select>
        </label>
      </div>
      <label>
        {say(locale, { fa: 'واژه‌ها را اینجا بچسبانید', en: 'Paste words here' })}
        <textarea dir="ltr" rows={10} value={input} onChange={e => setInput(e.target.value)} placeholder={EXAMPLES[format === 'auto' ? 'text' : format]} />
      </label>
      <details>
        <summary>{say(locale, { fa: 'نمونهٔ هر قالب', en: 'Example of each format' })}</summary>
        <p className="ac-muted">
          {say(locale, {
            fa: 'متن: واژه ; معنی انگلیسی ; سطح ; معنی فارسی ; نوع واژه ; مثال (جداکننده: ; یا Tab یا |). JSON و JS: آرایه‌ای از شیءها با کلیدهای word, en, fa, level, pos, forms, example, topic. کد JS اجرا نمی‌شود، فقط آرایه خوانده می‌شود.',
            en: 'Text: word ; English ; level ; Persian ; part of speech ; example (separator ; or Tab or |). JSON and JS: an array of objects with keys word, en, fa, level, pos, forms, example, topic. JS is never run; only the array is read.'
          })}
        </p>
        {(['text', 'json', 'js'] as const).map(f => (
          <pre key={f} dir="ltr">
            {EXAMPLES[f]}
          </pre>
        ))}
      </details>
      {parsed && (
        <div role="status">
          <p>
            {say(locale, { fa: 'پیش‌نمایش', en: 'Preview' })} ({parsed.format}): {parsed.rows.length}{' '}
            {say(locale, { fa: 'واژه آمادهٔ ورود', en: 'words ready' })}
            {parsed.errors.length > 0 && ` · ${parsed.errors.length} ${say(locale, { fa: 'خطا', en: 'problems' })}`}
          </p>
          {parsed.errors.length > 0 && (
            <ul className="academy-admin-errors">
              {parsed.errors.slice(0, 8).map((e, i) => (
                <li key={i}>{e}</li>
              ))}
            </ul>
          )}
          <ul className="academy-admin-preview" dir="ltr">
            {parsed.rows.slice(0, 6).map(r => (
              <li key={r.word}>
                <strong>{r.word}</strong> · {r.level}
                {r.en ? ` · ${r.en}` : ''}
                {r.fa ? ` · ${r.fa}` : ''}
                {r.forms.length ? ` · ${r.forms.join(', ')}` : ''}
              </li>
            ))}
          </ul>
        </div>
      )}
      {error && <p role="alert">{error}</p>}
      <div className="academy-card-actions">
        <button type="button" className="academy-primary" disabled={busy || !parsed?.rows.length} onClick={() => void importRows()}>
          {say(locale, { fa: 'افزودن به بانک', en: 'Add to the bank' })}
        </button>
        {notice && (
          <span className="academy-inline-success" role="status">
            {notice}
          </span>
        )}
      </div>
      <h4>
        {say(locale, { fa: 'واژه‌های افزوده‌شده', en: 'Added words' })} {total != null ? `(${total})` : ''}
      </h4>
      <label>
        {say(locale, { fa: 'جستجو', en: 'Search' })}
        <input type="search" dir="ltr" value={query} onChange={e => setQuery(e.target.value)} />
      </label>
      <ul className="academy-admin-bank" dir="ltr">
        {rows.map(r => (
          <li key={r.id}>
            <span>
              <strong>{r.word}</strong> · {r.level}
              {r.en ? ` · ${r.en}` : ''}
              {r.fa ? ` · ${r.fa}` : ''}
            </span>
            <button type="button" onClick={() => void remove(r)}>
              {say(locale, { fa: 'حذف', en: 'Delete' })}
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** Admin landing numbers for the sections that are live now. */
export function AdminStudioOverview({
  locale,
  onOpen
}: {
  locale: Locale
  onOpen: (panel: 'users' | 'sections' | 'articles' | 'bank' | 'ai') => void
}) {
  const [c, setC] = useState<Record<string, number | null> | null>(null)
  useEffect(() => {
    let live = true
    const head = async (table: string, build: (q: any) => any = q => q) => {
      try {
        const r = await build(supabase().from(table).select('*', { count: 'exact', head: true }))
        return (r as { count: number | null; error: unknown }).error ? null : ((r as { count: number | null }).count ?? null)
      } catch {
        return null
      }
    }
    const users = async (role: string) => {
      try {
        const r = await supabase().rpc('academy_admin_users', { p_query: '', p_role: role, p_page: 0 })
        return r.error ? null : ((r.data as { total: number }).total ?? null)
      } catch {
        return null
      }
    }
    void Promise.all([
      users(''),
      users('admin'),
      users('premium'),
      head('academy_post_translations', q => q.eq('status', 'published')),
      head('academy_post_sections'),
      head('practice_bank_words')
    ]).then(([all, admins, premium, articles, sections, words]) => {
      if (live) setC({ all, admins, premium, articles, sections, words })
    })
    return () => {
      live = false
    }
  }, [])
  const tiles: { key: string; label: W; to: 'users' | 'sections' | 'articles' | 'bank' | 'ai' }[] = [
    { key: 'all', label: { fa: 'کاربران', en: 'Users' }, to: 'users' },
    { key: 'admins', label: { fa: 'ادمین‌ها', en: 'Admins' }, to: 'users' },
    { key: 'premium', label: { fa: 'کاربران ویژه (AI)', en: 'Premium AI users' }, to: 'ai' },
    { key: 'articles', label: { fa: 'مطالب منتشرشده (هر زبان)', en: 'Published articles (per language)' }, to: 'articles' },
    { key: 'sections', label: { fa: 'بخش‌ها و زیرمجموعه‌ها', en: 'Sections and sub-sections' }, to: 'articles' },
    { key: 'words', label: { fa: 'واژه‌های افزوده به بانک', en: 'Words added to the bank' }, to: 'bank' }
  ]
  return (
    <section className="academy-admin-overview" aria-label={say(locale, { fa: 'نمای کلی', en: 'Overview' })}>
      <h3>{say(locale, { fa: 'نمای کلی', en: 'Overview', sv: 'Översikt', de: 'Übersicht' })}</h3>
      <div className="academy-admin-tiles">
        {tiles.map(t => (
          <button key={t.key} type="button" className="ac-card academy-admin-tile" onClick={() => onOpen(t.to)}>
            <strong>{c ? (c[t.key] ?? '–') : '…'}</strong>
            <span>{say(locale, t.label)}</span>
          </button>
        ))}
      </div>
    </section>
  )
}
