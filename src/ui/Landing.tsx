import { useEffect, useState } from 'react'
import { SEEN_KEY } from './landingSeen'
import { INVITE_WELCOME, fillInvite } from '../lib/invite'
import { navigateProduct } from '../lib/productNavigation'
import { SERVED_HOME_TITLE } from '../lib/homeTitle'
import { HOME_PAGE } from '../lib/publicPages'
import { isUiLocale, useAcademyPreferences } from '../academy/preferences'
import { ACADEMY_MARKETPLACE_VISIBLE } from '../academy/visibility'
import { TryDemo } from './TryDemo'

const copy = {
  en: {
    intro: 'Personal practice and lessons with a real teacher, together in Lingo3.',
    app: 'Practise at your own pace',
    appBody: 'Build your vocabulary, organize grammar, read and review a little every day.',
    academy: 'Learn with a teacher',
    academyBody:
      'Follow a course with personal feedback, homework and a Learning Space that keeps your progress together.',
    open: 'Enter App',
    visit: 'Explore Academy',
    footer: 'One account. Two connected ways to learn.',
    privacy: 'Privacy'
  },
  fa: {
    intro: 'تمرین شخصی و یادگیری با استاد، در کنار هم در لینگو۳.',
    app: 'با سرعت خودت تمرین کن',
    appBody: 'لغت‌های خودت را جمع کن، گرامر را منظم نگه دار، بخوان و هر روز کمی مرور کن.',
    academy: 'با استاد یاد بگیر',
    academyBody: 'با دوره، تکلیف و بازخورد شخصی پیش برو؛ جلسه‌ها و پیشرفتت را در فضای یادگیری کنار هم ببین.',
    open: 'ورود به اپ',
    visit: 'آشنایی با آکادمی',
    footer: 'یک حساب؛ دو مسیر مکمل برای یادگیری.',
    privacy: 'حریم خصوصی'
  },
  sv: {
    intro: 'Egen träning och lektioner med en riktig lärare, tillsammans i Lingo3.',
    app: 'Öva i din egen takt',
    appBody: 'Bygg ditt ordförråd, samla grammatik, läs och repetera lite varje dag.',
    academy: 'Lär med en lärare',
    academyBody: 'Följ en kurs med personlig feedback, läxor och en egen plats för dina framsteg.',
    open: 'Öppna appen',
    visit: 'Utforska Academy',
    footer: 'Ett konto. Två sätt att lära tillsammans.',
    privacy: 'Integritet'
  },
  de: {
    intro: 'Selbstständig üben und mit einer Lehrkraft lernen — gemeinsam in Lingo3.',
    app: 'Übe in deinem Tempo',
    appBody: 'Sammle Wörter und Grammatik, lies und wiederhole jeden Tag ein wenig.',
    academy: 'Lerne mit einer Lehrkraft',
    academyBody: 'Kurse, persönliche Rückmeldungen, Aufgaben und dein eigener Lernbereich.',
    open: 'App öffnen',
    visit: 'Academy entdecken',
    footer: 'Ein Konto. Zwei verbundene Lernwege.',
    privacy: 'Datenschutz'
  }
}
type Locale = keyof typeof copy
// While courses and teachers are hidden (D-12) the Academy card and intro describe what Academy offers now.
const practiceCopy: Record<Locale, { intro: string; academy: string; academyBody: string }> = {
  en: {
    intro: 'Personal practice and a guided path, together in Lingo3.',
    academy: 'Find your level',
    academyBody: 'Take the level check and read learning articles that fit where you are.'
  },
  fa: {
    intro: 'تمرین شخصی و مسیر یادگیری، در کنار هم در لینگو۳.',
    academy: 'سطحت را پیدا کن',
    academyBody: 'آزمون تعیین سطح بده و مطالب آموزشی متناسب با سطحت را بخوان.'
  },
  sv: {
    intro: 'Egen träning och en tydlig väg framåt, tillsammans i Lingo3.',
    academy: 'Hitta din nivå',
    academyBody: 'Gör nivåtestet och läs lärartiklar som passar din nivå.'
  },
  de: {
    intro: 'Selbstständig üben mit einem klaren Lernweg — gemeinsam in Lingo3.',
    academy: 'Finde dein Niveau',
    academyBody: 'Mach den Einstufungstest und lies Lernartikel, die zu deinem Niveau passen.'
  }
}
export function Landing({
  onOpen,
  inviter = '',
  userId = null
}: {
  /** The language on screen, so the next screens keep it; `signUp` opens the account form on "create". */
  onOpen: (locale: Locale, signUp: boolean) => void
  inviter?: string
  userId?: string | null
}) {
  const { locale: preferred, setLocale } = useAcademyPreferences(userId)
  // A language in the address (/?lang=fa, the indexed address of that language) wins over the saved preference.
  const [linked, setLinked] = useState<Locale | null>(() => {
    const lang = typeof window === 'undefined' ? null : new URLSearchParams(window.location?.search).get('lang')
    return isUiLocale(lang) ? lang : null
  })
  const locale = linked ?? preferred
  const home = HOME_PAGE[locale]
  const t = ACADEMY_MARKETPLACE_VISIBLE ? copy[locale] : { ...copy[locale], ...practiceCopy[locale] }
  useEffect(() => {
    document.title = inviter ? fillInvite(INVITE_WELCOME, { name: inviter }) : SERVED_HOME_TITLE || home.title
  }, [inviter, home])
  // Loading the saved preference writes its own language on <html>; keep the one on screen.
  useEffect(() => {
    document.documentElement.lang = locale
  })
  function chooseLocale(lang: Locale) {
    if (linked) {
      setLinked(lang)
      const url = new URL(window.location.href)
      url.searchParams.set('lang', lang)
      window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash)
    }
    void setLocale(lang)
  }
  function open(signUp = false) {
    try {
      localStorage.setItem(SEEN_KEY, '1')
    } catch {}
    onOpen(locale, signUp)
  }
  return (
    <main className="lingo-front-door" dir={locale === 'fa' ? 'rtl' : 'ltr'}>
      <header>
        <strong>Lingo3</strong>
        <label>
          <span className="sr-only">Language</span>
          <select
            aria-label="Language"
            value={locale}
            onChange={e => chooseLocale(e.target.value as Locale)}
          >
            <option value="en">English</option>
            <option value="sv">Svenska</option>
            <option value="de">Deutsch</option>
            <option value="fa">فارسی</option>
          </select>
        </label>
      </header>
      {inviter && <p>{fillInvite(INVITE_WELCOME, { name: inviter })}</p>}
      <section className="front-intro">
        <p className="front-eyebrow">APP + ACADEMY</p>
        <h1>{home.heading}</h1>
        <p>{t.intro}</p>
      </section>
      <TryDemo locale={locale} signedIn={userId !== null} onContinue={() => open(true)} />
      <section className="front-products" aria-label="Choose Lingo3 App or Lingo3 Academy">
        <article>
          <span className="front-product-name">Lingo3 App</span>
          <h2>{t.app}</h2>
          <p>{t.appBody}</p>
          <button type="button" onClick={() => open()}>
            {t.open} →
          </button>
        </article>
        <article>
          <span className="front-product-name">Lingo3 Academy</span>
          <h2>{t.academy}</h2>
          <p>{t.academyBody}</p>
          <a
            className="front-link"
            href={'/academy?lang=' + locale}
            onClick={e => {
              if (e.metaKey || e.ctrlKey || e.shiftKey) return
              e.preventDefault()
              navigateProduct('/academy')
            }}
          >
            {t.visit} →
          </a>
        </article>
      </section>
      <section className="front-features" aria-labelledby="front-features-title">
        <h2 id="front-features-title">{home.featuresTitle}</h2>
        <ul>
          {home.features.map(([title, body]) => (
            <li key={title}>
              <h3>{title}</h3>
              <p>{body}</p>
            </li>
          ))}
        </ul>
        <a href="/showcase.html">{home.more}</a>
      </section>
      <footer>
        <span>{t.footer}</span>
        <a href="/privacy">{t.privacy}</a>
      </footer>
    </main>
  )
}
