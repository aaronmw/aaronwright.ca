import type { AllowElement } from 'react-markdown'

const definitions = new Map([
  ['AI', 'Artificial Intelligence'],
  ['API', 'Application Programming Interface'],
  ['CMS', 'Content Management System'],
  ['CSS', 'Cascading Style Sheets'],
  ['GIF', 'Graphics Interchange Format'],
  ['GIFs', 'Graphics Interchange Format images'],
  ['HTML', 'Hypertext Markup Language'],
  ['ID', 'Identifier'],
  ['ISED', 'Innovation, Science and Economic Development Canada'],
  ['LCD', 'Liquid Crystal Display'],
  ['MySQL', 'A relational database that uses Structured Query Language (SQL)'],
  ['PC', 'Personal Computer'],
  ['PHP', 'PHP: Hypertext Preprocessor'],
  ['PWA', 'Progressive Web App'],
  ['RFP', 'Request for Proposal'],
  ['RFPs', 'Requests for Proposals'],
  ['UI', 'User Interface'],
  ['UX', 'User Experience'],
  ['WYSIWYG', 'What You See Is What You Get'],
])

// Brand names and deliberately capitalized words in the portfolio copy.
const ignored = new Set(['AFTER', 'AGE', 'AND', 'LEGO', 'LOT'])
const acronymCandidate = /^\d*[A-Z]\d*[A-Z][A-Z0-9]*s?$/
const skipElements = new Set(['abbr', 'code', 'pre', 'kbd', 'samp', 'mark'])
type MarkdownElement = Parameters<AllowElement>[0]
type MarkdownParent = NonNullable<Parameters<AllowElement>[2]>

function annotateText(text: string, flagUnknown: boolean) {
  const children: MarkdownElement['children'] = []
  const words = /\b[A-Za-z0-9]+\b/g
  let start = 0
  for (let match = words.exec(text); match; match = words.exec(text)) {
    const term = match[0]
    const definition = definitions.get(term)
    if (!definition && (!flagUnknown || ignored.has(term) || !acronymCandidate.test(term))) continue

    if (start < match.index) children.push({ type: 'text', value: text.slice(start, match.index) })
    children.push({
      type: 'element',
      tagName: definition ? 'abbr' : 'mark',
      properties: definition
        ? { title: definition }
        : { dataUnknownAcronym: true, title: `Add a definition for ${term} in lib/portfolioAcronyms.ts` },
      children: [{ type: 'text', value: term }],
    })
    start = words.lastIndex
  }
  if (start && start < text.length) children.push({ type: 'text', value: text.slice(start) })
  return children
}

/** Annotate rendered prose after parsing, including previews of unsaved Markdown. */
export function rehypePortfolioAcronyms() {
  function visit(parent: MarkdownParent, flagUnknown: boolean) {
    for (let i = 0; i < parent.children.length; i++) {
      const child = parent.children[i]
      if (child.type === 'element' && !skipElements.has(child.tagName)) {
        // Expand known terms in link labels without flagging unfamiliar names.
        visit(child, flagUnknown && child.tagName !== 'a')
      }
      if (child.type !== 'text') continue
      const annotated = annotateText(child.value, flagUnknown)
      if (annotated.length) {
        parent.children.splice(i, 1, ...annotated)
        i += annotated.length - 1
      }
    }
  }
  return (tree: MarkdownParent) => visit(tree, process.env.NODE_ENV === 'development')
}
