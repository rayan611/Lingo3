import { Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import {
  adoptLocalData,
  db,
  ensureSettings,
  openForUser,
  readSettings,
  saveSettings,
} from './db/db'
import { ensureDefaultCollection } from './db/collections'
import { leftToday } from './fsrs/queue'
import { processPending } from './ai/expand'
import { LANG_NAMES, activeTargets, type Settings } from './db/types'
import { authConfigured, supabase } from './auth/supabase'
import { installLessonWords, type LessonWordRow } from './seed/lessonWords'
import { consumeOAuthReturnPath, useSession, type SessionState } from './auth/useSession'
import { ResetPassword } from './auth/ResetPassword'
import { SignIn } from './auth/SignIn'
import { sync, type SyncResult } from './sync/sync'

/**
 * Sync outcomes that are not failures and must not raise a banner. `offline`
 * is the expected state on a train; `already running` just means two triggers
 * overlapped — the five-minute interval firing while a debounced write-sync is
 * still in flight — and the work is being done by the run that holds the lock.
 */
const BENIGN_SYNC_ERRORS = new Set(['offline', 'already running'])
import { AddWord } from './ui/AddWord'
import { Review } from './ui/Review'
import {
  IconAdd,
  IconGrammar,
  IconHome,
  IconReading,
  IconReview,
  IconSettings,
  IconTraining,
  IconTranslate,
  IconWords,
} from './ui/icons'
import { InstallButton } from './ui/InstallButton'
import { NamePrompt } from './ui/NamePrompt'
import { Logo } from './ui/Logo'
import { shouldShowLanding } from './ui/landingSeen'
import { inviterFromPath } from './lib/invite'
import { lazyScreen } from './ui/lazyScreen'
import { DEFAULT_THEME, applyTheme, cacheTheme, readTheme } from './lib/theme'
import {AcademyBridge} from './ui/AcademyBridge'
import {LANGS} from './db/langs'
import { navigateProduct } from './lib/productNavigation'
import { ACADEMY_MARKETPLACE_VISIBLE } from './academy/visibility'
import { useAcademyPreferences, type UiLocale } from './academy/preferences'
import { setupDone } from './onboarding/firstRun'
import { Today } from './ui/Today'

/**
 * Screens that are not needed to open the app, each in its own chunk, so the
 * first load on a phone is the Add screen and Review and little else. The
 * service worker precaches every chunk, so they still open offline.
 */
const Landing = lazyScreen(() => import('./ui/Landing'), 'Landing')
const Academy = lazyScreen(() => import('./academy/Academy'), 'Academy')
const Privacy = lazyScreen(() => import('./ui/Privacy'), 'Privacy')
const Onboarding = lazyScreen(() => import('./ui/Onboarding'), 'Onboarding')
const Browse = lazyScreen(() => import('./ui/Browse'), 'Browse')
const Translate = lazyScreen(() => import('./ui/Translate'), 'Translate')
const Training = lazyScreen(() => import('./ui/Training'), 'Training')
const StoryMode = lazyScreen(() => import('./ui/StoryMode'), 'StoryMode')
const Ordberattelser = lazyScreen(() => import('./ui/Ordberattelser'), 'Ordberattelser')
const ReadingLibrary = lazyScreen(() => import('./ui/ReadingLibrary'), 'ReadingLibrary')
const SettingsPanel = lazyScreen(() => import('./ui/SettingsPanel'), 'SettingsPanel')
const GrammarManager = lazyScreen(() => import('./ui/GrammarManager'), 'GrammarManager')

const screenFallback = <div className="boot">Loading…</div>

/**
 * Profile is not here: it lives inside Settings now. Seven tabs did not fit a
 * phone without a sideways scroll that hid whichever tab you wanted, and of
 * the seven, Profile was the one you open monthly rather than daily.
 */
type Tab = 'today' | 'add' | 'training' | 'read' | 'library' | 'ord' | 'review' | 'browse' | 'translate' | 'settings' | 'grammar' | 'training-center'

function isTab(value: unknown): value is Tab {
  return value === 'today' || value === 'add' || value === 'training' || value === 'read' || value === 'library' || value === 'ord' ||
    value === 'review' || value === 'browse' || value === 'translate' ||
    value === 'settings' || value === 'grammar' || value === 'training-center'
}

/**
 * Each screen's address, named after the tile the learner sees — so the
 * `review` tab (tile "Recall test") lives at /recall and the `training` tab
 * (tile "Word Practice") at /review. A refresh stays on the screen, and a screen can
 * be bookmarked or linked. Every path is served index.html already.
 */
const TAB_PATHS: Record<Tab, string> = {
  today: '/',
  add: '/add',
  review: '/recall',
  training: '/review',
  browse: '/words',
  read: '/read',
  library: '/library',
  ord: '/ordberattelser',
  translate: '/translate',
  settings: '/settings',
  grammar: '/grammar',
  'training-center': '/training-center',
}

function tabFromPath(pathname: string): Tab | null {
  const path = pathname.replace(/\/+$/, '') || '/'
  const found = (Object.keys(TAB_PATHS) as Tab[]).find((t) => TAB_PATHS[t] === path)
  return found ?? null
}

/**
 * Product split:
 * - Lingo3 App: self-study vocabulary/grammar/review workspace. It owns Dexie,
 *   sync and the workspace routes.
 * - Lingo3 Academy: human-led courses/teachers/Learning Space. It uses the
 *   shared Supabase identity but MUST NOT open the App's Dexie database.
 *
 * Keep this route split above LingoApp. Mounting LingoApp while visiting
 * /academy can open/upgrade IndexedDB unnecessarily and make repeated
 * App <-> Academy navigation wait on a database lock.
 * See docs/LINGO3_APP_ACADEMY_GUIDE.md before changing either product area.
 */
export function App() {
  /**
   * One shared Supabase session lifecycle for the entire Lingo3 document.
   * App and Academy are two product surfaces of the same account, not two
   * independent auth clients. Keeping this hook above the route split avoids
   * tearing down/recreating auth listeners while moving between products.
   */
  const sessionState = useSession()
  const [entryPath, setEntryPath] = useState(() => window.location.pathname)

  useEffect(() => {
    const onPop = () => setEntryPath(window.location.pathname)
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  useEffect(() => {
    if (!sessionState.session) return
    const returnPath = consumeOAuthReturnPath()
    if (returnPath) navigateProduct(returnPath)
  }, [sessionState.session])

  const cleanEntryPath = entryPath.replace(/\/+$/, '') || '/'
  if (cleanEntryPath === '/academy' || cleanEntryPath === '/academy.html' || cleanEntryPath.startsWith('/academy/')) {
    return <AcademyEntry sessionState={sessionState} />
  }

  return <LingoApp sessionState={sessionState} />
}

function AcademyEntry({ sessionState }: { sessionState: SessionState }) {
  const { session, userId, email } = sessionState
  return (
    <Suspense fallback={screenFallback}>
      <Academy key={userId??'guest'} userId={userId} email={email} sessionLoading={session === undefined} />
    </Suspense>
  )
}

function LingoApp({ sessionState }: { sessionState: SessionState }) {
  const { session, userId, email, recovery, endRecovery } = sessionState

  /**
   * The privacy policy, at /privacy.
   *
   * A branch rather than a route: the service worker sends every path to
   * index.html, so this is how a second page exists at all here. It is checked
   * before the session is, because both app stores need a URL that shows the
   * policy to anyone who opens it, signed in or not — and because a policy
   * behind a login is not a policy anyone can read.
   */
  const [path, setPath] = useState(() => window.location.pathname)
  useEffect(() => {
    const onPop = () => setPath(window.location.pathname)
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  /**
   * Before first paint, so a dark-theme user does not get a white flash.
   *
   * The theme follows the account now, and the account lives in Dexie, which
   * is not open yet at this point. So localStorage keeps the last theme this
   * device actually used, purely as a boot cache: it is right on every launch
   * after the first, and corrected a few hundred milliseconds in if the
   * account disagrees.
   */
  useEffect(() => {
    applyTheme(readTheme())
  }, [])

  const [dbReady, setDbReady] = useState(false)
  const [dbKey, setDbKey] = useState('local')
  // Opening the local store can stall rather than fail: an older copy of the
  // app still open in another tab, or parked in the phone's app switcher,
  // holds the database while this one needs to upgrade it, and the open
  // simply waits. So a slow open gets a plain explanation and a way out
  // instead of "Opening your words…" forever, and a failed one shows why.
  const [dbStuck, setDbStuck] = useState(false)
  const [dbError, setDbError] = useState<string | null>(null)
  useEffect(() => {
    if (dbReady || session === undefined) return
    const timer = setTimeout(() => setDbStuck(true), 8000)
    return () => clearTimeout(timer)
  }, [dbReady, session])
  // Read once, not on every render: it must not flip to the landing page
  // underneath someone who is already using the app.
  // An invite link (lingo3.com/invite/<name>) always opens on the front page,
  // which greets the visitor by the inviter's name.
  const [inviter] = useState(() => inviterFromPath(window.location.pathname))
  const [showLanding, setShowLanding] = useState(() => {
    const directApp = Boolean(window.history.state?.lingo3DirectApp)
    if (directApp) return false
    const isRoot = (window.location.pathname.replace(/\/+$/, '') || '/') === '/'
    return isRoot || shouldShowLanding() || inviter !== ''
  })

  const [signUp, setSignUp] = useState(false)
  // The language chosen on the front page; Academy uses the same setting.
  const { locale, setLocale } = useAcademyPreferences(userId)

  // Point Dexie at this user's store before rendering anything that queries it.
  useEffect(() => {
    if (session === undefined) return
    let cancelled = false
    ;(async () => {
      await openForUser(userId)
      if (userId) {
        // Anything added before signing in belongs to this account now.
        await adoptLocalData().catch(() => 0)
      }
      // Create the settings row here, once, rather than from a live query.
      const current = await ensureSettings()
      // And the default list, for the same reason and in the same place: a
      // word has to have somewhere to go before the first screen renders.
      await ensureDefaultCollection()
      // One-time lift of the device's existing theme into the account, for
      // anyone who chose one before themes followed the account. Done once,
      // only when the account has no theme of its own, so it cannot keep
      // overwriting a choice made on another device.
      //
      // A cached 'system' is not lifted: it is indistinguishable from never
      // having chosen, and lifting it would pin the old default onto accounts
      // that should simply get the new one.
      if (current.theme === undefined) {
        const cached = readTheme()
        if (cached !== 'system' && cached !== DEFAULT_THEME) {
          await saveSettings({ theme: cached })
        }
      }
      if (!cancelled) {
        setDbKey(userId ?? 'local')
        setDbReady(true)
      }
    })().catch((err: unknown) => {
      if (cancelled) return
      setDbError(err instanceof Error ? `${err.name}: ${err.message}` : String(err))
    })
    return () => {
      cancelled = true
    }
  }, [session, userId])

  // Words a teacher published after a lesson arrive in the student's own vocabulary.
  // Runs after sign-in and when the tab becomes visible again; offline or signed-out is a no-op.
  useEffect(() => {
    if (!dbReady || !userId || !authConfigured) return
    let cancelled = false
    const pull = async () => {
      try {
        const { data, error } = await supabase()
          .from('academy_lesson_words')
          .select('id,lang,word,meaning,example')
          .eq('student_id', userId)
          .order('created_at', { ascending: true })
          .limit(500)
        if (error || cancelled || !data?.length) return
        await installLessonWords(data as LessonWordRow[])
      } catch {
        /* best effort: lesson words are retried at the next visit */
      }
    }
    void pull()
    const onVisible = () => {
      if (document.visibilityState === 'visible') void pull()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      cancelled = true
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [dbReady, userId])


  if (path.replace(/\/+$/, '') === '/privacy') {
    return (
      <Suspense fallback={screenFallback}>
        <Privacy
          onBack={() => {
            window.history.pushState({}, '', '/')
            setPath('/')
          }}
        />
      </Suspense>
    )
  }

  if (session === undefined) {
    return <div className="boot">Checking your session…</div>
  }

  // The front door. Someone already signed in goes straight to Today; an invite
  // link still greets them by the inviter's name.
  if (showLanding && (!session || inviter)) {
    return (
      <Suspense fallback={screenFallback}>
        <Landing
          inviter={inviter}
          userId={userId}
          onOpen={(chosen, signUp) => {
            setSignUp(signUp)
            // The front page keeps its own copy of the setting, and its address can name a language.
            if (chosen !== locale) void setLocale(chosen)
            if (inviter) window.history.replaceState({}, '', '/')
            setShowLanding(false)
          }}
        />
      </Suspense>
    )
  }

  if (authConfigured && !session) {
    return <SignIn locale={locale} initialMode={signUp ? 'up' : 'in'} />
  }

  // A reset link signs you in, so this has to stand in front of the app —
  // otherwise the app just opens and the person never gets to set the
  // password they came here to set.
  if (recovery) {
    return <ResetPassword email={email} onDone={endRecovery} />
  }

  if (!dbReady) {
    if (!dbStuck && !dbError) return <div className="boot">Opening your words…</div>
    return <DbStuck error={dbError} />
  }

  return <Workspace key={dbKey} userId={userId} email={email} locale={locale} onLocale={setLocale} />
}

function Workspace({
  userId,
  email,
  locale,
  onLocale,
}: {
  userId: string | null
  email: string | null
  locale: UiLocale
  onLocale: (locale: UiLocale) => void
}) {
  const [tab, setTab] = useState<Tab>(() => tabFromPath(window.location.pathname) ?? 'today')
  const requestedAcademyLang=new URLSearchParams(window.location.search).get('academyLang')
  const academyLang=LANGS.find(l=>l===requestedAcademyLang)
  /**
   * Bumped by pressing Add a word (tile or logo): AddWord is keyed on it, so
   * the screen comes back empty — no word in the box, no card, no preview —
   * ready for the next word.
   */
  const [addKey, setAddKey] = useState(0)
  const goTab = useCallback((next: Tab) => {
    if (next === 'add') setAddKey((k) => k + 1)
    setTab(next)
  }, [])
  const suppressTabHistory = useRef(false)
  const tabHistoryInitialized = useRef(false)

  // Keep the six main sections in browser history so Back/Forward works
  // predictably without changing the URL or disturbing the privacy route.
  useEffect(() => {
    const onTabPop = (event: PopStateEvent) => {
      const previous = event.state?.lingo3Tab ?? tabFromPath(window.location.pathname)
      // Only a real tab change may set the flag: an in-screen history entry
      // (the word page inside Review) pops back to the same tab, and a flag
      // left set there would swallow the next tab's history entry.
      if (isTab(previous)) {
        setTab((current) => {
          if (current !== previous) suppressTabHistory.current = true
          return previous
        })
      }
    }
    window.addEventListener('popstate', onTabPop)
    return () => window.removeEventListener('popstate', onTabPop)
  }, [])

  useEffect(() => {
    if (suppressTabHistory.current) {
      suppressTabHistory.current = false
      return
    }
    if (!tabHistoryInitialized.current) {
      tabHistoryInitialized.current = true
      // Leave an address that is not a screen (an invite link) as it is.
      const onScreenPath = tabFromPath(window.location.pathname) !== null
      window.history.replaceState(
        { ...(window.history.state ?? {}), lingo3Tab: tab },
        '',
        onScreenPath ? TAB_PATHS[tab]+window.location.search+window.location.hash : undefined,
      )
      return
    }
    window.history.pushState(
      { ...(window.history.state ?? {}), lingo3Tab: tab },
      '',
      TAB_PATHS[tab],
    )
  }, [tab])

  const [online, setOnline] = useState(navigator.onLine)
  const [syncState, setSyncState] = useState<SyncResult | null>(null)
  const [syncing, setSyncing] = useState(false)
  const syncTimer = useRef<number | null>(null)
  const debounceTimer = useRef<number | null>(null)

  const settings = useLiveQuery(() => readSettings(), [])
  const left = useLiveQuery(
    async () => (settings ? leftToday(settings) : null),
    [settings],
  )
  useLiveQuery(() => db.cards.count(), [])

  /**
   * The three set-up questions, for an account with no words. Asked only once
   * the first sync has answered: on a second device the words are on the
   * account and simply have not arrived yet.
   */
  const words = useLiveQuery(() => db.concepts.filter((c) => !c.deletedAt).count(), [])
  const [setupOpen, setSetupOpen] = useState(false)
  const synced = !userId || (syncState !== null && !syncState.error)
  useEffect(() => {
    if (words === 0 && synced && !setupDone(userId)) setSetupOpen(true)
  }, [words, synced, userId])

  /**
   * Apply the theme that is actually in force — the account's, or this
   * device's if it has pinned one — and leave it in the boot cache so the
   * next launch paints it immediately. Runs on every change, which is also
   * what makes a theme chosen on the laptop arrive on the phone.
   */
  const theme = settings?.theme
  useEffect(() => {
    cacheTheme(theme ?? DEFAULT_THEME)
  }, [theme])

  /**
   * The most recent local write, used to sync shortly after you change
   * something rather than up to five minutes later. Both tables index
   * `updatedAt`, so this is one key lookup each and it re-fires on any write.
   */
  const lastWrite =
    useLiveQuery(async () => {
      const [concept, card, section, rule, ordCard, ordStory, ordState] = await Promise.all([
        db.concepts.orderBy('updatedAt').last(),
        db.cards.orderBy('updatedAt').last(),
        db.grammarSections.orderBy('updatedAt').last(),
        db.grammarRules.orderBy('updatedAt').last(),
        db.ordCards.orderBy('updatedAt').last(),
        db.ordStories.orderBy('updatedAt').last(),
        db.ordState.get('main'),
      ])
      return Math.max(concept?.updatedAt ?? 0, card?.updatedAt ?? 0, section?.updatedAt ?? 0, rule?.updatedAt ?? 0,
        ordCard?.updatedAt ?? 0, ordStory?.updatedAt ?? 0, ordState?.updatedAt ?? 0)
    }, []) ?? 0

  useEffect(() => {
    const up = () => setOnline(true)
    const down = () => setOnline(false)
    window.addEventListener('online', up)
    window.addEventListener('offline', down)
    return () => {
      window.removeEventListener('online', up)
      window.removeEventListener('offline', down)
    }
  }, [])

  const runSync = useCallback(async () => {
    if (!userId || !navigator.onLine) return
    setSyncing(true)
    const result = await sync(userId)
    setSyncState(result)
    setSyncing(false)
  }, [userId])

  /**
   * Whether the syncing badge is showing — which is not the same question as
   * whether a sync is running.
   *
   * A sync fires six seconds after every local write, so during a review
   * session the badge appeared and disappeared every few seconds. In a
   * `flex-wrap` header that is not a flicker, it is a reflow: on a phone the
   * badge pushed the meta row onto a second line and the whole page moved
   * down under your thumb, then moved back. Two guards, and the first is the
   * one that matters:
   *
   *   - the badge's space is reserved in the layout at all times (the `idle`
   *     class hides it with `visibility`, which keeps its box), so appearing
   *     and disappearing can never change the header's height;
   *   - and it waits 400ms before appearing at all, so a sync that finishes
   *     quickly — which is most of them — never shows anything.
   */
  const [showSyncing, setShowSyncing] = useState(false)
  useEffect(() => {
    if (!syncing) {
      setShowSyncing(false)
      return
    }
    const timer = window.setTimeout(() => setShowSyncing(true), 400)
    return () => window.clearTimeout(timer)
  }, [syncing])

  // Sync on load, when the connection returns, and every few minutes. Reviewing
  // never waits on it — the app reads local data regardless.
  useEffect(() => {
    if (!userId) return
    void runSync()
    syncTimer.current = window.setInterval(() => void runSync(), 5 * 60_000)
    return () => {
      if (syncTimer.current) window.clearInterval(syncTimer.current)
    }
  }, [userId, runSync])

  useEffect(() => {
    if (online) void runSync()
  }, [online, runSync])

  /**
   * Sync when the app goes to the background.
   *
   * Not on exit: `beforeunload` frequently never fires on iOS, and a PWA that
   * is backgrounded and then killed by the system never sees it at all.
   * `visibilitychange` to hidden does fire — switching apps, locking the
   * phone, closing the tab — which is the moment that actually matters.
   */
  useEffect(() => {
    if (!userId) return
    const onHide = () => {
      if (document.visibilityState === 'hidden') void runSync()
    }
    document.addEventListener('visibilitychange', onHide)
    // A belt-and-braces second trigger for desktop browsers, where it is
    // reliable. Harmless where it is not: sync is idempotent.
    window.addEventListener('pagehide', onHide)
    return () => {
      document.removeEventListener('visibilitychange', onHide)
      window.removeEventListener('pagehide', onHide)
    }
  }, [userId, runSync])

  /**
   * And a few seconds after a local change, so a word added on the phone is on
   * the laptop by the time you get there. Debounced, because grading a card
   * writes once per language and a review session would otherwise be one sync
   * per keystroke.
   *
   * Safe to do often: sync is last-write-wins on `updatedAt` and the review
   * log is append-only, so running it more only shrinks the window in which
   * two devices can disagree.
   */
  useEffect(() => {
    if (!userId || lastWrite === 0) return
    if (debounceTimer.current) window.clearTimeout(debounceTimer.current)
    debounceTimer.current = window.setTimeout(() => void runSync(), 6000)
    return () => {
      if (debounceTimer.current) window.clearTimeout(debounceTimer.current)
    }
  }, [userId, lastWrite, runSync])

  useEffect(() => {
    if (!settings || !online) return
    void processPending(settings)
  }, [settings, online])

  if (!settings) return <div className="boot">Loading…</div>

  const due = left ?? 0
  const settingUp = setupOpen && tab === 'today'

  return (
    // The recall test and Review are full screen: the header and tiles are
    // hidden so the card and its buttons fit one phone screen.
    <div lang="en" className={`app${tab === 'review' || tab === 'training' ? ' focus' : ''}`}>
      {/* Two zones: who you are in this app, and what you are studying.
          The greeting sits with the mark rather than in a column of its own —
          centred, it read as a third unrelated thing and was the first to be
          squeezed out on a phone. Beside the name it is one phrase. */}
      <header className="topbar">
        <div className="brand-block">
          {/* The mark is the way home. Every app with a logo in the corner
              behaves this way, and Today is home here: it is the tab the app
              opens on. A button rather than a
              link: there are no routes, so an href would be a lie. */}
          <button
            type="button"
            className="brand-home"
            onClick={() => goTab('today')}
            aria-label="Go to Today"
            title="Today"
          >
            <Logo />
            {/* Syncing, as a dot on the mark: it takes no room, so starting
                and finishing a sync can never move the page. */}
            <span
              className={`sync-dot${showSyncing ? ' on' : ''}`}
              role="status"
              aria-label={showSyncing ? 'Syncing' : undefined}
            />
            <span className="brand">Lingo3</span>
          </button>
          {settings.displayName && (
            <span className="brand-greeting">Hej {settings.displayName}</span>
          )}
        </div>
        <div className="topbar-meta">
          {/* Both sites carry the same words and the same account, so without
              this there is no way to tell from the screen which one you are
              typing into — and "I tested it and it was fine" about the wrong
              one is the failure this whole arrangement exists to avoid. */}
          {__IS_BETA__ && <span className="badge beta-badge">BETA</span>}
          {/* The languages you are learning, each its own pill: they are
              what the whole app is about, and a faint 0.75rem line read as
              a footnote. */}
          <span className="brand-langs">
            {learningLine(settings).map((name) => (
              <span key={name} className="brand-lang">
                {name}
              </span>
            ))}
          </span>
          {!online && <span className="badge offline">offline</span>}
          {/* Always rendered, hidden when idle: see showSyncing above. */}
          {syncState?.error && !BENIGN_SYNC_ERRORS.has(syncState.error) && (
            <span className="badge warn-badge">sync failed</span>
          )}
          <InstallButton />
        </div>
      </header>

      {/* Not before the first sync has answered: on a second device the name
          is already on the account and arrives with the first pull, and
          asking in the second before it lands is how it got asked twice. */}
      {authConfigured && syncState !== null && !settings.displayName && !['today', 'review', 'training'].includes(tab) && (
        <NamePrompt />
      )}

      {syncState?.error && !BENIGN_SYNC_ERRORS.has(syncState.error) && (
        <div className="sync-banner">
          <div>
            <strong>Sync didn't work.</strong>{' '}
            <span className="muted">
              Your words are safe on this device — this only affects the copy on
              the server.
            </span>
            <pre className="sync-banner-detail">{syncState.error}</pre>
          </div>
          <div className="row">
            <button onClick={() => void runSync()} disabled={syncing}>
              Try again
            </button>
            <button
              className="link"
              onClick={() => void navigator.clipboard?.writeText(syncState.error ?? '')}
            >
              Copy error
            </button>
          </div>
        </div>
      )}

      <main className="content">
        {/* The tiles sit above every screen, not just home: a permanent nav
            means no Back control on each screen and no two-step trip to get
            from one section to another. The current one is marked, so the
            row doubles as the answer to "where am I". They are deliberately
            small — the Add box has to be visible on a phone without
            scrolling past them. */}
        {!settingUp && <HomeTiles set={goTab} due={due} active={tab} onAcademy={() => navigateProduct('/academy')} />}

        {settingUp && (
          <Suspense fallback={screenFallback}>
            <Onboarding
              settings={settings}
              userId={userId}
              locale={locale}
              onDone={(level) => {
                setSetupOpen(false)
                if (level === 'own') goTab('add')
              }}
            />
          </Suspense>
        )}

        {tab === 'today' && !settingUp && (
          <Today
            settings={settings}
            userId={userId}
            left={left ?? null}
            locale={locale}
            onLocale={onLocale}
            onReview={() => goTab('review')}
            onAdd={() => goTab('add')}
            onSetup={() => setSetupOpen(true)}
          />
        )}

        {isTrainingArea(tab) && <TrainingCenter set={goTab} active={tab} />}

        {ACADEMY_MARKETPLACE_VISIBLE&&userId&&(tab==='browse'||tab==='grammar')&&<AcademyBridge key={userId+tab} userId={userId} kind={tab==='browse'?'words':'grammar'} languages={activeTargets(settings)}/>}

        {tab === 'add' && <AddWord key={addKey} settings={settings} />}

        {tab !== 'add' && tab !== 'today' && (
          <Suspense fallback={screenFallback}>
            {tab === 'review' && (
              <ReviewTab settings={settings} onExit={() => goTab('today')} />
            )}
            {tab === 'training' && (
              <Training settings={settings} onExit={() => goTab('today')} />
            )}
            {tab === 'read' && <StoryMode settings={settings} />}
            {tab === 'library' && <ReadingLibrary settings={settings} />}
            {tab === 'ord' && <Ordberattelser settings={settings} />}
            {tab === 'browse' && <Browse settings={settings} initialLang={academyLang} />}
            {tab === 'translate' && <Translate settings={settings} />}
            {tab === 'grammar' && <GrammarManager learningLangs={activeTargets(settings)} nativeLang={settings.nativeLang} syncError={syncState?.error} userId={userId} syncing={syncing} onSync={runSync} lang={academyLang&&activeTargets(settings).includes(academyLang)?academyLang:activeTargets(settings)[0] ?? settings.nativeLang} />}
            {tab === 'settings' && (
              <SettingsPanel
                settings={settings}
                userId={userId}
                email={email}
                syncState={syncState}
                syncing={syncing}
                onSync={runSync}
              />
            )}
          </Suspense>
        )}
      </main>
    </div>
  )
}

/**
 * The languages being studied, named and nothing else.
 *
 * It used to read "Learning Swedish, German and English". The verb was the
 * longest word in the line and said nothing the rest of the app does not —
 * this is a language-learning app and these are the languages. Dropping it
 * also buys back the width that was pushing the line onto its own level
 * beside the mark. Separated by middots rather than "and", for the same
 * reason: it is a label, not a sentence.
 *
 * Below a narrow width three full names still do not fit, so it is the codes.
 */
function learningLine(settings: Settings): string[] {
  const active = activeTargets(settings)
  if (active.length === 0) return ['no active language']
  // Three full names do not fit beside the logo on a phone; codes do.
  const narrow =
    typeof window !== 'undefined' && window.innerWidth < 420 && active.length > 2
  return active.map((l) => (narrow ? l.toUpperCase() : LANG_NAMES[l]))
}

function ReviewTab({
  settings,
  onExit,
}: {
  settings: Settings
  onExit: () => void
}) {
  const [session, setSession] = useState(0)
  return (
    <Review
      key={session}
      settings={settings}
      onExit={() => {
        setSession((s) => s + 1)
        onExit()
      }}
    />
  )
}

/**
 * The nav tiles: the way to every screen, shown on every screen.
 *
 * Identical on a phone and on a desktop — one layout, so there is nothing to
 * relearn between the two. They auto-fit rather than using a fixed column
 * count, which is what keeps them from becoming letterbox slabs on a wide
 * window, and they are sized so the Add form below is on screen on a phone
 * without scrolling: that is the whole point of putting them here.
 *
 * Add is a tile like any other, which is what replaced the Back control:
 * every destination including home is one press away from everywhere.
 */
function HomeTiles({
  set,
  due,
  active,
  onAcademy,
}: {
  set: (t: Tab) => void
  due: number
  active: Tab
  onAcademy: () => void
}) {
  return (
    <nav className="tiles primary-tiles" aria-label="Go to">
      <Tile id="today" set={set} active={active} icon={<IconHome />}>
        Today
      </Tile>
      <Tile id="add" set={set} active={active} icon={<IconAdd />}>
        Add a word
      </Tile>
      <Tile id="training-center" set={set} active={isTrainingArea(active) ? 'training-center' : active} icon={<IconTraining />}>
        Training Center
      </Tile>
      <Tile id="review" set={set} active={active} badge={due} icon={<IconReview />}>
        Recall test
      </Tile>
      <Tile id="translate" set={set} active={active} icon={<IconTranslate />}>
        Translate
      </Tile>
      <Tile id="settings" set={set} active={active} icon={<IconSettings />}>
        Settings
      </Tile>
      <button className="tile tile-academy" type="button" onClick={onAcademy} aria-label="Open Lingo3 Academy">
        <span className="tile-icon" aria-hidden="true">🎓</span>
        <span className="tile-label">Academy</span>
      </button>
    </nav>
  )
}

/** Existing child routes stay bookmarkable; the home navigation groups them here. */
function isTrainingArea(tab: Tab): boolean {
  return ['training-center', 'grammar', 'read', 'library', 'ord', 'training', 'browse'].includes(tab)
}

const TRAINING_ACTIVITIES: { id: Tab; title: string; detail: string; icon: React.ReactNode }[] = [
  { id: 'browse', title: 'My Word List', detail: 'Manage your saved words and lists.', icon: <IconWords /> },
  { id: 'grammar', title: 'Grammar', detail: 'Organize your grammar notes and rules.', icon: <IconGrammar /> },
  { id: 'library', title: 'Reading Library', detail: 'Swedish stories by level. Tap a word to see it in English and German.', icon: <IconReading /> },
  { id: 'ord', title: 'Ordberättelser', detail: 'Swedish texts from your words. Tap a word for two languages you choose, then practise with cards.', icon: <IconReading /> },
  { id: 'read', title: 'Read a story', detail: 'Practice vocabulary through stories.', icon: <IconReading /> },
  { id: 'training', title: 'Word Practice', detail: 'Explore words without changing your review schedule.', icon: <IconTraining /> },
]

function TrainingCenter({ set, active }: { set: (tab: Tab) => void; active: Tab }) {
  if (active !== 'training-center') return (
    <div className="training-center-navigation">
      <button type="button" className="link" onClick={() => set('training-center')}>← Training Center</button>
      <nav className="training-center-tabs" aria-label="Training activities">
        {TRAINING_ACTIVITIES.map(item => <button key={item.id} type="button"
          aria-current={active === item.id ? 'page' : undefined}
          className={active === item.id ? 'is-active' : undefined}
          onClick={() => set(item.id)}>{item.icon}<span>{item.title}</span></button>)}
      </nav>
    </div>
  )
  return (
    <section className="training-center" aria-labelledby="training-center-title">
      <button type="button" className="link" onClick={() => set('today')} style={{ display: 'inline-flex', alignItems: 'center', gap: 8, marginBottom: 12 }}><IconHome /> Home</button>
      <h2 id="training-center-title">Training Center</h2>
      <p className="muted">Choose how you want to learn today.</p>
      <nav className="tiles training-center-activities" aria-label="Choose a training activity">
        {TRAINING_ACTIVITIES.map(item => <Tile key={item.id} id={item.id} set={set} active={active}
          icon={item.icon}>
          <strong>{item.title}</strong><small>{item.detail}</small>
        </Tile>)}
        <button className="tile tile-academy" type="button" onClick={() => navigateProduct('/academy')}>
          <span className="tile-icon" aria-hidden="true">🎓</span>
          <span className="tile-label"><strong>Academy</strong><small>{ACADEMY_MARKETPLACE_VISIBLE ? 'Explore courses and lessons with teachers.' : 'Level check and learning articles.'}</small></span>
        </button>
      </nav>
    </section>
  )
}

function Tile({
  id,
  set,
  active,
  badge,
  icon,
  children,
}: {
  id: Tab
  set: (t: Tab) => void
  active: Tab
  badge?: number
  icon: React.ReactNode
  children: React.ReactNode
}) {
  const isActive = active === id
  return (
    <button
      aria-current={isActive ? 'page' : undefined}
      /* tile-<id> carries nothing but the hue, the same one the tab used to
         have: five tiles in one accent colour read as one undifferentiated
         block, and a colour each is the cheapest way to make the one you
         want findable by shape rather than by reading all five. */
      className={`tile tile-${id}${isActive ? ' is-active' : ''}`}
      onClick={() => set(id)}
    >
      <span className="tile-icon" aria-hidden="true">
        {icon}
      </span>
      <span className="tile-label">{children}</span>
      {badge !== undefined && badge > 0 && (
        <span className="tile-badge" aria-label={`${badge} due`}>
          {badge}
        </span>
      )}
    </button>
  )
}


/**
 * Shown when the local store has not opened after a few seconds, or failed to.
 * Nothing here deletes data: reload, or clear the cached app (service worker
 * and caches — never IndexedDB, where the words live).
 */
function DbStuck({ error }: { error: string | null }) {
  const reset = (window as { __linguaReset?: () => void }).__linguaReset
  return (
    <div className="boot">
      <p>{error ? 'Your words could not be opened.' : 'Opening your words is taking longer than it should.'}</p>
      <p className="muted small">
        Lingo3 is probably still open somewhere else — another browser tab, or an older
        copy in your phone's app switcher — and is holding your words while this one
        updates them. Close every other Lingo3 tab or window (swipe it away in the app
        switcher), then reload. Your words are safe either way.
      </p>
      <p>
        <button type="button" onClick={() => location.reload()}>Reload</button>{' '}
        {reset && (
          <button type="button" onClick={() => reset()}>Clear cache and reload</button>
        )}
      </p>
      {error && <pre className="muted small">{error}</pre>}
    </div>
  )
}
