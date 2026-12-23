import type { CopyDrafts } from '@aaronmw/dev-panel/editable-copy'
import remarkParse from 'remark-parse'
import remarkRehype from 'remark-rehype'
import { unified } from 'unified'
import { visit } from 'unist-util-visit'
import { projectAnnotations } from '../mosaic/annotations'
import type { MosaicProject } from '../mosaic/types'
import { portfolioMarkdownPlugins } from '../portfolio/presentation/PortfolioText'
import { annotationTarget } from './tuningTargets'

// Run the same pipeline as react-markdown without mounting any hidden screens.
const parser = unified()
  .use(remarkParse)
  .use(portfolioMarkdownPlugins.remarkPlugins)
  .use(remarkRehype, { allowDangerousHtml: true })
  .use(portfolioMarkdownPlugins.rehypePlugins)

function missingAcronyms(markdown: string) {
  const terms = new Set<string>()
  const tree = parser.runSync(parser.parse(markdown))
  visit(tree, 'element', node => {
    const text = node.children[0]
    if (node.properties.dataUnknownAcronym && text?.type === 'text')
      terms.add(text.value)
  })
  return terms
}

export function createAcronymReporter() {
  let previous = ''
  let cache = new Map<string, Set<string>>()
  return (
    published: ReadonlyMap<string, string>,
    drafts: CopyDrafts,
    projects: MosaicProject[],
  ) => {
    if (process.env.NODE_ENV !== 'development') return
    const locations = new Map<string, string[]>()
    const current = new Map<string, Set<string>>()
    function scan(key: string, markdown: string) {
      const terms = current.get(markdown) ?? cache.get(markdown) ?? missingAcronyms(markdown)
      current.set(markdown, terms)
      terms.forEach(term => {
        const paths = locations.get(term) ?? []
        paths.push(key)
        locations.set(term, paths)
      })
    }
    published.forEach((value, key) => scan(key, drafts[key] ?? value))
    for (const project of projects) {
      for (const { media, location, note } of projectAnnotations(project)) {
        scan(annotationTarget(project.id, media.id, location.scope, note.id), note.markdown)
      }
    }
    cache = current

    const terms = Array.from(locations.keys()).sort()
    const report = terms.map(term => `${term} — ${locations.get(term)!.sort().join(', ')}`).join('\n')
    if (report === previous) return
    previous = report
    if (!report) return
    console.groupCollapsed(`Missing acronyms in lib/portfolioAcronyms.ts — ${terms.join(', ')}`)
    console.warn(report)
    console.groupEnd()
  }
}
