const fs = require('node:fs')
const path = require('node:path')

// Turbopack can't apply loaders inside additional roots. Each query is one TS
// module, compiled in the app and tracked against the linked checkout for HMR.
module.exports = function devPanelSource() {
  const { source } = this.getOptions()
  const directory = path.resolve(this.rootContext, source, 'src')
  const name = new URLSearchParams(this.resourceQuery.slice(1)).get('panelModule')
  const file = path.resolve(directory, name)
  if (!file.startsWith(directory + path.sep) || !file.endsWith('.ts')) throw new Error('Invalid dev-panel source')
  this.addDependency(file)
  let code = fs.readFileSync(file, 'utf8')
  // The package's ESM specifiers use the published .js suffix in TypeScript.
  const imports = require('typescript').preProcessFile(code, true).importedFiles
  for (const { fileName, pos, end } of imports.reverse()) {
    if (!/^\.\.?\//.test(fileName)) continue
    const target = path.posix.join(path.posix.dirname(name), fileName.replace(/\.js$/, '.ts'))
    const request = './dev-panel-source.cjs?panelModule=' + encodeURIComponent(target)
    code = code.slice(0, pos + 1) + request + code.slice(end + 1)
  }
  return code
}
