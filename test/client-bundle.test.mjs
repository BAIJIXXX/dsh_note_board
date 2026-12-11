/**
 * Client-bundle smoke test.
 *
 * The client half ships as one classic script that registers a lazy factory, so
 * the test reproduces the loader's side of that contract: capture the
 * registration, run the factory with a stand-in `require`, and drive `apply`
 * through a fake Cordis client context.
 */
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import vm from 'node:vm'

/** Minimal React stand-in: nothing renders in this test, only registration runs. */
const reactStub = {
  createElement: () => null,
  Fragment: 'Fragment',
  useState: (initial) => [initial, () => {}],
  useEffect: () => {},
  useLayoutEffect: () => {},
  useMemo: (factory) => factory(),
  useCallback: (factory) => factory,
  useRef: (initial) => ({ current: initial }),
  memo: (component) => component,
  forwardRef: (component) => component,
}

/** A DOM stand-in that records the stylesheet insertion. */
function createDocumentStub() {
  const head = []
  const document = {
    headElements: head,
    getElementById(id) {
      return head.find((element) => element.id === id) ?? null
    },
    createElement() {
      const element = {
        id: '',
        textContent: '',
        remove() {
          const index = head.indexOf(element)
          if (index >= 0) head.splice(index, 1)
        },
      }
      return element
    },
    head: {
      appendChild(element) {
        head.push(element)
        return element
      },
    },
    querySelector: () => null,
    addEventListener: () => {},
    removeEventListener: () => {},
    visibilityState: 'visible',
  }
  return document
}

/** Load the built bundle exactly as the browser loader would. */
async function loadBundle() {
  const code = await readFile(new URL('../lib/client.js', import.meta.url), 'utf8')
  const registrations = []
  const window = {
    __ModuleLoader__: {
      load(record) {
        registrations.push(record)
      },
    },
  }
  const document = createDocumentStub()
  vm.runInNewContext(code, { window, document, console, setTimeout, clearTimeout })
  assert.equal(registrations.length, 1)
  const record = registrations[0]
  const exports = record.factory((request) => {
    if (request === 'react') return reactStub
    throw new Error(`unexpected module request: ${request}`)
  })
  return { record, exports, document }
}

/** A Cordis-shaped client context that records registrations. */
function createClientContext() {
  const calls = []
  const disposers = []
  const context = {
    calls,
    effect(body, label) {
      calls.push(['effect', label])
      const disposer = body()
      if (typeof disposer === 'function') disposers.push(disposer)
      return () => {}
    },
    inject(dependencies, callback) {
      calls.push(['inject', dependencies.join(',')])
      callback(context)
    },
    get() {
      return undefined
    },
    slots: {
      inject(key, callback) {
        calls.push(['slots.inject', key])
        const disposer = callback()
        if (typeof disposer === 'function') disposers.push(disposer)
      },
      register(target) {
        calls.push(['slots.register', target.name, target.key ?? target.id ?? ''])
        return () => {}
      },
    },
    sidebarRightTabs: {
      register(definition) {
        calls.push(['tabs.register', definition.id, definition.kind])
        return () => {}
      },
    },
  }
  return { context, calls, disposers }
}

test('the bundle registers one loader factory under the package name', async () => {
  const { record, exports } = await loadBundle()
  assert.equal(record.id, 'dsh-note-board')
  assert.deepEqual(Array.from(exports.inject), ['slots'])
  assert.equal(typeof exports.apply, 'function')
})

test('apply registers the stylesheet, the tab type, and both slot bodies', async () => {
  const { exports, document } = await loadBundle()
  const { context, calls } = createClientContext()
  exports.apply(context)

  const labels = calls.map((call) => call.join(':'))
  assert.ok(labels.includes('effect:note-board: stylesheet'))
  assert.ok(labels.includes('inject:sidebarRightTabs'))
  assert.ok(labels.includes('tabs.register:dsh-note-board:dsh-note-board'))
  assert.ok(labels.includes('slots.inject:sidebar.right.pane.tab'))
  assert.ok(labels.includes('slots.register:sidebar.right.pane.tab:dsh-note-board'))
  assert.ok(labels.includes('slots.inject:conversation.input.left'))
  assert.ok(labels.includes('slots.register:conversation.input.left:note-board'))

  assert.equal(document.headElements.length, 1)
  assert.equal(document.headElements[0].id, 'dsh-note-board-style')
  assert.ok(document.headElements[0].textContent.includes('.dnb-root'))
})

test('every registration is released by its disposer', async () => {
  const { exports, document } = await loadBundle()
  const { context, disposers } = createClientContext()
  exports.apply(context)
  assert.equal(document.headElements.length, 1)
  for (const disposer of disposers) disposer()
  assert.equal(document.headElements.length, 0)
})

test('a composition without the right sidebar still loads', async () => {
  const { exports } = await loadBundle()
  const { context, calls } = createClientContext()
  delete context.sidebarRightTabs
  exports.apply(context)
  assert.equal(
    calls.some((call) => call[0] === 'tabs.register'),
    false,
  )
  // The composer entry still registers, because it only needs `slots`.
  assert.ok(calls.some((call) => call[0] === 'slots.register' && call[1] === 'conversation.input.left'))
})

test('the stylesheet contains no transition or animation timing', async () => {
  const { exports, document } = await loadBundle()
  const { context } = createClientContext()
  exports.apply(context)
  const css = document.headElements[0].textContent
  assert.ok(css.includes('transition: none'))
  assert.ok(css.includes('animation: none'))
  // No keyframes and no timing function may sneak in.
  assert.equal(css.includes('@keyframes'), false)
  assert.equal(/animation:[^;]*\d/.test(css), false)
})
