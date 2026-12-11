/**
 * The two Agent-facing tools.
 *
 * Both read through the store's AI views only, so a locked board or a locked
 * note cannot reach a tool result by any argument combination, and neither can
 * its id, title, content, or even the fact that it exists.
 */
import type { NoteBoardStore, VisibleBoard, VisibleNote } from './store.js'
import type { HostContext, ToolDefinition } from './api.js'

const BOARD_LIST_DESCRIPTION = [
  'List the note boards the user shares with you.',
  '',
  'The user keeps a note board in the DSH right sidebar. Boards the user marked as AI-locked, and locked notes inside other boards, are already filtered out of this result at the source — they are not omitted by convention, they were never read.',
  '',
  'Use it to discover what is available before calling `note_board_read_notes`. Each board reports how many visible notes it holds.',
].join('\n')

const READ_NOTES_DESCRIPTION = [
  'Read notes from the user note board.',
  '',
  'By default this searches every unlocked board at once, so you do not need to know a board id first. Locked boards and individually locked notes are filtered out at the source: they never appear in the result, whatever arguments you pass.',
  '',
  'Arguments:',
  '- `boardId` (optional): restrict to one board. An unknown or locked board answers an empty result and nothing else.',
  '- `keyword` (optional): case-insensitive match over title and body. Omit it to read the most relevant notes in the board.',
  '- `limit` (optional): 1-50, default 20. Results are ordered pinned first, then most recently updated.',
].join('\n')

const boardsSchema = {
  type: 'object',
  additionalProperties: false,
  properties: {
    boards: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        properties: {
          id: { type: 'string' },
          name: { type: 'string' },
          noteCount: { type: 'integer' },
          updatedAt: { type: 'integer', description: 'Epoch milliseconds.' },
        },
        required: ['id', 'name', 'noteCount', 'updatedAt'],
      },
    },
    total: { type: 'integer' },
  },
  required: ['boards', 'total'],
} as const

const notesSchema = {
  type: 'object',
  additionalProperties: false,
  properties: {
    notes: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        properties: {
          id: { type: 'string' },
          boardId: { type: 'string' },
          boardName: { type: 'string' },
          title: { type: 'string' },
          content: { type: 'string' },
          editorMode: { type: 'string', enum: ['markdown', 'plain'] },
          pinned: { type: 'boolean' },
          updatedAt: { type: 'integer', description: 'Epoch milliseconds.' },
        },
        required: ['id', 'boardId', 'boardName', 'title', 'content', 'editorMode', 'pinned', 'updatedAt'],
      },
    },
    total: { type: 'integer', description: 'How many visible notes matched, before `limit`.' },
    truncated: { type: 'boolean' },
  },
  required: ['notes', 'total', 'truncated'],
} as const

/** Compose the visible-board summaries into one line for the transcript. */
function renderBoards(boards: readonly VisibleBoard[]): string {
  if (boards.length === 0) return 'No unlocked note boards.'
  const parts = boards.map((board) => `${board.name} (${board.noteCount})`)
  return `Unlocked note boards: ${parts.join(', ')}.`
}

/** Compose a compact multi-line listing instead of dumping whole notes. */
function renderNotes(notes: readonly VisibleNote[], total: number, truncated: boolean): string {
  if (notes.length === 0) return 'No visible notes matched.'
  const preview = notes
    .map((note) => {
      const title = note.title.trim() === '' ? '(untitled)' : note.title
      const firstLine = note.content.split('\n').find((line) => line.trim() !== '') ?? ''
      const snippet = firstLine.length > 80 ? `${firstLine.slice(0, 80)}…` : firstLine
      return `- [${note.boardName}] ${title}${snippet === '' ? '' : ` — ${snippet}`}`
    })
    .join('\n')
  const tail = truncated ? `\n(showing ${notes.length} of ${total})` : ''
  return `${preview}${tail}`
}

/** Register both note-board tools. */
export function registerNoteBoardTools(context: HostContext, store: NoteBoardStore): void {
  const listBoards: ToolDefinition = {
    name: 'note_board_list_boards',
    description: BOARD_LIST_DESCRIPTION,
    parameters: { type: 'object', additionalProperties: false, properties: {} },
    output: {
      schema: boardsSchema as never,
      render: (_args, value) => [{ type: 'text', text: renderBoards(value.boards as VisibleBoard[]) }],
    },
    async execute() {
      await store.load()
      const boards = store.aiBoards()
      return { boards, total: boards.length }
    },
  }

  const readNotes: ToolDefinition = {
    name: 'note_board_read_notes',
    description: READ_NOTES_DESCRIPTION,
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        boardId: { type: 'string', description: 'Restrict the search to one board.' },
        keyword: { type: 'string', description: 'Case-insensitive match over title and body.' },
        limit: { type: 'integer', description: 'Maximum notes to return, 1-50. Default 20.' },
      },
    },
    output: {
      schema: notesSchema as never,
      render: (_args, value) => [
        {
          type: 'text',
          text: renderNotes(value.notes as VisibleNote[], value.total as number, value.truncated as boolean),
        },
      ],
    },
    async execute(args: unknown) {
      await store.load()
      const input = (typeof args === 'object' && args !== null ? args : {}) as {
        boardId?: unknown
        keyword?: unknown
        limit?: unknown
      }
      const boardId = typeof input.boardId === 'string' && input.boardId !== '' ? input.boardId : undefined
      const keyword = typeof input.keyword === 'string' ? input.keyword.trim().toLowerCase() : ''
      const rawLimit = typeof input.limit === 'number' && Number.isFinite(input.limit) ? Math.floor(input.limit) : 20
      const limit = Math.min(50, Math.max(1, rawLimit))

      const visible = store.aiNotes(boardId)
      const matched =
        keyword === ''
          ? visible
          : visible.filter(
              (note) =>
                note.title.toLowerCase().includes(keyword) || note.content.toLowerCase().includes(keyword),
            )
      const notes = matched.slice(0, limit)
      return { notes, total: matched.length, truncated: notes.length < matched.length }
    },
  }

  context.effect(() => context.tools.register(listBoards), 'note-board: note_board_list_boards')
  context.effect(() => context.tools.register(readNotes), 'note-board: note_board_read_notes')
}
