/**
 * Structural description of the Host services this plugin uses.
 *
 * The plugin deliberately does not import `@deepseek-ai/*` runtime packages: it
 * is shipped as a self-contained ESM bundle so one build works against every
 * DSH version that exposes the documented Cordis services below. These
 * interfaces describe exactly that public surface, which keeps `tsc` useful
 * without pinning the plugin to one core release.
 */
/** A JSON-schema node, as the tool registry accepts it. */
export interface JsonSchemaNode {
    type?: string;
    description?: string;
    enum?: readonly (string | number | boolean | null)[];
    const?: string | number | boolean | null;
    properties?: Record<string, JsonSchemaNode>;
    required?: readonly string[];
    additionalProperties?: boolean;
    items?: JsonSchemaNode;
    default?: unknown;
}
/** One content block of a tool result. */
export interface ContentBlock {
    type: string;
    text?: string;
}
/** The definition accepted by `ctx.tools.register`. */
export interface ToolDefinition {
    name: string;
    description: string;
    parameters: JsonSchemaNode;
    output: {
        schema: JsonSchemaNode;
        render: (args: unknown, value: any) => ContentBlock[];
    };
    execute: (args: any, context: ToolRunContext) => Promise<unknown> | unknown;
    presentCall?: (args: unknown) => unknown;
}
/** The execution context a tool body receives. */
export interface ToolRunContext {
    readonly signal?: AbortSignal;
    readonly agent?: unknown;
}
/** One prompt-context contribution. */
export interface PromptContext {
    readonly name: string;
    readonly order: number;
    readonly text: string | ((context: {
        scope?: unknown;
    }) => string);
}
/** One exact Fetch route below `/api`. */
export interface FetchRoute {
    readonly path: string;
    readonly methods: readonly string[];
    readonly requestBody: 'buffered' | 'stream';
    readonly fetch: (request: Request) => Promise<Response>;
}
/** The Cordis Host context this plugin is applied to. */
export interface HostContext {
    readonly tools: {
        register(definition: ToolDefinition): () => void;
    };
    readonly systemPrompt?: {
        context(context: PromptContext): () => void;
    };
    readonly connection?: {
        readonly fetch: {
            register(route: FetchRoute): () => void;
        };
    };
    inject(dependencies: readonly string[], callback: (context: HostContext) => void): () => void;
    get(name: string): unknown;
    effect(body: () => () => void | void, label?: string): () => void;
    on(event: string, listener: (...args: any[]) => void): () => void;
}
/** What the plugin exports (`name`, `inject`, `apply`). */
export interface HostPlugin {
    name: string;
    inject: readonly string[];
    apply(context: HostContext): void;
}
