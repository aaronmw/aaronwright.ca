import diff from 'fast-diff'
import { copyCaretFromPoint } from '@aaronmw/dev-panel/editable-copy'
import type { MouseEvent } from 'react'

/** Keep the same insertion point when the editor reveals Markdown punctuation. */
function sourceCaretOffset(display: string, source: string, offset: number, preferRight: boolean) {
  if (display === source) return offset
  let visible = 0
  let authored = 0
  for (const [operation, text] of diff(display.replaceAll('\u00a0', ' '), source.replaceAll('\u00a0', ' '))) {
    const end = visible + (operation === diff.INSERT ? 0 : text.length)
    if (operation !== diff.INSERT && (offset < end || (offset === end && !preferRight))) {
      return authored + (operation === diff.EQUAL ? offset - visible : 0)
    }
    visible = end
    if (operation !== diff.DELETE) authored += text.length
  }
  return authored
}

/** Retain display-only nonbreaking word pairs while editing their ordinary source spaces. */
export function copyNoWrapRanges(display: string, source: string) {
  const normalized = source.replace(/\r\n?/g, '\n')
  return Array.from(display.matchAll(/\S+(?:\u00a0\S+)+/g), match => ({
    start: sourceCaretOffset(display, normalized, match.index, true),
    end: sourceCaretOffset(display, normalized, match.index + match[0].length, false),
  }))
}

export function copyCaretAtClick(event: MouseEvent<HTMLElement>, source: string) {
  const control = event.currentTarget
  const label = control.querySelector<HTMLElement>('[data-copy-label]') ?? control
  const display = label.textContent ?? ''
  const project = control.dataset.copyProject
  // The package resolves ordinary text and identifiable Markdown leaves directly.
  if (!project) {
    const caret = copyCaretFromPoint(label, source, event)
    if (caret !== undefined) return caret
  }
  const index = copyCaretFromPoint(label, display, event)
  if (index === undefined) {
    const target = event.target
    return target && target instanceof Element && !target.contains(label) &&
      (label.compareDocumentPosition(target) & Node.DOCUMENT_POSITION_PRECEDING) ? 0 : source.length
  }
  if (project && source.includes('{project}')) {
    // A generated project name has two editable boundaries in the template.
    let shift = 0
    for (const token of Array.from(source.matchAll(/\{project\}/g))) {
      const start = token.index + shift
      if (index <= start) break
      if (index < start + project.length) {
        return token.index + (index - start < project.length / 2 ? 0 : token[0].length)
      }
      shift += project.length - token[0].length
    }
    return index - shift
  }
  return sourceCaretOffset(display, source.replace(/\r\n?/g, '\n'), index, index < display.length)
}
