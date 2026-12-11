/**
 * The panel stylesheet.
 *
 * Three rules shape it: every colour comes from a host theme token (so Dark and
 * Light need no second stylesheet), nothing animates — the sidebar is a
 * high-frequency surface and every state change is an instant swap — and the
 * card language is a flat hairline border on a slightly raised fill.
 */

/** Id of the injected style element, so a hot reload replaces instead of stacking. */
export const STYLE_ELEMENT_ID = 'dsh-note-board-style'

/** The whole stylesheet, scoped under `.dnb-root`. */
export const STYLESHEET = `
.dnb-root {
  --dnb-bg: var(--dsw-alias-bg-base, #101014);
  --dnb-surface: var(--dsw-alias-bg-layer-1, #17171b);
  --dnb-surface-2: var(--dsw-alias-bg-layer-2, #1e1e24);
  --dnb-overlay: var(--dsw-alias-bg-overlay, #202027);
  --dnb-border: var(--dsw-alias-border-l1, #2b2b33);
  --dnb-border-strong: var(--dsw-alias-border-l2, #3d3d47);
  --dnb-text: var(--dsw-alias-label-primary, #ececf1);
  --dnb-muted: var(--dsw-alias-label-secondary, #9a9aa6);
  --dnb-accent: var(--dsw-alias-brand-primary, #4d6bfe);
  --dnb-warn: var(--dsw-alias-state-warn-primary, #d8a13f);
  --dnb-danger: var(--dsw-alias-state-error-primary, #e5534b);
  --dnb-ok: var(--dsw-alias-state-success-primary, #3fb950);
  --dnb-idle: var(--dsw-alias-state-idle-primary, #6f6f7a);
  --dnb-radius: 8px;
  --dnb-radius-sm: 6px;
  --dnb-mono: ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, "Liberation Mono", monospace;

  display: flex;
  flex-direction: column;
  flex: 1 1 auto;
  min-height: 0;
  height: 100%;
  overflow: hidden;
  background: var(--dnb-bg);
  color: var(--dnb-text);
  font-family: inherit;
  font-size: 12.5px;
  line-height: 1.55;
  transition: none;
}

.dnb-root *,
.dnb-root *::before,
.dnb-root *::after {
  box-sizing: border-box;
  transition: none !important;
  animation: none !important;
}

.dnb-root button {
  font: inherit;
  color: inherit;
  background: none;
  border: 0;
  padding: 0;
  cursor: pointer;
}

.dnb-root button:disabled {
  cursor: not-allowed;
  opacity: 0.45;
}

.dnb-root input,
.dnb-root textarea {
  font: inherit;
  color: var(--dnb-text);
  background: var(--dnb-surface-2);
  border: 1px solid var(--dnb-border);
  border-radius: var(--dnb-radius-sm);
  padding: 4px 7px;
  outline: none;
}

.dnb-root input:focus,
.dnb-root textarea:focus {
  border-color: var(--dnb-border-strong);
}

.dnb-root ::-webkit-scrollbar { width: 8px; height: 8px; }
.dnb-root ::-webkit-scrollbar-thumb { background: var(--dnb-border-strong); border-radius: 8px; }
.dnb-root ::-webkit-scrollbar-track { background: transparent; }

/* ---------- top bar ---------- */

.dnb-topbar {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 8px 8px 6px;
  border-bottom: 1px solid var(--dnb-border);
  background: var(--dsw-specific-sidebar-fill, var(--dnb-bg));
  flex: 0 0 auto;
}

.dnb-topbar-row {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.dnb-topbar-title {
  flex: 1 1 auto;
  min-width: 0;
  font-weight: 600;
  font-size: 12.5px;
  letter-spacing: 0.01em;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.dnb-spacer { flex: 1 1 auto; }

.dnb-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 22px;
  padding: 0 8px;
  border: 1px solid var(--dnb-border);
  border-radius: var(--dnb-radius-sm);
  background: var(--dnb-surface);
  color: var(--dnb-text);
  white-space: nowrap;
  font-size: 12px;
}

.dnb-btn:hover:not(:disabled) { border-color: var(--dnb-border-strong); }
.dnb-btn-primary {
  background: var(--dnb-accent);
  border-color: transparent;
  color: #fff;
  font-weight: 500;
}
.dnb-btn-primary:hover:not(:disabled) { border-color: transparent; filter: brightness(1.06); }

.dnb-icon-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  border-radius: var(--dnb-radius-sm);
  color: var(--dnb-muted);
  border: 1px solid transparent;
  flex: 0 0 auto;
}

.dnb-icon-btn:hover:not(:disabled) {
  color: var(--dnb-text);
  background: var(--dnb-surface-2);
  border-color: var(--dnb-border);
}

.dnb-icon-btn[data-active='true'] {
  color: var(--dnb-text);
  border-color: var(--dnb-border-strong);
  background: var(--dnb-surface-2);
}

.dnb-icon-btn[data-locked='true'] { color: var(--dnb-warn); }
.dnb-icon-btn[data-locked='true']:hover { border-color: var(--dnb-warn); }

.dnb-search {
  flex: 1 1 auto;
  min-width: 0;
  height: 22px;
  font-size: 12px;
}

.dnb-toggle {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 22px;
  padding: 0 7px;
  border: 1px solid var(--dnb-border);
  border-radius: var(--dnb-radius-sm);
  background: var(--dnb-surface);
  color: var(--dnb-muted);
  font-size: 11.5px;
  white-space: nowrap;
}

.dnb-toggle[data-on='true'] {
  color: var(--dnb-text);
  border-color: var(--dnb-border-strong);
  background: var(--dnb-surface-2);
}

.dnb-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--dnb-idle);
  flex: 0 0 auto;
}
.dnb-toggle[data-on='true'] .dnb-dot { background: var(--dnb-ok); }

.dnb-seg {
  display: inline-flex;
  border: 1px solid var(--dnb-border);
  border-radius: var(--dnb-radius-sm);
  overflow: hidden;
  flex: 0 0 auto;
}

.dnb-seg button {
  padding: 2px 8px;
  font-size: 11.5px;
  color: var(--dnb-muted);
  background: var(--dnb-surface);
}

.dnb-seg button[data-on='true'] {
  color: var(--dnb-text);
  background: var(--dnb-surface-2);
  font-weight: 500;
}

/* ---------- shared body ---------- */

.dnb-body {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  padding: 8px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.dnb-empty {
  margin: auto;
  padding: 24px 12px;
  color: var(--dnb-muted);
  text-align: center;
  font-size: 12px;
  line-height: 1.7;
}

.dnb-hint {
  color: var(--dnb-muted);
  font-size: 11px;
}

/* ---------- boards home ---------- */

.dnb-board-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
  gap: 8px;
}

.dnb-board-card {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 8px 9px;
  min-height: 84px;
  border: 1px solid var(--dnb-border);
  border-radius: var(--dnb-radius);
  background: var(--dnb-surface);
  text-align: left;
}

.dnb-board-card:hover { border-color: var(--dnb-border-strong); }

.dnb-board-card[data-locked='true'] {
  border-left: 2px solid var(--dnb-warn);
  padding-left: 8px;
}

.dnb-board-card-head {
  display: flex;
  align-items: flex-start;
  gap: 4px;
}

.dnb-board-card-name {
  flex: 1 1 auto;
  min-width: 0;
  font-weight: 600;
  font-size: 12.5px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.dnb-board-card-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  align-items: center;
  margin-top: auto;
}

.dnb-badge {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 0 5px;
  height: 16px;
  border-radius: 4px;
  font-size: 10.5px;
  color: var(--dnb-muted);
  background: var(--dnb-surface-2);
  border: 1px solid var(--dnb-border);
  white-space: nowrap;
}

.dnb-badge[data-tone='warn'] { color: var(--dnb-warn); border-color: color-mix(in srgb, var(--dnb-warn) 45%, transparent); }
.dnb-badge[data-tone='ok'] { color: var(--dnb-ok); border-color: color-mix(in srgb, var(--dnb-ok) 40%, transparent); }

.dnb-board-card-time {
  font-size: 10.5px;
  color: var(--dnb-muted);
}

/* ---------- sub-board view ---------- */

.dnb-subboard {
  display: flex;
  flex: 1 1 auto;
  min-height: 0;
}

.dnb-switcher {
  flex: 0 0 108px;
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 8px 6px;
  border-right: 1px solid var(--dnb-border);
  overflow-y: auto;
  background: var(--dnb-surface);
}

.dnb-switcher-item {
  display: flex;
  align-items: center;
  gap: 4px;
  width: 100%;
  padding: 3px 6px;
  border-radius: var(--dnb-radius-sm);
  color: var(--dnb-muted);
  font-size: 11.5px;
  text-align: left;
  border: 1px solid transparent;
}

.dnb-switcher-item span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.dnb-switcher-item:hover { color: var(--dnb-text); background: var(--dnb-surface-2); }

.dnb-switcher-item[data-on='true'] {
  color: var(--dnb-text);
  background: var(--dnb-surface-2);
  border-color: var(--dnb-border-strong);
  font-weight: 500;
}

.dnb-switcher-item[data-locked='true']::after {
  content: "";
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: var(--dnb-warn);
  flex: 0 0 auto;
}

.dnb-main {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  flex-direction: column;
  min-height: 0;
}

.dnb-subheader {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 8px;
  border-bottom: 1px solid var(--dnb-border);
  flex: 0 0 auto;
}

.dnb-subheader-title {
  flex: 1 1 auto;
  min-width: 0;
  font-weight: 600;
  font-size: 12.5px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  cursor: text;
}

.dnb-rename-input {
  flex: 1 1 auto;
  min-width: 0;
  height: 22px;
}

/* ---------- notes ---------- */

.dnb-note-list {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  padding: 8px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.dnb-note {
  position: relative;
  display: flex;
  flex-direction: column;
  border: 1px solid var(--dnb-border);
  border-radius: var(--dnb-radius);
  background: var(--dnb-surface);
  overflow: hidden;
}

.dnb-note:hover { border-color: var(--dnb-border-strong); }

.dnb-note[data-locked='true'] {
  border-left: 2px solid var(--dnb-warn);
}

.dnb-note[data-dragging='true'] { opacity: 0.55; }

.dnb-note-head {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 5px 6px 4px;
  border-bottom: 1px solid transparent;
}

.dnb-note:hover .dnb-note-head { border-bottom-color: var(--dnb-border); }

.dnb-drag {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 14px;
  height: 20px;
  color: var(--dnb-idle);
  cursor: grab;
  flex: 0 0 auto;
  user-select: none;
}

.dnb-note-title {
  flex: 1 1 auto;
  min-width: 0;
  height: 20px;
  padding: 0 4px;
  font-size: 12px;
  font-weight: 600;
  background: transparent;
  border: 1px solid transparent;
  border-radius: 4px;
  overflow: hidden;
  text-overflow: ellipsis;
}

.dnb-note-title:hover { border-color: var(--dnb-border); }
.dnb-note-title:focus { border-color: var(--dnb-border-strong); background: var(--dnb-surface-2); }

.dnb-note-title::placeholder { color: var(--dnb-idle); font-weight: 400; }

.dnb-note-body {
  position: relative;
  padding: 6px 9px 8px;
  cursor: text;
  min-height: 26px;
  max-height: 420px;
  overflow-y: auto;
}

.dnb-note-textarea {
  width: 100%;
  min-height: 62px;
  max-height: 420px;
  resize: vertical;
  background: transparent;
  border: 1px solid transparent;
  border-radius: var(--dnb-radius-sm);
  padding: 2px 4px;
  font-family: var(--dnb-mono);
  font-size: 12px;
  line-height: 1.6;
}

.dnb-note-textarea:hover { border-color: var(--dnb-border); }
.dnb-note-textarea:focus { border-color: var(--dnb-border-strong); background: var(--dnb-surface-2); }

.dnb-note-footer {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 3px 8px 5px;
  font-size: 10.5px;
  color: var(--dnb-muted);
}

.dnb-note-footer .dnb-sep::before { content: "·"; margin-right: 6px; color: var(--dnb-idle); }

.dnb-ask {
  position: absolute;
  z-index: 4;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 22px;
  padding: 0 8px;
  border-radius: 999px;
  background: var(--dnb-overlay);
  border: 1px solid var(--dnb-border-strong);
  color: var(--dnb-text);
  font-size: 11.5px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.28);
}

/* ---------- markdown ---------- */

.dnb-md { font-size: 12.5px; line-height: 1.62; word-break: break-word; }
.dnb-md > *:first-child { margin-top: 0; }
.dnb-md > *:last-child { margin-bottom: 0; }
.dnb-md h1, .dnb-md h2, .dnb-md h3, .dnb-md h4, .dnb-md h5, .dnb-md h6 {
  margin: 10px 0 4px;
  font-weight: 600;
  line-height: 1.4;
}
.dnb-md h1 { font-size: 15px; }
.dnb-md h2 { font-size: 14px; }
.dnb-md h3 { font-size: 13px; }
.dnb-md h4, .dnb-md h5, .dnb-md h6 { font-size: 12.5px; }
.dnb-md p { margin: 5px 0; }
.dnb-md ul, .dnb-md ol { margin: 5px 0; padding-left: 18px; }
.dnb-md li { margin: 2px 0; }
.dnb-md blockquote {
  margin: 6px 0;
  padding: 2px 0 2px 9px;
  border-left: 2px solid var(--dnb-border-strong);
  color: var(--dnb-muted);
}
.dnb-md hr { border: 0; border-top: 1px solid var(--dnb-border); margin: 8px 0; }
.dnb-md a { color: var(--dnb-accent); text-decoration: none; }
.dnb-md a:hover { text-decoration: underline; }
.dnb-md code {
  font-family: var(--dnb-mono);
  font-size: 11.5px;
  padding: 1px 4px;
  border-radius: 4px;
  background: var(--dnb-surface-2);
  border: 1px solid var(--dnb-border);
}
.dnb-md strong { font-weight: 600; }
.dnb-md em { font-style: italic; }
.dnb-md .dnb-md-table { width: 100%; border-collapse: collapse; margin: 6px 0; font-size: 11.5px; }
.dnb-md .dnb-md-table th, .dnb-md .dnb-md-table td {
  border: 1px solid var(--dnb-border);
  padding: 3px 6px;
  text-align: left;
}

.dnb-code-block {
  position: relative;
  margin: 6px 0;
  border: 1px solid var(--dnb-border);
  border-radius: var(--dnb-radius-sm);
  background: var(--dnb-surface-2);
  overflow: hidden;
}

.dnb-code-block pre {
  margin: 0;
  padding: 7px 9px;
  overflow-x: auto;
  font-family: var(--dnb-mono);
  font-size: 11.5px;
  line-height: 1.6;
}

.dnb-code-block pre code {
  padding: 0;
  border: 0;
  background: none;
  font-size: inherit;
}

.dnb-code-copy {
  position: absolute;
  top: 4px;
  right: 4px;
  height: 18px;
  padding: 0 6px;
  border-radius: 4px;
  font-size: 10.5px;
  color: var(--dnb-muted);
  background: var(--dnb-surface);
  border: 1px solid var(--dnb-border);
  opacity: 0;
}

.dnb-code-block:hover .dnb-code-copy { opacity: 1; }
.dnb-code-copy:hover { color: var(--dnb-text); border-color: var(--dnb-border-strong); }

/* ---------- toast / dialog ---------- */

.dnb-toast {
  position: sticky;
  bottom: 0;
  margin: 0 8px 8px;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 9px;
  border-radius: var(--dnb-radius-sm);
  border: 1px solid var(--dnb-border-strong);
  background: var(--dnb-overlay);
  color: var(--dnb-text);
  font-size: 11.5px;
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.3);
  flex: 0 0 auto;
}

.dnb-toast span { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

.dnb-dialog-backdrop {
  position: absolute;
  inset: 0;
  z-index: 20;
  background: color-mix(in srgb, var(--dnb-bg) 72%, transparent);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 12px;
}

.dnb-dialog {
  width: 100%;
  max-height: 100%;
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px;
  border-radius: var(--dnb-radius);
  border: 1px solid var(--dnb-border-strong);
  background: var(--dnb-overlay);
  box-shadow: 0 8px 28px rgba(0, 0, 0, 0.4);
}

.dnb-dialog-head {
  display: flex;
  align-items: center;
  gap: 6px;
  font-weight: 600;
  font-size: 12.5px;
}

.dnb-dialog pre {
  margin: 0;
  flex: 1 1 auto;
  min-height: 80px;
  max-height: 320px;
  overflow: auto;
  padding: 8px;
  border-radius: var(--dnb-radius-sm);
  border: 1px solid var(--dnb-border);
  background: var(--dnb-surface);
  font-family: var(--dnb-mono);
  font-size: 11px;
  line-height: 1.55;
  white-space: pre-wrap;
  word-break: break-word;
}

.dnb-menu {
  position: absolute;
  z-index: 30;
  min-width: 132px;
  padding: 3px;
  border-radius: var(--dnb-radius-sm);
  border: 1px solid var(--dnb-border-strong);
  background: var(--dnb-overlay);
  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.36);
  display: flex;
  flex-direction: column;
}

.dnb-menu button {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 4px 7px;
  border-radius: 4px;
  font-size: 11.5px;
  text-align: left;
  color: var(--dnb-text);
  white-space: nowrap;
}

.dnb-menu button:hover { background: var(--dnb-surface-2); }
.dnb-menu button[data-tone='danger'] { color: var(--dnb-danger); }
.dnb-menu .dnb-menu-label {
  padding: 4px 7px 2px;
  font-size: 10.5px;
  color: var(--dnb-muted);
}
.dnb-menu hr { border: 0; border-top: 1px solid var(--dnb-border); margin: 3px 0; }

/* ---------- composer entry button ---------- */

.dnb-open-button {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 24px;
  padding: 0 7px;
  border-radius: var(--dnb-radius-sm);
  border: 1px solid transparent;
  color: var(--dsw-alias-label-secondary, #9a9aa6);
  font-size: 11.5px;
}

.dnb-open-button:hover {
  color: var(--dsw-alias-label-primary, #ececf1);
  background: var(--dsw-alias-bg-layer-2, rgba(127, 127, 140, 0.16));
}
`
