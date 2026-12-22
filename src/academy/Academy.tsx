import { academyStatus } from './statusLabels'
import { AcademyFormHelp } from './AcademyHelp'
import { AcademyField } from './AcademyField'
import { AcademyHelp } from './AcademyHelp'
import { workspaceLabel } from './workspaceLabels'
import { Suspense, useEffect, useMemo, useRef, useState, type ComponentProps } from 'react'
import { lazyScreen } from '../ui/lazyScreen'
import { AcademyDialogHost, askText } from './AcademyDialogs'
import { AcademyAdminOverview } from './AcademyAdminOverview'
import { AcademyTeacherCard, AcademySkeletonCards } from './AcademyTeacherCard'
import { AcademyCourseCard } from './AcademyCourseCard'
import { AcademyPlacement } from './AcademyPlacement'
import { AcademyAssignStudent } from './AcademyAssignStudent'
import { supabase } from '../auth/supabase'
import { SignIn } from '../auth/SignIn'
import { AcademyBookingDialog } from './AcademyBookingDialog'
import { AcademyShare } from './AcademyShare'
import { AcademyPublicDetail } from './AcademyPublicDetail'
import { teacherBookingBlock, teacherDeletionError } from './teacherDeletion'
import { navigateProduct } from '../lib/productNavigation'
import './academy.css'
import { useAcademyPreferences, localizedName } from './preferences'

// Signed-in and admin tools are loaded only when a visitor opens them.
function lazyPanel<P extends object>(Panel: React.ComponentType<P>) {
  return function LazyPanel(props: P) {
    return (
      <Suspense fallback={<p className="academy-loading">…</p>}>
        <Panel {...(props as P & React.JSX.IntrinsicAttributes)} />
      </Suspense>
    )
  }
}
const PortalChunk = lazyScreen(() => import('./AcademyPortal'), 'AcademyPortal')
const SeoManagerChunk = lazyScreen(() => import('./AcademySeoManager'), 'AcademySeoManager')
const VisitsChunk = lazyScreen(() => import('./AcademyVisits'), 'AcademyVisits')
const AdminLifecycleChunk = lazyScreen(() => import('./AcademyAdminLifecycle'), 'AcademyAdminLifecycle')
const FunnelChunk = lazyScreen(() => import('./AcademyFunnel'), 'AcademyFunnel')
const UsersChunk = lazyScreen(() => import('./AcademyUsers'), 'AcademyUsers')
const PostsChunk = lazyScreen(() => import('./AcademyPosts'), 'AcademyPosts')
const PracticeChunk = lazyScreen(() => import('./AcademyPractice'), 'AcademyPractice')
const PracticeReportChunk = lazyScreen(() => import('./AcademyPractice'), 'AcademyPracticeReport')
const SiteControlsChunk = lazyScreen(() => import('./AcademyAdminStudio'), 'AdminSiteControls')
const AiSettingsChunk = lazyScreen(() => import('./AcademyAdminStudio'), 'AdminAiSettings')
const SectionsEditorChunk = lazyScreen(() => import('./AcademyAdminStudio'), 'AdminSectionsEditor')
const WordBankChunk = lazyScreen(() => import('./AcademyAdminStudio'), 'AdminWordBank')
const StudioOverviewChunk = lazyScreen(() => import('./AcademyAdminStudio'), 'AdminStudioOverview')
const PostStudioChunk = lazyScreen(() => import('./AcademyPosts'), 'AcademyPostStudio')
const AcademyPortal = lazyPanel<ComponentProps<typeof PortalChunk>>(PortalChunk)
const AcademySeoManager = lazyPanel<ComponentProps<typeof SeoManagerChunk>>(SeoManagerChunk)
const AcademyVisits = lazyPanel<ComponentProps<typeof VisitsChunk>>(VisitsChunk)
const AcademyAdminLifecycle = lazyPanel<ComponentProps<typeof AdminLifecycleChunk>>(AdminLifecycleChunk)
const AcademyFunnel = lazyPanel<ComponentProps<typeof FunnelChunk>>(FunnelChunk)
const AcademyUsers = lazyPanel<ComponentProps<typeof UsersChunk>>(UsersChunk)
const AcademyPosts = lazyPanel<ComponentProps<typeof PostsChunk>>(PostsChunk)
const AcademyPractice = lazyPanel<ComponentProps<typeof PracticeChunk>>(PracticeChunk)
const AcademyPracticeReport = lazyPanel<ComponentProps<typeof PracticeReportChunk>>(PracticeReportChunk)
const AdminSiteControls = lazyPanel<ComponentProps<typeof SiteControlsChunk>>(SiteControlsChunk)
const AdminAiSettings = lazyPanel<ComponentProps<typeof AiSettingsChunk>>(AiSettingsChunk)
const AdminSectionsEditor = lazyPanel<ComponentProps<typeof SectionsEditorChunk>>(SectionsEditorChunk)
const AdminWordBank = lazyPanel<ComponentProps<typeof WordBankChunk>>(WordBankChunk)
const AdminStudioOverview = lazyPanel<ComponentProps<typeof StudioOverviewChunk>>(StudioOverviewChunk)
const AcademyPostStudio = lazyPanel<ComponentProps<typeof PostStudioChunk>>(PostStudioChunk)
const SECTION_OF_PAGE: Partial<Record<AcademyPage, SectionId>> = {
  practice: 'practice',
  path: 'path',
  posts: 'posts',
  postDetail: 'posts',
  about: 'about',
  contact: 'contact'
}
type AdminPanel = 'home' | 'users' | 'sections' | 'articles' | 'bank' | 'ai' | 'enrollments' | 'courses' | 'teachers' | 'seo'
/** Admin Studio tabs. Enrollments and the course/teacher editors only exist while the catalogue is shown (D-12). */
const ADMIN_PANELS: readonly AdminPanel[] = ACADEMY_MARKETPLACE_VISIBLE
  ? ['home', 'users', 'sections', 'articles', 'bank', 'ai', 'enrollments', 'courses', 'teachers', 'seo']
  : ['home', 'users', 'sections', 'articles', 'bank', 'ai', 'seo']

import type { Locale } from './types'
import { C } from './copy'
import { subjects, blankCourse, blankTeacher } from './constants'
import { ACADEMY_PAGES } from '../lib/publicPages'
import { ACADEMY_MARKETPLACE_VISIBLE } from './visibility'
import { useSiteSettings, type SectionId } from './siteSettings'
type AcademyTheme = 'light' | 'dark'
type AcademyDialog = { type: 'login' } | { type: 'booking'; teacherId: string; courseId?: string }
type AcademyPage =
  | 'home'
  | 'path'
  | 'courses'
  | 'teachers'
  | 'posts'
  | 'practice'
  | 'postDetail'
  | 'courseDetail'
  | 'teacherDetail'
  | 'personal'
  | 'admin'
  | 'about'
  | 'pricing'
  | 'resources'
  | 'contact'

const ACADEMY_PATHS: Record<AcademyPage, string> = {
  posts: '/academy/posts',
  practice: '/academy/practice',
  postDetail: '/academy/posts/',
  home: '/academy',
  path: '/academy/path',
  courses: '/academy/courses',
  teachers: '/academy/teachers',
  courseDetail: '/academy/courses/',
  teacherDetail: '/academy/teachers/',
  personal: '/academy/my',
  admin: '/academy/admin',
  about: '/academy/about',
  pricing: '/academy/pricing',
  resources: '/academy/resources',
  contact: '/academy/contact'
}
const MARKETPLACE_PAGES: ReadonlySet<AcademyPage> = new Set(['courses', 'teachers', 'courseDetail', 'teacherDetail', 'pricing', 'resources'])
/** While the catalogue is hidden, its routes open the Academy home instead (data and admin tools are kept). */
function academyPageFromPath(pathname: string): AcademyPage {
  const page = academyPageFromPathRaw(pathname)
  return !ACADEMY_MARKETPLACE_VISIBLE && MARKETPLACE_PAGES.has(page) ? 'home' : page
}
function academyPageFromPathRaw(pathname: string): AcademyPage {
  if (/^\/academy\/posts\/[^/]+\/?$/.test(pathname)) return 'postDetail'
  if (pathname === '/academy/levels') return 'courses'
  if (/^\/academy\/courses\/[^/]+\/?$/.test(pathname)) return 'courseDetail'
  if (/^\/academy\/teachers\/[^/]+\/?$/.test(pathname)) return 'teacherDetail'
  const path = pathname.replace(/\/+$/, '') || '/academy'
  return (
    (Object.entries(ACADEMY_PATHS) as [AcademyPage, string][]).find(([, value]) => value === path)?.[0] ??
    'home'
  )
}
const themeLabels: Record<Locale, { light: string; dark: string }> = {
  en: { light: 'Light', dark: 'Dark' },
  sv: { light: 'Ljust', dark: 'Mörkt' },
  de: { light: 'Hell', dark: 'Dunkel' },
  fa: { light: 'روشن', dark: 'تیره' }
}
type AdminEnrollment = Enrollment & {
  removed_at?: string | null
  student_name?: string
  student_email?: string
  space_id?: string
}

type I18nText = Record<string, string>
type I18nList = Record<string, string[]>

export interface Course {
  id: string
  subject_code: string
  level_code: string
  title_i18n: I18nText
  description_i18n: I18nText
  topics_i18n: I18nList
  delivery_modes: string[]
  price_sek: number | null
  duration_minutes: number
  telegram_url: string | null
  status: 'draft' | 'active' | 'archived'
  sort_order: number
}
export interface Teacher {
  id: string
  user_id: string | null
  display_name: string
  display_name_i18n?: Record<string, string>
  photo_url: string | null
  intro_i18n: I18nText
  teaching_languages: string[]
  spoken_languages: string[]
  levels: string[]
  specialties: string[]
  email: string | null
  phone: string | null
  teams_chat_url: string | null
  teams_call_url: string | null
  telegram_url: string | null
  status: 'draft' | 'active' | 'archived'
}
interface TeacherCourse {
  teacher_id: string
  course_id: string
}
interface AcademyLanguage {
  code: string
  name_i18n: I18nText
  status: 'active' | 'archived'
  sort_order: number
}
interface Enrollment {
  id: string
  student_id: string
  course_id: string
  teacher_id: string | null
  status: 'interested' | 'active' | 'completed' | 'cancelled'
}
interface Props {
  userId: string | null
  email: string | null
  sessionLoading?: boolean
}

export function Academy({ userId, email, sessionLoading = false }: Props) {
  const {
    locale: preferredLocale,
    theme,
    setLocale: saveLocale,
    setTheme,
    error: preferenceError
  } = useAcademyPreferences(userId)
  const queryLocale = new URLSearchParams(window.location.search).get('lang')
  const locale: Locale =
    queryLocale && ['en', 'fa', 'sv', 'de'].includes(queryLocale) ? (queryLocale as Locale) : preferredLocale
  // Loading the saved preference writes its own language on <html>; the one on screen (?lang=…) must win.
  useEffect(() => {
    document.documentElement.lang = locale
  })
  const setLocale = (next: Locale) => {
    saveLocale(next)
    if (queryLocale) {
      const url = new URL(window.location.href)
      url.searchParams.set('lang', next)
      navigateProduct(url.pathname + url.search, { replace: true })
    }
  }
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [personalMode, setPersonalMode] = useState<'full' | 'courses' | 'profile'>('full')
  useEffect(() => {
    const raw = academyPageFromPathRaw(window.location.pathname)
    if (!ACADEMY_MARKETPLACE_VISIBLE && MARKETPLACE_PAGES.has(raw)) navigateProduct('/academy', { replace: true })
    else if (window.location.pathname === '/academy/levels') navigateProduct('/academy/courses', { replace: true })
  }, [])
  const [page, setPage] = useState<AcademyPage>(() => academyPageFromPath(window.location.pathname))
  const [compact, setCompact] = useState(false),
    [mobileMenuOpen, setMobileMenuOpen] = useState(false),
    [courses, setCourses] = useState<Course[]>([]),
    [teachers, setTeachers] = useState<Teacher[]>([]),
    [teacherCourses, setTeacherCourses] = useState<TeacherCourse[]>([]),
    [academyLanguages, setAcademyLanguages] = useState<AcademyLanguage[]>([]),
    [enrollments, setEnrollments] = useState<Enrollment[]>([]),
    [adminEnrollments, setAdminEnrollments] = useState<AdminEnrollment[]>([])
  const [displayName, setDisplayName] = useState(''),
    [isAdmin, setIsAdmin] = useState(false),
    [loading, setLoading] = useState(true),
    [dialog, setDialog] = useState<AcademyDialog | null>(() => window.history.state?.academyDialog ?? null),
    [subject, setSubject] = useState('sv'),
    [level, setLevel] = useState('A1'),
    [notice, setNotice] = useState('')
  const [courseForm, setCourseForm] = useState(blankCourse),
    [teacherForm, setTeacherForm] = useState(blankTeacher),
    [teacherAssigned, setTeacherAssigned] = useState<string[]>([]),
    [enrollmentTeacher, setEnrollmentTeacher] = useState<Record<string, string>>({})
  const [archiveTeacherConfirm, setArchiveTeacherConfirm] = useState(false),
    [enrollmentStatusFilter, setEnrollmentStatusFilter] = useState('all')
  const [teacherEditorOpen, setTeacherEditorOpen] = useState(false),
    [teacherTab, setTeacherTab] = useState<'name' | 'intro' | 'courses' | 'contact' | 'account'>('name')
  const [userLookup, setUserLookup] = useState(''),
    [userMatches, setUserMatches] = useState<
      { user_id: string; email: string | null; display_name: string | null; teacher_id: string | null }[]
    >([])
  const [spaceView, setSpaceView] = useState<'student' | 'teacher'>('student')
  const [adminPanel, setAdminPanel] = useState<AdminPanel>('home')
  const [sectionsRevision, setSectionsRevision] = useState(0)
  const openAdminPanel = (next: AdminPanel) => {
    window.history.pushState({ ...window.history.state, academyAdminPanel: next }, '', window.location.href)
    setAdminPanel(next)
  }
  const refreshVersion = useRef(0)
  const [catalogSearch, setCatalogSearch] = useState(''),
    [teacherSearch, setTeacherSearch] = useState(''),
    [teacherLang, setTeacherLang] = useState(''),
    [teacherLevel, setTeacherLevel] = useState(''),
    [adminCourseSearch, setAdminCourseSearch] = useState(''),
    [adminTeacherSearch, setAdminTeacherSearch] = useState(''),
    [teacherCourseSearch, setTeacherCourseSearch] = useState('')
  const [adminFilter, setAdminFilter] = useState(''),
    [focusSpace, setFocusSpace] = useState(''),
    [savingTeacher, setSavingTeacher] = useState(false)
  const loginOpen = dialog?.type === 'login'
  const bookingTeacher =
    dialog?.type === 'booking' ? (teachers.find(x => x.id === dialog.teacherId) ?? null) : null
  const pendingBooking = useRef<Extract<AcademyDialog, { type: 'booking' }> | null>(null)
  const clearPending = () => {
    pendingBooking.current = null
    try {
      sessionStorage.removeItem('academy-pending-booking')
    } catch {}
  }
  const openDialog = (requested: AcademyDialog) => {
    let next = requested
    if (requested.type === 'booking' && !userId) {
      pendingBooking.current = requested
      try {
        sessionStorage.setItem('academy-pending-booking', JSON.stringify(requested))
      } catch {}
      next = { type: 'login' }
    }
    closeMenus()
    setMobileMenuOpen(false)
    window.history.pushState({ ...window.history.state, academyDialog: next }, '', window.location.href)
    setDialog(next)
  }
  const closeDialog = () => {
    if (dialog?.type === 'login') clearPending()
    if (window.history.state?.academyDialog) window.history.back()
    else setDialog(null)
  }
  useEffect(() => {
    if (!userId) return
    let pending = pendingBooking.current
    try {
      const stored = sessionStorage.getItem('academy-pending-booking')
      if (!pending && stored) {
        const parsed = JSON.parse(stored)
        if (
          parsed?.type === 'booking' &&
          typeof parsed.teacherId === 'string' &&
          (!parsed.courseId || typeof parsed.courseId === 'string')
        )
          pending = parsed
      }
    } catch {}
    if (pending) {
      clearPending()
      window.history.replaceState(
        { ...window.history.state, academyDialog: pending },
        '',
        window.location.href
      )
      setDialog(pending)
    } else if (dialog?.type === 'login') {
      const { academyDialog: _old, ...state } = window.history.state ?? {}
      window.history.replaceState(state, '', window.location.href)
      setDialog(null)
    }
  }, [userId, dialog])
  const navRef = useRef<HTMLElement | null>(null)
  useEffect(() => {
    function dismissOutside(event: PointerEvent) {
      if (event.target instanceof Element && !event.target.closest('.academy-top, .academy-bottom-nav')) {
        navRef.current?.querySelectorAll<HTMLDetailsElement>('details[open]').forEach(menu => {
          menu.open = false
        })
        setMobileMenuOpen(false)
      }
    }
    function escape(event: KeyboardEvent) {
      if (event.key !== 'Escape') return
      if (window.history.state?.academySettings || window.history.state?.academyDialog) {
        window.history.back()
        return
      }
      const menu = navRef.current?.querySelector<HTMLDetailsElement>('details[open]')
      if (menu) {
        menu.open = false
        menu.querySelector('summary')?.focus()
      } else {
        setMobileMenuOpen(false)
      }
    }
    window.addEventListener('pointerdown', dismissOutside)
    window.addEventListener('keydown', escape)
    return () => {
      window.removeEventListener('pointerdown', dismissOutside)
      window.removeEventListener('keydown', escape)
    }
  }, [])
  const t = C[locale],
    dir = locale === 'fa' ? 'rtl' : 'ltr'
  const postsLabel = { fa: 'مطالب آموزشی', en: 'Learning articles', sv: 'Lärartiklar', de: 'Lernartikel' }[locale]
  const practiceLabel = { fa: 'تمرین امروز', en: "Today's practice", sv: 'Dagens övning', de: 'Heutige Übung' }[locale]
  const actionPoint = useRef<{ x: number; y: number } | null>(null)
  const successNotice =
    !!notice &&
    /^(saved\.?|sent\.?|gespeichert\.?|gesendet\.?|sparat\.?|skickat\.?|ذخیره شد\.?|ارسال شد\.?)$/i.test(
      notice.trim()
    )
  useEffect(() => {
    if (!successNotice) return
    const timer = window.setTimeout(() => setNotice(''), 1300)
    return () => window.clearTimeout(timer)
  }, [notice, successNotice])
  const teacherEditorRef = useRef<HTMLDetailsElement>(null),
    courseEditorRef = useRef<HTMLDetailsElement>(null),
    enrollmentsRef = useRef<HTMLDetailsElement>(null)
  const [showRemoved, setShowRemoved] = useState(false)
  function revealEditor(ref: React.RefObject<HTMLDetailsElement>) {
    if (ref.current) {
      ref.current.open = true
      ref.current.scrollIntoView({ block: 'start', behavior: 'smooth' })
    }
  }

  useEffect(() => {
    const onPop = () => {
      if (!userId && pendingBooking.current && window.history.state?.academyDialog?.type !== 'login')
        clearPending()
      setSettingsOpen(Boolean(window.history.state?.academySettings))
      setPersonalMode(
        (ACADEMY_MARKETPLACE_VISIBLE ? ['courses', 'profile'] : ['profile']).includes(
          window.history.state?.academyPersonalMode
        )
          ? window.history.state.academyPersonalMode
          : 'full'
      )
      setDialog(window.history.state?.academyDialog ?? null)
      setPage(academyPageFromPath(window.location.pathname))
      const a = window.history.state?.academyAdminPanel
      setAdminPanel(ADMIN_PANELS.includes(a) ? a : 'home')
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [userId])
  useEffect(() => {
    const fn = () => setCompact(scrollY > 80)
    fn()
    addEventListener('scroll', fn, { passive: true })
    return () => removeEventListener('scroll', fn)
  }, [])
  async function refresh() {
    const version = ++refreshVersion.current
    setLoading(true)
    const c: any = supabase()
    const courseFields =
      'id,subject_code,level_code,title_i18n,description_i18n,topics_i18n,delivery_modes,price_sek,duration_minutes,telegram_url,status,sort_order'
    const teacherFields = userId
      ? 'id,user_id,display_name,display_name_i18n,photo_url,intro_i18n,teaching_languages,spoken_languages,levels,specialties,email,phone,teams_chat_url,teams_call_url,telegram_url,status'
      : 'id,display_name,display_name_i18n,photo_url,intro_i18n,teaching_languages,spoken_languages,levels,specialties,email,phone,teams_chat_url,teams_call_url,telegram_url,status'
    const [cr, tr, tc, lr] = await Promise.all([
      (c.from('academy_courses') as any).select(courseFields).order('sort_order'),
      (c.from('academy_teachers') as any).select(teacherFields).order('display_name'),
      (c.from('academy_teacher_courses') as any).select('teacher_id,course_id'),
      (c.from('academy_languages') as any).select('code,name_i18n,status,sort_order').order('sort_order')
    ])
    if (version !== refreshVersion.current) return
    const failed = [cr, tr, tc, lr].find(x => x.error)
    if (failed) setNotice(failed.error.message)
    if (cr.data) setCourses(cr.data as Course[])
    if (tr.data)
      setTeachers((tr.data as unknown[]).map((row: any) => ({ user_id: null, ...row })) as Teacher[])
    if (tc.data) setTeacherCourses(tc.data as TeacherCourse[])
    if (lr.data) setAcademyLanguages(lr.data as AcademyLanguage[])
    if (userId) {
      const settingsRes = await c
        .from('user_settings')
        .select('display_name,is_admin')
        .eq('user_id', userId)
        .maybeSingle()
      const adminFlag = Boolean(settingsRes.data?.is_admin)
      setDisplayName((settingsRes.data?.display_name as string | null) || email?.split('@')[0] || '')
      setIsAdmin(adminFlag)
      const [enrollmentRes, adminEnrollmentRes] = await Promise.all([
        c
          .from('academy_enrollments')
          .select('*')
          .eq('student_id', userId)
          .order('created_at', { ascending: false }),
        adminFlag ? c.rpc('academy_admin_enrollments') : Promise.resolve({ data: [] } as { data: unknown[] })
      ])
      if (version !== refreshVersion.current) return
      if (adminEnrollmentRes.error) setNotice(adminEnrollmentRes.error.message)
      if (enrollmentRes.data) setEnrollments(enrollmentRes.data as Enrollment[])
      if (adminEnrollmentRes.data) setAdminEnrollments(adminEnrollmentRes.data as AdminEnrollment[])
    } else {
      setDisplayName('')
      setIsAdmin(false)
      setEnrollments([])
      setAdminEnrollments([])
    }
    setLoading(false)
  }
  useEffect(() => {
    void refresh().catch(e => {
      setNotice(String(e))
      setLoading(false)
    })
    return () => {
      refreshVersion.current++
    }
  }, [userId])
  const activeCourses = courses.filter(x => x.status === 'active' || isAdmin),
    activeTeachers = teachers.filter(x => x.status === 'active' || isAdmin || x.user_id === userId)
  const recommendation = useMemo(
    () =>
      activeCourses.find(x => x.subject_code === subject && x.level_code === level) ||
      activeCourses.find(x => x.subject_code === subject) ||
      null,
    [activeCourses, subject, level]
  )
  const selfTeacher = activeTeachers.find(x => userId && x.user_id === userId && x.status === 'active'),
    studentCourseIds = new Set(enrollments.filter(x => x.status !== 'cancelled').map(x => x.course_id))
  const text = (v: I18nText | undefined) => v?.[locale] || v?.en || Object.values(v || {})[0] || '',
    list = (v: I18nList | undefined) => v?.[locale] || v?.en || Object.values(v || {})[0] || []
  const languageOptions = academyLanguages.filter(x => x.status === 'active' || isAdmin)
  // Admin Studio > Academy sections: a section that is off leaves the menus and its address opens the Academy home.
  // Admins keep seeing everything so they can check a section before turning it on.
  const siteSettings = useSiteSettings()
  const off = (p: AcademyPage) => {
    const id = SECTION_OF_PAGE[p]
    return !!id && !isAdmin && !siteSettings.sections[id]
  }
  useEffect(() => {
    if (!off(page)) return
    setPage('home')
    window.history.replaceState(window.history.state, '', ACADEMY_PATHS.home + window.location.search)
  }, [page, isAdmin, siteSettings])
  const languageLabel = (code: string) => {
    const row = academyLanguages.find(x => x.code === code)
    return row ? text(row.name_i18n) : subjects[code]?.[locale] || code
  }
  const mode = (m: string) =>
    m === 'individual_online'
      ? t.individual
      : m === 'small_group_online'
        ? t.group
        : m === 'offline_intro'
          ? t.offline
          : m
  const closeMenus = (except?: HTMLDetailsElement) => {
    navRef.current?.querySelectorAll<HTMLDetailsElement>('details[open]').forEach(menu => {
      if (menu !== except) menu.open = false
    })
  }
  const onMenuToggle = (event: React.SyntheticEvent<HTMLDetailsElement>) => {
    const menu = event.currentTarget
    if (menu.open) closeMenus(menu)
  }
  const go = (next: AcademyPage) => {
    closeMenus()
    setMobileMenuOpen(false)
    setPage(next)
    setDialog(null)
    navigateProduct(ACADEMY_PATHS[next], {
      replace: Boolean(window.history.state?.academyDialog || window.history.state?.academySettings)
    })
    window.history.replaceState(
      { ...window.history.state, academyPersonalMode: 'full' },
      '',
      window.location.href
    )
    setPersonalMode('full')
    scrollTo({ top: 0, behavior: 'smooth' })
  }
  async function addInterest(course: Course) {
    if (!userId) {
      openDialog({ type: 'login' })
      return
    }
    if (studentCourseIds.has(course.id)) return
    const { error } = await supabase()
      .from('academy_enrollments')
      .insert({ student_id: userId, course_id: course.id, teacher_id: null, status: 'interested' })
    setNotice(error ? error.message : t.added)
    if (!error) {
      await refresh()
      go('personal')
    }
  }

  async function activateEnrollment(e: Enrollment) {
    const teacherId = enrollmentTeacher[e.id] || e.teacher_id || ''
    if (!teacherId) {
      setNotice(t.selectTeacher)
      return
    }
    const { error } = await supabase().rpc('academy_activate_enrollment', {
      p_enrollment_id: e.id,
      p_teacher_id: teacherId
    })
    setNotice(error ? error.message : t.saved)
    if (!error) await refresh()
  }

  function editCourse(c?: Course) {
    openAdminPanel('courses')
    revealEditor(courseEditorRef)
    if (!c) {
      setCourseForm(blankCourse)
      return
    }
    setCourseForm({
      id: c.id,
      subject_code: c.subject_code,
      level_code: c.level_code,
      title_en: c.title_i18n.en || '',
      title_sv: c.title_i18n.sv || '',
      title_fa: c.title_i18n.fa || '',
      title_de: c.title_i18n.de || '',
      description_en: c.description_i18n.en || '',
      description_sv: c.description_i18n.sv || '',
      description_fa: c.description_i18n.fa || '',
      description_de: c.description_i18n.de || '',
      topics_en: (c.topics_i18n.en || []).join('\n'),
      topics_sv: (c.topics_i18n.sv || []).join('\n'),
      topics_fa: (c.topics_i18n.fa || []).join('\n'),
      topics_de: (c.topics_i18n.de || []).join('\n'),
      duration_minutes: String(c.duration_minutes),
      price_sek: c.price_sek == null ? '' : String(c.price_sek),
      telegram_url: c.telegram_url || '',
      status: c.status,
      individual: c.delivery_modes.includes('individual_online'),
      group: c.delivery_modes.includes('small_group_online'),
      offline: c.delivery_modes.includes('offline_intro')
    })
    go('admin')
  }
  async function saveCourse(e: React.FormEvent) {
    e.preventDefault()
    const modes = [
        courseForm.individual ? 'individual_online' : '',
        courseForm.group ? 'small_group_online' : '',
        courseForm.offline ? 'offline_intro' : ''
      ].filter(Boolean),
      payload = {
        subject_code: courseForm.subject_code.trim(),
        level_code: courseForm.level_code.trim().toUpperCase(),
        title_i18n: {
          en: courseForm.title_en,
          sv: courseForm.title_sv,
          fa: courseForm.title_fa,
          de: courseForm.title_de
        },
        description_i18n: {
          en: courseForm.description_en,
          sv: courseForm.description_sv,
          fa: courseForm.description_fa,
          de: courseForm.description_de
        },
        topics_i18n: {
          en: courseForm.topics_en
            .split('\n')
            .map(x => x.trim())
            .filter(Boolean),
          sv: courseForm.topics_sv
            .split('\n')
            .map(x => x.trim())
            .filter(Boolean),
          fa: courseForm.topics_fa
            .split('\n')
            .map(x => x.trim())
            .filter(Boolean),
          de: courseForm.topics_de
            .split('\n')
            .map(x => x.trim())
            .filter(Boolean)
        },
        delivery_modes: modes.length ? modes : ['individual_online'],
        duration_minutes: Number(courseForm.duration_minutes) || 60,
        price_sek: courseForm.price_sek ? Number(courseForm.price_sek) : null,
        telegram_url: courseForm.telegram_url.trim() || null,
        status: courseForm.status,
        updated_at: new Date().toISOString(),
        ...(courseForm.id ? {} : { created_by: userId })
      }
    const q = courseForm.id
      ? supabase().from('academy_courses').update(payload).eq('id', courseForm.id)
      : supabase().from('academy_courses').insert(payload)
    const { error } = await q
    setNotice(error ? t.failed + ' ' + error.message : t.saved)
    if (!error) {
      setCourseForm(blankCourse)
      await refresh()
    }
  }
  function editTeacher(x?: Teacher) {
    setArchiveTeacherConfirm(false)
    setTeacherEditorOpen(true)
    setTeacherTab('name')
    openAdminPanel('teachers')
    revealEditor(teacherEditorRef)
    if (!x) {
      setTeacherForm(blankTeacher)
      setTeacherAssigned([])
      return
    }
    setTeacherAssigned(teacherCourses.filter(tc => tc.teacher_id === x.id).map(tc => tc.course_id))
    setTeacherForm({
      id: x.id,
      user_id: x.user_id || '',
      display_name: x.display_name,
      name_en: x.display_name_i18n?.en ?? '',
      name_fa: x.display_name_i18n?.fa ?? '',
      name_sv: x.display_name_i18n?.sv ?? '',
      name_de: x.display_name_i18n?.de ?? '',
      photo_url: x.photo_url || '',
      intro_en: x.intro_i18n.en || '',
      intro_sv: x.intro_i18n.sv || '',
      intro_fa: x.intro_i18n.fa || '',
      intro_de: x.intro_i18n.de || '',
      teaching_languages: x.teaching_languages.join(','),
      spoken_languages: x.spoken_languages.join(','),
      levels: x.levels.join(','),
      specialties: x.specialties.join(','),
      email: x.email || '',
      phone: x.phone || '',
      teams_chat_url: x.teams_chat_url || '',
      teams_call_url: x.teams_call_url || '',
      telegram_url: x.telegram_url || '',
      status: x.status
    })
    go('admin')
  }
  async function searchAcademyUsers() {
    if (!isAdmin || userLookup.trim().length < 2) {
      setUserMatches([])
      return
    }
    const { data, error } = await supabase().rpc('academy_admin_search_users', {
      p_query: userLookup.trim(),
      p_limit: 12
    })
    if (error) {
      setNotice(error.message)
      setUserMatches([])
      return
    }
    setUserMatches((data ?? []) as any[])
  }
  function chooseTeacherUser(u: {
    user_id: string
    email: string | null
    display_name: string | null
    teacher_id: string | null
  }) {
    setTeacherForm({
      ...teacherForm,
      user_id: u.user_id,
      display_name: teacherForm.display_name || u.display_name || u.email?.split('@')[0] || '',
      email: teacherForm.email || u.email || ''
    })
    setUserMatches([])
    setUserLookup(u.email || u.display_name || u.user_id)
  }
  async function saveTeacher(e: React.FormEvent) {
    e.preventDefault()
    const csv = (v: string) =>
        v
          .split(',')
          .map(x => x.trim())
          .filter(Boolean),
      payload = {
        user_id: teacherForm.user_id.trim() || null,
        display_name: teacherForm.display_name.trim(),
        display_name_i18n: {
          en: teacherForm.name_en.trim(),
          fa: teacherForm.name_fa.trim(),
          sv: teacherForm.name_sv.trim(),
          de: teacherForm.name_de.trim()
        },
        photo_url: teacherForm.photo_url.trim() || null,
        intro_i18n: {
          en: teacherForm.intro_en,
          sv: teacherForm.intro_sv,
          fa: teacherForm.intro_fa,
          de: teacherForm.intro_de
        },
        teaching_languages: csv(teacherForm.teaching_languages),
        spoken_languages: csv(teacherForm.spoken_languages),
        levels: csv(teacherForm.levels),
        specialties: csv(teacherForm.specialties),
        email: teacherForm.email.trim() || null,
        phone: teacherForm.phone.trim() || null,
        teams_chat_url: teacherForm.teams_chat_url.trim() || null,
        teams_call_url: teacherForm.teams_call_url.trim() || null,
        telegram_url: teacherForm.telegram_url.trim() || null,
        status: teacherForm.status,
        updated_at: new Date().toISOString(),
        ...(teacherForm.id ? {} : { created_by: userId })
      }
    if (savingTeacher) return
    setSavingTeacher(true)
    try {
      const { error } = await supabase().rpc('academy_admin_save_teacher', {
        p_teacher: { ...payload, ...(teacherForm.id ? { id: teacherForm.id } : {}) },
        p_course_ids: teacherAssigned
      })
      if (error) throw error
      setNotice(t.saved)
      setTeacherForm(blankTeacher)
      setTeacherAssigned([])
      await refresh()
    } catch (error) {
      setNotice(t.failed + ' ' + String(error instanceof Error ? error.message : error))
    } finally {
      setSavingTeacher(false)
    }
  }

  async function permanentlyDeleteTeacher() {
    if (!isAdmin || savingTeacher || !teacherForm.id || teacherForm.status !== 'archived') return
    const item = teachers.find(x => x.id === teacherForm.id)
    if (!item) return
    const expected = item.display_name
    const promptMessage =
      locale === 'fa'
        ? 'حذف دائمی غیرقابل بازگشت است. نام استاد را برای تأیید بنویسید. سوابق کلاس و رزرو مانع حذف هستند.'
        : 'Permanent deletion cannot be undone. Type the exact teacher name. Dependent classes and bookings block deletion.'
    setSavingTeacher(true)
    try {
      const { count, error: bookingError } = await supabase()
        .from('academy_bookings')
        .select('id', { count: 'exact', head: true })
        .eq('teacher_id', item.id)
      if (bookingError) throw bookingError
      if ((count || 0) > 0) {
        setNotice(teacherBookingBlock(count || 0, locale))
        return
      }
      const answer = await askText(promptMessage, { expected })
      if (answer !== expected) return
      const { data, error } = await supabase()
        .from('academy_teachers')
        .delete()
        .eq('id', item.id)
        .select('id')
        .maybeSingle()
      if (error) throw error
      if (!data) throw new Error('Profile was not deleted. Check administrator permission.')
      setTeacherEditorOpen(false)
      setTeacherForm(blankTeacher)
      setTeacherAssigned([])
      await refresh()
      setNotice(locale === 'fa' ? 'پروفایل استاد برای همیشه حذف شد.' : 'Teacher profile permanently deleted.')
    } catch (error) {
      setNotice(teacherDeletionError(error, locale))
    } finally {
      setSavingTeacher(false)
    }
  }
  const courseCardData = (course: Course) => ({
    id: course.id,
    title: text(course.title_i18n),
    description: text(course.description_i18n),
    language: languageLabel(course.subject_code),
    level: course.level_code,
    price: course.price_sek == null ? t.contact : String(course.price_sek) + ' SEK',
    minutes: course.duration_minutes,
    formats: course.delivery_modes.map(mode),
    topics: list(course.topics_i18n)
  })
  return (
    <div
      className="academy"
      dir={dir}
      data-theme={theme}
      data-page={page}
      onClickCapture={e => {
        const target = (e.target as HTMLElement).closest('button')
        if (target) {
          const rect = target.getBoundingClientRect()
          actionPoint.current = {
            x: Math.min(window.innerWidth - 150, Math.max(8, rect.left)),
            y: Math.max(8, rect.top - 44)
          }
        }
      }}
    >
      <AcademyDialogHost locale={locale} />
      <header className={'academy-top ' + (compact ? 'is-compact' : '')}>
        <div className="academy-brand-group">
          <button
            className="academy-brand"
            type="button"
            onClick={() => {
              closeMenus()
              setMobileMenuOpen(false)
              go('home')
            }}
          >
            Lingo3 <span>Academy</span>
          </button>
          {userId ? (
            <button className="academy-user" onClick={() => go('personal')}>
              {t.hello} {displayName || email}
            </button>
          ) : (
            <button className="academy-login" onClick={() => openDialog({ type: 'login' })}>
              {t.login}
            </button>
          )}
        </div>
        <button
          className="academy-mobile-toggle"
          type="button"
          aria-label="Menu"
          aria-controls="academy-navigation"
          aria-expanded={mobileMenuOpen}
          onClick={() => {
            closeMenus()
            setMobileMenuOpen(v => !v)
          }}
        >
          <span></span>
          <span></span>
          <span></span>
        </button>
        <nav
          id="academy-navigation"
          className={'academy-nav ' + (mobileMenuOpen ? 'is-open' : '')}
          ref={navRef}
        >
          <button onClick={() => go('home')}>{t.home}</button>
          <button hidden={off('practice')} onClick={() => go('practice')}>{practiceLabel}</button>
          {ACADEMY_MARKETPLACE_VISIBLE && (
            <>
              <button onClick={() => go('courses')}>{t.courses}</button>
              <button onClick={() => go('teachers')}>{t.teachers}</button>
            </>
          )}
          <details onToggle={onMenuToggle}>
            <summary>{t.learn}</summary>
            <div className="academy-menu">
              <button hidden={off('path')} onClick={() => go('path')}>{t.path}</button>
              <button hidden={off('posts')} onClick={() => go('posts')}>
                {locale === 'fa'
                  ? 'مطالب آموزشی'
                  : locale === 'sv'
                    ? 'Lärartiklar'
                    : locale === 'de'
                      ? 'Lernartikel'
                      : 'Learning articles'}
              </button>
            </div>
          </details>
          <details className={'academy-my-menu' + (userId ? '' : ' is-guest')} onToggle={onMenuToggle}>
            <summary>{t.mine}</summary>
            <div className="academy-menu">
              <button onClick={() => go('personal')}>{t.personal}</button>
              {ACADEMY_MARKETPLACE_VISIBLE && (
                <button
                  onClick={() => {
                    go('personal')
                    setPersonalMode('courses')
                    window.history.replaceState(
                      { ...window.history.state, academyPersonalMode: 'courses' },
                      '',
                      window.location.href
                    )
                  }}
                >
                  {{ fa: 'دوره‌های من', en: 'My courses', sv: 'Mina kurser', de: 'Meine Kurse' }[locale]}
                </button>
              )}
              <button
                onClick={() => {
                  go('personal')
                  setPersonalMode('profile')
                  window.history.replaceState(
                    { ...window.history.state, academyPersonalMode: 'profile' },
                    '',
                    window.location.href
                  )
                }}
              >
                {{ fa: 'پروفایل', en: 'Profile', sv: 'Profil', de: 'Profil' }[locale]}
              </button>
              {isAdmin && <button onClick={() => go('admin')}>{t.admin}</button>}
              {userId && (
                <button
                  onClick={() => {
                    closeMenus()
                    void supabase().auth.signOut()
                  }}
                >
                  {t.logout}
                </button>
              )}
            </div>
          </details>
          <button
            onClick={() => {
              closeMenus()
              setMobileMenuOpen(false)
              navigateProduct('/', { directApp: true })
            }}
          >
            {t.app}
          </button>
          <details onToggle={onMenuToggle}>
            <summary>{t.about}</summary>
            <div className="academy-menu">
              <button hidden={off('about')} onClick={() => go('about')}>{t.how}</button>
              {ACADEMY_MARKETPLACE_VISIBLE && <button onClick={() => go('pricing')}>{t.pricing}</button>}
              {ACADEMY_MARKETPLACE_VISIBLE && <button onClick={() => go('resources')}>{t.resources}</button>}
              <button hidden={off('contact')} onClick={() => go('contact')}>{t.contact}</button>
            </div>
          </details>
          <button
            type="button"
            aria-expanded={settingsOpen}
            onClick={() => {
              closeMenus()
              setMobileMenuOpen(false)
              if (settingsOpen) {
                window.history.back()
              } else {
                window.history.pushState(
                  { ...window.history.state, academySettings: true },
                  '',
                  window.location.href
                )
                setSettingsOpen(true)
              }
            }}
          >
            {locale === 'fa'
              ? 'تنظیمات'
              : locale === 'sv'
                ? 'Inställningar'
                : locale === 'de'
                  ? 'Einstellungen'
                  : 'Settings'}{' '}
            ⚙
          </button>
        </nav>
      </header>
      {!userId ? (
        <nav className="academy-bottom-nav" aria-label={t.home}>
          <button
            type="button"
            aria-current={page === 'home' ? 'page' : undefined}
            onClick={() => go('home')}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M3 10.5 12 3l9 7.5M5.5 9.5V21h13V9.5M9.5 21v-7h5v7" />
            </svg>
            <span>{t.home}</span>
          </button>
          {ACADEMY_MARKETPLACE_VISIBLE ? (
            <>
              <button
                type="button"
                aria-current={page === 'courses' ? 'page' : undefined}
                onClick={() => go('courses')}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M12 6c-2-2-5-2-9-1v14c4-1 7-1 9 1m0-14c2-2 5-2 9-1v14c-4-1-7-1-9 1m0-14v14" />
                </svg>
                <span>{t.courses}</span>
              </button>
              <button
                type="button"
                aria-current={page === 'teachers' ? 'page' : undefined}
                onClick={() => go('teachers')}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <circle cx="12" cy="8" r="4" />
                  <path d="M4 21c0-5 3-7 8-7s8 2 8 7" />
                </svg>
                <span>{t.teachers}</span>
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                aria-current={page === 'path' ? 'page' : undefined}
                hidden={off('path')} onClick={() => go('path')}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />
                </svg>
                <span>{t.path}</span>
              </button>
              <button
                type="button"
                aria-current={page === 'posts' || page === 'postDetail' ? 'page' : undefined}
                hidden={off('posts')} onClick={() => go('posts')}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M12 6c-2-2-5-2-9-1v14c4-1 7-1 9 1m0-14c2-2 5-2 9-1v14c-4-1-7-1-9 1m0-14v14" />
                </svg>
                <span>{postsLabel}</span>
              </button>
            </>
          )}
          <button type="button" onClick={() => openDialog({ type: 'login' })}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M10 17l5-5-5-5M15 12H3M14 4h6v16h-6" />
            </svg>
            <span>{t.login}</span>
          </button>
        </nav>
      ) : (
        <nav
          className="academy-bottom-nav"
          aria-label={
            locale === 'fa'
              ? 'ناوبری آکادمی'
              : locale === 'sv'
                ? 'Akademinavigering'
                : locale === 'de'
                  ? 'Academy-Navigation'
                  : 'Academy navigation'
          }
        >
          <button
            type="button"
            aria-current={page === 'home' ? 'page' : undefined}
            onClick={() => go('home')}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M3 10.5 12 3l9 7.5M5.5 9.5V21h13V9.5M9.5 21v-7h5v7" />
            </svg>
            <span>{t.home}</span>
          </button>
          {ACADEMY_MARKETPLACE_VISIBLE ? (
            <button
              type="button"
              aria-current={page === 'personal' && personalMode === 'courses' ? 'page' : undefined}
              onClick={() => {
                go('personal')
                setPersonalMode('courses')
                window.history.replaceState(
                  { ...window.history.state, academyPersonalMode: 'courses' },
                  '',
                  window.location.href
                )
              }}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M12 6c-2-2-5-2-9-1v14c4-1 7-1 9 1m0-14c2-2 5-2 9-1v14c-4-1-7-1-9 1m0-14v14" />
              </svg>
              <span>
                {{ fa: 'دوره‌های من', en: 'My courses', sv: 'Mina kurser', de: 'Meine Kurse' }[locale]}
              </span>
            </button>
          ) : (
            <button
              type="button"
              aria-current={page === 'practice' ? 'page' : undefined}
              hidden={off('practice')} onClick={() => go('practice')}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M9 11l3 3 8-8M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9" />
              </svg>
              <span>{practiceLabel}</span>
            </button>
          )}
          <button
            type="button"
            aria-current={page === 'personal' && personalMode === 'full' ? 'page' : undefined}
            onClick={() => go('personal')}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M4 7 12 3l8 4-8 4-8-4Zm0 5 8 4 8-4M4 17l8 4 8-4" />
            </svg>
            <span>{t.mine}</span>
          </button>
          <button
            type="button"
            aria-current={page === 'personal' && personalMode === 'profile' ? 'page' : undefined}
            onClick={() => {
              go('personal')
              setPersonalMode('profile')
              window.history.replaceState(
                { ...window.history.state, academyPersonalMode: 'profile' },
                '',
                window.location.href
              )
            }}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="12" cy="8" r="4" />
              <path d="M4 21c0-5 3-7 8-7s8 2 8 7" />
            </svg>
            <span>{{ fa: 'پروفایل', en: 'Profile', sv: 'Profil', de: 'Profil' }[locale]}</span>
          </button>
          <button
            type="button"
            aria-expanded={settingsOpen}
            onClick={() => {
              closeMenus()
              setMobileMenuOpen(false)
              if (!settingsOpen) {
                window.history.pushState(
                  { ...window.history.state, academySettings: true },
                  '',
                  window.location.href
                )
                setSettingsOpen(true)
              } else window.history.back()
            }}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="12" cy="12" r="4" />
              <path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2" />
            </svg>
            <span>{{ fa: 'تنظیمات', en: 'Settings', sv: 'Inställningar', de: 'Einstellungen' }[locale]}</span>
          </button>
        </nav>
      )}
      {settingsOpen && (
        <section className="academy-settings-panel" aria-label="Academy settings">
          <div className="editor-head">
            <h2>{workspaceLabel(locale, 'تنظیمات', 'Settings')}</h2>
            <button aria-label="Close settings" onClick={() => window.history.back()}>
              ×
            </button>
          </div>
          <AcademyField locale={locale}>
            <label>
              {t.language}
              <select
                className="academy-language"
                value={locale}
                onChange={e => void setLocale(e.target.value as Locale)}
              >
                <option value="en">English</option>
                <option value="sv">Svenska</option>
                <option value="de">Deutsch</option>
                <option value="fa">فارسی</option>
              </select>
            </label>
          </AcademyField>
          <AcademyField locale={locale}>
            <label>
              {workspaceLabel(locale, 'ظاهر', 'Appearance')}
              <select value={theme} onChange={e => void setTheme(e.target.value as AcademyTheme)}>
                <option value="light">{themeLabels[locale].light}</option>
                <option value="dark">{themeLabels[locale].dark}</option>
              </select>
            </label>
          </AcademyField>
          {isAdmin && (
            <button
              type="button"
              onClick={() => {
                setSettingsOpen(false)
                go('admin')
              }}
            >
              {t.admin}
            </button>
          )}
          <p>
            {userId
              ? workspaceLabel(
                  locale,
                  'انتخاب شما در حساب ذخیره می‌شود.',
                  'Your choice is saved to your account.'
                )
              : workspaceLabel(
                  locale,
                  'برای همگام‌سازی بین دستگاه‌ها وارد حساب شوید.',
                  'Sign in to sync this choice across devices.'
                )}
          </p>
          {preferenceError && <p role="alert">{preferenceError}</p>}
        </section>
      )}
      <a className="academy-skip-link" href="#academy-main">
        {
          {
            fa: 'رفتن به محتوای اصلی',
            en: 'Skip to main content',
            sv: 'Gå till huvudinnehåll',
            de: 'Zum Hauptinhalt'
          }[locale]
        }
      </a>
      <main id="academy-main">
        {notice && (
          <div
            className={'academy-notice ' + (successNotice ? 'academy-action-feedback' : '')}
            style={
              successNotice && actionPoint.current
                ? { position: 'fixed', left: actionPoint.current.x, top: actionPoint.current.y, zIndex: 150 }
                : undefined
            }
            role="status"
            aria-live="polite"
          >
            {notice}
            {!successNotice && (
              <button type="button" onClick={() => setNotice('')} aria-label="Dismiss">
                ×
              </button>
            )}
          </div>
        )}
        {page === 'home' && (
          <>
            <section className="academy-home-strip" aria-label={t.home}>
              <button type="button" onClick={() => navigateProduct('/', { directApp: true })}>
                {t.app}
              </button>
              <select
                aria-label={t.language}
                value={locale}
                onChange={e => void setLocale(e.target.value as Locale)}
              >
                <option value="en">English</option>
                <option value="sv">Svenska</option>
                <option value="de">Deutsch</option>
                <option value="fa">فارسی</option>
              </select>
            </section>
            {userId && ACADEMY_MARKETPLACE_VISIBLE && (
              <section className="academy-section">
                <AcademyPortal
                  locale={locale}
                  userId={userId}
                  courses={courses}
                  teachers={teachers}
                  selfTeacher={undefined}
                  teacherCourseIds={[]}
                  isAdmin={false}
                  onNotice={setNotice}
                  presentation="summary"
                  onBrowse={() => go('courses')}
                  onOpenSpace={id => {
                    setFocusSpace(id)
                    setSpaceView('student')
                    go('personal')
                  }}
                />
              </section>
            )}
            {ACADEMY_MARKETPLACE_VISIBLE ? (
              <>
              <section className="academy-hero" id="academy-home">
                <div>
                  <p className="academy-kicker">{t.heroK}</p>
                  <h1>{t.heroT}</h1>
                  <p>{t.heroB}</p>
                  <div className="academy-actions">
                    <button className="academy-primary" onClick={() => go('teachers')}>
                      {
                        {
                          en: 'Find a teacher',
                          sv: 'Hitta en lärare',
                          fa: 'استاد پیدا کن',
                          de: 'Lehrkraft finden'
                        }[locale]
                      }
                    </button>
                    <button onClick={() => go('courses')}>{t.browse}</button>
                    <button hidden={off('path')} onClick={() => go('path')}>{t.path}</button>
                  </div>
                  {[...new Set(activeTeachers.flatMap(x => x.teaching_languages))].length > 0 && (
                    <div className="ac-filter-chips" role="group" aria-label={t.language}>
                      {[...new Set(activeTeachers.flatMap(x => x.teaching_languages))].map(code => (
                        <button
                          key={code}
                          type="button"
                          className="ac-chip-btn"
                          onClick={() => {
                            setTeacherLang(code)
                            go('teachers')
                          }}
                        >
                          {languageLabel(code)}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                <ol className="academy-hero-card ac-steps" aria-label={t.howTitle}>
                  {(
                    {
                      en: [
                        'Choose a course',
                        'Pick a teacher',
                        'Book a trial lesson',
                        'Practise the lesson words in the App'
                      ],
                      sv: [
                        'Välj en kurs',
                        'Välj en lärare',
                        'Boka en provlektion',
                        'Öva lektionens ord i appen'
                      ],
                      de: [
                        'Kurs wählen',
                        'Lehrkraft wählen',
                        'Probestunde buchen',
                        'Stundenwörter in der App üben'
                      ],
                      fa: [
                        'دوره را انتخاب کنید',
                        'استاد را انتخاب کنید',
                        'کلاس آزمایشی رزرو کنید',
                        'کلمه‌های کلاس را در اپ مرور کنید'
                      ]
                    } as Record<Locale, string[]>
                  )[locale].map(step => (
                    <li key={step}>{step}</li>
                  ))}
                </ol>
              </section>
              <section className="academy-section academy-discover" aria-labelledby="academy-discover-title">
                <div className="academy-section-head academy-discover-head">
                  <div>
                    <p>{t.learn}</p>
                    <h2 id="academy-discover-title">{t.available}</h2>
                  </div>
                  <button type="button" onClick={() => go('courses')}>
                    {t.browse}
                  </button>
                </div>
                {loading ? (
                  <p>{t.loading}</p>
                ) : courses.filter(course => course.status === 'active').length === 0 ? (
                  <div className="academy-empty">
                    {
                      {
                        fa: 'هنوز دوره‌ای منتشر نشده است.',
                        en: 'No courses are published yet.',
                        sv: 'Inga kurser är publicerade ännu.',
                        de: 'Noch sind keine Kurse veröffentlicht.'
                      }[locale]
                    }
                  </div>
                ) : (
                  <div className="academy-grid">
                    {courses
                      .filter(course => course.status === 'active')
                      .slice(0, 3)
                      .map(course => (
                        <AcademyCourseCard
                          key={course.id}
                          locale={locale}
                          course={courseCardData(course)}
                          compact
                          onOpen={() => navigateProduct('/academy/courses/' + course.id)}
                        />
                      ))}
                  </div>
                )}
              </section>
              <section className="academy-section academy-discover" aria-labelledby="academy-teachers-title">
                <div className="academy-section-head academy-discover-head">
                  <div>
                    <p>{t.teachers}</p>
                    <h2 id="academy-teachers-title">{t.directory}</h2>
                  </div>
                  <button type="button" onClick={() => go('teachers')}>
                    {t.teachers}
                  </button>
                </div>
                {loading ? (
                  <p>{t.loading}</p>
                ) : teachers.filter(teacher => teacher.status === 'active').length === 0 ? (
                  <div className="academy-empty">
                    {t.noneTeachers}
                    {isAdmin && (
                      <p>
                        {workspaceLabel(
                          locale,
                          'مدیر: مدرس را در استودیوی مدیریت اضافه و فعال کنید.',
                          'Admin: add and publish teachers in Admin Studio.'
                        )}
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="ac-teacher-grid">
                    {teachers
                      .filter(teacher => teacher.status === 'active')
                      .slice(0, 3)
                      .map(teacher => {
                        const own = teacherCourses
                          .filter(tc => tc.teacher_id === teacher.id)
                          .map(tc => courses.find(course => course.id === tc.course_id))
                          .filter((c): c is Course => Boolean(c))
                        const prices = own
                          .map(c => c.price_sek)
                          .filter((p): p is number => typeof p === 'number')
                        return (
                          <AcademyTeacherCard
                            key={teacher.id}
                            locale={locale}
                            teacher={{
                              id: teacher.id,
                              name: localizedName(teacher, locale),
                              photoUrl: teacher.photo_url,
                              intro: text(teacher.intro_i18n),
                              languages: teacher.teaching_languages.map(languageLabel),
                              levels: teacher.levels,
                              fromPrice: prices.length ? Math.min(...prices) : null,
                              courseCount: own.length
                            }}
                            onOpen={() => navigateProduct('/academy/teachers/' + teacher.id)}
                            onTrial={() => openDialog({ type: 'booking', teacherId: teacher.id })}
                          />
                        )
                      })}
                  </div>
                )}
              </section>
              <section className="academy-section academy-feature-overview">
                <div className="academy-section-head">
                  <h2>
                    {locale === 'fa'
                      ? 'درس با استاد، تمرین با اپ'
                      : locale === 'sv'
                        ? 'Lektioner med lärare, övning i appen'
                        : locale === 'de'
                          ? 'Mit Lehrkraft lernen, in der App üben'
                          : 'Lessons with a teacher. Practice with the App.'}
                  </h2>
                  <span>
                    {workspaceLabel(
                      locale,
                      'یک حساب؛ کلاس و تمرین در کنار هم.',
                      'One account connects your classroom and independent practice.'
                    )}
                  </span>
                </div>
                <div className="academy-grid">
                  {(locale === 'fa'
                    ? [
                        ['کلاس و برنامه', 'دوره، استاد و زمان مناسب را انتخاب کن.'],
                        ['فضای یادگیری', 'هدف، پیشرفت، جلسه‌ها و جمع‌بندی استاد را کنار هم ببین.'],
                        ['تکلیف و بازخورد', 'تکلیف بگیر، پاسخ بده و بازخورد استاد را بخوان.'],
                        ['یادداشت و پیام', 'یادداشت خصوصی یا مشترک و پیام داخل کلاس داشته باش.'],
                        [
                          'تمرین با اپ',
                          'لغت، گرامر و مرور را در اپ ادامه بده؛ فقط مطالب انتخابی‌ات را به اشتراک بگذار.'
                        ],
                        ['نتایج و تاریخچه', 'نتیجه‌های ثبت‌شدهٔ آزمون و سابقهٔ یادگیری را مرور کن.']
                      ]
                    : locale === 'sv'
                      ? [
                          ['Kurser och schema', 'Välj kurs, lärare och lektionstid.'],
                          ['Din lärmiljö', 'Se mål, framsteg och sammanfattningar.'],
                          ['Läxor och feedback', 'Lämna in uppgifter och få återkoppling.'],
                          ['Anteckningar och meddelanden', 'Skriv privata eller delade anteckningar.'],
                          ['Öva i appen', 'Träna ord, grammatik och repetition.'],
                          ['Resultat och historik', 'Se provresultat och tidigare lektioner.']
                        ]
                      : locale === 'de'
                        ? [
                            ['Kurse und Termine', 'Wählen Sie Kurs, Lehrkraft und Termin.'],
                            ['Ihr Lernraum', 'Ziele, Fortschritt und Zusammenfassungen im Blick.'],
                            ['Aufgaben und Feedback', 'Reichen Sie Aufgaben ein und erhalten Sie Feedback.'],
                            ['Notizen und Nachrichten', 'Verwalten Sie private und geteilte Notizen.'],
                            ['In der App üben', 'Üben Sie Wortschatz und Grammatik.'],
                            ['Ergebnisse und Verlauf', 'Sehen Sie Testergebnisse und frühere Stunden.']
                          ]
                        : [
                            ['Courses & scheduling', 'Choose your course, teacher and lesson time.'],
                            [
                              'Your Learning Space',
                              'Goals, progress, sessions and teacher summaries together.'
                            ],
                            ['Homework & feedback', 'Submit your work and receive personal teacher feedback.'],
                            [
                              'Notes & messages',
                              'Keep private notes or share selected notes in your classroom.'
                            ],
                            [
                              'Practice with the App',
                              'Build vocabulary, organize grammar and review; share only what you choose.'
                            ],
                            [
                              'Results & history',
                              'Review teacher-recorded test results and your learning history.'
                            ]
                          ]
                  ).map(([title, body]) => (
                    <article className="academy-card" key={title}>
                      <h3>{title}</h3>
                      <p>{body}</p>
                    </article>
                  ))}
                </div>
                <p className="academy-help">
                  {workspaceLabel(
                    locale,
                    'جلسه‌ها آنلاین و با لینک استاد برگزار می‌شوند.',
                    'Lessons take place online through your teacher’s meeting link.'
                  )}
                </p>
              </section>
              </>
            ) : (
              <section className="academy-hero" id="academy-home">
                <div>
                  <p className="academy-kicker">Lingo3 Academy</p>
                  <h1>
                    {
                      {
                        en: 'Find your level and practise a little every day.',
                        sv: 'Hitta din nivå och öva lite varje dag.',
                        de: 'Finde dein Niveau und übe jeden Tag ein bisschen.',
                        fa: 'سطحت را پیدا کن و هر روز کمی تمرین کن.'
                      }[locale]
                    }
                  </h1>
                  <p>
                    {
                      {
                        en: 'Take the level check, read learning articles and keep practising your own words in the App.',
                        sv: 'Gör nivåtestet, läs lärartiklar och fortsätt öva dina egna ord i appen.',
                        de: 'Mach den Einstufungstest, lies Lernartikel und übe deine eigenen Wörter in der App.',
                        fa: 'آزمون تعیین سطح بده، مطالب آموزشی بخوان و تمرین لغت‌های خودت را در اپ ادامه بده.'
                      }[locale]
                    }
                  </p>
                  <div className="academy-actions">
                    <button className="academy-primary" hidden={off('practice')} onClick={() => go('practice')}>
                      {practiceLabel}
                    </button>
                    <button hidden={off('path')} onClick={() => go('path')}>{t.path}</button>
                    <button hidden={off('posts')} onClick={() => go('posts')}>{postsLabel}</button>
                    <button onClick={() => navigateProduct('/', { directApp: true })}>{t.app}</button>
                  </div>
                </div>
              </section>
            )}
          </>
        )}
        {page === 'path' && (
          <>
            <section className="academy-section academy-path" id="learning-path">
              <div className="academy-section-head">
                <p>{t.path}</p>
                <h1>{t.path}</h1>
                <span>{ACADEMY_MARKETPLACE_VISIBLE ? t.pathB : ACADEMY_PAGES[locale].path.description}</span>
              </div>
              <div className="academy-path-controls">
                <AcademyField locale={locale}>
                  <label>
                    {t.language}
                    <select value={subject} onChange={e => setSubject(e.target.value)}>
                      {(languageOptions.length
                        ? languageOptions.map(x => x.code)
                        : ['sv', 'en', 'de', 'fa']
                      ).map(x => (
                        <option key={x} value={x}>
                          {languageLabel(x)}
                        </option>
                      ))}
                    </select>
                  </label>
                </AcademyField>
                <AcademyField locale={locale}>
                  <label>
                    {t.current}
                    <select value={level} onChange={e => setLevel(e.target.value)}>
                      {['A1', 'A2', 'B1', 'B2', 'C1', 'C2'].map(x => (
                        <option key={x}>{x}</option>
                      ))}
                    </select>
                  </label>
                </AcademyField>
              </div>
              <AcademyPlacement
                locale={locale}
                onResult={(lang, found) => {
                  setSubject(lang)
                  setLevel(found)
                }}
                onCourses={ACADEMY_MARKETPLACE_VISIBLE ? () => go('courses') : undefined}
                onTeachers={
                  ACADEMY_MARKETPLACE_VISIBLE
                    ? lang => {
                        setTeacherLang(lang)
                        go('teachers')
                      }
                    : undefined
                }
              />
              {ACADEMY_MARKETPLACE_VISIBLE && recommendation && (
                <article className="academy-recommend">
                  <div>
                    <span className="academy-badge">{t.recommended}</span>
                    <h3>{text(recommendation.title_i18n)}</h3>
                    <p>{text(recommendation.description_i18n)}</p>
                  </div>
                  <button className="academy-primary" onClick={() => addInterest(recommendation)}>
                    {studentCourseIds.has(recommendation.id) ? t.added : t.interest}
                  </button>
                </article>
              )}
            </section>
          </>
        )}
        {page === 'practice' && (
          <AcademyPractice
            key={String(userId)}
            locale={locale}
            userId={userId}
            onLogin={() => openDialog({ type: 'login' })}
          />
        )}
        {(page === 'posts' || page === 'postDetail') && (
          <AcademyPosts
            key={window.location.pathname + locale}
            locale={locale}
            id={page === 'postDetail' ? window.location.pathname.split('/').filter(Boolean).pop() : undefined}
          />
        )}
        {(page === 'courseDetail' || page === 'teacherDetail') && (
          <AcademyPublicDetail
            key={window.location.pathname}
            locale={locale}
            kind={page}
            id={window.location.pathname.split('/').filter(Boolean).pop() ?? ''}
            courses={activeCourses}
            teachers={activeTeachers.filter(x => x.status === 'active')}
            links={teacherCourses}
            loading={loading}
            userId={userId}
            onBook={(teacherId, courseId) => openDialog({ type: 'booking', teacherId, courseId })}
          />
        )}
        {page === 'courses' && (
          <>
            <section className="academy-section" id="courses">
              <div className="academy-section-head">
                <p>{t.learn}</p>
                <h2>{t.available}</h2>
              </div>
              <AcademyField locale={locale}>
                <label className="academy-search">
                  {workspaceLabel(locale, 'جستجوی دوره', 'Search courses')}
                  <input
                    type="search"
                    value={catalogSearch}
                    onChange={e => setCatalogSearch(e.target.value)}
                  />
                </label>
              </AcademyField>
              {loading ? (
                <p>{t.loading}</p>
              ) : (
                <div className="academy-grid academy-scroll-list">
                  {activeCourses
                    .filter(course =>
                      [
                        text(course.title_i18n),
                        text(course.description_i18n),
                        course.level_code,
                        languageLabel(course.subject_code)
                      ]
                        .join(' ')
                        .toLocaleLowerCase()
                        .includes(catalogSearch.toLocaleLowerCase())
                    )
                    .map(course => (
                      <AcademyCourseCard
                        key={course.id}
                        locale={locale}
                        course={courseCardData(course)}
                        onOpen={() => navigateProduct('/academy/courses/' + course.id)}
                        actions={
                          <>
                            <button type="button" className="ac-btn" onClick={() => addInterest(course)}>
                              {studentCourseIds.has(course.id) ? t.added : t.interest}
                            </button>
                            <AcademyShare
                              locale={locale}
                              title={text(course.title_i18n)}
                              description={text(course.description_i18n)}
                              path={'/academy/courses/' + course.id}
                            />
                            {course.telegram_url && (
                              <a
                                className="small-link"
                                href={course.telegram_url}
                                target="_blank"
                                rel="noreferrer"
                              >
                                {t.telegram}
                              </a>
                            )}
                            {isAdmin && (
                              <button type="button" className="small-link" onClick={() => editCourse(course)}>
                                {t.edit}
                              </button>
                            )}
                          </>
                        }
                      />
                    ))}
                </div>
              )}
            </section>
          </>
        )}
        {page === 'teachers' && (
          <>
            <section className="academy-section" id="teachers">
              <div className="academy-section-head">
                <p>{t.teachers}</p>
                <h2>{t.directory}</h2>
              </div>
              <AcademyField locale={locale}>
                <label className="academy-search">
                  {workspaceLabel(locale, 'جستجوی استاد', 'Search teachers')}
                  <input
                    type="search"
                    value={teacherSearch}
                    onChange={e => setTeacherSearch(e.target.value)}
                  />
                </label>
              </AcademyField>
              <div className="ac-filter-chips" role="group" aria-label={t.language}>
                <button
                  type="button"
                  className={'ac-chip-btn' + (teacherLang ? '' : ' on')}
                  onClick={() => setTeacherLang('')}
                >
                  {{ en: 'All', sv: 'Alla', fa: 'همه', de: 'Alle' }[locale]}
                </button>
                {[...new Set(activeTeachers.flatMap(x => x.teaching_languages))].map(code => (
                  <button
                    key={code}
                    type="button"
                    className={'ac-chip-btn' + (teacherLang === code ? ' on' : '')}
                    onClick={() => setTeacherLang(code)}
                  >
                    {languageLabel(code)}
                  </button>
                ))}
              </div>
              <div className="ac-filter-chips" role="group" aria-label={t.current}>
                <button
                  type="button"
                  className={'ac-chip-btn' + (teacherLevel ? '' : ' on')}
                  onClick={() => setTeacherLevel('')}
                >
                  {t.current}: {{ en: 'any', sv: 'alla', fa: 'همه', de: 'alle' }[locale]}
                </button>
                {['A1', 'A2', 'B1', 'B2', 'C1', 'C2']
                  .filter(code => activeTeachers.some(x => x.levels.includes(code)))
                  .map(code => (
                    <button
                      key={code}
                      type="button"
                      className={'ac-chip-btn' + (teacherLevel === code ? ' on' : '')}
                      onClick={() => setTeacherLevel(code)}
                    >
                      {code}
                    </button>
                  ))}
              </div>
              {loading && <AcademySkeletonCards />}
              {activeTeachers.filter(x => x.status === 'active' || isAdmin).length === 0 ? (
                <div className="academy-empty">
                  {t.noneTeachers}
                  {isAdmin && (
                    <p>
                      {workspaceLabel(
                        locale,
                        'مدیر: مدرس را در استودیوی مدیریت اضافه و فعال کنید.',
                        'Admin: add and publish teachers in Admin Studio.'
                      )}
                    </p>
                  )}
                </div>
              ) : (
                <div className="ac-teacher-grid">
                  {activeTeachers
                    .filter(
                      x =>
                        (x.status === 'active' || isAdmin) &&
                        (!teacherLang || x.teaching_languages.includes(teacherLang)) &&
                        (!teacherLevel || x.levels.includes(teacherLevel)) &&
                        [localizedName(x, locale), text(x.intro_i18n), ...x.teaching_languages, ...x.levels]
                          .join(' ')
                          .toLocaleLowerCase()
                          .includes(teacherSearch.toLocaleLowerCase())
                    )
                    .map(x => {
                      const own = teacherCourses
                        .filter(tc => tc.teacher_id === x.id)
                        .map(tc => courses.find(course => course.id === tc.course_id))
                        .filter((c): c is Course => Boolean(c))
                      const prices = own
                        .map(c => c.price_sek)
                        .filter((p): p is number => typeof p === 'number')
                      return (
                        <AcademyTeacherCard
                          key={x.id}
                          locale={locale}
                          teacher={{
                            id: x.id,
                            name: localizedName(x, locale),
                            photoUrl: x.photo_url,
                            intro: text(x.intro_i18n),
                            languages: x.teaching_languages.map(languageLabel),
                            levels: x.levels,
                            fromPrice: prices.length ? Math.min(...prices) : null,
                            courseCount: own.length
                          }}
                          onOpen={() => navigateProduct('/academy/teachers/' + x.id)}
                          onTrial={
                            x.status === 'active'
                              ? () => openDialog({ type: 'booking', teacherId: x.id })
                              : null
                          }
                          extra={
                            isAdmin ? (
                              <button className="small-link" onClick={() => editTeacher(x)}>
                                {t.edit}
                              </button>
                            ) : null
                          }
                        />
                      )
                    })}
                </div>
              )}
            </section>
          </>
        )}
        {page === 'about' && (
          <>
            <section className="academy-section" id="how">
              <div className="academy-section-head">
                <p>{t.about}</p>
                <h1>{t.howTitle}</h1>
                <p>{ACADEMY_MARKETPLACE_VISIBLE ? t.heroB : ACADEMY_PAGES[locale].about.description}</p>
                <AcademyShare
                  locale={locale}
                  title="Lingo3 Academy"
                  description={ACADEMY_MARKETPLACE_VISIBLE ? t.heroB : ACADEMY_PAGES[locale].about.description}
                  path="/academy/about"
                />
                <div className="academy-card-actions">
                  {ACADEMY_MARKETPLACE_VISIBLE && (
                    <>
                      <button onClick={() => go('courses')}>{t.courses}</button>
                      <button onClick={() => go('teachers')}>{t.teachers}</button>
                    </>
                  )}
                  <button hidden={off('posts')} onClick={() => go('posts')}>
                    {locale === 'fa'
                      ? 'مطالب آموزشی'
                      : locale === 'sv'
                        ? 'Lärartiklar'
                        : locale === 'de'
                          ? 'Lernartikel'
                          : 'Learning articles'}
                  </button>
                </div>
              </div>
              <div className="academy-steps" hidden={!ACADEMY_MARKETPLACE_VISIBLE}>
                {[
                  [t.choose, t.chooseB],
                  [t.book, t.bookB],
                  [t.learnV, t.learnB],
                  [t.track, t.trackB]
                ].map(([a, b], i) => (
                  <article key={a}>
                    <span>{i + 1}</span>
                    <h3>{a}</h3>
                    <p>{b}</p>
                  </article>
                ))}
              </div>
            </section>
          </>
        )}
        {page === 'pricing' && (
          <>
            <section className="academy-section split" id="pricing">
              <div>
                <p className="academy-kicker">{t.about}</p>
                <h2>{t.pricingTitle}</h2>
                <p>{t.pricingB}</p>
              </div>
              <div className="academy-mini-list">
                {activeCourses.slice(0, 8).map(x => (
                  <div key={x.id}>
                    <button
                      type="button"
                      className="academy-text-link"
                      onClick={() => navigateProduct('/academy/courses/' + x.id)}
                    >
                      {text(x.title_i18n)}
                    </button>
                    {x.price_sek == null ? (
                      <button type="button" className="academy-text-link" hidden={off('contact')} onClick={() => go('contact')}>
                        {t.contact}
                      </button>
                    ) : (
                      <b>{String(x.price_sek) + ' SEK'}</b>
                    )}
                  </div>
                ))}
              </div>
            </section>
          </>
        )}
        {page === 'personal' && (
          <>
            <section className="academy-section" id="personal-space">
              <div className="academy-section-head">
                <p>{t.mine}</p>
                <h2>{t.personalTitle}</h2>
              </div>
              {userId && personalMode === 'profile' && (
                <section className="academy-card">
                  <h3>{{ fa: 'پروفایل', en: 'Profile', sv: 'Profil', de: 'Profil' }[locale]}</h3>
                  <p>{displayName || email}</p>
                  <p>{email}</p>
                  {ACADEMY_MARKETPLACE_VISIBLE && (
                    <button type="button" onClick={() => setPersonalMode('full')}>
                      {t.personal}
                    </button>
                  )}
                  <button type="button" onClick={() => void supabase().auth.signOut()}>
                    {t.logout}
                  </button>
                </section>
              )}
              {userId && !ACADEMY_MARKETPLACE_VISIBLE && (
                <AcademyPracticeReport key={userId} locale={locale} userId={userId} onOpen={() => go('practice')} />
              )}
              {ACADEMY_MARKETPLACE_VISIBLE && isAdmin && personalMode === 'full' && (
                <div className="academy-card-actions academy-space-switch" role="group" aria-label={t.mine}>
                  <button
                    type="button"
                    aria-pressed={spaceView === 'student'}
                    onClick={() => {
                      setFocusSpace('')
                      setSpaceView('student')
                    }}
                  >
                    {workspaceLabel(locale, 'فضای دانشجو', 'Student Space')}
                  </button>
                  <button
                    type="button"
                    aria-pressed={spaceView === 'teacher'}
                    onClick={() => setSpaceView('teacher')}
                  >
                    {workspaceLabel(locale, 'فضای استاد', 'Teacher Space')}
                  </button>
                </div>
              )}
              {!userId ? (
                <div className="academy-empty">
                  <p>{t.signin}</p>
                  <button className="academy-primary" onClick={() => openDialog({ type: 'login' })}>
                    {t.login}
                  </button>
                </div>
              ) : personalMode === 'profile' || !ACADEMY_MARKETPLACE_VISIBLE ? null : (
                <AcademyPortal
                  key={userId + focusSpace + spaceView + String(isAdmin) + personalMode}
                  presentation={personalMode === 'courses' ? 'courses' : 'full'}
                  onBrowse={() => go('courses')}
                  onOpenSpace={id => {
                    setFocusSpace(id)
                    setPersonalMode('full')
                    setSpaceView('student')
                    window.history.replaceState(
                      { ...window.history.state, academyPersonalMode: 'full' },
                      '',
                      window.location.href
                    )
                  }}
                  view={spaceView}
                  initialSpaceId={focusSpace}
                  locale={locale}
                  userId={userId}
                  courses={courses}
                  teachers={teachers}
                  selfTeacher={selfTeacher}
                  teacherCourseIds={
                    selfTeacher
                      ? teacherCourses.filter(tc => tc.teacher_id === selfTeacher.id).map(tc => tc.course_id)
                      : []
                  }
                  isAdmin={isAdmin}
                  onNotice={setNotice}
                />
              )}
            </section>
          </>
        )}
        {page === 'admin' && !isAdmin && (
          <section className="academy-section">
            <div className="academy-empty">
              <p>{userId ? t.personalTitle : t.signin}</p>
              <button
                className="academy-primary"
                onClick={() => (userId ? go('personal') : openDialog({ type: 'login' }))}
              >
                {userId ? t.personal : t.login}
              </button>
            </div>
          </section>
        )}
        {page === 'admin' && isAdmin && (
          <section className="academy-section academy-admin" id="admin-studio">
            <div className="academy-section-head">
              <p>{t.settings}</p>
              <h2>{t.adminTitle}</h2>
              <span>{t.adminB}</span>
            </div>
            <nav className="academy-portal-nav" aria-label={t.adminTitle}>
              {ADMIN_PANELS.filter(id => id !== 'home').map(id => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={adminPanel === id}
                  onClick={() => {
                    openAdminPanel(id)
                    if (id === 'courses') revealEditor(courseEditorRef)
                    if (id === 'teachers') revealEditor(teacherEditorRef)
                    if (id === 'enrollments') revealEditor(enrollmentsRef)
                  }}
                >
                  {id === 'courses'
                    ? t.courseEditor
                    : id === 'teachers'
                      ? t.teacherEditor
                      : (
                          {
                            users: { fa: 'کاربران و دسترسی‌ها', en: 'Users & access', sv: 'Användare och behörighet', de: 'Benutzer und Rechte' },
                            sections: { fa: 'بخش‌های آکادمی', en: 'Academy sections', sv: 'Academy-delar', de: 'Academy-Bereiche' },
                            articles: { fa: 'مطالب و بخش‌ها', en: 'Articles & sections', sv: 'Artiklar och avsnitt', de: 'Artikel und Bereiche' },
                            bank: { fa: 'بانک واژه‌ها', en: 'Word bank', sv: 'Ordbank', de: 'Wortbank' },
                            ai: { fa: 'هوش مصنوعی ویژه', en: 'Premium AI', sv: 'Premium-AI', de: 'Premium-KI' },
                            enrollments: { fa: 'ثبت‌نام‌ها', en: 'Enrollments', sv: 'Registreringar', de: 'Anmeldungen' },
                            seo: { fa: 'سئو و گوگل', en: 'SEO & Google', sv: 'SEO & Google', de: 'SEO & Google' }
                          } as Record<string, Record<Locale, string>>
                        )[id][locale]}
                </button>
              ))}
            </nav>
            {adminPanel !== 'home' && (
              <button
                type="button"
                className="academy-panel-back"
                onClick={() => {
                  if (window.history.state?.academyAdminPanel) window.history.back()
                  else setAdminPanel('home')
                }}
              >
                {{ fa: 'بازگشت', en: 'Back', sv: 'Tillbaka', de: 'Zurück' }[locale]}
              </button>
            )}
            {adminPanel === 'home' &&
              (ACADEMY_MARKETPLACE_VISIBLE ? (
                <AcademyAdminOverview
                  locale={locale}
                  onOpen={id => {
                    openAdminPanel(id)
                    if (id === 'courses') revealEditor(courseEditorRef)
                    if (id === 'teachers') revealEditor(teacherEditorRef)
                    if (id === 'enrollments') revealEditor(enrollmentsRef)
                  }}
                />
              ) : (
                <AdminStudioOverview locale={locale} onOpen={openAdminPanel} />
              ))}
            {adminPanel === 'sections' && <AdminSiteControls locale={locale} />}
            {adminPanel === 'ai' && <AdminAiSettings locale={locale} onUsers={() => openAdminPanel('users')} />}
            {adminPanel === 'bank' && <AdminWordBank locale={locale} />}
            {adminPanel === 'articles' && (
              <>
                <AdminSectionsEditor locale={locale} onChanged={() => setSectionsRevision(n => n + 1)} />
                <AcademyPostStudio
                  locale={locale}
                  userId={userId!}
                  isAdmin
                  open
                  sectionsRevision={sectionsRevision}
                />
              </>
            )}
            {adminPanel === 'seo' && (
              <AcademySeoManager locale={locale} userId={userId!} courses={courses} teachers={teachers} />
            )}
            {adminPanel === 'home' && <AcademyVisits locale={locale} />}
            {adminPanel === 'home' && <AcademyFunnel locale={locale} />}
            <div hidden={adminPanel !== 'users'}>
              <details className="academy-card" open>
                <summary>{workspaceLabel(locale, 'کاربران و دسترسی‌ها', 'Users and access')}</summary>
                {ACADEMY_MARKETPLACE_VISIBLE && (
                  <AcademyAdminLifecycle
                    locale={locale}
                    courses={courses}
                    teachers={teachers.filter(t => t.status === 'active')}
                    enrollments={adminEnrollments}
                    onChanged={() => void refresh()}
                  />
                )}
                <AcademyUsers
                  locale={locale}
                  onCourses={!ACADEMY_MARKETPLACE_VISIBLE ? undefined : id => {
                    setAdminFilter(id)
                    openAdminPanel('enrollments')
                    revealEditor(enrollmentsRef)
                  }}
                  onTeacher={!ACADEMY_MARKETPLACE_VISIBLE ? undefined : u => {
                    openAdminPanel('teachers')
                    revealEditor(teacherEditorRef)
                    const teacher = teachers.find(t => t.id === u.teacher_id)
                    if (teacher) editTeacher(teacher)
                    else {
                      setTeacherEditorOpen(true)
                      setTeacherTab('name')
                      setTeacherForm({
                        ...blankTeacher,
                        user_id: u.user_id,
                        display_name: u.display_name || u.email,
                        email: u.email
                      })
                      setTeacherAssigned([])
                    }
                  }}
                  onAccessChanged={() => void refresh()}
                />
              </details>
            </div>
            {ACADEMY_MARKETPLACE_VISIBLE && (<>
            <div hidden={adminPanel !== 'enrollments'}>
              <AcademyAssignStudent
                locale={locale}
                courses={courses
                  .filter(c => c.status === 'active')
                  .map(c => ({ id: c.id, label: text(c.title_i18n) + ' · ' + c.level_code }))}
                teachers={teachers
                  .filter(x => x.status === 'active')
                  .map(x => ({
                    id: x.id,
                    label: localizedName(x, locale),
                    courseIds: teacherCourses.filter(tc => tc.teacher_id === x.id).map(tc => tc.course_id)
                  }))}
                onDone={() => void refresh()}
              />
              <details ref={enrollmentsRef} className="academy-pending">
                <summary>{workspaceLabel(locale, 'دانشجوها و ثبت‌نام‌ها', 'Students & enrollments')}</summary>
                <AcademyField locale={locale}>
                  <label>
                    <input
                      type="checkbox"
                      checked={showRemoved}
                      onChange={e => setShowRemoved(e.target.checked)}
                    />
                    {workspaceLabel(locale, 'نمایش حذف‌شده‌ها', 'Show removed enrollments')}
                  </label>
                </AcademyField>
                <AcademyField locale={locale}>
                  <label>
                    {workspaceLabel(locale, 'جستجوی ثبت‌نام‌ها', 'Search student, email, course or status')}
                    <input
                      placeholder={workspaceLabel(
                        locale,
                        'جستجو: دانشجو، ایمیل، دوره یا وضعیت',
                        'Search student, email, course or status'
                      )}
                      value={adminFilter}
                      onChange={e => setAdminFilter(e.target.value)}
                    />
                  </label>
                </AcademyField>
                <label>
                  {
                    { fa: 'فیلتر وضعیت', en: 'Filter status', sv: 'Filtrera status', de: 'Status filtern' }[
                      locale
                    ]
                  }
                  <select
                    value={enrollmentStatusFilter}
                    onChange={e => {
                      setEnrollmentStatusFilter(e.target.value)
                      if (e.target.value === 'removed') setShowRemoved(true)
                    }}
                  >
                    <option value="all">{{ fa: 'همه', en: 'All', sv: 'Alla', de: 'Alle' }[locale]}</option>
                    {['active', 'interested', 'paused', 'completed', 'cancelled', 'removed'].map(status => (
                      <option key={status} value={status}>
                        {academyStatus(status, locale)}
                      </option>
                    ))}
                  </select>
                </label>
                {adminEnrollments.length === 0 ? (
                  <p>—</p>
                ) : (
                  adminEnrollments
                    .filter(
                      e =>
                        (showRemoved || !e.removed_at) &&
                        (enrollmentStatusFilter === 'all' ||
                          (enrollmentStatusFilter === 'removed'
                            ? !!e.removed_at
                            : !e.removed_at && e.status === enrollmentStatusFilter)) &&
                        [
                          e.student_id,
                          e.student_name,
                          e.student_email,
                          e.status,
                          text(courses.find(c => c.id === e.course_id)?.title_i18n)
                        ]
                          .join(' ')
                          .toLowerCase()
                          .includes(adminFilter.toLowerCase())
                    )
                    .map(e => {
                      const c = courses.find(x => x.id === e.course_id)
                      const eligible = teachers.filter(
                        x =>
                          x.status === 'active' &&
                          teacherCourses.some(tc => tc.teacher_id === x.id && tc.course_id === e.course_id)
                      )
                      return (
                        <div className="pending-row" key={e.id}>
                          <span>
                            <strong>{e.student_name || e.student_id}</strong>
                            <small>
                              {e.student_email} · {academyStatus(e.status, locale)}
                            </small>
                            <br />
                            {c ? text(c.title_i18n) : e.course_id}
                          </span>
                          <AcademyField locale={locale}>
                            <label>
                              {t.selectTeacher}
                              <select
                                value={enrollmentTeacher[e.id] || e.teacher_id || ''}
                                onChange={ev =>
                                  setEnrollmentTeacher({ ...enrollmentTeacher, [e.id]: ev.target.value })
                                }
                              >
                                <option value="">{t.selectTeacher}</option>
                                {eligible.map(x => (
                                  <option key={x.id} value={x.id}>
                                    {x.display_name}
                                  </option>
                                ))}
                              </select>
                            </label>
                          </AcademyField>
                          <div className="academy-card-actions">
                            <button className="academy-primary small" onClick={() => activateEnrollment(e)}>
                              {e.status === 'active'
                                ? workspaceLabel(locale, 'تغییر استاد', 'Assign teacher')
                                : t.activate}
                            </button>
                            {e.space_id && (
                              <button
                                onClick={() => {
                                  setFocusSpace(e.space_id!)
                                  setSpaceView('teacher')
                                  go('personal')
                                }}
                              >
                                {workspaceLabel(locale, 'باز کردن کلاس', 'Open classroom')}
                              </button>
                            )}
                            {['paused', 'completed', 'cancelled', 'removed'].map(status => (
                              <button
                                key={status}
                                disabled={e.status === status}
                                onClick={async () => {
                                  const { error } = await supabase().rpc('academy_admin_set_enrollment', {
                                    p_id: e.id,
                                    p_teacher_id: enrollmentTeacher[e.id] || e.teacher_id,
                                    p_status: status
                                  })
                                  setNotice(error ? error.message : t.saved)
                                  if (!error) void refresh()
                                }}
                              >
                                {status === 'removed'
                                  ? workspaceLabel(locale, 'حذف از دوره‌های کاربر', 'Remove enrollment')
                                  : status === 'paused'
                                    ? workspaceLabel(locale, 'توقف', 'Pause')
                                    : status === 'completed'
                                      ? workspaceLabel(locale, 'پایان دوره', 'Complete')
                                      : workspaceLabel(locale, 'لغو ثبت‌نام', 'Cancel enrollment')}
                              </button>
                            ))}
                          </div>
                        </div>
                      )
                    })
                )}
              </details>
            </div>
            <div className="academy-admin-grid">
              <div hidden={adminPanel !== 'courses'}>
                <details ref={courseEditorRef} className="academy-editor">
                  <summary>{t.courseEditor}</summary>
                  <form onSubmit={saveCourse}>
                    <AcademyFormHelp locale={locale} />
                    <div className="editor-head">
                      <h3>{t.courseEditor}</h3>
                      <button type="button" onClick={() => editCourse()}>
                        {t.newCourse}
                      </button>
                    </div>
                    <div className="editor-two">
                      <div className="academy-field-help">
                        <label>
                          {t.subject}
                          <input
                            placeholder="e.g. sv"
                            value={courseForm.subject_code}
                            onChange={e => setCourseForm({ ...courseForm, subject_code: e.target.value })}
                          />
                        </label>
                        <AcademyHelp
                          locale={locale}
                          text={{
                            fa: 'کد زبان دوره را وارد کنید، برای مثال sv برای سوئدی.',
                            en: 'Enter the language code, for example sv for Swedish.',
                            sv: 'Ange språkkod, till exempel sv för svenska.',
                            de: 'Geben Sie den Sprachcode ein, z. B. sv für Schwedisch.'
                          }}
                        />
                      </div>
                      <div className="academy-field-help">
                        <label>
                          {t.level}
                          <input
                            placeholder="e.g. A1"
                            value={courseForm.level_code}
                            onChange={e => setCourseForm({ ...courseForm, level_code: e.target.value })}
                          />
                        </label>
                        <AcademyHelp
                          locale={locale}
                          text={{
                            fa: 'سطح دوره مانند A1 یا B1 را وارد کنید.',
                            en: 'Enter a course level such as A1 or B1.',
                            sv: 'Ange kursnivå, till exempel A1 eller B1.',
                            de: 'Geben Sie die Kursstufe ein, zum Beispiel A1 oder B1.'
                          }}
                        />
                      </div>
                    </div>
                    {(['en', 'sv', 'de', 'fa'] as Locale[]).map(lang => (
                      <fieldset key={lang}>
                        <legend>{lang.toUpperCase()}</legend>
                        <AcademyField locale={locale}>
                          <label>
                            {t.title}
                            <input
                              placeholder={
                                lang === 'fa' ? 'مثال: سوئدی A1 — شروع' : 'e.g. Swedish A1 — Starter Course'
                              }
                              value={courseForm[('title_' + lang) as keyof typeof courseForm] as string}
                              onChange={e =>
                                setCourseForm({ ...courseForm, ['title_' + lang]: e.target.value })
                              }
                            />
                          </label>
                        </AcademyField>
                        <AcademyField locale={locale}>
                          <label>
                            {t.description}
                            <textarea
                              placeholder={
                                lang === 'fa'
                                  ? 'مثال: دوره عملی برای شروع زبان سوئدی'
                                  : 'e.g. Practical beginner course with live teacher support'
                              }
                              value={courseForm[('description_' + lang) as keyof typeof courseForm] as string}
                              onChange={e =>
                                setCourseForm({ ...courseForm, ['description_' + lang]: e.target.value })
                              }
                            />
                          </label>
                        </AcademyField>
                        <AcademyField locale={locale}>
                          <label>
                            {t.topicLines}
                            <textarea
                              placeholder={
                                lang === 'fa'
                                  ? 'هر موضوع در یک خط، مثال: معرفی خود\nزمان حال\nزندگی روزمره'
                                  : 'One topic per line, e.g. Greetings\nPresent tense\nDaily routines'
                              }
                              value={courseForm[('topics_' + lang) as keyof typeof courseForm] as string}
                              onChange={e =>
                                setCourseForm({ ...courseForm, ['topics_' + lang]: e.target.value })
                              }
                            />
                          </label>
                        </AcademyField>
                      </fieldset>
                    ))}
                    <div className="editor-two">
                      <div className="academy-field-help">
                        <label>
                          {t.duration}
                          <input
                            placeholder="60"
                            type="number"
                            value={courseForm.duration_minutes}
                            onChange={e => setCourseForm({ ...courseForm, duration_minutes: e.target.value })}
                          />
                        </label>
                        <AcademyHelp
                          locale={locale}
                          text={{
                            fa: 'مدت هر جلسه را به دقیقه وارد کنید.',
                            en: 'Enter the length of each session in minutes.',
                            sv: 'Ange varje lektions längd i minuter.',
                            de: 'Geben Sie die Dauer jeder Stunde in Minuten ein.'
                          }}
                        />
                      </div>
                      <div className="academy-field-help">
                        <label>
                          {t.price}
                          <input
                            placeholder="350"
                            type="number"
                            value={courseForm.price_sek}
                            onChange={e => setCourseForm({ ...courseForm, price_sek: e.target.value })}
                          />
                        </label>
                        <AcademyHelp
                          locale={locale}
                          text={{
                            fa: 'قیمت را به کرون وارد کنید؛ خالی یعنی قیمت با تماس مشخص می\u200cشود.',
                            en: 'Enter the price in SEK; leave empty for an enquiry.',
                            sv: 'Ange pris i SEK; tomt innebär pris på förfrågan.',
                            de: 'Geben Sie den Preis in SEK ein; leer bedeutet Preis auf Anfrage.'
                          }}
                        />
                      </div>
                    </div>
                    <AcademyField locale={locale}>
                      <label>
                        {t.courseTelegram}
                        <input
                          placeholder="https://t.me/your-course"
                          value={courseForm.telegram_url}
                          onChange={e => setCourseForm({ ...courseForm, telegram_url: e.target.value })}
                        />
                      </label>
                    </AcademyField>
                    <div className="editor-checks">
                      <span>{t.modes}</span>
                      <AcademyField locale={locale}>
                        <label>
                          <input
                            type="checkbox"
                            checked={courseForm.individual}
                            onChange={e => setCourseForm({ ...courseForm, individual: e.target.checked })}
                          />
                          {t.individual}
                        </label>
                      </AcademyField>
                      <AcademyField locale={locale}>
                        <label>
                          <input
                            type="checkbox"
                            checked={courseForm.group}
                            onChange={e => setCourseForm({ ...courseForm, group: e.target.checked })}
                          />
                          {t.group}
                        </label>
                      </AcademyField>
                      <AcademyField locale={locale}>
                        <label>
                          <input
                            type="checkbox"
                            checked={courseForm.offline}
                            onChange={e => setCourseForm({ ...courseForm, offline: e.target.checked })}
                          />
                          {t.offline}
                        </label>
                      </AcademyField>
                    </div>
                    <AcademyField locale={locale}>
                      <label>
                        {t.status}
                        <select
                          value={courseForm.status}
                          onChange={e => setCourseForm({ ...courseForm, status: e.target.value })}
                        >
                          <option value="draft">{academyStatus('draft', locale)}</option>
                          <option value="active">{academyStatus('active', locale)}</option>
                          <option value="archived">{academyStatus('archived', locale)}</option>
                        </select>
                      </label>
                    </AcademyField>
                    <button className="academy-primary" type="submit">
                      {t.saveCourse}
                    </button>
                  </form>
                  <AcademyField locale={locale}>
                    <label className="academy-search">
                      {
                        { fa: 'جستجوی دوره', en: 'Search courses', sv: 'Sök kurser', de: 'Kurse suchen' }[
                          locale
                        ]
                      }
                      <input
                        type="search"
                        value={adminCourseSearch}
                        onChange={e => setAdminCourseSearch(e.target.value)}
                      />
                    </label>
                  </AcademyField>
                  <div className="academy-card-actions academy-admin-results">
                    {courses
                      .filter(c =>
                        [text(c.title_i18n), c.level_code]
                          .join(' ')
                          .toLocaleLowerCase()
                          .includes(adminCourseSearch.toLocaleLowerCase())
                      )
                      .map(c => (
                        <button key={c.id} onClick={() => editCourse(c)}>
                          {text(c.title_i18n)} · {academyStatus(c.status, locale)}
                        </button>
                      ))}
                  </div>
                </details>
              </div>
              <div hidden={adminPanel !== 'teachers'}>
                <details ref={teacherEditorRef} className="academy-editor">
                  <summary>{t.teacherEditor}</summary>
                  <div className="academy-teacher-picker">
                    <AcademyField locale={locale}>
                      <label>
                        {
                          {
                            fa: 'جستجوی استاد',
                            en: 'Search teachers',
                            sv: 'Sök lärare',
                            de: 'Lehrkräfte suchen'
                          }[locale]
                        }
                        <input
                          type="search"
                          value={adminTeacherSearch}
                          onChange={e => setAdminTeacherSearch(e.target.value)}
                        />
                      </label>
                    </AcademyField>
                    <label>
                      {t.teachers}
                      <select
                        value={teacherForm.id}
                        onChange={e => {
                          const teacher = teachers.find(x => x.id === e.target.value)
                          if (teacher) editTeacher(teacher)
                          else setTeacherEditorOpen(false)
                        }}
                      >
                        <option value="">—</option>
                        {teachers
                          .filter(
                            x =>
                              x.id === teacherForm.id ||
                              localizedName(x, locale)
                                .toLocaleLowerCase()
                                .includes(adminTeacherSearch.toLocaleLowerCase())
                          )
                          .map(x => (
                            <option key={x.id} value={x.id}>
                              {localizedName(x, locale)}
                            </option>
                          ))}
                      </select>
                    </label>
                    <button type="button" className="academy-primary" onClick={() => editTeacher()}>
                      {t.newTeacher}
                    </button>
                  </div>
                  {teacherEditorOpen && (
                    <form onSubmit={saveTeacher} onInvalidCapture={() => setTeacherTab('name')}>
                      <AcademyFormHelp locale={locale} />
                      <div className="academy-teacher-edit-layout">
                        <nav className="academy-teacher-edit-menu">
                          {(
                            [
                              [
                                'name',
                                {
                                  fa: 'نام و تصویر',
                                  en: 'Name & photo',
                                  sv: 'Namn och bild',
                                  de: 'Name und Bild'
                                }
                              ],
                              [
                                'intro',
                                { fa: 'معرفی', en: 'Introduction', sv: 'Presentation', de: 'Vorstellung' }
                              ],
                              [
                                'courses',
                                {
                                  fa: 'زبان‌ها و دوره‌ها',
                                  en: 'Languages & courses',
                                  sv: 'Språk och kurser',
                                  de: 'Sprachen und Kurse'
                                }
                              ],
                              [
                                'contact',
                                {
                                  fa: 'اطلاعات تماس',
                                  en: 'Contact details',
                                  sv: 'Kontaktuppgifter',
                                  de: 'Kontakt'
                                }
                              ],
                              [
                                'account',
                                {
                                  fa: 'حساب لینگو۳',
                                  en: 'Linked Lingo3 account',
                                  sv: 'Kopplat Lingo3-konto',
                                  de: 'Lingo3-Konto'
                                }
                              ]
                            ] as const
                          ).map(([key, label]) => (
                            <button
                              type="button"
                              key={key}
                              aria-pressed={teacherTab === key}
                              onClick={() => setTeacherTab(key)}
                            >
                              {label[locale]}
                            </button>
                          ))}
                        </nav>
                        <div className="academy-teacher-edit-fields">
                          <div hidden={teacherTab !== 'name'}>
                            <div className="academy-field-help">
                              <label>
                                {t.teacherName}
                                <input
                                  placeholder={workspaceLabel(
                                    locale,
                                    'مثال: Anna Andersson',
                                    'e.g. Anna Andersson'
                                  )}
                                  required
                                  value={teacherForm.display_name}
                                  onChange={e =>
                                    setTeacherForm({ ...teacherForm, display_name: e.target.value })
                                  }
                                />
                              </label>
                              <AcademyHelp
                                locale={locale}
                                text={{
                                  fa: 'نام نمایشی استاد را وارد کنید.',
                                  en: 'Enter the teacher’s display name.',
                                  sv: 'Ange lärarens visningsnamn.',
                                  de: 'Geben Sie den Anzeigenamen der Lehrkraft ein.'
                                }}
                              />
                            </div>
                            {(['en', 'fa', 'sv', 'de'] as Locale[]).map(code => (
                              <AcademyField locale={locale} key={code}>
                                <label key={code}>
                                  {workspaceLabel(locale, 'نام تأییدشده', 'Verified name')}{' '}
                                  {code.toUpperCase()}
                                  <input
                                    placeholder={
                                      code === 'fa' ? 'نام فارسی استاد' : 'Teacher’s verified Latin name'
                                    }
                                    value={
                                      teacherForm[('name_' + code) as keyof typeof teacherForm] as string
                                    }
                                    onChange={e =>
                                      setTeacherForm({ ...teacherForm, ['name_' + code]: e.target.value })
                                    }
                                  />
                                </label>
                              </AcademyField>
                            ))}
                            <AcademyField locale={locale}>
                              <label>
                                {t.picture}
                                <input
                                  placeholder="https://example.com/teacher-photo.jpg"
                                  value={teacherForm.photo_url}
                                  onChange={e =>
                                    setTeacherForm({ ...teacherForm, photo_url: e.target.value })
                                  }
                                />
                              </label>
                            </AcademyField>
                          </div>
                          <div hidden={teacherTab !== 'intro'}>
                            {(['en', 'sv', 'de', 'fa'] as Locale[]).map(lang => (
                              <AcademyField locale={locale} key={lang}>
                                <label key={lang}>
                                  {t.introduction} {lang.toUpperCase()}
                                  <textarea
                                    placeholder={
                                      lang === 'fa'
                                        ? 'مثال: مدرس سوئدی با تمرکز بر مکالمه و SFI'
                                        : 'e.g. Swedish teacher focused on conversation and SFI'
                                    }
                                    value={
                                      teacherForm[('intro_' + lang) as keyof typeof teacherForm] as string
                                    }
                                    onChange={e =>
                                      setTeacherForm({ ...teacherForm, ['intro_' + lang]: e.target.value })
                                    }
                                  />
                                </label>
                              </AcademyField>
                            ))}
                          </div>
                          <div hidden={teacherTab !== 'courses'}>
                            <AcademyField locale={locale}>
                              <label>
                                {t.teachLangs}
                                <input
                                  placeholder="e.g. sv, en"
                                  value={teacherForm.teaching_languages}
                                  onChange={e =>
                                    setTeacherForm({ ...teacherForm, teaching_languages: e.target.value })
                                  }
                                />
                              </label>
                            </AcademyField>
                            <AcademyField locale={locale}>
                              <label>
                                {t.spokenLangs}
                                <input
                                  placeholder="e.g. sv, en, de"
                                  value={teacherForm.spoken_languages}
                                  onChange={e =>
                                    setTeacherForm({ ...teacherForm, spoken_languages: e.target.value })
                                  }
                                />
                              </label>
                            </AcademyField>
                            <AcademyField locale={locale}>
                              <label>
                                {t.teacherLevels}
                                <input
                                  placeholder="e.g. A1, A2, B1"
                                  value={teacherForm.levels}
                                  onChange={e => setTeacherForm({ ...teacherForm, levels: e.target.value })}
                                />
                              </label>
                            </AcademyField>
                            <AcademyField locale={locale}>
                              <label>
                                {t.specialties}
                                <input
                                  placeholder="e.g. Conversation, SFI, pronunciation"
                                  value={teacherForm.specialties}
                                  onChange={e =>
                                    setTeacherForm({ ...teacherForm, specialties: e.target.value })
                                  }
                                />
                              </label>
                            </AcademyField>
                            <fieldset>
                              <legend>{t.teacherCourses}</legend>
                              <AcademyField locale={locale}>
                                <label>
                                  {
                                    {
                                      fa: 'جستجوی دوره',
                                      en: 'Search courses',
                                      sv: 'Sök kurser',
                                      de: 'Kurse suchen'
                                    }[locale]
                                  }
                                  <input
                                    type="search"
                                    value={teacherCourseSearch}
                                    onChange={e => setTeacherCourseSearch(e.target.value)}
                                  />
                                </label>
                              </AcademyField>
                              <div className="editor-course-checks">
                                {courses
                                  .filter(
                                    c =>
                                      c.status !== 'archived' &&
                                      [text(c.title_i18n), c.level_code]
                                        .join(' ')
                                        .toLocaleLowerCase()
                                        .includes(teacherCourseSearch.toLocaleLowerCase())
                                  )
                                  .map(c => (
                                    <AcademyField locale={locale} key={c.id}>
                                      <label key={c.id}>
                                        <input
                                          type="checkbox"
                                          checked={teacherAssigned.includes(c.id)}
                                          onChange={e =>
                                            setTeacherAssigned(
                                              e.target.checked
                                                ? [...teacherAssigned, c.id]
                                                : teacherAssigned.filter(id => id !== c.id)
                                            )
                                          }
                                        />
                                        {text(c.title_i18n)} · {c.level_code}
                                      </label>
                                    </AcademyField>
                                  ))}
                              </div>
                            </fieldset>
                          </div>
                          <div hidden={teacherTab !== 'contact'}>
                            <fieldset>
                              <legend>{t.publicContact}</legend>
                              <AcademyField locale={locale}>
                                <label>
                                  {t.email}
                                  <input
                                    placeholder="teacher@example.com"
                                    type="email"
                                    value={teacherForm.email}
                                    onChange={e => setTeacherForm({ ...teacherForm, email: e.target.value })}
                                  />
                                </label>
                              </AcademyField>
                              <AcademyField locale={locale}>
                                <label>
                                  {t.phone}
                                  <input
                                    placeholder="e.g. +46 70 123 45 67"
                                    value={teacherForm.phone}
                                    onChange={e => setTeacherForm({ ...teacherForm, phone: e.target.value })}
                                  />
                                </label>
                              </AcademyField>
                              <AcademyField locale={locale}>
                                <label>
                                  {t.teamsChat}
                                  <input
                                    placeholder="https://teams.microsoft.com/..."
                                    value={teacherForm.teams_chat_url}
                                    onChange={e =>
                                      setTeacherForm({ ...teacherForm, teams_chat_url: e.target.value })
                                    }
                                  />
                                </label>
                              </AcademyField>
                              <AcademyField locale={locale}>
                                <label>
                                  {t.teamsCall}
                                  <input
                                    placeholder="https://teams.microsoft.com/..."
                                    value={teacherForm.teams_call_url}
                                    onChange={e =>
                                      setTeacherForm({ ...teacherForm, teams_call_url: e.target.value })
                                    }
                                  />
                                </label>
                              </AcademyField>
                              <AcademyField locale={locale}>
                                <label>
                                  {t.telegram}
                                  <input
                                    placeholder="https://t.me/username"
                                    value={teacherForm.telegram_url}
                                    onChange={e =>
                                      setTeacherForm({ ...teacherForm, telegram_url: e.target.value })
                                    }
                                  />
                                </label>
                              </AcademyField>
                            </fieldset>
                          </div>
                          <div hidden={teacherTab !== 'account'}>
                            <fieldset>
                              <legend>{t.linkedUser}</legend>
                              <div className="academy-user-lookup">
                                <AcademyField locale={locale}>
                                  <label>
                                    {workspaceLabel(locale, 'جستجوی کاربر', 'Search')}
                                    <input
                                      placeholder="Search user by email or name"
                                      value={userLookup}
                                      onChange={e => setUserLookup(e.target.value)}
                                    />
                                  </label>
                                </AcademyField>
                                <button type="button" onClick={searchAcademyUsers}>
                                  Search
                                </button>
                              </div>
                              {userMatches.length > 0 && (
                                <div className="academy-user-results">
                                  {userMatches.map(u => (
                                    <button
                                      type="button"
                                      key={u.user_id}
                                      onClick={() => chooseTeacherUser(u)}
                                    >
                                      <strong>{u.display_name || u.email || u.user_id}</strong>
                                      <small>
                                        {u.email} {u.teacher_id ? '· Teacher' : ''}
                                      </small>
                                    </button>
                                  ))}
                                </div>
                              )}
                              <AcademyField locale={locale}>
                                <label>
                                  {t.linkedUser}
                                  <input
                                    readOnly
                                    value={teacherForm.user_id}
                                    placeholder="Selected Lingo3 user ID"
                                  />
                                </label>
                              </AcademyField>
                              <button
                                type="button"
                                onClick={() => setTeacherForm({ ...teacherForm, user_id: '' })}
                              >
                                {workspaceLabel(locale, 'قطع اتصال حساب', 'Unlink account')}
                              </button>
                            </fieldset>
                          </div>
                          <AcademyField locale={locale}>
                            <label>
                              {t.status}
                              <select
                                value={teacherForm.status}
                                onChange={e => setTeacherForm({ ...teacherForm, status: e.target.value })}
                              >
                                <option value="draft">{academyStatus('draft', locale)}</option>
                                <option value="active">{academyStatus('active', locale)}</option>
                                <option value="archived">
                                  {workspaceLabel(
                                    locale,
                                    'غیرفعال — قطع دسترسی تدریس',
                                    'Inactive — teaching access revoked'
                                  )}
                                </option>
                              </select>
                            </label>
                          </AcademyField>
                        </div>
                      </div>
                      <div className="academy-card-actions">
                        <button disabled={savingTeacher} className="academy-primary" type="submit">
                          {t.saveTeacher}
                        </button>
                        {teacherForm.id && teacherForm.status === 'archived' && (
                          <button
                            type="button"
                            className="academy-danger"
                            disabled={savingTeacher}
                            onClick={() => void permanentlyDeleteTeacher()}
                          >
                            {
                              {
                                fa: 'حذف دائمی استاد',
                                en: 'Delete teacher permanently',
                                sv: 'Radera läraren permanent',
                                de: 'Lehrkraft endgültig löschen'
                              }[locale]
                            }
                          </button>
                        )}
                        {teacherForm.id && teacherForm.status !== 'archived' && (
                          <button
                            type="button"
                            className="academy-danger"
                            onClick={() => setArchiveTeacherConfirm(true)}
                          >
                            {
                              {
                                fa: 'حذف از استادان فعال',
                                en: 'Remove active teacher',
                                sv: 'Ta bort aktiv lärare',
                                de: 'Aktive Lehrkraft entfernen'
                              }[locale]
                            }
                          </button>
                        )}
                      </div>
                      {archiveTeacherConfirm && (
                        <div className="academy-danger-confirm" role="alert">
                          <strong>
                            {
                              {
                                fa: 'هشدار: دسترسی تدریس قطع و استاد از فهرست عمومی حذف می‌شود.',
                                en: 'Warning: teaching access will be revoked and this teacher will leave the public directory.',
                                sv: 'Varning: lärarbehörigheten tas bort och läraren visas inte längre offentligt.',
                                de: 'Warnung: Der Lehrzugriff wird entzogen und das öffentliche Profil ausgeblendet.'
                              }[locale]
                            }
                          </strong>
                          <p>
                            {
                              {
                                fa: 'سوابق کلاس و دانشجوها حفظ می‌شود و امکان فعال‌سازی مجدد وجود دارد.',
                                en: 'Class and student history is retained and the teacher can be reactivated.',
                                sv: 'Klass- och elevhistorik sparas och läraren kan återaktiveras.',
                                de: 'Klassen- und Schülerhistorie bleiben erhalten; die Lehrkraft kann reaktiviert werden.'
                              }[locale]
                            }
                          </p>
                          <button
                            type="button"
                            className="academy-danger"
                            disabled={savingTeacher}
                            onClick={async () => {
                              setSavingTeacher(true)
                              try {
                                const { data, error } = await supabase()
                                  .from('academy_teachers')
                                  .update({ status: 'archived' })
                                  .eq('id', teacherForm.id)
                                  .select('id')
                                  .single()
                                if (error || !data) throw error || new Error('Teacher was not updated')
                                setArchiveTeacherConfirm(false)
                                setTeacherForm(current => ({ ...current, status: 'archived' }))
                                setNotice(t.saved)
                                await refresh()
                              } catch (error) {
                                setNotice(
                                  t.failed + ' ' + String(error instanceof Error ? error.message : error)
                                )
                              } finally {
                                setSavingTeacher(false)
                              }
                            }}
                          >
                            {
                              {
                                fa: 'تأیید غیرفعال‌سازی',
                                en: 'Confirm deactivation',
                                sv: 'Bekräfta inaktivering',
                                de: 'Deaktivierung bestätigen'
                              }[locale]
                            }
                          </button>
                          <button type="button" onClick={() => setArchiveTeacherConfirm(false)}>
                            {{ fa: 'انصراف', en: 'Cancel', sv: 'Avbryt', de: 'Abbrechen' }[locale]}
                          </button>
                        </div>
                      )}
                    </form>
                  )}
                  <div hidden>
                    <AcademyField locale={locale}>
                      <label className="academy-search">
                        {
                          {
                            fa: 'جستجوی استاد',
                            en: 'Search teachers',
                            sv: 'Sök lärare',
                            de: 'Lehrkräfte suchen'
                          }[locale]
                        }
                        <input
                          type="search"
                          value={adminTeacherSearch}
                          onChange={e => setAdminTeacherSearch(e.target.value)}
                        />
                      </label>
                    </AcademyField>
                    <div className="academy-teacher-admin-list">
                      {teachers
                        .filter(teacher =>
                          localizedName(teacher, locale)
                            .toLocaleLowerCase()
                            .includes(adminTeacherSearch.toLocaleLowerCase())
                        )
                        .map(teacher => (
                          <details className="academy-card" key={teacher.id}>
                            <summary>
                              {localizedName(teacher, locale)} · {academyStatus(teacher.status, locale)}
                            </summary>
                            <button onClick={() => editTeacher(teacher)}>{t.edit}</button>
                            {teacher.status !== 'archived' && (
                              <button
                                type="button"
                                onClick={() => {
                                  editTeacher(teacher)
                                  setTeacherForm(current => ({ ...current, status: 'archived' }))
                                  revealEditor(teacherEditorRef)
                                }}
                              >
                                {
                                  {
                                    fa: 'غیرفعال‌کردن استاد',
                                    en: 'Deactivate teacher',
                                    sv: 'Inaktivera lärare',
                                    de: 'Lehrkraft deaktivieren'
                                  }[locale]
                                }
                              </button>
                            )}
                            <h4>{t.teacherCourses}</h4>
                            {teacherCourses
                              .filter(tc => tc.teacher_id === teacher.id)
                              .map(tc => (
                                <p key={tc.course_id}>
                                  {text(courses.find(c => c.id === tc.course_id)?.title_i18n)}
                                </p>
                              ))}
                            <h4>{workspaceLabel(locale, 'دانشجوها', 'Students')}</h4>
                            {adminEnrollments
                              .filter(e => e.teacher_id === teacher.id && !e.removed_at)
                              .map(e => (
                                <p key={e.id}>
                                  {e.student_name || e.student_email} ·{' '}
                                  {text(courses.find(c => c.id === e.course_id)?.title_i18n)} ·{' '}
                                  {academyStatus(e.status, locale)}
                                </p>
                              ))}
                          </details>
                        ))}
                    </div>
                  </div>
                </details>
              </div>
            </div>
            </>)}
          </section>
        )}
        {page === 'resources' && (
          <>
            <section className="academy-section split" id="resources">
              <div>
                <p className="academy-kicker">{t.about}</p>
                <h2>{t.resourcesTitle}</h2>
                <p>{t.resourcesB}</p>
              </div>
              <div className="academy-card">
                <h3>{t.learningSpace}</h3>
                <p>{t.learningB}</p>
                <div className="academy-card-actions">
                  <button type="button" className="academy-primary" onClick={() => go('personal')}>
                    {t.personal}
                  </button>
                  {ACADEMY_MARKETPLACE_VISIBLE && (
                    <button type="button" onClick={() => go('courses')}>
                      {t.courses}
                    </button>
                  )}
                </div>
              </div>
            </section>
          </>
        )}
        {page === 'contact' && (
          <>
            <section className="academy-section split" id="contact">
              <div>
                <p className="academy-kicker">{t.about}</p>
                <h1>{t.contactTitle}</h1>
                <p>{t.contactB}</p>
              </div>
              <div className="academy-contact">
                <a href="mailto:rayan.rahpou@gmail.com">rayan.rahpou@gmail.com</a>
                <a href="tel:+46728391403" dir="ltr">+46 72 839 14 03</a>
              </div>
            </section>
          </>
        )}
      </main>
      <button
        className="academy-top-button"
        onClick={() => scrollTo({ top: 0, behavior: 'smooth' })}
        aria-label={t.top}
      >
        ↑
      </button>
      {bookingTeacher && (
        <AcademyBookingDialog
          locale={locale}
          userId={userId}
          teacher={bookingTeacher}
          courses={courses}
          teacherCourses={teacherCourses}
          initialCourseId={dialog?.type === 'booking' ? dialog.courseId : undefined}
          onClose={closeDialog}
          onSuccess={message => {
            setNotice(message)
            setDialog(null)
            void refresh()
            go('personal')
          }}
        />
      )}
      {loginOpen && !userId && (
        <div className="academy-modal" role="dialog" aria-modal="true" aria-label={t.login}>
          <div className="academy-modal-inner">
            <button
              className="modal-close"
              aria-label={workspaceLabel(locale, 'بستن ورود', 'Close login')}
              onClick={() => closeDialog()}
            >
              ×
            </button>
            <SignIn context="academy" locale={locale} onBack={() => closeDialog()} />
          </div>
        </div>
      )}
      {sessionLoading && <div className="academy-session-check">{t.loading}</div>}
    </div>
  )
}
