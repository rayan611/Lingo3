import { db, dbNameFor, type Lingo3DB } from '../db/db'
import { supabase } from '../auth/supabase'
import type { OrdCard, OrdStory } from '../ord/ord'

/**
 * Ordberättelser sync: texts, flashcards and progress, last-write-wins on the
 * row's own `updatedAt`, pulled on the server's `synced_at` (same idea as the
 * main sync). All three kinds share one table, public.ord_items.
 */
export type OrdKind = 'story' | 'card' | 'state'
export interface OrdRow { kind: OrdKind; id: string; updatedAt: number; deletedAt?: number; payload: unknown }
export interface OrdTransport {
  /** Rows the server changed after `cursor` (ISO) — oldest first, with the new cursor. */
  pull(cursor: string): Promise<{ rows: OrdRow[]; cursor: string }>
  push(rows: OrdRow[]): Promise<void>
}

const PULL = 'ord.pullCursor'
const PUSH = 'ord.pushedAt'
const iso = (n: number) => new Date(n).toISOString()
const ms = (s: string | null | undefined) => (s ? new Date(s).getTime() : 0)

function tableFor(database: Lingo3DB, kind: OrdKind) {
  return kind === 'story' ? database.ordStories : kind === 'card' ? database.ordCards : database.ordState
}

/** Local rows changed since `from`, as transport rows. */
export async function localChanges(database: Lingo3DB, from: number): Promise<OrdRow[]> {
  const [stories, cards, state] = await Promise.all([
    database.ordStories.where('updatedAt').above(from).toArray(),
    database.ordCards.where('updatedAt').above(from).toArray(),
    database.ordState.toArray(),
  ])
  return [
    ...stories.map((s: OrdStory): OrdRow => ({ kind: 'story', id: s.id, updatedAt: s.updatedAt, deletedAt: s.deletedAt, payload: s })),
    ...cards.map((c: OrdCard): OrdRow => ({ kind: 'card', id: c.id, updatedAt: c.updatedAt, deletedAt: c.deletedAt, payload: c })),
    ...state.filter((s) => s.updatedAt > from).map((s): OrdRow => ({ kind: 'state', id: s.id, updatedAt: s.updatedAt, payload: s })),
  ]
}

/** Applies pulled rows; a row only replaces a local one that is not newer. */
export async function applyRemote(database: Lingo3DB, rows: OrdRow[]): Promise<number> {
  let applied = 0
  for (const r of rows) {
    if (!r.payload || typeof r.payload !== 'object') continue
    const table = tableFor(database, r.kind) as unknown as { get(id: string): Promise<{ updatedAt: number } | undefined>; put(v: unknown): Promise<unknown> }
    const cur = await table.get(r.id)
    if (cur && cur.updatedAt >= r.updatedAt) continue
    await table.put({ ...(r.payload as object), id: r.id, updatedAt: r.updatedAt, deletedAt: r.deletedAt })
    applied++
  }
  return applied
}

export async function reconcileOrd(database: Lingo3DB, transport: OrdTransport, active: () => void = () => {}): Promise<{ pushed: number; pulled: number }> {
  const key = (k: string) => k
  const pushedAt = Number(await database.meta.get(key(PUSH)).then((m) => m?.value)) || 0
  const startedAt = Date.now()
  active()
  const out = await localChanges(database, Math.max(0, pushedAt - 1000))
  for (let i = 0; i < out.length; i += 200) { active(); await transport.push(out.slice(i, i + 200)) }
  await database.meta.put({ key: PUSH, value: startedAt })

  let cursor = String((await database.meta.get(PULL))?.value ?? '1970-01-01T00:00:00Z')
  let pulled = 0
  for (;;) {
    active()
    const page = await transport.pull(cursor)
    if (!page.rows.length) break
    pulled += await applyRemote(database, page.rows)
    cursor = page.cursor
    await database.meta.put({ key: PULL, value: cursor })
    if (page.rows.length < 500) break
  }
  return { pushed: out.length, pulled }
}

export async function syncOrd(userId: string, signal?: AbortSignal): Promise<{ pushed: number; pulled: number }> {
  const database = db
  const active = () => {
    if (signal?.aborted || db !== database || database.name !== dbNameFor(userId)) throw new Error('Ordberättelser sync cancelled')
  }
  const client = supabase()
  const transport: OrdTransport = {
    async pull(cursor) {
      let q = client.from('ord_items').select('kind,id,updated_at,deleted_at,synced_at,payload').eq('user_id', userId)
        .gt('synced_at', cursor).order('synced_at').limit(500)
      if (signal) q = q.abortSignal(signal)
      const { data, error } = await q
      if (error) throw new Error(`Ordberättelser download: ${error.message}`)
      const rows = (data ?? []).map((r) => ({ kind: r.kind as OrdKind, id: r.id as string, updatedAt: ms(r.updated_at), deletedAt: r.deleted_at ? ms(r.deleted_at) : undefined, payload: r.payload }))
      const last = data && data.length ? String(data[data.length - 1].synced_at) : cursor
      return { rows, cursor: last }
    },
    async push(rows) {
      const values = rows.map((r) => ({ user_id: userId, kind: r.kind, id: r.id, updated_at: iso(r.updatedAt), deleted_at: r.deletedAt ? iso(r.deletedAt) : null, payload: r.payload }))
      let q = client.from('ord_items').upsert(values, { onConflict: 'user_id,kind,id' })
      if (signal) q = q.abortSignal(signal)
      const { error } = await q
      if (error) throw new Error(`Ordberättelser upload: ${error.message}`)
    },
  }
  return reconcileOrd(database, transport, active)
}

