/**
 * Notes: the scoped list of one board and the card itself.
 *
 * The card carries the two-level lock story visually — an amber left rule and a
 * locked glyph when the note, or its whole board, is invisible to the model —
 * and it is the place where the editor mode, the pin state, and the "ask DSH"
 * gestures live.
 */
import * as React from 'react'
import type { NoteBoardData, StickyBoard, StickyNote } from '../model'
import { buildQuote, copyText, formatTimestamp, notesOf, sortBoards } from './model'
import {
  CopyIcon,
  LockIcon,
  MoreIcon,
  MoveIcon,
  PinIcon,
  SparkleIcon,
  TrashIcon,
  UnlockIcon,
} from './icons'
import { MarkdownView } from './markdown'
import { PopupMenu, type MenuEntry, type MenuRow } from './parts'
import type { PanelApi } from './ui'

/** A textarea that grows with its own content, up to the card's cap. */
function AutoTextarea(props: React.TextareaHTMLAttributes<HTMLTextAreaElement>): React.ReactElement {
  const reference = React.useRef<HTMLTextAreaElement | null>(null)
  React.useEffect(() => {
    const element = reference.current
    if (element === null) return
    element.style.height = 'auto'
    element.style.height = `${Math.min(element.scrollHeight + 2, 420)}px`
  }, [props.value])
  return <textarea ref={reference} {...props} />
}

/** One selection offer floating over the note body. */
interface AskOffer {
  text: string
  x: number
  y: number
}

/** Props of {@link NoteCard}. */
export interface NoteCardProps {
  panel: PanelApi
  note: StickyNote
  board: StickyBoard
  boards: StickyBoard[]
}

/** One note card. */
export function NoteCard({ panel, note, board, boards }: NoteCardProps): React.ReactElement {
  const [editing, setEditing] = React.useState(false)
  const [dragging, setDragging] = React.useState(false)
  const [menu, setMenu] = React.useState<{ x: number; y: number } | null>(null)
  const [offer, setOffer] = React.useState<AskOffer | null>(null)
  const bodyRef = React.useRef<HTMLDivElement | null>(null)

  const lockedByBoard = board.aiLocked
  const locked = lockedByBoard || note.aiLocked

  /** Show the ask offer above the current selection, never for locked notes. */
  const offerFromSelection = (event: React.MouseEvent | React.SyntheticEvent): void => {
    if (locked) return
    const selection = window.getSelection()
    const text = selection?.toString() ?? ''
    if (selection === null || text.trim() === '') {
      setOffer(null)
      return
    }
    const host = bodyRef.current
    if (host === null) return
    const anchor = selection.anchorNode
    if (anchor !== null && !host.contains(anchor)) return
    const hostRect = host.getBoundingClientRect()
    const pointer = event as React.MouseEvent
    const clientX = typeof pointer.clientX === 'number' && pointer.clientX !== 0 ? pointer.clientX : hostRect.left + 12
    const clientY = typeof pointer.clientY === 'number' && pointer.clientY !== 0 ? pointer.clientY : hostRect.top + 12
    setOffer({
      text,
      x: Math.max(4, Math.min(clientX - hostRect.left - 44, Math.max(4, hostRect.width - 112))),
      y: Math.max(2, clientY - hostRect.top - 30),
    })
  }

  const entries: MenuRow[] = [
    {
      label: '复制全文',
      icon: <CopyIcon />,
      run: () => panel.copyNote(note),
    },
    {
      label: note.pinned ? '取消置顶' : '置顶到板块顶部',
      icon: <PinIcon />,
      run: () => panel.toggleNotePin(note.id),
    },
    'separator',
    { heading: '移动到子板' },
    ...sortBoards(boards).map<MenuEntry>((target) => ({
      label: target.name,
      icon: <MoveIcon />,
      disabled: target.id === note.boardId,
      run: () => panel.moveNote(note.id, target.id),
    })),
    'separator',
    {
      label: '删除便签',
      icon: <TrashIcon />,
      tone: 'danger',
      run: () => panel.deleteNote(note.id),
    },
  ]

  return (
    <div
      className="dnb-note"
      data-locked={locked}
      data-dragging={dragging}
      draggable={!editing}
      onDragStart={(event) => {
        setDragging(true)
        event.dataTransfer.setData('text/dsh-note', note.id)
        event.dataTransfer.effectAllowed = 'move'
      }}
      onDragEnd={() => setDragging(false)}
      onDragOver={(event) => {
        event.preventDefault()
        event.dataTransfer.dropEffect = 'move'
      }}
      onDrop={(event) => {
        const draggedId = event.dataTransfer.getData('text/dsh-note')
        if (draggedId !== '') {
          event.preventDefault()
          panel.reorderNote(board.id, draggedId, note.id)
        }
        setDragging(false)
      }}
    >
      <div className="dnb-note-head">
        <span className="dnb-drag" title="拖拽排序">
          <svg width="10" height="14" viewBox="0 0 10 14" aria-hidden="true">
            <g fill="currentColor">
              <circle cx="3" cy="3" r="1" />
              <circle cx="7" cy="3" r="1" />
              <circle cx="3" cy="7" r="1" />
              <circle cx="7" cy="7" r="1" />
              <circle cx="3" cy="11" r="1" />
              <circle cx="7" cy="11" r="1" />
            </g>
          </svg>
        </span>
        {note.pinned ? (
          <span className="dnb-badge" data-tone="ok" title="已置顶">
            <PinIcon size={10} />
          </span>
        ) : null}
        <input
          className="dnb-note-title"
          value={note.title}
          placeholder="标题（可选）"
          onChange={(event) => panel.updateNote(note.id, { title: event.target.value })}
        />
        <button
          type="button"
          className="dnb-icon-btn"
          data-locked={note.aiLocked}
          title={
            lockedByBoard
              ? '所在板块已开启 AI 锁'
              : note.aiLocked
                ? '本便签已对 AI 隔离，点击解锁'
                : '锁定本便签，禁止 AI 读取'
          }
          onClick={() => panel.toggleNoteLock(note.id)}
        >
          {note.aiLocked ? <LockIcon /> : <UnlockIcon />}
        </button>
        <button
          type="button"
          className="dnb-icon-btn"
          disabled={locked}
          title={
            lockedByBoard
              ? '所在板块已开启 AI 锁'
              : note.aiLocked
                ? '已开启 AI 锁'
                : '把整张便签作为引用发送给 DSH'
          }
          onClick={() => panel.ask(note, board)}
        >
          <SparkleIcon />
        </button>
        <div className="dnb-seg" role="group" aria-label="编辑模式">
          <button
            type="button"
            data-on={note.editorMode === 'markdown'}
            title="Markdown 模式"
            onClick={() => {
              panel.setNoteMode(note.id, 'markdown')
              setEditing(false)
            }}
          >
            MD
          </button>
          <button
            type="button"
            data-on={note.editorMode === 'plain'}
            title="纯文本模式"
            onClick={() => panel.setNoteMode(note.id, 'plain')}
          >
            TXT
          </button>
        </div>
        <button
          type="button"
          className="dnb-icon-btn"
          title="更多操作"
          onClick={(event) => {
            const rect = event.currentTarget.getBoundingClientRect()
            setMenu({ x: Math.max(8, rect.right - 150), y: rect.bottom + 4 })
          }}
        >
          <MoreIcon />
        </button>
      </div>

      <div
        className="dnb-note-body"
        ref={bodyRef}
        onMouseUp={offerFromSelection}
        onDoubleClick={() => {
          if (note.editorMode === 'markdown') setEditing(true)
        }}
      >
        {note.editorMode === 'plain' ? (
          <AutoTextarea
            className="dnb-note-textarea"
            value={note.content}
            placeholder="直接输入纯文本…"
            spellCheck={false}
            onChange={(event) => panel.updateNote(note.id, { content: event.target.value })}
            onMouseUp={offerFromSelection}
            onSelect={offerFromSelection}
          />
        ) : editing ? (
          <AutoTextarea
            className="dnb-note-textarea"
            value={note.content}
            autoFocus
            placeholder="支持 Markdown：标题、列表、代码块…"
            spellCheck={false}
            onChange={(event) => panel.updateNote(note.id, { content: event.target.value })}
            onBlur={() => setEditing(false)}
            onKeyDown={(event) => {
              if (event.key === 'Escape' || (event.key === 'Enter' && (event.ctrlKey || event.metaKey))) {
                event.preventDefault()
                setEditing(false)
              }
            }}
          />
        ) : (
          <div title="双击编辑">
            {note.content.trim() === '' ? (
              <span className="dnb-hint">空便签 · 双击编辑</span>
            ) : (
              <MarkdownView text={note.content} />
            )}
          </div>
        )}
        {offer !== null && !locked ? (
          <button
            type="button"
            className="dnb-ask"
            style={{ left: offer.x, top: offer.y }}
            title="将选中片段作为引用填入对话输入框"
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => {
              panel.ask(note, board, offer.text)
              setOffer(null)
            }}
          >
            <SparkleIcon size={11} /> 向 DSH 提问
          </button>
        ) : null}
      </div>

      <div className="dnb-note-footer">
        <span>{formatTimestamp(note.updatedAt)}</span>
        <span className="dnb-sep">{note.editorMode === 'markdown' ? 'Markdown' : 'Plain'}</span>
        <span className="dnb-sep" style={{ color: locked ? 'var(--dnb-warn)' : 'var(--dnb-muted)' }}>
          {lockedByBoard ? '板块 AI 已锁定' : note.aiLocked ? 'AI 已锁定' : 'AI 可见'}
        </span>
        <span className="dnb-spacer" />
        {note.editorMode === 'markdown' && !editing ? (
          <button type="button" className="dnb-hint" onClick={() => setEditing(true)}>
            编辑
          </button>
        ) : null}
      </div>

      {menu !== null ? (
        <PopupMenu x={menu.x} y={menu.y} entries={entries} onClose={() => setMenu(null)} />
      ) : null}
    </div>
  )
}

/** The list of one board's notes, filtered by the search box. */
export function NoteList({ panel, board }: { panel: PanelApi; board: StickyBoard }): React.ReactElement {
  const notes = filteredNotes(panel.doc, board.id, panel.query)
  const all = notesOf(panel.doc, board.id)

  if (notes.length === 0) {
    return (
      <div className="dnb-empty">
        {all.length === 0 ? (
          <>
            这个板块还没有便签。
            <br />
            点击右上角「新建便签」记录第一条。
          </>
        ) : (
          <>没有匹配「{panel.query}」的便签。</>
        )}
      </div>
    )
  }

  return (
    <div className="dnb-note-list">
      {notes.map((note) => (
        <NoteCard key={note.id} panel={panel} note={note} board={board} boards={panel.doc.boards} />
      ))}
    </div>
  )
}

/** Copy a note's text with a toast, shared by the card menu. */
export async function copyNoteText(note: StickyNote, notify: (text: string) => void): Promise<void> {
  const text = note.title.trim() === '' ? note.content : `# ${note.title}\n\n${note.content}`
  const ok = await copyText(text)
  notify(ok ? '已复制便签全文' : '复制失败，请手动选择文本')
}

/** Exposed for tests: the quote a whole-note "ask" produces. */
export function wholeNoteQuote(note: StickyNote, board: StickyBoard): string {
  return buildQuote(note, board)
}

/** Exposed for tests: the label a note shows for its AI state. */
export function aiStateLabel(note: StickyNote, board: StickyBoard): 'board-locked' | 'note-locked' | 'visible' {
  if (board.aiLocked) return 'board-locked'
  return note.aiLocked ? 'note-locked' : 'visible'
}

/** Exposed for tests: notes of a board after the search filter. */
export function filteredNotes(doc: NoteBoardData, boardId: string, query: string): StickyNote[] {
  const notes = notesOf(doc, boardId)
  const needle = query.trim().toLowerCase()
  if (needle === '') return notes
  return notes.filter(
    (note) => note.title.toLowerCase().includes(needle) || note.content.toLowerCase().includes(needle),
  )
}
