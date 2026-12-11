/**
 * Channel B: the optional prompt-context injection.
 *
 * While the user keeps "sync to AI context" on in the panel, every model step
 * receives the visible notes as one structured block. The block is produced by
 * the store's AI view, so a locked board or a locked note is absent here for the
 * same reason it is absent from the tools: it was filtered before rendering.
 */
import type { NoteBoardStore } from './store.js';
import type { HostContext } from './api.js';
/** Register the context contribution when a prompt registry exists. */
export declare function registerContextContribution(context: HostContext, store: NoteBoardStore): void;
