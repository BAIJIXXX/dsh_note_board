/**
 * Shared panel contracts.
 *
 * Components never touch persistence directly: they call the controller the root
 * panel hands them, so every mutation goes through one revision-guarded write
 * path and one debounce timer.
 */
import type { BoardMode, EditorMode, NoteBoardData, StickyBoard, StickyNote } from '../model'

/** One transient message at the bottom of the panel. */
export interface ToastState {
  id: number
  text: string
  action?: { label: string; run: () => void }
}

/** What opening a note menu or the context preview needs to know. */
export interface MenuAnchor {
  noteId: string
  x: number
  y: number
}

/** The controller the root panel exposes to its children. */
export interface PanelApi {
  readonly doc: NoteBoardData
  /** Apply one pure document edit, then schedule the debounced write. */
  mutate(producer: (doc: NoteBoardData) => NoteBoardData): void
  notify(text: string, action?: ToastState['action']): void

  readonly query: string
  setQuery(value: string): void
  setBoardMode(mode: BoardMode): void

  openBoard(boardId: string): void
  backToHome(): void
  toggleQuickSwitcher(): void
  toggleAutoInject(): void

  createBoard(): void
  renameBoard(boardId: string, name: string): void
  deleteBoard(boardId: string): void
  toggleBoardLock(boardId: string): void

  createNote(boardId: string): void
  updateNote(noteId: string, patch: Partial<StickyNote>): void
  deleteNote(noteId: string): void
  toggleNoteLock(noteId: string): void
  toggleNotePin(noteId: string): void
  setNoteMode(noteId: string, mode: EditorMode): void
  moveNote(noteId: string, boardId: string): void
  reorderNote(boardId: string, draggedId: string, targetId: string): void

  copyNote(note: StickyNote): void
  ask(note: StickyNote, board: StickyBoard, selection?: string): void
}
