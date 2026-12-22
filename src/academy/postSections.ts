import { supabase } from '../auth/supabase'
import type { Locale } from './types'

/** Article sections (table academy_post_sections): main sections and one level of sub-sections. */
export interface PostSection {
  id: string
  parent_id: string | null
  slug: string
  name_i18n: Partial<Record<Locale, string>>
  description_i18n: Partial<Record<Locale, string>>
  sort_order: number
  status: 'active' | 'hidden'
}

export const sectionName = (s: Pick<PostSection, 'name_i18n' | 'slug'>, locale: Locale) =>
  s.name_i18n?.[locale] || s.name_i18n?.en || Object.values(s.name_i18n ?? {}).find(Boolean) || s.slug

/** Main sections in order, each followed by its sub-sections in order. */
export function sectionTree(list: readonly PostSection[]): { section: PostSection; children: PostSection[] }[] {
  const order = (a: PostSection, b: PostSection) => a.sort_order - b.sort_order || a.slug.localeCompare(b.slug)
  return list
    .filter(s => !s.parent_id)
    .sort(order)
    .map(section => ({ section, children: list.filter(c => c.parent_id === section.id).sort(order) }))
}

/** A section and all of its sub-sections: what a filter on a main section should show. */
export function sectionWithChildren(list: readonly PostSection[], id: string): Set<string> {
  return new Set([id, ...list.filter(s => s.parent_id === id).map(s => s.id)])
}

/** Null when the table does not exist yet (older database): callers fall back to the four fixed categories. */
export async function loadSections(): Promise<PostSection[] | null> {
  try {
    const { data, error } = await supabase()
      .from('academy_post_sections')
      .select('id,parent_id,slug,name_i18n,description_i18n,sort_order,status')
      .order('sort_order')
    if (error) return null
    return ((data ?? []) as PostSection[]).filter(
      r => typeof r?.id === 'string' && typeof r.slug === 'string' && typeof r.name_i18n === 'object' && r.name_i18n !== null
    )
  } catch {
    return null
  }
}
