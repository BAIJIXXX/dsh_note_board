/**
 * Chrome around the boards: the global toolbar, the transient toast, the AI
 * context preview, and the small popup menu used by board and note actions.
 */
import * as React from 'react'
import type { BoardMode, NoteBoardData } from '../model'
import { contextPreview, formatTimestamp, sortBoards } from './model'
import { BoardIcon, CloseIcon, LockIcon, ModeIcon, PanelLeftIcon, PlusIcon, SearchIcon, SparkleIcon, UnlockIcon } from './icons'
import type { ToastState } from './ui'

/** Props of {@link TopBar}. */
export interface TopBarProps {
  doc: NoteBoardData
  query: string
  onQuery(value: string): void
  /** Board currently open in multi-board mode, if any. */
  board: NoteBoardData['boards'][number] | undefined
  onBack(): void
  onToggleSwitcher(): void
  onSetMode(mode: BoardMode): void
  onCreate(): void
  createLabel: string
  onToggleAutoInject(): void
  onOpenContext(): void
  /** Present in minimal mode, where no sub-board header carries the lock. */
  onToggleBoardLock?: () => void
}

/** Mode chips, navigation, search, the AI-context toggle, and the create button. */
export function TopBar(props: TopBarProps): React.ReactElement {
  const { doc, board } = props
  const preview = contextPreview(doc)
  const multi = doc.settings.boardMode === 'multi'
  const inBoard = multi && board !== undefined

  return (
    <div className="dnb-topbar">
      <div className="dnb-topbar-row">
        {inBoard ? (
          <button type="button" className="dnb-icon-btn" title="返回多板主页" onClick={props.onBack}>
            <BoardIcon />
          </button>
        ) : (
          <span className="dnb-icon-btn" aria-hidden="true">
            <BoardIcon />
          </span>
        )}
        <span className="dnb-topbar-title">
          {inBoard ? board!.name : multi ? 'Note Board' : (board?.name ?? 'Note Board')}
        </span>
        <div className="dnb-seg" role="group" aria-label="组织模式">
          <button
            type="button"
            data-on={!multi}
            title="极简模式：单板平铺"
            onClick={() => props.onSetMode('minimal')}
          >
            极简
          </button>
          <button
            type="button"
            data-on={multi}
            title="多板模式：分板管理"
            onClick={() => props.onSetMode('multi')}
          >
            多板
          </button>
        </div>
        {!multi && board !== undefined && props.onToggleBoardLock !== undefined ? (
          <button
            type="button"
            className="dnb-icon-btn"
            data-locked={board.aiLocked}
            title={board.aiLocked ? '极简模式的板块已对 AI 隔离，点击解锁' : '锁定极简模式的板块，禁止 AI 读取'}
            onClick={props.onToggleBoardLock}
          >
            {board.aiLocked ? <LockIcon /> : <UnlockIcon />}
          </button>
        ) : null}
        <button
          type="button"
          className="dnb-btn dnb-btn-primary"
          onClick={props.onCreate}
          title={props.createLabel}
        >
          <PlusIcon size={12} />
          {props.createLabel}
        </button>
      </div>

      <div className="dnb-topbar-row">
        {multi ? (
          <button
            type="button"
            className="dnb-icon-btn"
            data-active={doc.settings.showQuickSwitcher}
            title={doc.settings.showQuickSwitcher ? '收起子板快捷栏' : '展开子板快捷栏'}
            onClick={props.onToggleSwitcher}
            disabled={!inBoard}
          >
            <PanelLeftIcon />
          </button>
        ) : null}
        <input
          className="dnb-search"
          value={props.query}
          placeholder="搜索标题或正文"
          onChange={(event) => props.onQuery(event.target.value)}
        />
        {props.query === '' ? (
          <span className="dnb-icon-btn" aria-hidden="true">
            <SearchIcon />
          </span>
        ) : (
          <button type="button" className="dnb-icon-btn" title="清除搜索" onClick={() => props.onQuery('')}>
            <CloseIcon />
          </button>
        )}
      </div>

      <div className="dnb-topbar-row">
        <button
          type="button"
          className="dnb-toggle"
          data-on={doc.settings.autoInjectContext}
          onClick={props.onToggleAutoInject}
          title="开启后，未被 AI 锁隔离的便签会在每轮对话自动附加上下文"
        >
          <span className="dnb-dot" />
          AI 上下文: {preview.noteCount} 张可见{preview.truncated ? '（已截断）' : ''}
        </button>
        <button type="button" className="dnb-icon-btn" title="预览将要发送给 AI 的上下文" onClick={props.onOpenContext}>
          <ModeIcon />
        </button>
        <span className="dnb-spacer" />
        <span className="dnb-hint">
          {sortBoards(doc.boards).length} 板 · {doc.notes.length} 便签
        </span>
      </div>
    </div>
  )
}

/** The bottom toast with an optional single action (undo). */
export function Toast({ toast }: { toast: ToastState }): React.ReactElement {
  return (
    <div className="dnb-toast" role="status">
      <span title={toast.text}>{toast.text}</span>
      {toast.action !== undefined ? (
        <button type="button" className="dnb-btn" onClick={toast.action.run}>
          {toast.action.label}
        </button>
      ) : null}
    </div>
  )
}

/** The "what the model will receive" preview. */
export function ContextDialog({
  doc,
  onClose,
}: {
  doc: NoteBoardData
  onClose(): void
}): React.ReactElement {
  const preview = contextPreview(doc)
  return (
    <div className="dnb-dialog-backdrop" onClick={onClose}>
      <div className="dnb-dialog" onClick={(event) => event.stopPropagation()}>
        <div className="dnb-dialog-head">
          <SparkleIcon />
          <span style={{ flex: '1 1 auto' }}>AI 上下文预览</span>
          <button type="button" className="dnb-icon-btn" onClick={onClose} title="关闭">
            <CloseIcon />
          </button>
        </div>
        <div className="dnb-hint">
          共 {preview.total} 张未加锁便签；本次将挂载 {preview.noteCount} 张
          {preview.truncated ? '（超出 8000 字符预算，按置顶优先 + 最近更新优先截断）' : ''}。已加锁的板块与便签不会出现在这里。
          {doc.settings.autoInjectContext ? '' : ' 当前同步开关为关闭状态，此内容不会自动发送。'}
        </div>
        <pre>{preview.text}</pre>
      </div>
    </div>
  )
}

/** One popup menu entry. */
export interface MenuEntry {
  label: string
  icon?: React.ReactNode
  tone?: 'danger'
  disabled?: boolean
  run(): void
}

/** One row of a popup menu: an entry, a separator, or a group heading. */
export type MenuRow = MenuEntry | 'separator' | { heading: string }

/** A fixed-position popup menu. */
export function PopupMenu({
  x,
  y,
  entries,
  onClose,
}: {
  x: number
  y: number
  entries: readonly MenuRow[]
  onClose(): void
}): React.ReactElement {
  React.useEffect(() => {
    const close = (): void => onClose()
    window.addEventListener('mousedown', close)
    window.addEventListener('keydown', close)
    window.addEventListener('resize', close)
    return () => {
      window.removeEventListener('mousedown', close)
      window.removeEventListener('keydown', close)
      window.removeEventListener('resize', close)
    }
  }, [onClose])

  return (
    <div
      className="dnb-menu"
      style={{ left: x, top: y }}
      onMouseDown={(event) => event.stopPropagation()}
      role="menu"
    >
      {entries.map((entry, index) => {
        if (entry === 'separator') return <hr key={`sep-${index}`} />
        if ('heading' in entry) {
          return (
            <div className="dnb-menu-label" key={`head-${index}`}>
              {entry.heading}
            </div>
          )
        }
        return (
          <button
            key={`entry-${index}`}
            type="button"
            role="menuitem"
            data-tone={entry.tone}
            disabled={entry.disabled}
            onClick={() => {
              onClose()
              entry.run()
            }}
          >
            {entry.icon}
            {entry.label}
          </button>
        )
      })}
    </div>
  )
}

/** The footer line of one note. */
export function noteFooter(note: NoteBoardData['notes'][number], lockedByBoard: boolean): string[] {
  const parts = [formatTimestamp(note.updatedAt), note.editorMode === 'markdown' ? 'Markdown' : 'Plain']
  parts.push(lockedByBoard ? '板块已锁定' : note.aiLocked ? 'AI 已锁定' : 'AI 可见')
  return parts
}
