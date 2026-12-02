const { createHash } = require('node:crypto')
const { existsSync, mkdirSync, realpathSync, symlinkSync } = require('node:fs')
const { homedir, networkInterfaces } = require('node:os')
const path = require('node:path')
const { PHASE_DEVELOPMENT_SERVER } = require('next/constants')

const lanDevOrigins = Object.values(networkInterfaces())
  .flatMap(addresses => addresses ?? [])
  .filter(({ family, internal }) => family === 'IPv4' && !internal)
  .map(({ address }) => address)

function localDevPanel(phase) {
  if (phase !== PHASE_DEVELOPMENT_SERVER || process.env.CI) return {}
  const checkout = path.resolve(
    __dirname, process.env.DEV_PANEL_PATH || path.join(homedir(), 'Projects', 'dev-panel'),
  )
  const entries = ['src/index.ts', 'src/editable-copy.ts', 'src/panel.css']
  if (!entries.every(file => existsSync(path.join(checkout, file)))) return {}

  const root = realpathSync(checkout)
  let source = path.relative(__dirname, root).split(path.sep).join('/')
  const external = source === '..' || source.startsWith('../') || path.isAbsolute(source)
  if (external) {
    // An additional Turbopack root is reachable only through a symlink.
    // Keep the link in the worktree's cache and the installed release intact.
    const id = createHash('sha256').update(root).digest('hex').slice(0, 16)
    source = `node_modules/.cache/dev-panel-${id}`
    const link = path.join(__dirname, source)
    mkdirSync(path.dirname(link), { recursive: true })
    try {
      symlinkSync(root, link, 'junction')
    } catch (error) {
      if (error.code !== 'EEXIST' || realpathSync(link) !== root) throw error
    }
  }
  const sourceModule = './scripts/dev-panel-source.cjs?panelModule='
  return {
    turbopack: {
      root: __dirname,
      rules: {
        'dev-panel-source.cjs': {
          condition: { query: /[?&]panelModule=/ },
          loaders: [{ loader: require.resolve('./scripts/dev-panel-source.cjs'), options: { source } }],
          as: '*.ts',
        },
      },
      resolveAlias: {
        '@aaronmw/dev-panel': sourceModule + 'index.ts',
        '@aaronmw/dev-panel/editable-copy': sourceModule + 'editable-copy.ts',
        '@aaronmw/dev-panel/style.css': `./${source}/src/panel.css`,
      },
    },
    ...(external && { experimental: { turbopackAdditionalRoots: { devPanel: { path: root } } } }),
  }
}

module.exports = phase => ({
  ...localDevPanel(phase),
  allowedDevOrigins: [
    ...(process.env.BOOTSTRAPPER_PREVIEW_HOST ? [process.env.BOOTSTRAPPER_PREVIEW_HOST] : []),
    'aaronwright-dot-ca.localhost',
    '127.0.0.1',
    ...lanDevOrigins,
  ],
  reactStrictMode: false,
  reactCompiler: true,
  async redirects() {
    return [
      ...['projects', 'slides'].map(prefix => ({
        source: `/${prefix}/:path+`,
        destination: '/work/:path+',
        permanent: true,
      })),
      ...['projects', 'slides'].map(prefix => ({
        source: `/${prefix}`,
        destination: '/work',
        permanent: true,
      })),
    ]
  },
})
