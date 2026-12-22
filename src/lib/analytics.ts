/**
 * Cookieless visit counter for the control center (migration 20261222120000_lingo3_analytics.sql).
 *
 * One RPC call per page view, straight to Supabase: no Vercel function runs, so it costs no server time (the Hobby
 * team shares one CPU meter; see docs/VERCEL_USAGE.md). Sent: the page name, the page language and the external
 * referrer host. The database turns the network address and browser name into a daily-rotating code, uses it only to
 * count "first visit today" and never stores either. Do-Not-Track and Global Privacy Control switch it off.
 */

const env = (import.meta as { env?: Record<string, string | undefined> }).env ?? {}
const URL_ = env.VITE_SUPABASE_URL
const KEY = env.VITE_SUPABASE_ANON_KEY

type Page = { page: string; sent: boolean }

/**
 * "/academy/posts/3f2a…" is counted as "/academy/posts": a segment with a digit (an id), the name after "invite" or anything
 * under the signed-in areas ("my", "admin") is never sent. At most three plain segments.
 */
export function pageKey(pathname: string): string | null {
  const parts = pathname.split('?')[0].split('#')[0].split('/').filter(Boolean)
  const out: string[] = []
  for (const p of parts) {
    if (p === 'my' || p === 'admin' || p === 'reset-password') return null
    if (!/^[a-z][a-z-]{0,30}$/.test(p) || out.length === 3) break
    out.push(p)
    if (p === 'invite') break // "/invite/<username>": the name is a person, never sent
  }
  return '/' + out.join('/')
}

export function startAnalytics(): void {
  if (typeof window === 'undefined' || !URL_ || !KEY) return
  const nav = navigator as Navigator & { globalPrivacyControl?: boolean }
  if (nav.doNotTrack === '1' || nav.globalPrivacyControl) return
  if (/^(localhost|127\.|192\.168\.|10\.)/.test(location.hostname)) return

  let cur: Page | null = null
  let visibleMs = 0
  let since = document.visibilityState === 'visible' ? Date.now() : 0
  let timer: ReturnType<typeof setTimeout> | undefined

  const rpc = (fn: string, body: unknown) => {
    try {
      void fetch(`${URL_}/rest/v1/rpc/${fn}`, {
        method: 'POST',
        keepalive: true,
        headers: { apikey: KEY, 'content-type': 'application/json' },
        body: JSON.stringify(body),
      }).catch(() => {})
    } catch {
      /* counting must never break the app */
    }
  }
  const seconds = () => Math.round((visibleMs + (since ? Date.now() - since : 0)) / 1000)
  const leave = () => {
    if (cur?.sent) {
      const s = seconds()
      if (s > 0) rpc('track_time', { p_page: cur.page, p_secs: s })
    }
    cur = null
  }
  const enter = (first: boolean) => {
    const page = pageKey(location.pathname)
    if (!page || cur?.page === page) return
    leave()
    clearTimeout(timer)
    visibleMs = 0
    since = document.visibilityState === 'visible' ? Date.now() : 0
    const c: Page = { page, sent: false }
    cur = c
    let ref = ''
    if (first && document.referrer) {
      try {
        const u = new URL(document.referrer)
        if (u.hostname !== location.hostname) ref = u.hostname.replace(/^www\./, '').toLowerCase()
      } catch {
        /* no usable referrer */
      }
    }
    const q = new URLSearchParams(location.search).get('lang')
    const lang = (q && /^[a-z]{2}$/.test(q) ? q : document.documentElement.lang || '').slice(0, 2).toLowerCase()
    // A short delay keeps prerenders and instant bounces out of the numbers.
    timer = setTimeout(() => {
      if (cur !== c) return
      c.sent = true
      rpc('track_view', { p_page: c.page, p_lang: lang, p_ref: ref })
    }, 1000)
  }

  // The app moves between screens with history.pushState and has no router library: listen to both.
  for (const m of ['pushState', 'replaceState'] as const) {
    const orig = history[m]
    history[m] = function (this: History, ...args: Parameters<History['pushState']>) {
      const r = orig.apply(this, args)
      queueMicrotask(() => enter(false))
      return r
    }
  }
  addEventListener('popstate', () => enter(false))
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      if (since) {
        visibleMs += Date.now() - since
        since = 0
      }
      leave()
    } else since = Date.now()
  })
  addEventListener('pagehide', leave)
  enter(true)
}
