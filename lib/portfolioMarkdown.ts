const MARKDOWN_FENCE_PATTERN = /(```[\s\S]*?```|~~~[\s\S]*?~~~)/g
const MARKDOWN_BLOCK_SEPARATOR_PATTERN = /(\n\s*\n)/g
const MARKDOWN_STANDALONE_LINE_PATTERN = /^\s*(?:(?:[-+*]|\d+[.)])\s+|>\s*)/

function bindLastTwoTokens(value: string) {
  return value.replace(/(\S)[\t\r\n ]+(\S+)(\s*)$/, '$1&nbsp;$2$3')
}

export function transformPortfolioMarkdown(markdown: string) {
  return markdown
    .split(MARKDOWN_FENCE_PATTERN)
    .map((segment, fenceIndex) => {
      if (fenceIndex % 2 === 1) {
        return segment
      }

      return segment
        .split(MARKDOWN_BLOCK_SEPARATOR_PATTERN)
        .map(block => {
          if (!block.trim()) {
            return block
          }

          const lines = block.split('\n')
          const isStandaloneLineBlock = lines
            .filter(line => line.trim())
            .every(line => MARKDOWN_STANDALONE_LINE_PATTERN.test(line))

          return isStandaloneLineBlock
            ? lines.map(bindLastTwoTokens).join('\n')
            : bindLastTwoTokens(block)
        })
        .join('')
    })
    .join('')
}
