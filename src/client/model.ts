/**
 * Panel-side model helpers.
 *
 * Nothing here decides what the model may see — the Host enforces that. These
 * helpers only reproduce the same ordering and the same character budget so the
 * "what will the AI get" preview matches the block the Host really injects.
 */
import { CONTEXT_CHAR_BUDGET, type NoteBoardData, type StickyBoard, type StickyNote } from '../model'

/** Id with a readable prefix; the Host re-sanitizes whatever it receives. */
export function createId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`
}

/** Boards in display order. */
export function sortBoards(boards: readonly StickyBoard[]): StickyBoard[] {
  return boards.slice().sort((a, b) => (a.order === b.order ? a.createdAt - b.createdAt : a.order - b.order))
}

/** Notes of one board: pinned first, then the panel order. */
export function notesOf(doc: NoteBoardData, boardId: string): StickyNote[] {
  return doc.notes
    .filter((note) => note.boardId === boardId)
    .slice()
    .sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1
      if (a.order !== b.order) return a.order - b.order
      return a.createdAt - b.createdAt
    })
}

/** Next `order` value inside one board. */
export function nextOrder(doc: NoteBoardData, boardId: string): number {
  const notes = doc.notes.filter((note) => note.boardId === boardId)
  return notes.reduce((max, note) => Math.max(max, note.order), -1) + 1
}

/** Next `order` value across all boards. */
export function nextBoardOrder(doc: NoteBoardData): number {
  return doc.boards.reduce((max, board) => Math.max(max, board.order), -1) + 1
}

/** `刚刚` / `HH:MM` / `MM-DD`, matching the panel's footer copy. */
export function formatTimestamp(value: number, now = Date.now()): string {
  const delta = now - value
  if (delta >= 0 && delta < 60_000) return '刚刚'
  const date = new Date(value)
  const sameDay = new Date(now).toDateString() === date.toDateString()
  const pad = (input: number): string => String(input).padStart(2, '0')
  if (sameDay) return `${pad(date.getHours())}:${pad(date.getMinutes())}`
  return `${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

/** One visible note, paired with its board, in model-facing order. */
export interface VisiblePair {
  note: StickyNote
  board: StickyBoard
}

/** The notes the model may read: board lock off and note lock off. */
export function visiblePairs(doc: NoteBoardData): VisiblePair[] {
  const boards = new Map(
    doc.boards.filter((board) => board.aiLocked === false).map((board) => [board.id, board] as const),
  )
  return doc.notes
    .filter((note) => note.aiLocked === false && boards.has(note.boardId))
    .map((note) => ({ note, board: boards.get(note.boardId)! }))
    .sort((a, b) => {
      if (a.note.pinned !== b.note.pinned) return a.note.pinned ? -1 : 1
      if (b.note.updatedAt !== a.note.updatedAt) return b.note.updatedAt - a.note.updatedAt
      return a.note.order - b.note.order
    })
}

/** Escape one XML attribute value. */
function escapeAttribute(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

/** Render the preview of the injected block with the Host's budget and order. */
export function contextPreview(doc: NoteBoardData): {
  text: string
  noteCount: number
  total: number
  truncated: boolean
} {
  const pairs = visiblePairs(doc)
  const parts: string[] = []
  let spent = 0
  let included = 0
  for (const { note, board } of pairs) {
    const title = note.title.trim() === '' ? '' : ` title="${escapeAttribute(note.title)}"`
    const block = [
      `  <note board="${escapeAttribute(board.name)}"${title} mode="${note.editorMode}">`,
      note.content
        .split('\n')
        .map((line) => `    ${line}`)
        .join('\n'),
      '  </note>',
    ].join('\n')
    if (spent + block.length > CONTEXT_CHAR_BUDGET) break
    parts.push(block)
    spent += block.length
    included += 1
  }
  const truncated = included < pairs.length
  const head = `<note_board_context note_count="${included}"${truncated ? ' truncated="true"' : ''}>`
  return {
    text: [head, ...parts, '</note_board_context>'].join('\n'),
    noteCount: included,
    total: pairs.length,
    truncated,
  }
}

/** A Markdown quote block for "ask DSH about this". */
export function buildQuote(note: StickyNote, board: StickyBoard, selection?: string): string {
  const body = (selection ?? note.content).replace(/\r\n/g, '\n')
  const title = note.title.trim() === '' ? '无标题便签' : note.title.trim()
  const quoted = body
    .split('\n')
    .map((line) => (line === '' ? '>' : `> ${line}`))
    .join('\n')
  return `> 【便签 · ${board.name}】${title}\n${quoted}\n\n`
}

/** Copy text with a DOM fallback for browsers without the async clipboard. */
export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch {
    /* fall through to the textarea path */
  }
  try {
    const area = document.createElement('textarea')
    area.value = text
    area.style.position = 'fixed'
    area.style.opacity = '0'
    document.body.appendChild(area)
    area.select()
    const ok = document.execCommand('copy')
    document.body.removeChild(area)
    return ok
  } catch {
    return false
  }
}

/** Best-effort focus of the conversation composer after a programmatic fill. */
export function focusComposer(): void {
  try {
    const editable = document.querySelector<HTMLElement>('[contenteditable="true"]')
    if (editable !== null) {
      editable.focus()
      return
    }
    const textarea = document.querySelector<HTMLTextAreaElement>('textarea')
    textarea?.focus()
  } catch {
    /* focus is an enhancement, never a requirement */
  }
}
