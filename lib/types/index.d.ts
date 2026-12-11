import type { HostContext } from './server/api.js';
/** Plugin name reported to the loader. */
export declare const name = "note-board";
/** A tool registry is the one service this plugin cannot work without. */
export declare const inject: readonly ["tools"];
/** Absolute path of the persisted document. */
export declare function dataFile(): string;
/** Register the tools, the context contribution, and the panel route. */
export declare function apply(context: HostContext): Promise<void>;
