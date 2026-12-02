const { existsSync } = require('node:fs')
const path = require('node:path')

// This local preview has a copy of the exact archive pinned in pnpm-lock.yaml.
const archive = 'node_modules/.cache/one-pager-preview/aaronmw-dev-panel-0.1.0.tgz'
if (
  process.env.BOOTSTRAPPER_PREVIEW_HOST === 'one-pager.aaronwright-dot-ca.localhost' &&
  existsSync(path.join(__dirname, archive))
) {
  exports.hooks = {
    updateConfig(config) {
      return {
        ...config,
        useGitBranchLockfile: true,
        overrides: { ...config.overrides, '@aaronmw/dev-panel@0.1.0': `file:${archive}` },
      }
    },
  }
}
