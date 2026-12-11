/**
 * Host half of the DSH note board.
 *
 * Owns the document (one JSON file under the DSH home), the two Agent-facing
 * tools, the optional prompt-context contribution, and the panel's data route.
 * Everything is registered through `ctx`, so disabling or hot-reloading the
 * plugin releases every registration through Cordis.
 */
import { homedir } from 'node:os'
import { join } from 'node:path'
import { registerContextContribution } from './server/context.js'
import { registerPanelRoute } from './server/http.js'
import { NoteBoardStore } from './server/store.js'
import { registerNoteBoardTools } from './server/tools.js'
import type { HostContext } from './server/api.js'

/** Plugin name reported to the loader. */
export const name = 'note-board'

/** A tool registry is the one service this plugin cannot work without. */
export const inject = ['tools'] as const

/** Resolve `$DSH_HOME` (or `~/.dsh`) without depending on a core helper package. */
function dshHome(): string {
  const configured = process.env.DSH_HOME
  if (typeof configured === 'string' && configured.trim() !== '') return configured
  return join(homedir(), '.dsh')
}

/** Absolute path of the persisted document. */
export function dataFile(): string {
  return join(dshHome(), 'plugins', 'dsh-note-board', 'data.json')
}

/** Register the tools, the context contribution, and the panel route. */
export async function apply(context: HostContext): Promise<void> {
  const store = new NoteBoardStore(dataFile())
  try {
    await store.load()
  } catch (error) {
    console.warn(`note-board: cannot initialize store (${String(error)})`)
  }
  registerNoteBoardTools(context, store)
  registerContextContribution(context, store)
  registerPanelRoute(context, store)
}
