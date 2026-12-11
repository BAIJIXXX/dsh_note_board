/**
 * The two Agent-facing tools.
 *
 * Both read through the store's AI views only, so a locked board or a locked
 * note cannot reach a tool result by any argument combination, and neither can
 * its id, title, content, or even the fact that it exists.
 */
import type { NoteBoardStore } from './store.js';
import type { HostContext } from './api.js';
/** Register both note-board tools. */
export declare function registerNoteBoardTools(context: HostContext, store: NoteBoardStore): void;
