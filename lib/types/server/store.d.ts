import { type EditorMode, type NoteBoardData } from '../model.js';
/** One note as the model is allowed to see it. */
export interface VisibleNote {
    id: string;
    boardId: string;
    boardName: string;
    title: string;
    content: string;
    editorMode: EditorMode;
    pinned: boolean;
    updatedAt: number;
}
/** One board as the model is allowed to see it. */
export interface VisibleBoard {
    id: string;
    name: string;
    noteCount: number;
    updatedAt: number;
}
/** Result of a write attempt from the panel. */
export type ReplaceResult = {
    ok: true;
    data: NoteBoardData;
} | {
    ok: false;
    conflict: true;
    data: NoteBoardData;
};
/** Stable, readable ids without a dependency: time-ordered and collision-free. */
export declare function createId(prefix: string): string;
/** Normalize whatever was on disk (or arrived from a panel) into a valid document. */
export declare function sanitizeData(raw: unknown, now?: number): NoteBoardData;
/** Serialized read/write access to one JSON document. */
export declare class NoteBoardStore {
    readonly file: string;
    private readonly logger;
    private data;
    private queue;
    private loaded;
    constructor(file: string, logger?: {
        warn(message: string): void;
    });
    /** Read the document once; later calls return the memoized value. */
    load(): Promise<NoteBoardData>;
    /** The whole document for the user-facing panel (locks included). */
    snapshot(): NoteBoardData;
    /**
     * Replace the document with a panel-supplied one.
     *
     * The revision must match the one the panel read, so a stale panel cannot
     * silently overwrite fresher edits from another window.
     */
    replace(expectedRev: number, candidate: unknown): Promise<ReplaceResult>;
    /** Boards the model may see: board-level lock off. */
    aiBoards(): VisibleBoard[];
    /** Notes the model may see: the board lock and the note lock both have to be off. */
    aiNotes(boardId?: string): VisibleNote[];
    /** Whether a board exists and is locked — used to answer "empty result" honestly. */
    boardLocked(boardId: string): boolean;
    /**
     * The optional prompt-context block.
     *
     * Pinned notes first, then most recently updated, until the character budget
     * is spent; the tail is reported as truncated instead of being silently cut.
     */
    contextBlock(): {
        text: string;
        noteCount: number;
        truncated: boolean;
        totalNotes: number;
    };
    private persist;
}
