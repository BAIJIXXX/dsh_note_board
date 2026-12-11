/**
 * Persistence and the AI-visibility boundary of the note board.
 *
 * Everything the model can ever learn about notes goes through this class:
 * `aiBoards()`, `aiNotes()` and `contextBlock()` are the only readers that
 * produce model-facing data, and each one filters at the source. Board-level
 * and note-level locks are applied before a value leaves the store, so a locked
 * board or note never appears in a tool result or in the injected prompt
 * context — not as content, not as a title, not as an id.
 */
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import {
  CONTEXT_CHAR_BUDGET,
  DATA_VERSION,
  MAX_CONTENT_CHARS,
  MAX_TITLE_CHARS,
  defaultSettings,
  type EditorMode,
  type NoteBoardData,
  type NoteBoardSettings,
  type StickyBoard,
  type StickyNote,
} from '../model.js'

/** One note as the model is allowed to see it. */
export interface VisibleNote {
  id: string
  boardId: string
  boardName: string
  title: string
  content: string
  editorMode: EditorMode
  pinned: boolean
  updatedAt: number
}

/** One board as the model is allowed to see it. */
export interface VisibleBoard {
  id: string
  name: string
  noteCount: number
  updatedAt: number
}

/** Result of a write attempt from the panel. */
export type ReplaceResult =
  | { ok: true; data: NoteBoardData }
  | { ok: false; conflict: true; data: NoteBoardData }

/** Stable, readable ids without a dependency: time-ordered and collision-free. */
export function createId(prefix: string): string {
  const stamp = Date.now().toString(36)
  const random = Math.random().toString(36).slice(2, 8)
  return `${prefix}-${stamp}${random}`
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function text(value: unknown, limit: number): string {
  if (typeof value !== 'string') return ''
  return value.length > limit ? value.slice(0, limit) : value
}

function timestamp(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? Math.floor(value) : fallback
}

function bool(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback
}

function editorMode(value: unknown, fallback: EditorMode): EditorMode {
  return value === 'plain' || value === 'markdown' ? value : fallback
}

/** Normalize whatever was on disk (or arrived from a panel) into a valid document. */
export function sanitizeData(raw: unknown, now = Date.now()): NoteBoardData {
  const source = isRecord(raw) ? raw : {}
  const boards: StickyBoard[] = []
  const notes: StickyNote[] = []
  const boardIds = new Set<string>()
  const noteIds = new Set<string>()

  const rawBoards = Array.isArray(source.boards) ? source.boards : []
  for (const [index, entry] of rawBoards.entries()) {
    if (!isRecord(entry)) continue
    let id = text(entry.id, 120)
    if (id === '' || boardIds.has(id)) id = createId('board')
    boardIds.add(id)
    boards.push({
      id,
      name: text(entry.name, 80).trim() || `Board ${index + 1}`,
      aiLocked: bool(entry.aiLocked, false),
      order: typeof entry.order === 'number' && Number.isFinite(entry.order) ? entry.order : index,
      scope: entry.scope === 'workspace' ? 'workspace' : 'global',
      workspacePath: typeof entry.workspacePath === 'string' ? entry.workspacePath : undefined,
      createdAt: timestamp(entry.createdAt, now),
      updatedAt: timestamp(entry.updatedAt, now),
    })
  }

  if (boards.length === 0) {
    boards.push({
      id: createId('board'),
      name: '工作区便签',
      aiLocked: false,
      order: 0,
      scope: 'global',
      createdAt: now,
      updatedAt: now,
    })
  }

  const rawNotes = Array.isArray(source.notes) ? source.notes : []
  for (const [index, entry] of rawNotes.entries()) {
    if (!isRecord(entry)) continue
    const boardId = text(entry.boardId, 120)
    // A note whose board is gone would be unreachable and un-deletable.
    if (!boardIds.has(boardId)) continue
    let id = text(entry.id, 120)
    if (id === '' || noteIds.has(id)) id = createId('note')
    noteIds.add(id)
    notes.push({
      id,
      boardId,
      title: text(entry.title, MAX_TITLE_CHARS),
      content: text(entry.content, MAX_CONTENT_CHARS),
      editorMode: editorMode(entry.editorMode, 'markdown'),
      aiLocked: bool(entry.aiLocked, false),
      pinned: bool(entry.pinned, false),
      order: typeof entry.order === 'number' && Number.isFinite(entry.order) ? entry.order : index,
      createdAt: timestamp(entry.createdAt, now),
      updatedAt: timestamp(entry.updatedAt, now),
    })
  }

  const rawSettings = isRecord(source.settings) ? source.settings : {}
  const settings: NoteBoardSettings = {
    boardMode: rawSettings.boardMode === 'minimal' ? 'minimal' : defaultSettings().boardMode,
    activeBoardId:
      typeof rawSettings.activeBoardId === 'string' && boardIds.has(rawSettings.activeBoardId)
        ? rawSettings.activeBoardId
        : null,
    showQuickSwitcher: bool(rawSettings.showQuickSwitcher, true),
    autoInjectContext: bool(rawSettings.autoInjectContext, false),
    defaultEditorMode: editorMode(rawSettings.defaultEditorMode, 'markdown'),
    defaultAiLocked: bool(rawSettings.defaultAiLocked, false),
  }

  const rev = typeof source.rev === 'number' && Number.isFinite(source.rev) ? Math.max(0, Math.floor(source.rev)) : 0

  return { version: DATA_VERSION, rev, boards, notes, settings }
}

/** Serialized read/write access to one JSON document. */
export class NoteBoardStore {
  private data: NoteBoardData
  private queue: Promise<unknown> = Promise.resolve()
  private loaded = false

  constructor(
    readonly file: string,
    private readonly logger: { warn(message: string): void } = console,
  ) {
    this.data = sanitizeData(null)
  }

  /** Read the document once; later calls return the memoized value. */
  async load(): Promise<NoteBoardData> {
    if (this.loaded) return this.data
    try {
      const raw = await readFile(this.file, 'utf8')
      this.data = sanitizeData(JSON.parse(raw))
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code
      if (code !== 'ENOENT') {
        this.logger.warn(`note-board: cannot read ${this.file} (${String(error)}); starting from a fresh document`)
      }
      this.data = sanitizeData(null)
      this.loaded = true
      await this.persist()
      return this.data
    }
    this.loaded = true
    return this.data
  }

  /** The whole document for the user-facing panel (locks included). */
  snapshot(): NoteBoardData {
    return this.data
  }

  /**
   * Replace the document with a panel-supplied one.
   *
   * The revision must match the one the panel read, so a stale panel cannot
   * silently overwrite fresher edits from another window.
   */
  async replace(expectedRev: number, candidate: unknown): Promise<ReplaceResult> {
    if (expectedRev !== this.data.rev) {
      return { ok: false, conflict: true, data: this.data }
    }
    const next = sanitizeData(candidate)
    next.rev = this.data.rev + 1
    this.data = next
    await this.persist()
    return { ok: true, data: this.data }
  }

  /** Boards the model may see: board-level lock off. */
  aiBoards(): VisibleBoard[] {
    const counts = new Map<string, number>()
    for (const note of this.data.notes) {
      if (note.aiLocked) continue
      counts.set(note.boardId, (counts.get(note.boardId) ?? 0) + 1)
    }
    return this.data.boards
      .filter((board) => board.aiLocked === false)
      .slice()
      .sort((a, b) => a.order - b.order)
      .map((board) => ({
        id: board.id,
        name: board.name,
        noteCount: counts.get(board.id) ?? 0,
        updatedAt: board.updatedAt,
      }))
  }

  /** Notes the model may see: the board lock and the note lock both have to be off. */
  aiNotes(boardId?: string): VisibleNote[] {
    const boards = new Map(
      this.data.boards.filter((board) => board.aiLocked === false).map((board) => [board.id, board] as const),
    )
    const wanted = boardId === undefined ? undefined : boards.get(boardId)
    // Asking for a locked (or unknown) board answers nothing at all.
    if (boardId !== undefined && wanted === undefined) return []
    return this.data.notes
      .filter((note) => note.aiLocked === false && boards.has(note.boardId))
      .filter((note) => (wanted === undefined ? true : note.boardId === wanted.id))
      .slice()
      .sort(compareForModel)
      .map((note) => ({
        id: note.id,
        boardId: note.boardId,
        boardName: boards.get(note.boardId)!.name,
        title: note.title,
        content: note.content,
        editorMode: note.editorMode,
        pinned: note.pinned,
        updatedAt: note.updatedAt,
      }))
  }

  /** Whether a board exists and is locked — used to answer "empty result" honestly. */
  boardLocked(boardId: string): boolean {
    const board = this.data.boards.find((candidate) => candidate.id === boardId)
    return board === undefined || board.aiLocked === true
  }

  /**
   * The optional prompt-context block.
   *
   * Pinned notes first, then most recently updated, until the character budget
   * is spent; the tail is reported as truncated instead of being silently cut.
   */
  contextBlock(): { text: string; noteCount: number; truncated: boolean; totalNotes: number } {
    const notes = this.aiNotes()
    if (notes.length === 0) return { text: '', noteCount: 0, truncated: false, totalNotes: 0 }
    const parts: string[] = []
    let spent = 0
    let included = 0
    for (const note of notes) {
      const block = renderNoteBlock(note)
      if (spent + block.length > CONTEXT_CHAR_BUDGET) break
      parts.push(block)
      spent += block.length
      included += 1
    }
    const truncated = included < notes.length
    const head = `<note_board_context note_count="${included}"${truncated ? ' truncated="true"' : ''}>`
    const text = [head, ...parts, '</note_board_context>'].join('\n')
    return { text, noteCount: included, truncated, totalNotes: notes.length }
  }

  private persist(): Promise<void> {
    const run = async (): Promise<void> => {
      const body = `${JSON.stringify(this.data, null, 2)}\n`
      await mkdir(dirname(this.file), { recursive: true })
      const temporary = `${this.file}.${process.pid}.tmp`
      await writeFile(temporary, body, 'utf8')
      await rename(temporary, this.file)
    }
    const next = this.queue.then(run, run)
    this.queue = next.catch(() => undefined)
    return next
  }
}

/** Model-facing ordering: pinned first, then most recent. */
function compareForModel(a: StickyNote, b: StickyNote): number {
  if (a.pinned !== b.pinned) return a.pinned ? -1 : 1
  if (b.updatedAt !== a.updatedAt) return b.updatedAt - a.updatedAt
  return a.order - b.order
}

/** One `<note>` element of the context block. */
function renderNoteBlock(note: VisibleNote): string {
  const title = note.title.trim() === '' ? '' : ` title="${escapeAttribute(note.title)}"`
  return [
    `  <note board="${escapeAttribute(note.boardName)}"${title} mode="${note.editorMode}">`,
    indentText(note.content, '    '),
    '  </note>',
  ].join('\n')
}

function escapeAttribute(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

function indentText(value: string, prefix: string): string {
  return value
    .split('\n')
    .map((line) => `${prefix}${line}`)
    .join('\n')
}
