const path = require('node:path')
const localDevPanel = require('./local-dev-panel.cjs')

// Include the package in the site's existing Tailwind compilation in development.
// A separate JS import of its CSS would leave @source and @theme disconnected.
module.exports = () => ({
  postcssPlugin: 'portfolio-dev-panel',
  Once(root, { postcss, result }) {
    const entry = root.nodes.find(node =>
      node.type === 'atrule' && node.name === 'import' && /^['"]tailwindcss['"]/.test(node.params),
    )
    if (!entry || !result.opts.from) return
    const project = path.resolve(__dirname, '..')
    const panel = localDevPanel(project)
    const css = panel
      ? path.relative(path.dirname(result.opts.from), path.join(project, panel.source, 'dist/panel.css'))
      : '@aaronmw/dev-panel/style.css'
    root.insertAfter(entry, postcss.atRule({ name: 'import', params: JSON.stringify(css) }))
  },
})
