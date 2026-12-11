/**
 * The panel's data route.
 *
 * The right-sidebar panel runs in the browser, the document lives on the Host, so
 * the panel talks to exactly one authenticated route below `/api`. Registering
 * the route with `ctx.connection.fetch` keeps browser authentication, the
 * Host/Origin fence, and the request-body budget owned by the transport instead
 * of this plugin.
 */
import type { NoteBoardStore } from './store.js'
import type { HostContext } from './api.js'

/** Exact pathname the panel calls. */
export const PANEL_ROUTE = '/api/note-board'

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
    },
  })
}

/** Handle one panel request. */
export async function handlePanelRequest(store: NoteBoardStore, request: Request): Promise<Response> {
  try {
    if (request.method === 'GET') {
      await store.load()
      return json({ ok: true, data: store.snapshot() })
    }
    if (request.method !== 'POST') return json({ ok: false, error: 'method not allowed' }, 405)

    const body = (await request.json()) as { rev?: unknown; data?: unknown }
    const rev = typeof body.rev === 'number' && Number.isFinite(body.rev) ? Math.floor(body.rev) : -1
    await store.load()
    const result = await store.replace(rev, body.data)
    if (result.ok || result.conflict) {
      return json({ ok: result.ok, conflict: result.ok ? false : true, data: result.data }, result.ok ? 200 : 409)
    }
    return json({ ok: false, error: 'write rejected' }, 400)
  } catch (error) {
    return json({ ok: false, error: error instanceof Error ? error.message : String(error) }, 400)
  }
}

/** Mount the route when the Host composition has a browser transport. */
export function registerPanelRoute(context: HostContext, store: NoteBoardStore): void {
  context.inject(['connection'], (connected) => {
    const connection = connected.connection
    if (connection === undefined) return
    connected.effect(
      () =>
        connection.fetch.register({
          path: PANEL_ROUTE,
          methods: ['GET', 'POST'],
          requestBody: 'buffered',
          fetch: (request: Request) => handlePanelRequest(store, request),
        }),
      'note-board: panel data route',
    )
  })
}
