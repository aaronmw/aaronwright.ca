// Additional Turbopack roots supply plain, prebuilt CSS without a project-local
// PostCSS filename. Leave their relative imports for Turbopack to resolve and watch.
const tailwind = require('@tailwindcss/postcss')

module.exports = options => ({
  postcssPlugin: 'portfolio-dev-tailwind',
  async Once(root, { postcss, result }) {
    if (!result.opts.from) return
    const transformed = await postcss([tailwind(options)]).process(root, result.opts)
    result.messages.push(...transformed.messages)
  },
})
