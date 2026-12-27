// Static checks for the DSH bundle manifest, display resources and bundle entry.
import fs from 'node:fs'
import path from 'node:path'
import vm from 'node:vm'
import { fileURLToPath } from 'node:url'
import { pathToFileURL } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const errors = []
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'))
const need = (rel, label = rel) => { if (!fs.existsSync(path.join(root, rel))) errors.push(`missing ${label}: ${rel}`) }
for (const rel of ['dist/dsh-plugin/index.js', 'cordis.patch.yml', 'locale/en.json', 'locale/zh.json', 'icon.svg', 'README.md', 'LICENSE',
  'src/dsh-plugin/client.js', 'dist/dsh-plugin/client.js',
  'dist/cli/index.js', 'dist/trusted-apply/cli.js', 'dist/trusted-apply/index.js', 'dist/index.js',
  'prompts/registry.json', 'schemas/index.json', 'evals/protocol/formal-protocol.v1.json', 'evals/formal-tasks/index.json', 'evals/pilot-tasks/index.json']) need(rel)
if (pkg.name !== 'dsh-plan-divergence') errors.push('unexpected package name')
if (!pkg.dsh?.bundle?.patch) errors.push('package.json is missing dsh.bundle.patch')
if (!pkg.engines?.dsh) errors.push('package.json is missing engines.dsh')
if (!pkg.exports?.['./icon']) errors.push('package.json is missing ./icon export')
if (!pkg.exports?.['./locale/*.json']) errors.push('package.json is missing ./locale/*.json export')
if (!pkg.dsh?.client) errors.push('package.json is missing dsh.client')
if (pkg.exports?.['./client'] !== './dist/dsh-plugin/client.js') errors.push('package.json is missing ./client export pointing at dist/dsh-plugin/client.js')
try {
  const clientText = fs.readFileSync(path.join(root, 'dist', 'dsh-plugin', 'client.js'), 'utf8')
  if (!clientText.includes('window.__ModuleLoader__.load')) errors.push('dist/dsh-plugin/client.js does not call window.__ModuleLoader__.load')
  if (!/id:\s*['"]dsh-plan-divergence['"]/.test(clientText)) errors.push('client module id must equal package name dsh-plan-divergence')
  if (!clientText.includes('sidebar.panellist') || !/name:\s*['"]main['"]/.test(clientText)) errors.push('client module must register the sidebar entry and main panel')
  if (/@deepseek-ai\/dsh-client-ui-primitives/.test(clientText)) errors.push('client module must not import Harness UI primitives packages')
  if (/#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(/.test(clientText)) errors.push('client module must use theme tokens instead of literal colors')
  if (!clientText.includes('overflow-y:auto') || !clientText.includes('flex:1 1 0%') || !clientText.includes('min-height:0')) errors.push('client panel root must fill the host column and scroll vertically')
  if (!clientText.includes('game: { zh: EXAMPLE_BRIEF_ZH')) errors.push('game topic must map to the game example brief')
  if (!clientText.includes('.pd-field-head .pd-label{flex:0 0 auto;white-space:nowrap;}')) errors.push('field-head labels must not wrap beside long hints')
  // Execute the bundled browser module with a fake loader/React to check that
  // the modular client still evaluates and exports the DSH client contract.
  let loaded = null
  vm.runInNewContext(clientText, { window: { __ModuleLoader__: { load(def) { loaded = def } } } })
  if (!loaded || loaded.id !== pkg.name || typeof loaded.factory !== 'function') {
    errors.push('client bundle did not register the expected module loader definition')
  } else {
    const fakeReact = { createElement: () => null, useState: (value) => [value, () => {}], useEffect: () => {}, useRef: (value) => ({ current: value }) }
    const mod = loaded.factory((name) => {
      if (name === 'react') return fakeReact
      throw new Error(`unexpected client require: ${name}`)
    })
    if (!mod || typeof mod.apply !== 'function' || !Array.isArray(mod.inject) || !mod.inject.includes('slots') || !mod.inject.includes('locale')) {
      errors.push('client bundle factory did not return the expected apply/inject module')
    }
  }
} catch (e) { errors.push(`client bundle check failed: ${e.message}`) }
for (const locale of ['en', 'zh']) {
  try {
    const json = JSON.parse(fs.readFileSync(path.join(root, 'locale', `${locale}.json`), 'utf8'))
    if (!json.meta?.title || !json.meta?.description) errors.push(`locale/${locale}.json must define meta.title and meta.description`)
    if (json.meta?.detail) errors.push(`locale/${locale}.json declares meta.detail; this bundle intentionally uses README fallback`)
  } catch (e) { errors.push(`locale/${locale}.json invalid: ${e.message}`) }
}
// Icon checks: SVG well-formed enough for a browser, within limits, local geometry only.
try {
  const icon = fs.readFileSync(path.join(root, 'icon.svg'))
  if (icon.length > 256 * 1024) errors.push('icon.svg exceeds 256 KiB')
  const text = icon.toString('utf8')
  if (!/^<svg[\s>]/.test(text.trim())) errors.push('icon.svg does not start with <svg')
  for (const bad of ['<script', 'onload=', '<image', '<foreignObject', 'javascript:']) if (text.includes(bad)) errors.push(`icon.svg contains forbidden content: ${bad}`)
  if (text.includes('<style')) errors.push('icon.svg contains a style element')
} catch (e) { errors.push(`icon.svg unreadable: ${e.message}`) }
// Patch sanity.
const patch = fs.readFileSync(path.join(root, 'cordis.patch.yml'), 'utf8')
if (!patch.includes('dsh-plan-divergence') || !patch.includes('plan-divergence')) errors.push('cordis.patch.yml does not insert the plan-divergence plugin row')
if (/allowRealProviders:\s*true/.test(patch)) errors.push('cordis.patch.yml must not enable real providers by default')
// Bundle export shape: evaluate only after build exists, importing has no side effects.
if (errors.length === 0) {
  try {
    const mod = await import(pathToFileURL(path.join(root, 'dist', 'dsh-plugin', 'index.js')).href)
    if (typeof mod.apply !== 'function') errors.push('plugin bundle does not export apply()')
    if (typeof mod.createPlanDivergenceTool !== 'function') errors.push('plugin bundle does not export createPlanDivergenceTool()')
    if (Array.isArray(mod.inject) && (!mod.inject.includes('tools') || !mod.inject.includes('workingDirectory'))) errors.push('plugin inject must include tools and workingDirectory')
    if (mod.name !== 'plan-divergence') errors.push('plugin exported name must be plan-divergence')
  } catch (e) { errors.push(`plugin bundle failed to import: ${e.message}`) }
}
if (errors.length > 0) {
  console.error('bundle check failed:\n - ' + errors.join('\n - '))
  process.exit(1)
}
console.log('bundle check passed: manifest, patch, exports, locales, icon, and plugin entry are consistent')
