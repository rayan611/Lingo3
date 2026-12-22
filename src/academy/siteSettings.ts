import { useEffect, useState } from 'react'
import { supabase } from '../auth/supabase'
import { MINUTES, MODES, type Minutes, type Mode } from '../practice/model'

/**
 * Admin-controlled Academy settings (table `academy_site_settings`, one row). Everything defaults to "on", so a
 * missing row, a missing table or a network error leaves Academy exactly as it was before these controls existed.
 */
export const SECTION_IDS = ['practice', 'path', 'posts', 'about', 'contact'] as const
export type SectionId = (typeof SECTION_IDS)[number]
export const PRACTICE_THEMES = ['work', 'energy', 'wind power', 'travel', 'family', 'daily life', 'health', 'school', 'shopping'] as const
export const PREMIUM_MODELS = ['claude-haiku-5-5', 'claude-sonnet-5-5', 'claude-opus-5-5'] as const

export interface SiteSettings {
  sections: Record<SectionId, boolean>
  practice: { modes: Record<Mode, boolean>; themes: Record<string, boolean>; minutes: Record<string, boolean> }
  ai: {
    /** The model premium learners get first (Claude). Free learners keep the free-provider chain. */
    premiumModel: (typeof PREMIUM_MODELS)[number]
    /** Premium "AI analysis" of the practice journal. */
    analysis: boolean
  }
}

const all = <K extends string>(keys: readonly K[]) => Object.fromEntries(keys.map(k => [k, true])) as Record<K, boolean>

export const DEFAULT_SETTINGS: SiteSettings = {
  sections: all(SECTION_IDS),
  practice: { modes: all(MODES), themes: all(PRACTICE_THEMES), minutes: all(MINUTES.map(String)) },
  ai: { premiumModel: 'claude-sonnet-5-5', analysis: true }
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const bools = <K extends string>(base: Record<K, boolean>, raw: unknown): Record<K, boolean> => {
  const out = { ...base }
  if (isObj(raw)) for (const k of Object.keys(base) as K[]) if (typeof raw[k] === 'boolean') out[k] = raw[k] as boolean
  return out
}

/** Reads a stored row into complete settings; unknown keys are ignored, missing ones take the default. */
export function normalizeSettings(row: unknown): SiteSettings {
  const r = isObj(row) ? row : {}
  const p = isObj(r.practice) ? r.practice : {}
  const a = isObj(r.ai) ? r.ai : {}
  const d = DEFAULT_SETTINGS
  const practice = {
    modes: bools(d.practice.modes, p.modes),
    themes: bools(d.practice.themes, p.themes),
    minutes: bools(d.practice.minutes, p.minutes)
  }
  // The daily test and at least one length always stay available.
  practice.modes.today = true
  if (!Object.values(practice.minutes).some(Boolean)) practice.minutes = { ...d.practice.minutes }
  return {
    sections: bools(d.sections, r.sections),
    practice,
    ai: {
      premiumModel: (PREMIUM_MODELS as readonly string[]).includes(String(a.premiumModel))
        ? (a.premiumModel as SiteSettings['ai']['premiumModel'])
        : d.ai.premiumModel,
      analysis: typeof a.analysis === 'boolean' ? a.analysis : d.ai.analysis
    }
  }
}

export const enabledMinutes = (s: SiteSettings): Minutes[] => MINUTES.filter(m => s.practice.minutes[String(m)])
export const enabledThemes = (s: SiteSettings): string[] => PRACTICE_THEMES.filter(t => s.practice.themes[t])

let cached: SiteSettings | null = null
let pending: Promise<SiteSettings> | null = null
const listeners = new Set<(s: SiteSettings) => void>()

export function loadSiteSettings(force = false): Promise<SiteSettings> {
  if (cached && !force) return Promise.resolve(cached)
  if (pending && !force) return pending
  pending = (async () => {
    try {
      const { data, error } = await supabase()
        .from('academy_site_settings')
        .select('sections,practice,ai')
        .eq('id', true)
        .maybeSingle()
      cached = normalizeSettings(error ? null : data)
    } catch {
      cached = normalizeSettings(null)
    }
    pending = null
    listeners.forEach(l => l(cached!))
    return cached
  })()
  return pending
}

export async function saveSiteSettings(next: SiteSettings): Promise<void> {
  const { error } = await supabase().rpc('academy_admin_save_settings', {
    p_sections: next.sections,
    p_practice: next.practice,
    p_ai: next.ai
  })
  if (error) throw error
  cached = normalizeSettings(next)
  listeners.forEach(l => l(cached!))
}

/** Current settings (defaults until loaded); re-renders when an admin saves new ones. */
export function useSiteSettings(): SiteSettings {
  const [s, setS] = useState<SiteSettings>(cached ?? DEFAULT_SETTINGS)
  useEffect(() => {
    listeners.add(setS)
    void loadSiteSettings().then(setS)
    return () => {
      listeners.delete(setS)
    }
  }, [])
  return s
}

export type { Mode }
