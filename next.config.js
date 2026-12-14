const { networkInterfaces } = require('node:os')
const localDevPanel = require('./scripts/local-dev-panel.cjs')
const { PHASE_DEVELOPMENT_SERVER } = require('next/constants')

const lanDevOrigins = Object.values(networkInterfaces())
  .flatMap(addresses => addresses ?? [])
  .filter(({ family, internal }) => family === 'IPv4' && !internal)
  .map(({ address }) => address)

function panelAliases(phase) {
  if (phase !== PHASE_DEVELOPMENT_SERVER) return {}
  const panel = localDevPanel(__dirname)
  if (!panel) return {}
  const { source, root, external } = panel
  return {
    turbopack: {
      root: __dirname,
      resolveAlias: {
        '@aaronmw/dev-panel': './' + source + '/dist/index.js',
        '@aaronmw/dev-panel/element-tuning': './' + source + '/dist/element-tuning.js',
        '@aaronmw/dev-panel/editable-copy': './' + source + '/dist/editable-copy.js',
      },
    },
    ...(external && { experimental: { turbopackAdditionalRoots: { devPanel: { path: root } } } }),
  }
}

module.exports = phase => ({
  ...panelAliases(phase),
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
