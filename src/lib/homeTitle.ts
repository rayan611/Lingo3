/**
 * The front page's title as the server sent it (search title, or the admin's own
 * from SEO Manager). Read once at startup, from the main bundle, because by the
 * time the lazily loaded front door runs another screen may have renamed the tab.
 */
const atHome = typeof document !== 'undefined' && typeof window !== 'undefined' && window.location?.pathname === '/'
export const SERVED_HOME_TITLE = atHome ? document.title : ''
