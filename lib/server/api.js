/**
 * Structural description of the Host services this plugin uses.
 *
 * The plugin deliberately does not import `@deepseek-ai/*` runtime packages: it
 * is shipped as a self-contained ESM bundle so one build works against every
 * DSH version that exposes the documented Cordis services below. These
 * interfaces describe exactly that public surface, which keeps `tsc` useful
 * without pinning the plugin to one core release.
 */
export {};
