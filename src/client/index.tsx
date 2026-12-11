/**
 * Client entry of the note board plugin.
 *
 * Three registrations, all owned by `ctx` so a disable or a hot reload releases
 * them: the stylesheet, the right-sidebar tab type plus its body, and one
 * composer-row button that opens the tab.
 */
import * as React from 'react'
import type * as ReactTypes from 'react'
import { NoteBoardTab } from './BoardTab'
import { OpenBoardButton } from './OpenBoardButton'
import { STYLE_ELEMENT_ID, STYLESHEET } from './styles'

/** Identity of the tab implementation; also the slot key of its body. */
export const TAB_ID = 'dsh-note-board'

/** Tab kind, which is what `openTab` names. */
export const TAB_KIND = 'dsh-note-board'

/** The only client service this plugin cannot work without. */
export const inject = ['slots'] as const

/** One registered tab type. */
export interface TabDefinition {
  readonly id: string
  readonly kind: string
  readonly title: (address: string) => string
  readonly guide?: readonly { order: number; title: () => string; description?: () => string }[]
}

/** The Cordis Client context surface this plugin uses. */
export interface ClientContext {
  effect(body: () => (() => void) | void, label?: string): () => void
  inject(dependencies: readonly string[], callback: (context: ClientContext) => void): () => void
  get(name: string): unknown
  readonly slots: {
    inject(key: string, callback: () => () => void): () => void
    register(target: Record<string, unknown>, component: ReactTypes.ComponentType<never>): () => void
  }
  readonly sidebarRightTabs?: { register(definition: TabDefinition): () => void }
}

/** Insert the stylesheet, replacing any copy a hot reload left behind. */
function injectStyles(css: string, id: string): () => void {
  const previous = document.getElementById(id)
  if (previous !== null) previous.remove()
  const element = document.createElement('style')
  element.id = id
  element.textContent = css
  document.head.appendChild(element)
  return () => {
    element.remove()
  }
}

/** Open or focus the note board tab in the current session's right sidebar. */
function openNoteBoard(context: ClientContext): void {
  const controller = context.get('sidebarRight') as
    | { openTab?: (kind: string, options?: Record<string, unknown>) => void }
    | undefined
  if (controller === undefined || typeof controller.openTab !== 'function') {
    console.warn('note-board: the right sidebar is not available in this composition')
    return
  }
  try {
    controller.openTab(TAB_KIND)
  } catch (error) {
    console.warn('note-board: cannot open the tab', error)
  }
}

/** Register the stylesheet, the tab type, the tab body, and the composer entry. */
export function apply(context: ClientContext): void {
  context.effect(() => injectStyles(STYLESHEET, STYLE_ELEMENT_ID), 'note-board: stylesheet')

  context.inject(['sidebarRightTabs'], (scoped) => {
    const tabs = scoped.sidebarRightTabs
    if (tabs === undefined) return
    scoped.effect(
      () =>
        tabs.register({
          id: TAB_ID,
          kind: TAB_KIND,
          title: () => 'Note Board',
          guide: [
            {
              order: 42,
              title: () => 'Note Board',
              description: () => '多板便签 · 两级 AI 锁',
            },
          ],
        }),
      'note-board: tab type',
    )
    scoped.slots.inject('sidebar.right.pane.tab', () =>
      scoped.slots.register({ name: 'sidebar.right.pane.tab', key: TAB_ID }, NoteBoardTab as never),
    )
  })

  context.slots.inject('conversation.input.left', () =>
    context.slots.register(
      { name: 'conversation.input.left', id: 'note-board', order: 88, label: '便签板' },
      NoteBoardEntry as never,
    ),
  )

  /** The composer-row button, bound to this plugin's client context. */
  function NoteBoardEntry(): React.ReactElement {
    return <OpenBoardButton onClick={() => openNoteBoard(context)} />
  }
}
