/**
 * The panel's data route.
 *
 * The right-sidebar panel runs in the browser, the document lives on the Host, so
 * the panel talks to exactly one authenticated route below `/api`. Registering
 * the route with `ctx.connection.fetch` keeps browser authentication, the
 * Host/Origin fence, and the request-body budget owned by the transport instead
 * of this plugin.
 */
import type { NoteBoardStore } from './store.js';
import type { HostContext } from './api.js';
/** Exact pathname the panel calls. */
export declare const PANEL_ROUTE = "/api/note-board";
/** Handle one panel request. */
export declare function handlePanelRequest(store: NoteBoardStore, request: Request): Promise<Response>;
/** Mount the route when the Host composition has a browser transport. */
export declare function registerPanelRoute(context: HostContext, store: NoteBoardStore): void;
