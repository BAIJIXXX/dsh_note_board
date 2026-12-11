/**
 * Channel B: the optional prompt-context injection.
 *
 * While the user keeps "sync to AI context" on in the panel, every model step
 * receives the visible notes as one structured block. The block is produced by
 * the store's AI view, so a locked board or a locked note is absent here for the
 * same reason it is absent from the tools: it was filtered before rendering.
 */
import type { NoteBoardStore } from './store.js'
import type { HostContext } from './api.js'

/** Relative position of the block among the other runtime contexts. */
const CONTEXT_ORDER = 760

/** Register the context contribution when a prompt registry exists. */
export function registerContextContribution(context: HostContext, store: NoteBoardStore): void {
  context.inject(['systemPrompt'], (prompted) => {
    const systemPrompt = prompted.systemPrompt
    if (systemPrompt === undefined) return
    prompted.effect(
      () =>
        systemPrompt.context({
          name: 'note-board',
          order: CONTEXT_ORDER,
          text: () => {
            const data = store.snapshot()
            if (!data.settings.autoInjectContext) return ''
            return store.contextBlock().text
          },
        }),
      'note-board: prompt context',
    )
  })
}
