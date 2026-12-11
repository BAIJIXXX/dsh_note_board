/**
 * The multi-board surfaces: the boards home grid, the sub-board header, and the
 * collapsible quick switcher.
 */
import * as React from 'react'
import type { NoteBoardData, StickyBoard } from '../model'
import { formatTimestamp, notesOf, sortBoards } from './model'
import { BackIcon, LockIcon, MoreIcon, PanelLeftIcon, PlusIcon, TrashIcon, UnlockIcon } from './icons'
import { PopupMenu, type MenuEntry, type MenuRow } from './parts'
import type { PanelApi } from './ui'

/** Counts one board card shows. */
function boardStats(doc: NoteBoardData, board: StickyBoard): { total: number; locked: number } {
  const notes = notesOf(doc, board.id)
  return { total: notes.length, locked: notes.filter((note) => note.aiLocked).length }
}

/** The multi-board home: every sub-board as one card. */
export function BoardsHome({ panel }: { panel: PanelApi }): React.ReactElement {
  const doc = panel.doc
  const boards = sortBoards(doc.boards)
  const [renaming, setRenaming] = React.useState<string | null>(null)
  const [menu, setMenu] = React.useState<{ boardId: string; x: number; y: number } | null>(null)

  const boardEntries = (board: StickyBoard): MenuRow[] => [
    {
      label: '重命名',
      run: () => setRenaming(board.id),
    },
    {
      label: board.aiLocked ? '关闭板块 AI 锁' : '开启板块 AI 锁',
      icon: board.aiLocked ? <UnlockIcon /> : <LockIcon />,
      run: () => panel.toggleBoardLock(board.id),
    },
    'separator',
    {
      label: '删除板块',
      icon: <TrashIcon />,
      tone: 'danger',
      run: () => panel.deleteBoard(board.id),
    },
  ]

  return (
    <div className="dnb-body">
      {boards.length === 0 ? (
        <div className="dnb-empty">
          还没有子板。
          <br />
          点击右上角「新增子板」开始。
        </div>
      ) : null}
      <div className="dnb-board-grid">
        {boards.map((board) => {
          const stats = boardStats(doc, board)
          return (
            <div
              key={board.id}
              className="dnb-board-card"
              data-locked={board.aiLocked}
              role="button"
              tabIndex={0}
              onClick={() => {
                if (renaming !== board.id) panel.openBoard(board.id)
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault()
                  panel.openBoard(board.id)
                }
              }}
            >
              <div className="dnb-board-card-head">
                {renaming === board.id ? (
                  <input
                    className="dnb-board-card-name"
                    autoFocus
                    defaultValue={board.name}
                    onClick={(event) => event.stopPropagation()}
                    onBlur={(event) => {
                      panel.renameBoard(board.id, event.target.value)
                      setRenaming(null)
                    }}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') {
                        panel.renameBoard(board.id, event.currentTarget.value)
                        setRenaming(null)
                      }
                      if (event.key === 'Escape') setRenaming(null)
                    }}
                  />
                ) : (
                  <span
                    className="dnb-board-card-name"
                    title={board.name}
                    onDoubleClick={(event) => {
                      event.stopPropagation()
                      setRenaming(board.id)
                    }}
                  >
                    {board.name}
                  </span>
                )}
                <button
                  type="button"
                  className="dnb-icon-btn"
                  data-locked={board.aiLocked}
                  title={board.aiLocked ? '整个板块对 AI 隔离中，点击解锁' : '锁定整个板块，禁止 AI 读取'}
                  onClick={(event) => {
                    event.stopPropagation()
                    panel.toggleBoardLock(board.id)
                  }}
                >
                  {board.aiLocked ? <LockIcon /> : <UnlockIcon />}
                </button>
                <button
                  type="button"
                  className="dnb-icon-btn"
                  title="更多操作"
                  onClick={(event) => {
                    event.stopPropagation()
                    const rect = event.currentTarget.getBoundingClientRect()
                    setMenu({ boardId: board.id, x: rect.left - 110, y: rect.bottom + 4 })
                  }}
                >
                  <MoreIcon />
                </button>
              </div>
              <div className="dnb-board-card-meta">
                <span className="dnb-badge">{stats.total} 便签</span>
                {board.aiLocked ? (
                  <span className="dnb-badge" data-tone="warn">
                    整板锁定
                  </span>
                ) : stats.locked > 0 ? (
                  <span className="dnb-badge" data-tone="warn">
                    {stats.locked} 已锁
                  </span>
                ) : (
                  <span className="dnb-badge" data-tone="ok">
                    AI 可见
                  </span>
                )}
              </div>
              <span className="dnb-board-card-time">更新于 {formatTimestamp(board.updatedAt)}</span>
            </div>
          )
        })}
        <button
          type="button"
          className="dnb-board-card"
          style={{ alignItems: 'center', justifyContent: 'center', color: 'var(--dnb-muted)' }}
          onClick={panel.createBoard}
          title="新增子板"
        >
          <PlusIcon />
          <span>新增子板</span>
        </button>
      </div>
      {menu !== null ? (
        <PopupMenu
          x={Math.max(8, menu.x)}
          y={menu.y}
          entries={boardEntries(doc.boards.find((board) => board.id === menu.boardId)!)}
          onClose={() => setMenu(null)}
        />
      ) : null}
    </div>
  )
}

/** Header of one sub-board: back, in-place title rename, lock, switcher, menu. */
export function SubBoardHeader({
  panel,
  board,
}: {
  panel: PanelApi
  board: StickyBoard
}): React.ReactElement {
  const [renaming, setRenaming] = React.useState(false)
  const [menu, setMenu] = React.useState<{ x: number; y: number } | null>(null)
  const entries: MenuRow[] = [
    { label: '重命名板块', run: () => setRenaming(true) },
    {
      label: board.aiLocked ? '关闭板块 AI 锁' : '开启板块 AI 锁',
      icon: board.aiLocked ? <UnlockIcon /> : <LockIcon />,
      run: () => panel.toggleBoardLock(board.id),
    },
    'separator',
    { label: '删除板块', icon: <TrashIcon />, tone: 'danger', run: () => panel.deleteBoard(board.id) },
  ]

  return (
    <div className="dnb-subheader">
      <button type="button" className="dnb-icon-btn" title="返回多板主页" onClick={panel.backToHome}>
        <BackIcon />
      </button>
      {renaming ? (
        <input
          className="dnb-rename-input"
          autoFocus
          defaultValue={board.name}
          onBlur={(event) => {
            panel.renameBoard(board.id, event.target.value)
            setRenaming(false)
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              panel.renameBoard(board.id, event.currentTarget.value)
              setRenaming(false)
            }
            if (event.key === 'Escape') setRenaming(false)
          }}
        />
      ) : (
        <span className="dnb-subheader-title" title="双击重命名" onDoubleClick={() => setRenaming(true)}>
          {board.name}
        </span>
      )}
      <button
        type="button"
        className="dnb-icon-btn"
        data-locked={board.aiLocked}
        title={board.aiLocked ? '整个板块对 AI 隔离中，点击解锁' : '锁定整个板块，禁止 AI 读取'}
        onClick={() => panel.toggleBoardLock(board.id)}
      >
        {board.aiLocked ? <LockIcon /> : <UnlockIcon />}
      </button>
      <button
        type="button"
        className="dnb-icon-btn"
        data-active={panel.doc.settings.showQuickSwitcher}
        title={panel.doc.settings.showQuickSwitcher ? '收起子板快捷栏' : '展开子板快捷栏'}
        onClick={panel.toggleQuickSwitcher}
      >
        <PanelLeftIcon />
      </button>
      <button
        type="button"
        className="dnb-icon-btn"
        title="更多操作"
        onClick={(event) => {
          const rect = event.currentTarget.getBoundingClientRect()
          setMenu({ x: Math.max(8, rect.right - 140), y: rect.bottom + 4 })
        }}
      >
        <MoreIcon />
      </button>
      {menu !== null ? (
        <PopupMenu x={menu.x} y={menu.y} entries={entries} onClose={() => setMenu(null)} />
      ) : null}
    </div>
  )
}

/** The collapsible narrow column listing every board. */
export function QuickSwitcher({
  panel,
  activeBoardId,
}: {
  panel: PanelApi
  activeBoardId: string
}): React.ReactElement {
  const boards = sortBoards(panel.doc.boards)
  return (
    <div className="dnb-switcher" aria-label="子板快捷栏">
      {boards.map((board) => (
        <button
          key={board.id}
          type="button"
          className="dnb-switcher-item"
          data-on={board.id === activeBoardId}
          data-locked={board.aiLocked}
          title={`${board.name}${board.aiLocked ? '（AI 已锁定）' : ''}`}
          onClick={() => panel.openBoard(board.id)}
        >
          <span>{board.name}</span>
        </button>
      ))}
    </div>
  )
}

/** Exposed for tests: what one board card reports about its notes. */
export function boardCardStats(
  doc: NoteBoardData,
  board: StickyBoard,
): { total: number; locked: number; label: string } {
  const stats = boardStats(doc, board)
  return {
    ...stats,
    label: board.aiLocked ? '整板锁定' : stats.locked > 0 ? `${stats.locked} 已锁` : 'AI 可见',
  }
}

/** Kept exported so consumers can type their own menus without importing parts. */
export type { MenuEntry }
