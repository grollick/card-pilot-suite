/// <reference types="npm:@types/react@18.3.1" />
import * as React from 'npm:react@18.3.1'
import { parseDocument } from 'npm:htmlparser2@9.1.0'

// Turns an email body written as simple HTML into React elements, so the text is always
// escaped by React and only plain formatting survives. Anything not listed here is dropped
// (unknown tags keep their text, never their markup).
const TAGS = new Set([
  'a', 'b', 'strong', 'i', 'em', 'u', 's', 'p', 'br', 'hr', 'div', 'span', 'blockquote', 'pre', 'code',
  'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'ul', 'ol', 'li',
  'table', 'thead', 'tbody', 'tfoot', 'tr', 'th', 'td', 'img', 'small', 'sup', 'sub', 'center', 'font',
])
const VOID = new Set(['br', 'hr', 'img'])
const DROP_WITH_CONTENT = new Set(['script', 'style', 'head', 'title', 'iframe', 'object', 'embed', 'form', 'noscript', 'svg', 'template'])
const ATTRS: Record<string, string> = {
  align: 'align', valign: 'vAlign', width: 'width', height: 'height', bgcolor: 'bgColor', color: 'color', dir: 'dir',
  title: 'title', alt: 'alt', colspan: 'colSpan', rowspan: 'rowSpan', cellpadding: 'cellPadding',
  cellspacing: 'cellSpacing', border: 'border', role: 'role', face: 'face', size: 'size',
}
const STYLE_PROPS = new Set([
  'color', 'background-color', 'background', 'text-align', 'text-decoration', 'font-size', 'font-weight', 'font-style',
  'font-family', 'line-height', 'margin', 'margin-top', 'margin-bottom', 'margin-left', 'margin-right',
  'padding', 'padding-top', 'padding-bottom', 'padding-left', 'padding-right',
  'border', 'border-top', 'border-bottom', 'border-radius', 'border-collapse',
  'width', 'max-width', 'height', 'display', 'vertical-align', 'white-space', 'overflow',
])
const SAFE_STYLE_VALUE = /^[#a-z0-9(),.%\s'"/-]+$/i

export function safeLink(href: unknown): string | null {
  const value = typeof href === 'string' ? href.trim() : ''
  return /^(https?:\/\/|mailto:|tel:)/i.test(value) ? value : null
}

function styleOf(text: unknown): Record<string, string> | undefined {
  if (typeof text !== 'string' || !text.trim()) return undefined
  const out: Record<string, string> = {}
  for (const part of text.split(';')) {
    const at = part.indexOf(':')
    if (at < 1) continue
    const prop = part.slice(0, at).trim().toLowerCase()
    const value = part.slice(at + 1).trim()
    if (!STYLE_PROPS.has(prop) || !value || !SAFE_STYLE_VALUE.test(value) || /url\s*\(|expression/i.test(value)) continue
    out[prop.replace(/-([a-z])/g, (_m, c: string) => c.toUpperCase())] = value
  }
  return Object.keys(out).length ? out : undefined
}

function convert(nodes: any[], path: string): React.ReactNode[] {
  const out: React.ReactNode[] = []
  nodes.forEach((node, i) => {
    const key = `${path}.${i}`
    if (node.type === 'text') {
      if (node.data) out.push(node.data)
      return
    }
    if (node.type !== 'tag') return
    const tag = String(node.name).toLowerCase()
    if (DROP_WITH_CONTENT.has(tag)) return
    const children = convert(node.children ?? [], key)
    if (!TAGS.has(tag)) {
      out.push(...children)
      return
    }
    const props: Record<string, unknown> = { key }
    const attribs: Record<string, string> = node.attribs ?? {}
    for (const [name, value] of Object.entries(attribs)) {
      const known = ATTRS[name.toLowerCase()]
      if (known) props[known] = value
    }
    const style = styleOf(attribs.style)
    if (style) props.style = style
    if (tag === 'a') {
      const href = safeLink(attribs.href)
      if (!href) {
        out.push(...children)
        return
      }
      props.href = href
      props.target = '_blank'
      props.rel = 'noopener noreferrer'
    }
    if (tag === 'img') {
      const src = typeof attribs.src === 'string' && /^https?:\/\//i.test(attribs.src.trim()) ? attribs.src.trim() : null
      if (!src) return
      props.src = src
      props.alt = attribs.alt ?? ''
    }
    out.push(VOID.has(tag) ? React.createElement(tag, props) : React.createElement(tag, props, ...children))
  })
  return out
}

/** The body as React elements. Text is escaped; scripts, forms, embeds, handlers and odd links never get through. */
export function htmlToReact(html: unknown): React.ReactNode[] {
  if (typeof html !== 'string' || !html.trim()) return []
  return convert(parseDocument(html).children as any[], 'n')
}

/** The plain words of the body, for the inbox preview line. */
export function htmlToText(html: unknown, max = 140): string {
  if (typeof html !== 'string') return ''
  const walk = (nodes: any[]): string =>
    nodes.map((n) => (n.type === 'text' ? n.data : n.type === 'tag' && !DROP_WITH_CONTENT.has(String(n.name).toLowerCase()) ? ` ${walk(n.children ?? [])} ` : '')).join('')
  return walk(parseDocument(html).children as any[]).replace(/\s+/g, ' ').trim().slice(0, max)
}
