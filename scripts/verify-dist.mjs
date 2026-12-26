// Final build verification: artifacts exist, no trusted-apply code leaked into the plugin bundle,
// prompt/schema exports are in sync with code, and the DSH bundle passes static checks.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { spawnSync } from 'node:child_process'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const errors = []
const exists = (rel) => fs.existsSync(path.join(root, rel))
const check = (cond, msg) => { if (!cond) errors.push(msg) }

for (const rel of ['dist/index.js', 'dist/index.d.ts', 'dist/cli/index.js', 'dist/trusted-apply/index.js', 'dist/trusted-apply/cli.js', 'dist/dsh-plugin/index.js', 'dist/dsh-plugin/client.js']) check(exists(rel), `missing build output ${rel}`)
if (exists('dist/cli/index.js')) check(fs.readFileSync(path.join(root, 'dist/cli/index.js'), 'utf8').startsWith('#!/usr/bin/env node'), 'CLI must start with a node shebang')
if (exists('dist/dsh-plugin/index.js')) {
  const bundle = fs.readFileSync(path.join(root, 'dist/dsh-plugin/index.js'), 'utf8')
  check(!bundle.includes('requestAndApplyPlanDelta'), 'dist/dsh-plugin must not include trusted-apply code')
  check(!bundle.includes('confirmContext('), 'dist/dsh-plugin must not include context confirmation logic')
}
// Verify prompt export hashes match the built registry.
if (exists('dist/prompts/index.js') && exists('prompts/registry.json')) {
  const { ALL_PROMPTS } = await import(pathToFileURL(path.join(root, 'dist', 'prompts', 'index.js')).href)
  const registry = JSON.parse(fs.readFileSync(path.join(root, 'prompts', 'registry.json'), 'utf8'))
  check(Array.isArray(registry.prompts) && registry.prompts.length === ALL_PROMPTS.length, 'prompt registry count differs from code')
  for (const p of ALL_PROMPTS) {
    const entry = registry.prompts.find((r) => r.id === p.id)
    check(Boolean(entry), `prompt ${p.id} missing from registry`)
    if (entry) check(entry.hash === p.hash, `prompt ${p.id} hash differs from registry (run export-prompts)`)
    check(exists(`prompts/${p.id}.md`), `prompt markdown copy missing: prompts/${p.id}.md`)
  }
}
// Verify schema exports exist for every registered schema.
if (exists('schemas/index.json')) {
  const idx = JSON.parse(fs.readFileSync(path.join(root, 'schemas', 'index.json'), 'utf8'))
  check(idx.schemas.length >= 20, 'expected at least 20 exported contract schemas')
  for (const s of idx.schemas) check(exists(s.file), `schema file missing: ${s.file}`)
}
// Bundle check script.
const r = spawnSync(process.execPath, [path.join(root, 'scripts', 'check-bundle.mjs')], { cwd: root, encoding: 'utf8' })
if (r.status !== 0) errors.push(`check-bundle failed: ${(r.stderr || r.stdout || '').trim()}`)

if (errors.length > 0) {
  console.error('verify-dist failed:\n - ' + errors.join('\n - '))
  process.exit(1)
}
console.log('verify-dist passed: build outputs, trust separation, prompts, schemas and bundle checks are consistent')
