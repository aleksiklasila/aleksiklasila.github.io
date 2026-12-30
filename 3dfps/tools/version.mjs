// Gives every file an address that changes with what is in it, so that no
// browser mixes old and new ones. Run it after each change, before a commit:
//   node 3dfps/tools/version.mjs
// The page compares its version with version.json, and loads itself again when
// there is a newer one.
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url)), sum = t => createHash('sha256').update(t).digest('hex').slice(0, 8)
const START = '  <!-- made by tools/version.mjs -->\n', END = '  <!-- until here -->\n'

// The page as it should be, and its version.
export function made() {
  const page = readFileSync(root + 'index.html', 'utf8'), a = page.indexOf(START), b = page.indexOf(END)
  if (a < 0 || b < a) throw Error('index.html has lost its marks')
  const files = [...readdirSync(root), ...readdirSync(root + 'lib').map(f => 'lib/' + f)].filter(f => f.endsWith('.js')).sort(), of = f => `${f}?v=${sum(readFileSync(root + f))}`
  const rest = page.slice(0, a) + page.slice(b), all = [...files, 'style.css'].map(of), version = sum(all.join() + rest)
  const map = JSON.stringify({ imports: Object.fromEntries(files.map(f => ['./' + f, './' + of(f)])) })
  const block = `${START}  <link rel="stylesheet" href="${of('style.css')}">
  <script>window.rigVersion = '${version}'</script>
  <script type="importmap">${map}</script>
  <link rel="modulepreload" href="${of('lib/three.js')}">
  <script type="module" src="${of('main.js')}"></script>
`
  return { version, page: page.slice(0, a) + block + page.slice(b) }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { version, page } = made()
  writeFileSync(root + 'index.html', page)
  writeFileSync(root + 'version.json', JSON.stringify({ version }) + '\n')
  console.log(version)
}
