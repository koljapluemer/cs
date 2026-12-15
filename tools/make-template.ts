// Exports the committed state of this repository as a field-neutral template, for
// GitHub's "Use this template". Run it again to refresh the template after changes here.
//
//   node tools/make-template.ts TARGET [--repo OWNER/NAME]
//
// - Leaves out data/, the search results, doc/issues/, doc/media/ and this script.
// - Copies template/ over the result: its own README, site.json, doc/field.md and icon.
// - Drops blocks between <!-- field-specific --> and <!-- /field-specific --> in Markdown.
// - Names the package after TARGET, and fills in --repo where the docs say OWNER/NAME.
// - Refuses to finish if words from this field are left anywhere, except in <!-- example --> blocks.
// TARGET keeps its .git and node_modules, so it can be a repository already.
import { execFileSync } from 'node:child_process'
import { cpSync, existsSync, globSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { basename, join, resolve } from 'node:path'

const LEAVE_OUT = ['data', 'searches', 'doc/issues', 'doc/media', 'template', 'tools/make-template.ts']
const KEEP_IN_TARGET = ['.git', 'node_modules']
// Words that only belong to this graph's field and its people. LICENSE keeps its copyright line.
const FIELD_WORDS = /cybersick|sickness|\bVR\b|headset|virtual[- ]nose|koljasam|kolja|wienrich|saredakis|\byip\b/i
const NOT_SCANNED = ['LICENSE', 'package-lock.json']

const args = process.argv.slice(2)
const repoAt = args.indexOf('--repo')
const repo = repoAt === -1 ? undefined : args.splice(repoAt, 2)[1]
const [targetArg] = args
if (!targetArg || args.length !== 1 || (repoAt !== -1 && !/^[\w.-]+\/[\w.-]+$/.test(repo ?? ''))) {
  throw new Error('Usage: node tools/make-template.ts TARGET [--repo OWNER/NAME]')
}
const target = resolve(targetArg)
const name = basename(target)
if (target === resolve('.')) throw new Error('TARGET must be another folder')
if (execFileSync('git', ['status', '--porcelain'], { encoding: 'utf8' }).trim()) {
  console.warn('Uncommitted changes are not exported: only the last commit is.')
}

mkdirSync(target, { recursive: true })
for (const entry of readdirSync(target)) {
  if (!KEEP_IN_TARGET.includes(entry)) rmSync(join(target, entry), { recursive: true, force: true })
}
execFileSync('sh', ['-c', 'git archive HEAD | tar -x -C "$1"', 'sh', target])
for (const path of LEAVE_OUT) rmSync(join(target, path), { recursive: true, force: true })
cpSync('template', target, { recursive: true })

for (const file of globSync('**/*.md', { cwd: target, exclude: ['node_modules/**', '.git/**'] })) {
  const path = join(target, file)
  const text = readFileSync(path, 'utf8')
  const stripped = text.replace(/^[ \t]*<!-- field-specific\b[^\n]*-->\n[\s\S]*?^[ \t]*<!-- \/field-specific -->\n(\n(?=\n|#))?/gm, '')
  if (stripped !== text) writeFileSync(path, stripped)
}

for (const file of ['package.json', 'package-lock.json']) {
  const path = join(target, file)
  const json = JSON.parse(readFileSync(path, 'utf8'))
  json.name = name
  if (json.packages?.['']) json.packages[''].name = name
  writeFileSync(path, JSON.stringify(json, null, 2) + '\n')
}

const leftovers: string[] = []
for (const file of globSync('**/*', { cwd: target, exclude: ['node_modules/**', '.git/**', ...NOT_SCANNED] })) {
  const path = join(target, file)
  if (!existsSync(path) || !/\.(md|json|ts|tsx|html|css|svg|toml|yml|txt)$|^\.?[\w-]+$/.test(basename(file))) continue
  let text: string
  try { text = readFileSync(path, 'utf8') } catch { continue }
  // Lines between <!-- example --> and <!-- /example --> may name this graph on purpose.
  let example = false
  text.split('\n').forEach((line, i) => {
    if (/<!-- example -->/.test(line)) example = true
    if (!example && FIELD_WORDS.test(line)) leftovers.push(`${file}:${i + 1}: ${line.trim()}`)
    if (/<!-- \/example -->/.test(line)) example = false
  })
}
if (leftovers.length) {
  console.error(`Words from this field are still in the template:\n${leftovers.join('\n')}`)
  process.exit(1)
}
// After the check, because the owner's name can look like this graph's people.
if (repo) {
  for (const file of globSync('**/*.md', { cwd: target, exclude: ['node_modules/**', '.git/**'] })) {
    const path = join(target, file)
    const text = readFileSync(path, 'utf8')
    if (text.includes('OWNER/diy-semantic-claims-graph')) writeFileSync(path, text.replaceAll('OWNER/diy-semantic-claims-graph', repo))
  }
}
console.log(`Template written to ${target}`)
