import { AcademyFormHelp } from './AcademyHelp'
import { AcademyField } from './AcademyField'
import { AcademyHelp } from './AcademyHelp'
import { askConfirm } from './AcademyDialogs'
import { useEffect, useState } from 'react'
import { supabase } from '../auth/supabase'
import { navigateProduct } from '../lib/productNavigation'
import { AcademyShare } from './AcademyShare'
import { ACADEMY_MARKETPLACE_VISIBLE } from './visibility'
import { loadSections, sectionName, sectionTree, sectionWithChildren, type PostSection } from './postSections'
type Locale = 'en' | 'fa' | 'sv' | 'de'
const words = {
  en: {
    posts: 'Learning articles',
    new: 'New article',
    language: 'Content language',
    category: 'Category',
    title: 'Title',
    body: 'Article text',
    video: 'YouTube / Instagram link',
    keywords: 'Keywords (comma separated)',
    description: 'Search preview description',
    save: 'Save',
    draft: 'Draft',
    published: 'Published',
    archived: 'Archived',
    edit: 'Edit / translate',
    share: 'Share a saved copy with student',
    choose: 'Choose a student workspace',
    empty: 'No articles published in this language yet.',
    missing: 'This article is not published in this language.',
    back: 'All articles',
    saved: 'Saved',
    shared: 'Shared with student',
    open: 'Open video',
    grammar: 'Grammar',
    vocabulary: 'Vocabulary',
    conversation: 'Conversation',
    exam: 'Exam',
    studio: 'Article studio',
    hint: 'Each language is saved and published separately. Student sharing does not publish the article.',
    all: 'All categories'
  },
  fa: {
    posts: 'مطالب آموزشی',
    new: 'مطلب جدید',
    language: 'زبان مطلب',
    category: 'دسته‌بندی',
    title: 'عنوان',
    body: 'متن اصلی مطلب',
    video: 'لینک یوتیوب / اینستاگرام',
    keywords: 'کلمات کلیدی (با ویرگول جدا کنید)',
    description: 'توضیح کوتاه برای نتایج جست‌وجو',
    save: 'ذخیره',
    draft: 'پیش‌نویس',
    published: 'منتشرشده',
    archived: 'بایگانی',
    edit: 'ویرایش / ترجمه',
    share: 'اشتراک نسخهٔ ذخیره‌شده با شاگرد',
    choose: 'انتخاب فضای شاگرد',
    empty: 'هنوز مطلبی به این زبان منتشر نشده است.',
    missing: 'این مطلب به این زبان منتشر نشده است.',
    back: 'همهٔ مطالب',
    saved: 'ذخیره شد',
    shared: 'با شاگرد به اشتراک گذاشته شد',
    open: 'مشاهدهٔ ویدئو',
    grammar: 'گرامر',
    vocabulary: 'لغات',
    conversation: 'مکالمه',
    exam: 'آزمون',
    studio: 'مدیریت مطالب آموزشی',
    hint: 'هر زبان جداگانه ذخیره و منتشر می‌شود. اشتراک با شاگرد باعث انتشار عمومی نمی‌شود.',
    all: 'همهٔ دسته‌ها'
  },
  sv: {
    posts: 'Lärartiklar',
    new: 'Ny artikel',
    language: 'Innehållets språk',
    category: 'Kategori',
    title: 'Rubrik',
    body: 'Artikeltext',
    video: 'YouTube / Instagram-länk',
    keywords: 'Nyckelord (kommaseparerade)',
    description: 'Beskrivning för sökresultat',
    save: 'Spara',
    draft: 'Utkast',
    published: 'Publicerad',
    archived: 'Arkiverad',
    edit: 'Redigera / översätt',
    share: 'Dela en sparad kopia med elev',
    choose: 'Välj elevens lärmiljö',
    empty: 'Inga artiklar på detta språk ännu.',
    missing: 'Artikeln är inte publicerad på detta språk.',
    back: 'Alla artiklar',
    saved: 'Sparat',
    shared: 'Delat med eleven',
    open: 'Öppna video',
    grammar: 'Grammatik',
    vocabulary: 'Ordförråd',
    conversation: 'Samtal',
    exam: 'Prov',
    studio: 'Artikelstudio',
    hint: 'Varje språk sparas och publiceras separat. Elevdelning publicerar inte artikeln.',
    all: 'Alla kategorier'
  },
  de: {
    posts: 'Lernartikel',
    new: 'Neuer Artikel',
    language: 'Inhaltssprache',
    category: 'Kategorie',
    title: 'Titel',
    body: 'Artikeltext',
    video: 'YouTube / Instagram-Link',
    keywords: 'Schlüsselwörter (kommagetrennt)',
    description: 'Beschreibung für Suchergebnisse',
    save: 'Speichern',
    draft: 'Entwurf',
    published: 'Veröffentlicht',
    archived: 'Archiviert',
    edit: 'Bearbeiten / übersetzen',
    share: 'Gespeicherte Kopie mit Schüler teilen',
    choose: 'Lernraum auswählen',
    empty: 'Noch keine Artikel in dieser Sprache.',
    missing: 'Dieser Artikel ist in dieser Sprache nicht veröffentlicht.',
    back: 'Alle Artikel',
    saved: 'Gespeichert',
    shared: 'Mit Schüler geteilt',
    open: 'Video öffnen',
    grammar: 'Grammatik',
    vocabulary: 'Wortschatz',
    conversation: 'Konversation',
    exam: 'Prüfung',
    studio: 'Artikelstudio',
    hint: 'Jede Sprache wird getrennt gespeichert und veröffentlicht. Teilen mit Schülern veröffentlicht den Artikel nicht.',
    all: 'Alle Kategorien'
  }
}
const categories = ['grammar', 'vocabulary', 'conversation', 'exam'] as const
type Translation = {
  post_id: string
  locale: Locale
  title: string
  body: string
  video_url: string | null
  keywords: string[]
  description: string
  status: 'draft' | 'published' | 'archived'
  updated_at: string
}
type Post = {
  id: string
  category: string
  section_id?: string | null
  original_locale: Locale
  author_id: string
  academy_post_translations: Translation[]
}
const fields =
  'id,category,original_locale,author_id,academy_post_translations(post_id,locale,title,body,video_url,keywords,description,status,updated_at)'
/** With sections (migration 20261218120000) posts also carry section_id. */
const fieldsWith = (sections: PostSection[] | null) => (sections ? fields.replace('id,category,', 'id,category,section_id,') : fields)
/** The section label of a post: its section (or sub-section) name, else the fixed category name. */
function postLabel(p: Post, sections: PostSection[] | null, locale: Locale) {
  const s = sections?.find(x => x.id === p.section_id)
  if (s) {
    const parent = s.parent_id ? sections!.find(x => x.id === s.parent_id) : null
    return parent ? `${sectionName(parent, locale)} › ${sectionName(s, locale)}` : sectionName(s, locale)
  }
  const fixed = words[locale] as Record<string, string>
  return fixed[p.category] ?? p.category
}
export const articlePath = (id: string, locale: string) => `/academy/posts/${id}?lang=${locale}`
export function AcademyPosts({ locale, id }: { locale: Locale; id?: string }) {
  const t = words[locale],
    [posts, setPosts] = useState<Post[]>([]),
    [category, setCategory] = useState(''),
    [section, setSection] = useState(''),
    [sub, setSub] = useState(''),
    [sections, setSections] = useState<PostSection[] | null>(null),
    [busy, setBusy] = useState(true),
    [error, setError] = useState('')
  useEffect(() => {
    let live = true
    setBusy(true)
    setPosts([])
    void loadSections()
      .then(list => {
        if (live) setSections(list)
        let q = supabase()
          .from('academy_posts')
          .select(fieldsWith(list))
          .order('created_at', { ascending: false })
          .limit(200)
        if (id) q = q.eq('id', id)
        return q
      })
      .then(r => {
        if (live) {
          setPosts((r.data ?? []) as unknown as Post[])
          setError(r.error?.message ?? '')
          setBusy(false)
        }
      })
      .catch(e => {
        if (live) {
          setError(String(e))
          setBusy(false)
        }
      })
    return () => {
      live = false
    }
  }, [id, locale])
  const tree = sections ? sectionTree(sections.filter(s => s.status === 'active')) : []
  const allowed = sections && (sub || section) ? sectionWithChildren(sections, sub || section) : null
  const visible = posts.flatMap(p => {
    const x = p.academy_post_translations.find(x => x.locale === locale && x.status === 'published')
    const inSection = allowed ? !!p.section_id && allowed.has(p.section_id) : !category || p.category === category
    return x && inSection ? [{ p, x }] : []
  })
  const children = tree.find(t => t.section.id === section)?.children ?? []
  return (
    <section className="academy-section">
      <h1>{t.posts}</h1>
      {id ? (
        <a
          href={'/academy/posts?lang=' + locale}
          onClick={e => {
            e.preventDefault()
            navigateProduct(e.currentTarget.getAttribute('href')!)
          }}
        >
          {t.back}
        </a>
      ) : sections ? (
        <nav className="academy-post-sections" aria-label={t.category}>
          <div className="ac-filter-chips" role="group" aria-label={t.category}>
            <button
              type="button"
              className={'ac-chip-btn' + (!section ? ' on' : '')}
              aria-pressed={!section}
              onClick={() => {
                setSection('')
                setSub('')
              }}
            >
              {t.all}
            </button>
            {tree.map(({ section: s }) => (
              <button
                key={s.id}
                type="button"
                className={'ac-chip-btn' + (section === s.id ? ' on' : '')}
                aria-pressed={section === s.id}
                onClick={() => {
                  setSection(s.id)
                  setSub('')
                }}
              >
                {sectionName(s, locale)}
              </button>
            ))}
          </div>
          {children.length > 0 && (
            <div className="ac-filter-chips" role="group" aria-label={sectionName(tree.find(x => x.section.id === section)!.section, locale)}>
              <button type="button" className={'ac-chip-btn' + (!sub ? ' on' : '')} aria-pressed={!sub} onClick={() => setSub('')}>
                {t.all}
              </button>
              {children.map(c => (
                <button
                  key={c.id}
                  type="button"
                  className={'ac-chip-btn' + (sub === c.id ? ' on' : '')}
                  aria-pressed={sub === c.id}
                  onClick={() => setSub(c.id)}
                >
                  {sectionName(c, locale)}
                </button>
              ))}
            </div>
          )}
        </nav>
      ) : (
        <AcademyField locale={locale}>
          <label>
            {t.category}
            <select value={category} onChange={e => setCategory(e.target.value)}>
              <option value="">{t.all}</option>
              {categories.map(c => (
                <option key={c} value={c}>
                  {t[c]}
                </option>
              ))}
            </select>
          </label>
        </AcademyField>
      )}
      {error && <p role="alert">{error}</p>}
      {busy ? (
        <p>…</p>
      ) : !visible.length ? (
        <div className="academy-empty">
          <p>{id ? t.missing : t.empty}</p>
          {ACADEMY_MARKETPLACE_VISIBLE && (
            <button type="button" onClick={() => navigateProduct('/academy/courses')}>
              {{ fa: 'مشاهده دوره‌ها', en: 'Explore courses', sv: 'Se kurser', de: 'Kurse ansehen' }[locale]}
            </button>
          )}
        </div>
      ) : (
        <div className={id ? '' : 'academy-grid'}>
          {visible.map(({ p, x }) => (
            <article className="academy-card" key={p.id} lang={locale} dir={locale === 'fa' ? 'rtl' : 'ltr'}>
              <small>{postLabel(p, sections, locale)}</small>
              <h2>
                {id ? (
                  x.title
                ) : (
                  <a
                    href={articlePath(p.id, locale)}
                    onClick={e => {
                      e.preventDefault()
                      navigateProduct(articlePath(p.id, locale))
                    }}
                  >
                    {x.title}
                  </a>
                )}
              </h2>
              <p>{x.description}</p>
              {id && (
                <>
                  <div className="academy-article-body">
                    {x.body.split(/\n\s*\n/).map((part, i) => (
                      <p key={i}>{part}</p>
                    ))}
                  </div>
                  {x.video_url && (
                    <a href={x.video_url} target="_blank" rel="noopener noreferrer">
                      {t.open}
                    </a>
                  )}
                  <div className="academy-tags">
                    {x.keywords.map((k, i) => (
                      <span key={i}>{k}</span>
                    ))}
                  </div>
                  <nav aria-label={t.language}>
                    {p.academy_post_translations
                      .filter(y => y.status === 'published')
                      .map(y => (
                        <a
                          key={y.locale}
                          href={articlePath(p.id, y.locale)}
                          onClick={e => {
                            e.preventDefault()
                            navigateProduct(articlePath(p.id, y.locale))
                          }}
                        >
                          {y.locale.toUpperCase()}{' '}
                        </a>
                      ))}
                  </nav>
                </>
              )}
              <AcademyShare
                locale={locale}
                title={x.title}
                description={x.description}
                path={articlePath(p.id, locale)}
              />
            </article>
          ))}
        </div>
      )}
    </section>
  )
}
export function AcademyPostStudio({
  locale,
  userId,
  isAdmin,
  spaces = [],
  open = false,
  sectionsRevision = 0
}: {
  locale: Locale
  userId: string
  isAdmin: boolean
  spaces?: { id: string; student_display_name: string | null }[]
  /** Admin Studio shows the studio opened. */
  open?: boolean
  /** Bumped when sections change in Admin Studio, so the section list reloads. */
  sectionsRevision?: number
}) {
  const t = words[locale],
    blank = {
      title: '',
      body: '',
      video_url: '',
      keywords: '',
      description: '',
      status: 'draft' as Translation['status']
    }
  const [postFilter, setPostFilter] = useState('')
  const [posts, setPosts] = useState<Post[]>([]),
    [id, setId] = useState<string | null>(null),
    [language, setLanguage] = useState<Locale>(locale),
    [category, setCategory] = useState<Post['category']>('grammar'),
    [sections, setSections] = useState<PostSection[] | null>(null),
    [sectionId, setSectionId] = useState(''),
    [form, setDraftForm] = useState(blank),
    [dirty, setDirty] = useState(false),
    [busy, setBusy] = useState(false),
    [notice, setNotice] = useState(''),
    [space, setSpace] = useState(''),
    [revision, setRevision] = useState(0)
  useEffect(() => {
    let live = true
    void loadSections().then(list => {
      if (live) setSections(list)
    })
    return () => {
      live = false
    }
  }, [sectionsRevision])
  useEffect(() => {
    let live = true
    const timer = setTimeout(
      async () => {
        try {
          const list = sections ?? (await loadSections())
          let ids: string[] | null = null
          const term = postFilter.trim()
          if (term) {
            const pattern = '%' + term.replace(/[\\%_]/g, '\\$&') + '%'
            const found = await supabase()
              .from('academy_post_translations')
              .select('post_id')
              .ilike('title', pattern)
              .limit(500)
            if (found.error) throw found.error
            ids = [...new Set((found.data ?? []).map((x: { post_id: string }) => x.post_id))] as string[]
            if (id && !ids.includes(id)) ids.push(id)
            if (!ids.length) {
              if (live) setPosts([])
              return
            }
          }
          let q = supabase()
            .from('academy_posts')
            .select(fieldsWith(list))
            .order('created_at', { ascending: false })
            .limit(term ? 500 : 100)
          if (!isAdmin) q = q.eq('author_id', userId)
          if (ids) q = q.in('id', ids)
          const r = await q
          if (r.error) throw r.error
          if (live) setPosts((r.data ?? []) as unknown as Post[])
        } catch (e) {
          if (live) setNotice(e instanceof Error ? e.message : String(e))
        }
      },
      postFilter.trim() ? 250 : 0
    )
    return () => {
      live = false
      clearTimeout(timer)
    }
  }, [userId, isAdmin, revision, postFilter, sections])
  useEffect(() => {
    if (notice !== t.saved && notice !== t.shared) return
    const timer = setTimeout(() => setNotice(''), 1300)
    return () => clearTimeout(timer)
  }, [notice, t.saved, t.shared])
  function setForm(value: typeof blank) {
    setDraftForm(value)
    setDirty(true)
  }
  async function choose(p: Post | null, l: Locale) {
    if (
      dirty &&
      !(await askConfirm(
        locale === 'fa'
          ? 'تغییرات ذخیره‌نشده کنار گذاشته شوند؟'
          : locale === 'sv'
            ? 'Kasta osparade ändringar?'
            : locale === 'de'
              ? 'Ungespeicherte Änderungen verwerfen?'
              : 'Discard unsaved changes?'
      ))
    )
      return
    setDirty(false)
    setId(p?.id ?? null)
    setLanguage(l)
    setCategory(p?.category ?? 'grammar')
    setSectionId(
      p?.section_id ??
        sections?.find(s => !s.parent_id && s.slug === (p?.category ?? 'grammar'))?.id ??
        ''
    )
    const x = p?.academy_post_translations.find(x => x.locale === l)
    setDraftForm(
      x
        ? {
            title: x.title,
            body: x.body,
            video_url: x.video_url ?? '',
            keywords: x.keywords.join(', '),
            description: x.description,
            status: x.status
          }
        : blank
    )
    setNotice('')
  }
  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const requested = (e.nativeEvent as SubmitEvent | undefined)?.submitter as HTMLButtonElement | null
    const status = (
      ['draft', 'published', 'archived'].includes(requested?.value ?? '') ? requested!.value : form.status
    ) as Translation['status']
    setBusy(true)
    setNotice('')
    try {
      const keywords = form.keywords
        .split(/[,،]/)
        .map(s => s.trim())
        .filter(Boolean)
      const target = sectionId || sections?.find(s => !s.parent_id && s.slug === category)?.id || ''
      if (sections && !target) throw new Error(t.category + ' ?')
      const r = sections
        ? await supabase().rpc('academy_save_article', {
            p_id: id,
            p_section: target,
            p_locale: language,
            p_title: form.title,
            p_body: form.body,
            p_video_url: form.video_url,
            p_keywords: keywords,
            p_description: form.description,
            p_status: status
          })
        : await supabase().rpc('academy_save_post', {
            p_id: id,
            p_locale: language,
            p_category: category,
            p_title: form.title,
            p_body: form.body,
            p_video_url: form.video_url,
            p_keywords: keywords,
            p_description: form.description,
            p_status: status
          })
      if (r.error) throw r.error
      setId(r.data)
      setDraftForm(f => ({ ...f, status }))
      setDirty(false)
      setRevision(n => n + 1)
      setNotice(t.saved)
    } catch (e) {
      setNotice((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  const tree = sections ? sectionTree(sections) : []
  return (
    <details className="academy-card" open={open || undefined}>
      <summary>{t.studio}</summary>
      <p>{t.hint}</p>
      <button disabled={busy} onClick={() => choose(null, locale)}>
        {t.new}
      </button>
      <AcademyField locale={locale}>
        <label className="academy-search">
          {{ fa: 'جستجوی مطلب', en: 'Search articles', sv: 'Sök artiklar', de: 'Artikel suchen' }[locale]}
          <input type="search" value={postFilter} onChange={e => setPostFilter(e.target.value)} />
        </label>
      </AcademyField>
      <AcademyField locale={locale}>
        <label>
          {t.edit}
          <select
            disabled={busy}
            value={id ?? ''}
            onChange={e => choose(posts.find(p => p.id === e.target.value) ?? null, language)}
          >
            <option value="">{t.new}</option>
            {posts
              .filter(
                p =>
                  p.id === id ||
                  p.academy_post_translations.some(x =>
                    x.title.toLocaleLowerCase().includes(postFilter.toLocaleLowerCase())
                  )
              )
              .map(p => (
                <option key={p.id} value={p.id}>
                  {p.academy_post_translations.find(x => x.locale === locale)?.title ||
                    p.academy_post_translations[0]?.title ||
                    p.id}
                </option>
              ))}
          </select>
        </label>
      </AcademyField>
      <form onSubmit={save}>
        <AcademyFormHelp locale={locale} />
        <fieldset disabled={busy}>
          <div className="academy-field-help">
            <label>
              {t.language}
              <select
                value={language}
                onChange={e => choose(posts.find(p => p.id === id) ?? null, e.target.value as Locale)}
              >
                {(['fa', 'en', 'sv', 'de'] as Locale[]).map(l => (
                  <option key={l} value={l}>
                    {l.toUpperCase()}
                  </option>
                ))}
              </select>
            </label>
            <AcademyHelp
              locale={locale}
              text={{
                fa: 'زبان این نسخه از مطلب را انتخاب کنید؛ هر ترجمه جداگانه ذخیره و منتشر می‌شود.',
                en: 'Choose this version’s language. Each translation is saved and published separately.',
                sv: 'Välj språk för versionen. Varje översättning sparas och publiceras separat.',
                de: 'Wählen Sie die Sprache dieser Version. Übersetzungen werden einzeln gespeichert und veröffentlicht.'
              }}
            />
          </div>
          <div className="academy-field-help">
            {sections ? (
              <label>
                {t.category}
                <select
                  required
                  value={sectionId}
                  onChange={e => {
                    setSectionId(e.target.value)
                    setDirty(true)
                  }}
                >
                  <option value="">—</option>
                  {tree.map(({ section, children }) => [
                    <option key={section.id} value={section.id}>
                      {sectionName(section, locale)}
                    </option>,
                    ...children.map(c => (
                      <option key={c.id} value={c.id}>
                        {'\u00a0\u00a0— ' + sectionName(c, locale)}
                      </option>
                    ))
                  ])}
                </select>
              </label>
            ) : (
              <label>
                {t.category}
                <select
                  value={category}
                  onChange={e => {
                    setCategory(e.target.value as Post['category'])
                    setDirty(true)
                  }}
                >
                  {categories.map(c => (
                    <option key={c} value={c}>
                      {t[c]}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <AcademyHelp
              locale={locale}
              text={{
                fa: 'موضوع مطلب را برای دسته‌بندی و یافتن آن انتخاب کنید.',
                en: 'Choose the topic used to organize and find the article.',
                sv: 'Välj ämnet som används för att hitta och sortera artikeln.',
                de: 'Wählen Sie das Thema zur Einordnung des Artikels.'
              }}
            />
          </div>
          <div lang={language} dir={language === 'fa' ? 'rtl' : 'ltr'}>
            <div className="academy-field-help">
              <label>
                {t.title}
                <input
                  required
                  maxLength={160}
                  value={form.title}
                  onChange={e => setForm({ ...form, title: e.target.value })}
                />
              </label>
              <AcademyHelp
                locale={locale}
                text={{
                  fa: 'عنوانی کوتاه و روشن برای مطلب بنویسید.',
                  en: 'Enter a short, clear title for the article.',
                  sv: 'Ange en kort och tydlig rubrik.',
                  de: 'Geben Sie einen kurzen, klaren Titel ein.'
                }}
              />
            </div>
            <div className="academy-field-help">
              <label>
                {t.body}
                <textarea
                  rows={12}
                  maxLength={50000}
                  required={!form.video_url}
                  value={form.body}
                  onChange={e => setForm({ ...form, body: e.target.value })}
                />
              </label>
              <AcademyHelp
                locale={locale}
                text={{
                  fa: 'متن اصلی مطلب را بنویسید؛ اگر لینک ویدئو دارید، متن اختیاری است.',
                  en: 'Write the article text. It is optional when a video link is supplied.',
                  sv: 'Skriv artikeltexten. Den är valfri om en videolänk anges.',
                  de: 'Schreiben Sie den Artikeltext. Mit einem Videolink ist er optional.'
                }}
              />
            </div>
            <div className="academy-field-help">
              <label>
                {t.video}
                <input
                  type="url"
                  placeholder="https://www.youtube.com/watch?v=…"
                  value={form.video_url}
                  onChange={e => setForm({ ...form, video_url: e.target.value })}
                />
              </label>
              <AcademyHelp
                locale={locale}
                text={{
                  fa: 'در صورت نیاز لینک یوتیوب یا اینستاگرام مرتبط را اضافه کنید.',
                  en: 'Optionally add a relevant YouTube or Instagram link.',
                  sv: 'Lägg vid behov till en YouTube- eller Instagram-länk.',
                  de: 'Fügen Sie optional einen YouTube- oder Instagram-Link hinzu.'
                }}
              />
            </div>
            <div className="academy-field-help">
              <label>
                {t.keywords}
                <input value={form.keywords} onChange={e => setForm({ ...form, keywords: e.target.value })} />
              </label>
              <AcademyHelp
                locale={locale}
                text={{
                  fa: 'واژه‌های مرتبط را با ویرگول از هم جدا کنید.',
                  en: 'Separate relevant keywords with commas.',
                  sv: 'Separera relevanta nyckelord med kommatecken.',
                  de: 'Trennen Sie passende Schlüsselwörter durch Kommas.'
                }}
              />
            </div>
            <div className="academy-field-help">
              <label>
                {t.description}
                <textarea
                  maxLength={320}
                  value={form.description}
                  onChange={e => setForm({ ...form, description: e.target.value })}
                />
              </label>
              <AcademyHelp
                locale={locale}
                text={{
                  fa: 'خلاصه‌ای کوتاه برای نمایش در نتیجه‌های جست‌وجو بنویسید.',
                  en: 'Write a short summary for search results.',
                  sv: 'Skriv en kort sammanfattning för sökresultat.',
                  de: 'Schreiben Sie eine kurze Zusammenfassung für Suchergebnisse.'
                }}
              />
            </div>
          </div>
          <p role="status">{t[form.status]}</p>
          <div className="academy-card-actions">
            <button type="submit" value="draft">
              {
                { fa: 'ذخیره پیش‌نویس', en: 'Save draft', sv: 'Spara utkast', de: 'Entwurf speichern' }[
                  locale
                ]
              }
            </button>
            <button className="academy-primary" type="submit" value="published">
              {{ fa: 'انتشار', en: 'Publish', sv: 'Publicera', de: 'Veröffentlichen' }[locale]}
            </button>
            {id && (
              <button type="submit" value="archived">
                {{ fa: 'بایگانی', en: 'Archive', sv: 'Arkivera', de: 'Archivieren' }[locale]}
              </button>
            )}
            {notice === t.saved && (
              <span className="academy-inline-success" role="status">
                {notice}
              </span>
            )}
          </div>
        </fieldset>
      </form>
      {id && (
        <>
          <AcademyField locale={locale}>
            <label>
              {t.choose}
              <select value={space} onChange={e => setSpace(e.target.value)}>
                <option value="">—</option>
                {spaces.map(s => (
                  <option key={s.id} value={s.id}>
                    {s.student_display_name || s.id}
                  </option>
                ))}
              </select>
            </label>
          </AcademyField>
          <button
            disabled={busy || !space}
            onClick={async () => {
              setBusy(true)
              try {
                const r = await supabase().rpc('academy_share_post', {
                  p_post: id,
                  p_locale: language,
                  p_space: space
                })
                if (r.error) throw r.error
                setNotice(t.shared)
              } catch (e) {
                setNotice((e as Error).message)
              } finally {
                setBusy(false)
              }
            }}
          >
            {t.share}
          </button>
          {notice === t.shared && (
            <span className="academy-inline-success" role="status">
              {notice}
            </span>
          )}
        </>
      )}
      {notice && notice !== t.saved && notice !== t.shared && <p role="alert">{notice}</p>}
    </details>
  )
}
