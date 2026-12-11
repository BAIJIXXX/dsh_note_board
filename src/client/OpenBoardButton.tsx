/**
 * The composer-row entry point.
 *
 * The right Sidebar needs a way in that is not "hunt for the tab strip": one
 * compact button beside the composer controls opens (or focuses) the note board
 * tab for the current session.
 */
import * as React from 'react'
import { BoardIcon } from './icons'

/** Props of {@link OpenBoardButton}. */
export interface OpenBoardButtonProps {
  onClick(): void
  label?: string
}

/** A compact "便签" button for the composer tool row. */
export function OpenBoardButton({ onClick, label = '便签' }: OpenBoardButtonProps): React.ReactElement {
  return (
    <button type="button" className="dnb-open-button" title="打开便签板（Note Board）" onClick={onClick}>
      <BoardIcon size={13} />
      <span>{label}</span>
    </button>
  )
}
