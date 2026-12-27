// Bundle the DSH host plugin entry into one self-contained ESM file.
// Dependencies (zod, etc.) are bundled so the installed local bundle does not
// depend on workspace node_modules being resolvable by the DSH loader.
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'
import fs from 'node:fs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const entry = path.join(root, 'dist', 'dsh-plugin', 'index.js')
if (!fs.existsSync(entry)) {
  console.error('dist/dsh-plugin/index.js is missing; run tsc first')
  process.exit(1)
}
const outfile = path.join(root, 'dist', 'dsh-plugin', 'index.js')
const result = await build({
  entryPoints: [path.join(root, 'src', 'dsh-plugin', 'index.ts')],
  outfile,
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
  sourcemap: false,
  minify: false,
  legalComments: 'none',
  banner: { js: '// Built by scripts/build-plugin.mjs from src/dsh-plugin — do not edit dist directly.' },
  logLevel: 'warning',
})
if (result.errors.length > 0) process.exit(1)
// Guard: the generation/plugin bundle must never contain the trusted-apply boundary.
const bundled = fs.readFileSync(outfile, 'utf8')
for (const forbidden of ['requestAndApplyPlanDelta', 'createApprovalAuthority', 'inspectApplyBundle', 'MemoryApprovalStore']) {
  if (bundled.includes(forbidden)) {
    console.error(`plugin bundle unexpectedly contains trusted-apply symbol: ${forbidden}`)
    process.exit(1)
  }
}
console.log('bundled DSH plugin -> dist/dsh-plugin/index.js')

// Browser half of the bundle: bundle the modular client entry into one file so
// DSH still receives a single self-contained module at dist/dsh-plugin/client.js.
const clientSrc = path.join(root, 'src', 'dsh-plugin', 'client.js')
const clientOut = path.join(root, 'dist', 'dsh-plugin', 'client.js')
if (!fs.existsSync(clientSrc)) {
  console.error('src/dsh-plugin/client.js is missing')
  process.exit(1)
}
const clientResult = await build({
  entryPoints: [clientSrc],
  outfile: clientOut,
  bundle: true,
  platform: 'browser',
  format: 'iife',
  target: 'es2022',
  sourcemap: false,
  minify: false,
  legalComments: 'none',
  logLevel: 'warning',
})
if (clientResult.errors.length > 0) process.exit(1)
console.log('bundled DSH client -> dist/dsh-plugin/client.js')
