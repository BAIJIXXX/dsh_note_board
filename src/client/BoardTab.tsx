/**
 * The panel root: one document, one debounced write path, one controller.
 *
 * Every edit lands in React state immediately and reaches the Host 400ms later,
 * so typing never waits on I/O and a crash between two writes costs at most the
 * last keystrokes. Unmounting, hiding the tab, and unloading the page flush the
 * pending write instead of dropping it.
 */
import * as React from 'react'
import type { BoardMode, EditorMode, NoteBoardData, StickyBoard, StickyNote } from '../model'
import { loadDocument, saveDocument, sendDocumentOnExit } from './api'
import { BoardsHome, QuickSwitcher, SubBoardHeader } from './boards'
import { buildQuote, copyText, createId, focusComposer, nextBoardOrder, nextOrder, notesOf, sortBoards } from './model'
import { NoteList, copyNoteText } from './notes'
import { ContextDialog, TopBar, Toast } from './parts'
import type { ToastState } from './ui'

/** How long edits wait before they are written. */
const SAVE_DEBOUNCE_MS = 400

/** Standard slot props this panel uses. */
export interface BoardTabProps {
  /** Composer draft writer, injected into every session-scope slot body. */
  inputActions?: { setDraft(text: string): void }
  /** Composer draft reader, injected into every session-scope slot body. */
  useInput?: (selector: (state: { draft?: string }) => unknown) => unknown
}

/** Read the whole input state without a per-render selector identity. */
const SELECT_INPUT_STATE = (state: { draft?: string }): { draft?: string } => state

/** The note board tab body. */
export function NoteBoardTab(props: BoardTabProps): React.ReactElement {
  const [doc, setDoc] = React.useState<NoteBoardData | null>(null)
  const [status, setStatus] = React.useState<'loading' | 'ready' | 'offline'>('loading')
  const [error, setError] = React.useState('')
  const [query, setQuery] = React.useState('')
  const [toast, setToast] = React.useState<ToastState | null>(null)
  const [contextOpen, setContextOpen] = React.useState(false)

  const docRef = React.useRef<NoteBoardData | null>(null)
  const revRef = React.useRef(0)
  const timerRef = React.useRef<number | undefined>(undefined)
  const toastSeq = React.useRef(0)
  const toastTimer = React.useRef<number | undefined>(undefined)

  const useInput = props.useInput
  const inputState = (useInput ?? (() => undefined))(SELECT_INPUT_STATE as never) as
    | { draft?: string }
    | undefined
  const draft = typeof inputState === 'object' && inputState !== null && typeof inputState.draft === 'string'
    ? inputState.draft
    : ''

  const notify = React.useCallback(
    (text: string, action?: ToastState['action']) => {
      toastSeq.current += 1
      setToast({ id: toastSeq.current, text, action })
      if (toastTimer.current !== undefined) window.clearTimeout(toastTimer.current)
      toastTimer.current = window.setTimeout(() => setToast(null), action === undefined ? 2600 : 6500)
    },
    [],
  )

  const adopt = React.useCallback((next: NoteBoardData) => {
    docRef.current = next
    revRef.current = next.rev
    setDoc(next)
  }, [])

  const flush = React.useCallback(async () => {
    const data = docRef.current
    if (data === null) return
    const outcome = await saveDocument(revRef.current, data)
    if (outcome.status === 'saved') {
      revRef.current = outcome.data.rev
      // Keep any edit typed while the request was in flight.
      if (docRef.current === data) {
        docRef.current = { ...data, rev: outcome.data.rev }
      } else {
        revRef.current = outcome.data.rev
        scheduleRef.current()
      }
      return
    }
    if (outcome.status === 'conflict') {
      adopt(outcome.data)
      notify('检测到其他窗口的修改，已载入最新内容')
      return
    }
    notify(`保存失败：${outcome.error}`)
  }, [adopt, notify])

  const scheduleRef = React.useRef<() => void>(() => undefined)
  const schedule = React.useCallback(() => {
    if (timerRef.current !== undefined) window.clearTimeout(timerRef.current)
    timerRef.current = window.setTimeout(() => {
      timerRef.current = undefined
      void flush()
    }, SAVE_DEBOUNCE_MS)
  }, [flush])
  scheduleRef.current = schedule

  // Initial load.
  React.useEffect(() => {
    let cancelled = false
    void loadDocument().then((outcome) => {
      if (cancelled) return
      if (outcome.status === 'ready') {
        adopt(outcome.data)
        setStatus('ready')
        return
      }
      setError(outcome.error)
      setStatus('offline')
    })
    return () => {
      cancelled = true
    }
  }, [adopt])

  // Flush on hide and on unload.
  React.useEffect(() => {
    const onHide = (): void => {
      if (document.visibilityState !== 'hidden') return
      if (timerRef.current !== undefined) {
        window.clearTimeout(timerRef.current)
        timerRef.current = undefined
      }
      const data = docRef.current
      if (data !== null) void saveDocument(revRef.current, data)
    }
    const onPageHide = (): void => {
      const data = docRef.current
      if (data !== null) sendDocumentOnExit(revRef.current, data)
    }
    document.addEventListener('visibilitychange', onHide)
    window.addEventListener('pagehide', onPageHide)
    return () => {
      document.removeEventListener('visibilitychange', onHide)
      window.removeEventListener('pagehide', onPageHide)
    }
  }, [])

  // Flush once on unmount.
  React.useEffect(
    () => () => {
      if (timerRef.current !== undefined) window.clearTimeout(timerRef.current)
      const data = docRef.current
      if (data !== null) void saveDocument(revRef.current, data)
    },
    [],
  )

  const mutate = React.useCallback(
    (producer: (current: NoteBoardData) => NoteBoardData) => {
      const current = docRef.current
      if (current === null) return
      const next = producer(current)
      next.rev = current.rev
      docRef.current = next
      setDoc(next)
      schedule()
    },
    [schedule],
  )

  const boards = doc === null ? [] : sortBoards(doc.boards)
  const multi = doc?.settings.boardMode === 'multi'
  const activeId = doc?.settings.activeBoardId ?? null
  // The boards home is the multi-board root; minimal mode always shows a board.
  const showHome = multi === true && activeId === null && boards.length > 0
  const activeBoard: StickyBoard | undefined = showHome
    ? undefined
    : (boards.find((board) => board.id === activeId) ?? boards[0])

  /** Patch one note and keep both timestamps honest. */
  const patchNote = React.useCallback(
    (noteId: string, patch: Partial<StickyNote>) => {
      const now = Date.now()
      mutate((current) => {
        const notes = current.notes.map((note) =>
          note.id === noteId ? { ...note, ...patch, updatedAt: now } : note,
        )
        const touched = current.notes.find((note) => note.id === noteId)
        const boardList = current.boards.map((board) =>
          touched !== undefined && board.id === touched.boardId ? { ...board, updatedAt: now } : board,
        )
        return { ...current, notes, boards: boardList }
      })
    },
    [mutate],
  )

  const controller = React.useMemo(
    () => ({
      doc: doc ?? { version: 0, rev: 0, boards: [], notes: [], settings: {} as never },
      mutate,
      notify,
      query,
      setQuery,
      setBoardMode(mode: BoardMode) {
        mutate((current) => {
          const first = sortBoards(current.boards)[0]
          const active = current.settings.activeBoardId ?? first?.id ?? null
          return {
            ...current,
            settings: {
              ...current.settings,
              boardMode: mode,
              activeBoardId: mode === 'multi' ? current.settings.activeBoardId : active,
            },
          }
        })
      },
      openBoard(boardId: string) {
        mutate((current) => ({
          ...current,
          settings: { ...current.settings, boardMode: 'multi', activeBoardId: boardId },
        }))
      },
      backToHome() {
        mutate((current) => ({ ...current, settings: { ...current.settings, activeBoardId: null } }))
      },
      toggleQuickSwitcher() {
        mutate((current) => ({
          ...current,
          settings: { ...current.settings, showQuickSwitcher: !current.settings.showQuickSwitcher },
        }))
      },
      toggleAutoInject() {
        mutate((current) => ({
          ...current,
          settings: { ...current.settings, autoInjectContext: !current.settings.autoInjectContext },
        }))
      },
      createBoard() {
        const now = Date.now()
        mutate((current) => {
          const board: StickyBoard = {
            id: createId('board'),
            name: `新子板 ${current.boards.length + 1}`,
            aiLocked: current.settings.defaultAiLocked,
            order: nextBoardOrder(current),
            scope: 'global',
            createdAt: now,
            updatedAt: now,
          }
          return {
            ...current,
            boards: [...current.boards, board],
            settings: { ...current.settings, activeBoardId: board.id },
          }
        })
      },
      renameBoard(boardId: string, name: string) {
        const trimmed = name.trim()
        if (trimmed === '') return
        mutate((current) => ({
          ...current,
          boards: current.boards.map((board) =>
            board.id === boardId ? { ...board, name: trimmed.slice(0, 80), updatedAt: Date.now() } : board,
          ),
        }))
      },
      deleteBoard(boardId: string) {
        const board = docRef.current?.boards.find((candidate) => candidate.id === boardId)
        const removedNotes = docRef.current?.notes.filter((note) => note.boardId === boardId) ?? []
        if (board === undefined) return
        mutate((current) => ({
          ...current,
          boards: current.boards.filter((candidate) => candidate.id !== boardId),
          notes: current.notes.filter((note) => note.boardId !== boardId),
          settings: {
            ...current.settings,
            activeBoardId: current.settings.activeBoardId === boardId ? null : current.settings.activeBoardId,
          },
        }))
        notify(`已删除板块「${board.name}」`, {
          label: '撤销',
          run: () => {
            mutate((current) => ({
              ...current,
              boards: [...current.boards, board],
              notes: [...current.notes, ...removedNotes],
            }))
          },
        })
      },
      toggleBoardLock(boardId: string) {
        mutate((current) => ({
          ...current,
          boards: current.boards.map((board) =>
            board.id === boardId ? { ...board, aiLocked: !board.aiLocked, updatedAt: Date.now() } : board,
          ),
        }))
      },
      createNote(boardId: string) {
        const now = Date.now()
        mutate((current) => {
          const note: StickyNote = {
            id: createId('note'),
            boardId,
            title: '',
            content: '',
            editorMode: current.settings.defaultEditorMode,
            aiLocked: current.settings.defaultAiLocked,
            pinned: false,
            order: nextOrder(current, boardId),
            createdAt: now,
            updatedAt: now,
          }
          return {
            ...current,
            notes: [...current.notes, note],
            boards: current.boards.map((board) =>
              board.id === boardId ? { ...board, updatedAt: now } : board,
            ),
          }
        })
      },
      updateNote(noteId: string, patch: Partial<StickyNote>) {
        patchNote(noteId, patch)
      },
      deleteNote(noteId: string) {
        const removed = docRef.current?.notes.find((note) => note.id === noteId)
        if (removed === undefined) return
        const index = docRef.current?.notes.indexOf(removed) ?? -1
        mutate((current) => ({ ...current, notes: current.notes.filter((note) => note.id !== noteId) }))
        notify('已删除便签', {
          label: '撤销',
          run: () => {
            mutate((current) => {
              const notes = current.notes.slice()
              const target = Math.max(0, Math.min(index, notes.length))
              notes.splice(target, 0, removed)
              return { ...current, notes }
            })
          },
        })
      },
      toggleNoteLock(noteId: string) {
        const note = docRef.current?.notes.find((candidate) => candidate.id === noteId)
        if (note === undefined) return
        patchNote(noteId, { aiLocked: !note.aiLocked })
      },
      toggleNotePin(noteId: string) {
        const note = docRef.current?.notes.find((candidate) => candidate.id === noteId)
        if (note === undefined) return
        patchNote(noteId, { pinned: !note.pinned })
      },
      setNoteMode(noteId: string, mode: EditorMode) {
        patchNote(noteId, { editorMode: mode })
      },
      moveNote(noteId: string, boardId: string) {
        const now = Date.now()
        mutate((current) => {
          const note = current.notes.find((candidate) => candidate.id === noteId)
          if (note === undefined || note.boardId === boardId) return current
          return {
            ...current,
            notes: current.notes.map((candidate) =>
              candidate.id === noteId
                ? { ...candidate, boardId, order: nextOrder(current, boardId), updatedAt: now }
                : candidate,
            ),
            boards: current.boards.map((board) =>
              board.id === boardId || board.id === note.boardId ? { ...board, updatedAt: now } : board,
            ),
          }
        })
      },
      reorderNote(boardId: string, draggedId: string, targetId: string) {
        if (draggedId === targetId) return
        mutate((current) => {
          const ordered = notesOf(current, boardId).map((note) => note.id)
          const from = ordered.indexOf(draggedId)
          const to = ordered.indexOf(targetId)
          if (from < 0 || to < 0) return current
          ordered.splice(to, 0, ...ordered.splice(from, 1))
          const position = new Map(ordered.map((id, index) => [id, index] as const))
          return {
            ...current,
            notes: current.notes.map((note) =>
              note.boardId === boardId ? { ...note, order: position.get(note.id) ?? note.order } : note,
            ),
          }
        })
      },
      copyNote(note: StickyNote) {
        void copyNoteText(note, (text) => notify(text))
      },
      ask(note: StickyNote, board: StickyBoard, selection?: string) {
        const boardLocked = docRef.current?.boards.find((candidate) => candidate.id === board.id)?.aiLocked ?? false
        if (boardLocked || note.aiLocked) {
          notify('该便签已对 AI 隔离，无法提问')
          return
        }
        const quote = buildQuote(note, board, selection)
        const actions = props.inputActions
        if (actions !== undefined && typeof actions.setDraft === 'function') {
          const merged = draft.trim() === '' ? quote : `${draft.replace(/\s+$/, '')}\n\n${quote}`
          actions.setDraft(merged)
          focusComposer()
          notify(selection === undefined ? '已将整张便签填入输入框' : '已将选中片段填入输入框')
          return
        }
        void copyText(quote).then((ok) =>
          notify(ok ? '引用已复制到剪贴板，粘贴到输入框即可' : '复制失败，请手动选择便签文本'),
        )
      },
    }),
    [doc, draft, mutate, notify, patchNote, props.inputActions, query],
  )

  const onKeyDown = (event: React.KeyboardEvent): void => {
    if (event.key === 'Escape') {
      if (contextOpen) {
        setContextOpen(false)
        return
      }
      if (multi && activeBoard !== undefined && doc?.settings.activeBoardId !== null) {
        controller.backToHome()
      }
      return
    }
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'n') {
      event.preventDefault()
      if (multi && activeBoard !== undefined) controller.createNote(activeBoard.id)
      else if (showHome) controller.createBoard()
      return
    }
  }

  if (status === 'offline') {
    return (
      <div className="dnb-root">
        <div className="dnb-empty">
          无法连接便签数据：{error}
          <br />
          面板需要 DSH 的 Web 传输（`/api` 路由）。请确认 dsh 以 `dsh web` 或桌面应用运行后重载页面。
          <br />
          <button
            type="button"
            className="dnb-btn"
            style={{ marginTop: 10 }}
            onClick={() => {
              setStatus('loading')
              void loadDocument().then((outcome) => {
                if (outcome.status === 'ready') {
                  adopt(outcome.data)
                  setStatus('ready')
                  return
                }
                setError(outcome.error)
                setStatus('offline')
              })
            }}
          >
            重试
          </button>
        </div>
      </div>
    )
  }

  if (status === 'loading' || doc === null) {
    return (
      <div className="dnb-root">
        <div className="dnb-empty">正在读取便签…</div>
      </div>
    )
  }

  const createLabel = showHome ? '新增子板' : '新建便签'

  return (
    <div className="dnb-root" tabIndex={-1} onKeyDown={onKeyDown}>
      <TopBar
        doc={doc}
        query={query}
        onQuery={setQuery}
        board={activeBoard}
        onBack={() => controller.backToHome()}
        onToggleSwitcher={() => controller.toggleQuickSwitcher()}
        onSetMode={(mode) => controller.setBoardMode(mode)}
        onCreate={() => {
          if (showHome) controller.createBoard()
          else if (activeBoard !== undefined) controller.createNote(activeBoard.id)
        }}
        createLabel={createLabel}
        onToggleAutoInject={() => controller.toggleAutoInject()}
        onOpenContext={() => setContextOpen(true)}
        onToggleBoardLock={
          activeBoard === undefined ? undefined : () => controller.toggleBoardLock(activeBoard.id)
        }
      />

      {showHome ? (
        <BoardsHome panel={controller} />
      ) : activeBoard !== undefined ? (
        <div className="dnb-subboard">
          {multi && doc.settings.showQuickSwitcher ? (
            <QuickSwitcher panel={controller} activeBoardId={activeBoard.id} />
          ) : null}
          <div className="dnb-main">
            {multi ? <SubBoardHeader panel={controller} board={activeBoard} /> : null}
            <NoteList panel={controller} board={activeBoard} />
          </div>
        </div>
      ) : (
        <div className="dnb-empty">还没有任何子板，点击「新增子板」开始。</div>
      )}

      {toast !== null ? <Toast toast={toast} /> : null}
      {contextOpen ? <ContextDialog doc={doc} onClose={() => setContextOpen(false)} /> : null}
    </div>
  )
}
