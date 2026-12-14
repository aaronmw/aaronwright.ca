const { createHash } = require('node:crypto')
const { existsSync, mkdirSync, realpathSync, symlinkSync } = require('node:fs')
const { homedir } = require('node:os')
const path = require('node:path')

// Tailwind resolves CSS imports itself. Use the same build as Turbopack's JS aliases.
module.exports = function localDevPanel(project) {
  if (process.env.CI) return
  const checkout = path.resolve(
    project, process.env.DEV_PANEL_PATH || path.join(homedir(), 'Projects', 'dev-panel'),
  )
  const entries = ['dist/index.js', 'dist/editable-copy.js', 'dist/element-tuning.js', 'dist/panel.css']
  if (!entries.every(file => existsSync(path.join(checkout, file)))) return

  const root = realpathSync(checkout)
  let source = path.relative(project, root).split(path.sep).join('/')
  const external = source === '..' || source.startsWith('../') || path.isAbsolute(source)
  if (external) {
    const id = createHash('sha256').update(root).digest('hex').slice(0, 16)
    // An additional Turbopack root is reachable only through a symlink.
    // Keep the link in the worktree's cache and the installed release intact.
    source = `.local-packages/dev-panel-${id}`
    const link = path.join(project, source)
    mkdirSync(path.dirname(link), { recursive: true })
    try {
      symlinkSync(root, link, 'junction')
    } catch (error) {
      if (error.code !== 'EEXIST' || realpathSync(link) !== root) throw error
    }
  }
  return { source, root, external }
}
