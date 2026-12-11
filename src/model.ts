/**
 * Shared data model of the note board plugin.
 *
 * This module is intentionally dependency-free: the Host half imports it through
 * `./model.js` (ESM) and the Client half imports it through `../model` (CommonJS),
 * so both sides compile against exactly one description of the wire format.
 */

/** How one note renders its body. */
export type EditorMode = 'markdown' | 'plain';

/** Which navigation surface the panel shows. */
export type BoardMode = 'minimal' | 'multi';

/** One sub-board (a themed page of notes). */
export interface StickyBoard {
  id: string;
  name: string;
  /** `true` = the whole board is invisible to the model, notes included. */
  aiLocked: boolean;
  order: number;
  scope: 'global' | 'workspace';
  workspacePath?: string;
  createdAt: number;
  updatedAt: number;
}

/** One note. */
export interface StickyNote {
  id: string;
  boardId: string;
  title: string;
  content: string;
  editorMode: EditorMode;
  /** `true` = this note alone is invisible to the model. */
  aiLocked: boolean;
  /** Pinned to the top of its board. */
  pinned: boolean;
  order: number;
  createdAt: number;
  updatedAt: number;
}

/** Panel preferences, persisted with the data file. */
export interface NoteBoardSettings {
  boardMode: BoardMode;
  /** Board opened inside multi-board mode; `null` = the boards home. */
  activeBoardId: string | null;
  showQuickSwitcher: boolean;
  /** When on, visible notes ride the prompt as structured context. */
  autoInjectContext: boolean;
  defaultEditorMode: EditorMode;
  defaultAiLocked: boolean;
}

/** The whole persisted document. */
export interface NoteBoardData {
  version: number;
  /** Monotonic revision, bumped by every successful Host write. */
  rev: number;
  boards: StickyBoard[];
  notes: StickyNote[];
  settings: NoteBoardSettings;
}

/** Character budget of the auto-injected context block. */
export const CONTEXT_CHAR_BUDGET = 8000;

/** On-disk schema version. */
export const DATA_VERSION = 2;

/** Max characters stored in a note title. */
export const MAX_TITLE_CHARS = 200;

/** Max characters stored in a note body. */
export const MAX_CONTENT_CHARS = 40000;

/** Default settings of a fresh install. */
export function defaultSettings(): NoteBoardSettings {
  return {
    boardMode: 'multi',
    activeBoardId: null,
    showQuickSwitcher: true,
    autoInjectContext: false,
    defaultEditorMode: 'markdown',
    defaultAiLocked: false,
  };
}
