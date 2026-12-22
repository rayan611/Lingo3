import { authConfigured, supabase } from '../auth/supabase'

/**
 * Counts page views for the visitor numbers in Admin Studio.
 *
 * Nothing is stored on the device: no cookie, no identifier. Only the area name is sent; the database turns the
 * request into an anonymous visitor of the day (migration 20261222100000). It goes straight to Supabase, never
 * through a Vercel function (docs/VERCEL_USAGE.md, rule 5).
 */
export type VisitArea = 'home' | 'app' | 'academy' | 'articles'

/** The area a path belongs to, or null for screens that are not counted (Admin Studio). */
export function visitArea(pathname: string): VisitArea | null {
  const path = pathname.replace(/\/+$/, '') || '/'
  if (path === '/') return 'home'
  if (/^\/academy\/admin(\/|$)/.test(path)) return null
  if (/^\/academy\/posts(\/|$)/.test(path)) return 'articles'
  if (/^\/academy(\/|$)/.test(path)) return 'academy'
  return 'app'
}

/** Previews and local builds share the production database, so only the real site counts. */
export const countsVisits = (hostname: string) => hostname === 'lingo3.com' || hostname === 'www.lingo3.com'

export function startVisits() {
  if (!authConfigured || !countsVisits(window.location.hostname)) return
  let last = ''
  const count = () => {
    if (document.visibilityState !== 'visible') return // a page opened in the background counts when it is looked at
    const path = window.location.pathname
    if (path === last) return
    last = path
    const area = visitArea(path)
    // Never let counting disturb the page: offline, blocked or missing function is simply not counted.
    if (area) void supabase().rpc('record_site_visit', { p_area: area }).then(undefined, () => {})
  }
  // Both products navigate with pushState, which fires no event of its own.
  const push = window.history.pushState
  window.history.pushState = function (this: History, ...args: Parameters<History['pushState']>) {
    push.apply(this, args)
    count()
  }
  window.addEventListener('popstate', count)
  document.addEventListener('visibilitychange', count)
  count()
}
