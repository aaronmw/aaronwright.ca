// Refresh the development picker from the stylesheets loaded by this portfolio.
// Only names and supported style combinations are written to the catalog.
import { readFile, writeFile } from 'node:fs/promises'

const layout = await readFile(new URL('../app/layout.tsx', import.meta.url), 'utf8')
const kitUrl = layout.match(/https:\/\/kit\.fontawesome\.com\/[a-z0-9]+\.css/)?.[0]
if (!kitUrl) throw new Error('Portfolio kit stylesheet missing')
async function css(url) {
  const response = await fetch(url, { headers: { Referer: 'https://aaronwright-dot-ca.localhost/' } })
  if (!response.ok) throw new Error(`Kit stylesheet returned ${response.status}`)
  return response.text()
}
const imports = Array.from((await css(kitUrl)).matchAll(/@import url\(([^)]+)\)/g), match => match[1])
const releaseUrl = imports.find(url => url.includes('/pro-plus.min.css'))
const version = releaseUrl?.match(/\/releases\/v([\d.]+)\//)?.[1]
if (!version) throw new Error('Could not identify the Pro kit release')
const sheet = await css(releaseUrl)
const custom = await css(imports.find(url => url.includes('/custom-icons.css')))
const groups = new Map()
const aliases = new Map()
for (const match of sheet.matchAll(/([^{}]+)\{--fa:"[^"]+"\}/g)) {
  const names = Array.from(match[1].matchAll(/\.fa-([a-z0-9-]+)/g), item => item[1])
  for (const name of names) aliases.set(name, names)
}
function add(names, styles) {
  if (!styles.length) return
  const profile = styles.sort().join(' ')
  if (!groups.has(profile)) groups.set(profile, new Set())
  for (const name of names) groups.get(profile).add(name)
}
let pages = 1
for (let page = 1; page <= pages; page++) {
  const response = await fetch('https://api.fontawesome.com', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      query: `{release(version:"${version}"){iconsPaginated(page:${page},pageSize:500){totalPageCount icons{id familyStylesByLicense{pro{family style}}}}}}`,
    }),
  })
  const result = await response.json()
  if (result.errors) throw new Error(JSON.stringify(result.errors))
  const { totalPageCount, icons } = result.data.release.iconsPaginated
  pages = totalPageCount
  for (const { id, familyStylesByLicense } of icons) {
    const names = aliases.get(id)
    if (names)
      add(
        names,
        familyStylesByLicense.pro.map(({ family, style }) =>
          style === 'brands' || family === 'brands' ? 'brands/regular' : family + '/' + style,
        ),
      )
  }
}
add(
  Array.from(custom.matchAll(/\.fa-kit\.fa-([a-z0-9-]+)\{/g), match => match[1]),
  ['kit/regular'],
)
const profiles = Object.fromEntries(
  [...groups.entries()].sort().map(([key, names]) => [key, [...names].sort().join(' ')]),
)
await writeFile(
  new URL('../components/one-pager/buttonIconCatalog.json', import.meta.url),
  JSON.stringify(profiles, null, 2) + '\n',
)
console.log(`Updated ${groups.size} icon style profiles for kit release ${version}`)
