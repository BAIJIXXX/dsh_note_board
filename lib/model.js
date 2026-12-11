/**
 * Shared data model of the note board plugin.
 *
 * This module is intentionally dependency-free: the Host half imports it through
 * `./model.js` (ESM) and the Client half imports it through `../model` (CommonJS),
 * so both sides compile against exactly one description of the wire format.
 */
/** Character budget of the auto-injected context block. */
export const CONTEXT_CHAR_BUDGET = 8000;
/** On-disk schema version. */
export const DATA_VERSION = 2;
/** Max characters stored in a note title. */
export const MAX_TITLE_CHARS = 200;
/** Max characters stored in a note body. */
export const MAX_CONTENT_CHARS = 40000;
/** Default settings of a fresh install. */
export function defaultSettings() {
    return {
        boardMode: 'multi',
        activeBoardId: null,
        showQuickSwitcher: true,
        autoInjectContext: false,
        defaultEditorMode: 'markdown',
        defaultAiLocked: false,
    };
}
