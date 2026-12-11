/**
 * The panel's only Host channel: one authenticated route below `/api`.
 *
 * The route is mounted by the Host half through `ctx.connection.fetch`, so the
 * browser cookie and the Host/Origin fence are already applied when a request
 * reaches it. Nothing here caches: notes must be read fresh after a reload.
 */
import type { NoteBoardData } from '../model'

/** Exact pathname the Host registered. */
const ROUTE = '/api/note-board'

/** Outcome of loading the document. */
export type LoadOutcome =
  | { status: 'ready'; data: NoteBoardData }
  | { status: 'offline'; error: string }

/** Outcome of writing the document. */
export type SaveOutcome =
  | { status: 'saved'; data: NoteBoardData }
  | { status: 'conflict'; data: NoteBoardData }
  | { status: 'error'; error: string }

/** Read the whole document. */
export async function loadDocument(): Promise<LoadOutcome> {
  try {
    const response = await fetch(ROUTE, { method: 'GET', credentials: 'same-origin' })
    if (!response.ok) return { status: 'offline', error: `HTTP ${response.status}` }
    const body = (await response.json()) as { ok?: boolean; data?: NoteBoardData }
    if (body.ok !== true || body.data === undefined) {
      return { status: 'offline', error: 'the Host returned no document' }
    }
    return { status: 'ready', data: body.data }
  } catch (error) {
    return { status: 'offline', error: error instanceof Error ? error.message : String(error) }
  }
}

/** Write the whole document, guarded by the revision the panel last read. */
export async function saveDocument(rev: number, data: NoteBoardData): Promise<SaveOutcome> {
  try {
    const response = await fetch(ROUTE, {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ rev, data }),
    })
    const body = (await response.json()) as { ok?: boolean; conflict?: boolean; data?: NoteBoardData; error?: string }
    if (body.data === undefined) {
      return { status: 'error', error: body.error ?? `HTTP ${response.status}` }
    }
    if (body.ok === true) return { status: 'saved', data: body.data }
    return { status: 'conflict', data: body.data }
  } catch (error) {
    return { status: 'error', error: error instanceof Error ? error.message : String(error) }
  }
}

/** Keep a write alive while the page unloads. */
export function sendDocumentOnExit(rev: number, data: NoteBoardData): void {
  try {
    const payload = JSON.stringify({ rev, data })
    if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      const blob = new Blob([payload], { type: 'application/json' })
      if (navigator.sendBeacon(ROUTE, blob)) return
    }
    void fetch(ROUTE, {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'content-type': 'application/json' },
      body: payload,
      keepalive: true,
    })
  } catch {
    /* An unload-time write is best effort by contract. */
  }
}
