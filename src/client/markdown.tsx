/**
 * A small, deliberately boring Markdown renderer.
 *
 * It builds React elements only: no HTML string ever reaches the DOM, and links
 * are limited to `http(s)`/`mailto`, so a note can never inject markup into the
 * host page. Supported syntax is the subset a note actually uses — headings,
 * lists, quotes, tables, rules, emphasis, inline code, and fenced code with a
 * copy button.
 */
import * as React from 'react'

/** Props of {@link MarkdownView}. */
export interface MarkdownViewProps {
  text: string
}

const INLINE_PATTERN = /(`[^`\n]+`)|(\*\*[^*\n]+\*\*)|(__[^_\n]+__)|(\*[^*\n]+\*)|(_[^_\n]+_)|(~~[^~\n]+~~)|(\[[^\]\n]*\]\([^)\s]+\))/

/** Render one inline fragment as an array of nodes. */
function renderInline(text: string, keyPrefix: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = []
  let rest = text
  let index = 0
  while (rest !== '') {
    const match = INLINE_PATTERN.exec(rest)
    if (match === null) {
      nodes.push(rest)
      break
    }
    if (match.index > 0) nodes.push(rest.slice(0, match.index))
    const token = match[0]
    const key = `${keyPrefix}-${index}`
    index += 1
    if (token.startsWith('`')) {
      nodes.push(<code key={key}>{token.slice(1, -1)}</code>)
    } else if (token.startsWith('**') || token.startsWith('__')) {
      nodes.push(<strong key={key}>{renderInline(token.slice(2, -2), key)}</strong>)
    } else if (token.startsWith('~~')) {
      nodes.push(<s key={key}>{renderInline(token.slice(2, -2), key)}</s>)
    } else if (token.startsWith('*') || token.startsWith('_')) {
      nodes.push(<em key={key}>{renderInline(token.slice(1, -1), key)}</em>)
    } else {
      const linkMatch = /^\[([^\]]*)\]\(([^)\s]+)\)$/.exec(token)
      if (linkMatch === null) {
        nodes.push(token)
      } else {
        const label = linkMatch[1]
        const href = linkMatch[2]
        const safe = /^(https?:|mailto:)/i.test(href)
        nodes.push(
          safe ? (
            <a key={key} href={href} target="_blank" rel="noreferrer noopener">
              {renderInline(label, key)}
            </a>
          ) : (
            <span key={key}>{label}</span>
          ),
        )
      }
    }
    rest = rest.slice(match.index + token.length)
  }
  return nodes
}

/** One fenced code block with its own copy control. */
function CodeBlock({ code, language }: { code: string; language: string }): React.ReactElement {
  const [copied, setCopied] = React.useState(false)
  const copy = React.useCallback(() => {
    const clipboard = typeof navigator !== 'undefined' ? navigator.clipboard : undefined
    if (clipboard === undefined || typeof clipboard.writeText !== 'function') return
    void clipboard.writeText(code).then(() => {
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1200)
    })
  }, [code])
  return (
    <div className="dnb-code-block" data-language={language}>
      <button type="button" className="dnb-code-copy" onClick={copy}>
        {copied ? '已复制' : '复制'}
      </button>
      <pre>
        <code>{code}</code>
      </pre>
    </div>
  )
}

/** True when the line opens a block other than a paragraph. */
function startsBlock(line: string): boolean {
  const trimmed = line.trim()
  if (trimmed === '') return true
  if (/^```/.test(trimmed) || /^~~~/.test(trimmed)) return true
  if (/^#{1,6}\s/.test(trimmed)) return true
  if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) return true
  if (/^>\s?/.test(trimmed)) return true
  if (/^([-*+])\s+/.test(trimmed)) return true
  if (/^\d+[.)]\s+/.test(trimmed)) return true
  return false
}

/** Split a table row into trimmed cells. */
function tableCells(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((cell) => cell.trim())
}

/** Render Markdown as React nodes. */
export function MarkdownView({ text }: MarkdownViewProps): React.ReactElement {
  const blocks = React.useMemo(() => buildBlocks(text), [text])
  return <div className="dnb-md">{blocks}</div>
}

/** Parse the document into block elements, once per text change. */
function buildBlocks(text: string): React.ReactNode[] {
  const lines = text.replace(/\r\n/g, '\n').split('\n')
  const blocks: React.ReactNode[] = []
  let cursor = 0
  let key = 0

  while (cursor < lines.length) {
    const line = lines[cursor] ?? ''
    const trimmed = line.trim()

    if (trimmed === '') {
      cursor += 1
      continue
    }

    const fence = /^(```|~~~)\s*([A-Za-z0-9_+-]*)\s*$/.exec(trimmed)
    if (fence !== null) {
      const marker = fence[1]
      const language = fence[2] ?? ''
      const body: string[] = []
      cursor += 1
      while (cursor < lines.length && (lines[cursor] ?? '').trim() !== marker) {
        body.push(lines[cursor] ?? '')
        cursor += 1
      }
      if (cursor < lines.length) cursor += 1
      blocks.push(<CodeBlock key={`block-${key}`} code={body.join('\n')} language={language} />)
      key += 1
      continue
    }

    const heading = /^(#{1,6})\s+(.*)$/.exec(trimmed)
    if (heading !== null) {
      const level = heading[1].length
      const content = renderInline(heading[2], `h-${key}`)
      const tag = `h${level}`
      blocks.push(React.createElement(tag, { key: `block-${key}` }, content))
      key += 1
      cursor += 1
      continue
    }

    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      blocks.push(<hr key={`block-${key}`} />)
      key += 1
      cursor += 1
      continue
    }

    if (/^>\s?/.test(trimmed)) {
      const body: string[] = []
      while (cursor < lines.length && /^\s*>/.test(lines[cursor] ?? '')) {
        body.push((lines[cursor] ?? '').replace(/^\s*>\s?/, ''))
        cursor += 1
      }
      blocks.push(
        <blockquote key={`block-${key}`}>{renderInline(body.join('\n'), `q-${key}`)}</blockquote>,
      )
      key += 1
      continue
    }

    if (/^([-*+])\s+/.test(trimmed)) {
      const items: string[] = []
      while (cursor < lines.length) {
        const current = lines[cursor] ?? ''
        const item = /^\s*([-*+])\s+(.*)$/.exec(current)
        if (item === null) break
        items.push(item[2])
        cursor += 1
      }
      blocks.push(
        <ul key={`block-${key}`}>
          {items.map((item, itemIndex) => (
            <li key={`li-${key}-${itemIndex}`}>{renderInline(item, `li-${key}-${itemIndex}`)}</li>
          ))}
        </ul>,
      )
      key += 1
      continue
    }

    if (/^\d+[.)]\s+/.test(trimmed)) {
      const items: string[] = []
      while (cursor < lines.length) {
        const item = /^\s*\d+[.)]\s+(.*)$/.exec(lines[cursor] ?? '')
        if (item === null) break
        items.push(item[1])
        cursor += 1
      }
      blocks.push(
        <ol key={`block-${key}`}>
          {items.map((item, itemIndex) => (
            <li key={`oli-${key}-${itemIndex}`}>{renderInline(item, `oli-${key}-${itemIndex}`)}</li>
          ))}
        </ol>,
      )
      key += 1
      continue
    }

    if (trimmed.includes('|') && /^\|?[\s:-]+\|[\s:|-]*$/.test((lines[cursor + 1] ?? '').trim())) {
      const header = tableCells(trimmed)
      cursor += 2
      const rows: string[][] = []
      while (cursor < lines.length && (lines[cursor] ?? '').trim().includes('|')) {
        rows.push(tableCells(lines[cursor] ?? ''))
        cursor += 1
      }
      blocks.push(
        <table key={`block-${key}`} className="dnb-md-table">
          <thead>
            <tr>
              {header.map((cell, cellIndex) => (
                <th key={`th-${key}-${cellIndex}`}>{renderInline(cell, `th-${key}-${cellIndex}`)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, rowIndex) => (
              <tr key={`tr-${key}-${rowIndex}`}>
                {row.map((cell, cellIndex) => (
                  <td key={`td-${key}-${rowIndex}-${cellIndex}`}>
                    {renderInline(cell, `td-${key}-${rowIndex}-${cellIndex}`)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>,
      )
      key += 1
      continue
    }

    const paragraph: string[] = []
    while (cursor < lines.length && !startsBlock(lines[cursor] ?? '')) {
      paragraph.push((lines[cursor] ?? '').trim())
      cursor += 1
    }
    if (paragraph.length === 0) {
      paragraph.push(trimmed)
      cursor += 1
    }
    blocks.push(<p key={`block-${key}`}>{renderInline(paragraph.join('\n'), `p-${key}`)}</p>)
    key += 1
  }

  return blocks
}
