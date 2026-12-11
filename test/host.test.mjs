/**
 * Host-half behaviour: the AI boundary, the panel route, and sanitization.
 *
 * These tests talk to the built ESM output (the same files dsh loads) through a
 * fake Cordis context, so they exercise the real registration path instead of a
 * private copy of the logic.
 */
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, readFile, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'

/** Point `$DSH_HOME` at a fresh directory and write one document there. */
async function prepare(document) {
  const home = await mkdtemp(join(tmpdir(), 'dsh-note-board-'))
  const file = join(home, 'plugins', 'dsh-note-board', 'data.json')
  await mkdir(join(home, 'plugins', 'dsh-note-board'), { recursive: true })
  await writeFile(file, `${JSON.stringify(document, null, 2)}\n`, 'utf8')
  process.env.DSH_HOME = home
  return { home, file }
}

/** A Cordis-shaped host context that records every registration. */
function createHostContext() {
  const tools = new Map()
  const contexts = []
  const routes = []
  const disposers = []
  const context = {
    tools: {
      register(definition) {
        tools.set(definition.name, definition)
        return () => tools.delete(definition.name)
      },
    },
    systemPrompt: {
      context(contribution) {
        contexts.push(contribution)
        return () => {}
      },
    },
    connection: {
      fetch: {
        register(route) {
          routes.push(route)
          return () => {}
        },
      },
    },
    inject(_dependencies, callback) {
      callback(context)
      return () => {}
    },
    get() {
      return undefined
    },
    effect(body) {
      const disposer = body()
      if (typeof disposer === 'function') disposers.push(disposer)
      return () => {}
    },
    on() {
      return () => {}
    },
  }
  return { context, tools, contexts, routes, disposers }
}

/** Load the built plugin and register it on a fresh fake context. */
async function boot() {
  const module = await import('../lib/index.js')
  const fake = createHostContext()
  await module.apply(fake.context)
  return { module, ...fake }
}

/** One document with every lock combination. */
function sampleDocument() {
  const now = Date.now()
  return {
    version: 2,
    rev: 3,
    boards: [
      { id: 'b-open', name: '接口约定', aiLocked: false, order: 0, scope: 'global', createdAt: now, updatedAt: now },
      { id: 'b-secret', name: '私密扳机', aiLocked: true, order: 1, scope: 'global', createdAt: now, updatedAt: now },
    ],
    notes: [
      {
        id: 'n-open-old',
        boardId: 'b-open',
        title: '旧笔记',
        content: 'BASE_URL 为 /api/v2',
        editorMode: 'markdown',
        aiLocked: false,
        pinned: false,
        order: 0,
        createdAt: now - 5000,
        updatedAt: now - 5000,
      },
      {
        id: 'n-open-pinned',
        boardId: 'b-open',
        title: '待排查 Bug',
        content: '登录态过期后未自动触发 refreshToken',
        editorMode: 'plain',
        aiLocked: false,
        pinned: true,
        order: 1,
        createdAt: now - 4000,
        updatedAt: now - 4000,
      },
      {
        id: 'n-locked',
        boardId: 'b-open',
        title: '单卡密码',
        content: 'hunter2-秘密',
        editorMode: 'plain',
        aiLocked: true,
        pinned: false,
        order: 2,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'n-secret',
        boardId: 'b-secret',
        title: '私密标题',
        content: '私密内容不该被看到',
        editorMode: 'plain',
        aiLocked: false,
        pinned: false,
        order: 0,
        createdAt: now,
        updatedAt: now,
      },
    ],
    settings: {
      boardMode: 'multi',
      activeBoardId: null,
      showQuickSwitcher: true,
      autoInjectContext: true,
      defaultEditorMode: 'markdown',
      defaultAiLocked: false,
    },
  }
}

/** Every byte a model could ever receive from the plugin. */
function modelFacingText(tools, contexts) {
  return JSON.stringify([...tools.keys()], null, 0) + contexts.map((entry) => entry.text).join('\n')
}

test('the two Agent tools are registered', async () => {
  await prepare(sampleDocument())
  const { tools } = await boot()
  assert.deepEqual([...tools.keys()].sort(), ['note_board_list_boards', 'note_board_read_notes'])
})

test('board listing hides the locked board entirely', async () => {
  await prepare(sampleDocument())
  const { tools } = await boot()
  const result = await tools.get('note_board_list_boards').execute({}, {})
  assert.equal(result.total, 1)
  assert.equal(result.boards[0].name, '接口约定')
  // Only the unlocked notes of that board are counted.
  assert.equal(result.boards[0].noteCount, 2)
  assert.equal(JSON.stringify(result).includes('私密扳机'), false)
})

test('reading notes hides a locked note and a locked board', async () => {
  await prepare(sampleDocument())
  const { tools } = await boot()
  const result = await tools.get('note_board_read_notes').execute({}, {})
  const text = JSON.stringify(result)
  assert.deepEqual(
    result.notes.map((note) => note.id).sort(),
    ['n-open-old', 'n-open-pinned'],
  )
  assert.equal(text.includes('hunter2'), false)
  assert.equal(text.includes('私密'), false)
  assert.equal(text.includes('b-secret'), false)
})

test('pinned notes come first and carry their board name', async () => {
  await prepare(sampleDocument())
  const { tools } = await boot()
  const result = await tools.get('note_board_read_notes').execute({}, {})
  assert.equal(result.notes[0].id, 'n-open-pinned')
  assert.equal(result.notes[0].boardName, '接口约定')
  assert.equal(result.notes[0].editorMode, 'plain')
})

test('asking for a locked board answers an empty result and nothing else', async () => {
  await prepare(sampleDocument())
  const { tools } = await boot()
  const read = tools.get('note_board_read_notes')
  const result = await read.execute({ boardId: 'b-secret' }, {})
  assert.deepEqual(result, { notes: [], total: 0, truncated: false })
  assert.equal(JSON.stringify(result).includes('secret'), false)
})

test('the keyword filter is case-insensitive and the limit is clamped', async () => {
  await prepare(sampleDocument())
  const { tools } = await boot()
  const read = tools.get('note_board_read_notes')
  const filtered = await read.execute({ keyword: 'REFRESHTOKEN' }, {})
  assert.deepEqual(
    filtered.notes.map((note) => note.id),
    ['n-open-pinned'],
  )
  const limited = await read.execute({ limit: 1 }, {})
  assert.equal(limited.notes.length, 1)
  assert.equal(limited.truncated, true)
  assert.equal(limited.total, 2)
  const overwide = await read.execute({ limit: 9999 }, {})
  assert.equal(overwide.notes.length, 2)
})

test('the injected context block is filtered at the source', async () => {
  await prepare(sampleDocument())
  const { contexts } = await boot()
  assert.equal(contexts.length, 1)
  const contribution = contexts[0]
  const text = typeof contribution.text === 'function' ? contribution.text({}) : contribution.text
  assert.match(text, /<note_board_context note_count="2">/)
  assert.match(text, /BASE_URL 为 \/api\/v2/)
  assert.equal(text.includes('hunter2'), false)
  assert.equal(text.includes('私密'), false)
  // Pinned first inside the block as well.
  assert.ok(text.indexOf('待排查 Bug') < text.indexOf('旧笔记'))
})

test('the context block respects the character budget', async () => {
  const document = sampleDocument()
  for (let index = 0; index < 40; index += 1) {
    document.notes.push({
      id: `n-bulk-${index}`,
      boardId: 'b-open',
      title: `批量 ${index}`,
      content: 'x'.repeat(500),
      editorMode: 'plain',
      aiLocked: false,
      pinned: false,
      order: 10 + index,
      createdAt: Date.now(),
      updatedAt: Date.now() - index,
    })
  }
  await prepare(document)
  const { contexts } = await boot()
  const text = contexts[0].text({})
  assert.match(text, /truncated="true"/)
  assert.ok(text.length < 9000)
})

test('the context block stays empty while the switch is off', async () => {
  const document = sampleDocument()
  document.settings.autoInjectContext = false
  await prepare(document)
  const { contexts } = await boot()
  assert.equal(contexts[0].text({}), '')
})

test('the panel route reads, rejects a stale revision, and writes', async () => {
  const { file } = await prepare(sampleDocument())
  const { routes } = await boot()
  assert.equal(routes.length, 1)
  const route = routes[0]
  assert.equal(route.path, '/api/note-board')
  assert.deepEqual([...route.methods], ['GET', 'POST'])

  const loaded = await route.fetch(new Request('http://127.0.0.1/api/note-board', { method: 'GET' }))
  const snapshot = await loaded.json()
  assert.equal(snapshot.ok, true)
  assert.equal(snapshot.data.rev, 3)

  const stale = await route.fetch(
    new Request('http://127.0.0.1/api/note-board', {
      method: 'POST',
      body: JSON.stringify({ rev: 2, data: snapshot.data }),
    }),
  )
  assert.equal(stale.status, 409)

  const next = JSON.parse(JSON.stringify(snapshot.data))
  next.boards[0].name = '改名后的板块'
  const saved = await route.fetch(
    new Request('http://127.0.0.1/api/note-board', {
      method: 'POST',
      body: JSON.stringify({ rev: 3, data: next }),
    }),
  )
  const body = await saved.json()
  assert.equal(body.ok, true)
  assert.equal(body.data.rev, 4)
  const onDisk = JSON.parse(await readFile(file, 'utf8'))
  assert.equal(onDisk.boards[0].name, '改名后的板块')
  assert.equal(onDisk.rev, 4)
})

test('a corrupt document is replaced instead of crashing the plugin', async () => {
  const home = await mkdtemp(join(tmpdir(), 'dsh-note-board-bad-'))
  await mkdir(join(home, 'plugins', 'dsh-note-board'), { recursive: true })
  await writeFile(join(home, 'plugins', 'dsh-note-board', 'data.json'), '{ not json', 'utf8')
  process.env.DSH_HOME = home
  const { tools } = await boot()
  const result = await tools.get('note_board_list_boards').execute({}, {})
  assert.equal(result.total, 1)
  assert.equal(typeof result.boards[0].name, 'string')
})

test('a note whose board disappeared is dropped on load', async () => {
  const document = sampleDocument()
  document.notes.push({
    id: 'n-orphan',
    boardId: 'b-missing',
    title: '孤儿',
    content: '不该留下',
    editorMode: 'plain',
    aiLocked: false,
    pinned: false,
    order: 9,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  })
  await prepare(document)
  const { routes } = await boot()
  const response = await routes[0].fetch(new Request('http://127.0.0.1/api/note-board'))
  const snapshot = await response.json()
  assert.equal(snapshot.data.notes.some((note) => note.id === 'n-orphan'), false)
})
