/**
 * Persistence and the AI-visibility boundary of the note board.
 *
 * Everything the model can ever learn about notes goes through this class:
 * `aiBoards()`, `aiNotes()` and `contextBlock()` are the only readers that
 * produce model-facing data, and each one filters at the source. Board-level
 * and note-level locks are applied before a value leaves the store, so a locked
 * board or note never appears in a tool result or in the injected prompt
 * context — not as content, not as a title, not as an id.
 */
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { CONTEXT_CHAR_BUDGET, DATA_VERSION, MAX_CONTENT_CHARS, MAX_TITLE_CHARS, defaultSettings, } from '../model.js';
/** Stable, readable ids without a dependency: time-ordered and collision-free. */
export function createId(prefix) {
    const stamp = Date.now().toString(36);
    const random = Math.random().toString(36).slice(2, 8);
    return `${prefix}-${stamp}${random}`;
}
function isRecord(value) {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}
function text(value, limit) {
    if (typeof value !== 'string')
        return '';
    return value.length > limit ? value.slice(0, limit) : value;
}
function timestamp(value, fallback) {
    return typeof value === 'number' && Number.isFinite(value) && value > 0 ? Math.floor(value) : fallback;
}
function bool(value, fallback) {
    return typeof value === 'boolean' ? value : fallback;
}
function editorMode(value, fallback) {
    return value === 'plain' || value === 'markdown' ? value : fallback;
}
/** Normalize whatever was on disk (or arrived from a panel) into a valid document. */
export function sanitizeData(raw, now = Date.now()) {
    const source = isRecord(raw) ? raw : {};
    const boards = [];
    const notes = [];
    const boardIds = new Set();
    const noteIds = new Set();
    const rawBoards = Array.isArray(source.boards) ? source.boards : [];
    for (const [index, entry] of rawBoards.entries()) {
        if (!isRecord(entry))
            continue;
        let id = text(entry.id, 120);
        if (id === '' || boardIds.has(id))
            id = createId('board');
        boardIds.add(id);
        boards.push({
            id,
            name: text(entry.name, 80).trim() || `Board ${index + 1}`,
            aiLocked: bool(entry.aiLocked, false),
            order: typeof entry.order === 'number' && Number.isFinite(entry.order) ? entry.order : index,
            scope: entry.scope === 'workspace' ? 'workspace' : 'global',
            workspacePath: typeof entry.workspacePath === 'string' ? entry.workspacePath : undefined,
            createdAt: timestamp(entry.createdAt, now),
            updatedAt: timestamp(entry.updatedAt, now),
        });
    }
    if (boards.length === 0) {
        boards.push({
            id: createId('board'),
            name: '工作区便签',
            aiLocked: false,
            order: 0,
            scope: 'global',
            createdAt: now,
            updatedAt: now,
        });
    }
    const rawNotes = Array.isArray(source.notes) ? source.notes : [];
    for (const [index, entry] of rawNotes.entries()) {
        if (!isRecord(entry))
            continue;
        const boardId = text(entry.boardId, 120);
        // A note whose board is gone would be unreachable and un-deletable.
        if (!boardIds.has(boardId))
            continue;
        let id = text(entry.id, 120);
        if (id === '' || noteIds.has(id))
            id = createId('note');
        noteIds.add(id);
        notes.push({
            id,
            boardId,
            title: text(entry.title, MAX_TITLE_CHARS),
            content: text(entry.content, MAX_CONTENT_CHARS),
            editorMode: editorMode(entry.editorMode, 'markdown'),
            aiLocked: bool(entry.aiLocked, false),
            pinned: bool(entry.pinned, false),
            order: typeof entry.order === 'number' && Number.isFinite(entry.order) ? entry.order : index,
            createdAt: timestamp(entry.createdAt, now),
            updatedAt: timestamp(entry.updatedAt, now),
        });
    }
    const rawSettings = isRecord(source.settings) ? source.settings : {};
    const settings = {
        boardMode: rawSettings.boardMode === 'minimal' ? 'minimal' : defaultSettings().boardMode,
        activeBoardId: typeof rawSettings.activeBoardId === 'string' && boardIds.has(rawSettings.activeBoardId)
            ? rawSettings.activeBoardId
            : null,
        showQuickSwitcher: bool(rawSettings.showQuickSwitcher, true),
        autoInjectContext: bool(rawSettings.autoInjectContext, false),
        defaultEditorMode: editorMode(rawSettings.defaultEditorMode, 'markdown'),
        defaultAiLocked: bool(rawSettings.defaultAiLocked, false),
    };
    const rev = typeof source.rev === 'number' && Number.isFinite(source.rev) ? Math.max(0, Math.floor(source.rev)) : 0;
    return { version: DATA_VERSION, rev, boards, notes, settings };
}
/** Serialized read/write access to one JSON document. */
export class NoteBoardStore {
    file;
    logger;
    data;
    queue = Promise.resolve();
    loaded = false;
    constructor(file, logger = console) {
        this.file = file;
        this.logger = logger;
        this.data = sanitizeData(null);
    }
    /** Read the document once; later calls return the memoized value. */
    async load() {
        if (this.loaded)
            return this.data;
        try {
            const raw = await readFile(this.file, 'utf8');
            this.data = sanitizeData(JSON.parse(raw));
        }
        catch (error) {
            const code = error.code;
            if (code !== 'ENOENT') {
                this.logger.warn(`note-board: cannot read ${this.file} (${String(error)}); starting from a fresh document`);
            }
            this.data = sanitizeData(null);
            this.loaded = true;
            await this.persist();
            return this.data;
        }
        this.loaded = true;
        return this.data;
    }
    /** The whole document for the user-facing panel (locks included). */
    snapshot() {
        return this.data;
    }
    /**
     * Replace the document with a panel-supplied one.
     *
     * The revision must match the one the panel read, so a stale panel cannot
     * silently overwrite fresher edits from another window.
     */
    async replace(expectedRev, candidate) {
        if (expectedRev !== this.data.rev) {
            return { ok: false, conflict: true, data: this.data };
        }
        const next = sanitizeData(candidate);
        next.rev = this.data.rev + 1;
        this.data = next;
        await this.persist();
        return { ok: true, data: this.data };
    }
    /** Boards the model may see: board-level lock off. */
    aiBoards() {
        const counts = new Map();
        for (const note of this.data.notes) {
            if (note.aiLocked)
                continue;
            counts.set(note.boardId, (counts.get(note.boardId) ?? 0) + 1);
        }
        return this.data.boards
            .filter((board) => board.aiLocked === false)
            .slice()
            .sort((a, b) => a.order - b.order)
            .map((board) => ({
            id: board.id,
            name: board.name,
            noteCount: counts.get(board.id) ?? 0,
            updatedAt: board.updatedAt,
        }));
    }
    /** Notes the model may see: the board lock and the note lock both have to be off. */
    aiNotes(boardId) {
        const boards = new Map(this.data.boards.filter((board) => board.aiLocked === false).map((board) => [board.id, board]));
        const wanted = boardId === undefined ? undefined : boards.get(boardId);
        // Asking for a locked (or unknown) board answers nothing at all.
        if (boardId !== undefined && wanted === undefined)
            return [];
        return this.data.notes
            .filter((note) => note.aiLocked === false && boards.has(note.boardId))
            .filter((note) => (wanted === undefined ? true : note.boardId === wanted.id))
            .slice()
            .sort(compareForModel)
            .map((note) => ({
            id: note.id,
            boardId: note.boardId,
            boardName: boards.get(note.boardId).name,
            title: note.title,
            content: note.content,
            editorMode: note.editorMode,
            pinned: note.pinned,
            updatedAt: note.updatedAt,
        }));
    }
    /** Whether a board exists and is locked — used to answer "empty result" honestly. */
    boardLocked(boardId) {
        const board = this.data.boards.find((candidate) => candidate.id === boardId);
        return board === undefined || board.aiLocked === true;
    }
    /**
     * The optional prompt-context block.
     *
     * Pinned notes first, then most recently updated, until the character budget
     * is spent; the tail is reported as truncated instead of being silently cut.
     */
    contextBlock() {
        const notes = this.aiNotes();
        if (notes.length === 0)
            return { text: '', noteCount: 0, truncated: false, totalNotes: 0 };
        const parts = [];
        let spent = 0;
        let included = 0;
        for (const note of notes) {
            const block = renderNoteBlock(note);
            if (spent + block.length > CONTEXT_CHAR_BUDGET)
                break;
            parts.push(block);
            spent += block.length;
            included += 1;
        }
        const truncated = included < notes.length;
        const head = `<note_board_context note_count="${included}"${truncated ? ' truncated="true"' : ''}>`;
        const text = [head, ...parts, '</note_board_context>'].join('\n');
        return { text, noteCount: included, truncated, totalNotes: notes.length };
    }
    persist() {
        const run = async () => {
            const body = `${JSON.stringify(this.data, null, 2)}\n`;
            await mkdir(dirname(this.file), { recursive: true });
            const temporary = `${this.file}.${process.pid}.tmp`;
            await writeFile(temporary, body, 'utf8');
            await rename(temporary, this.file);
        };
        const next = this.queue.then(run, run);
        this.queue = next.catch(() => undefined);
        return next;
    }
}
/** Model-facing ordering: pinned first, then most recent. */
function compareForModel(a, b) {
    if (a.pinned !== b.pinned)
        return a.pinned ? -1 : 1;
    if (b.updatedAt !== a.updatedAt)
        return b.updatedAt - a.updatedAt;
    return a.order - b.order;
}
/** One `<note>` element of the context block. */
function renderNoteBlock(note) {
    const title = note.title.trim() === '' ? '' : ` title="${escapeAttribute(note.title)}"`;
    return [
        `  <note board="${escapeAttribute(note.boardName)}"${title} mode="${note.editorMode}">`,
        indentText(note.content, '    '),
        '  </note>',
    ].join('\n');
}
function escapeAttribute(value) {
    return value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
function indentText(value, prefix) {
    return value
        .split('\n')
        .map((line) => `${prefix}${line}`)
        .join('\n');
}
