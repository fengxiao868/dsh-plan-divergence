// Generate a CycloneDX SBOM for runtime dependencies using npm's built-in sbom command.
// Usage: node scripts/generate-sbom.mjs [--out <file>]
// Default output: build-output/sbom.cdx.json (a local build artifact, not a signed release).
import fs from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const args = process.argv.slice(2)
let out = path.join(root, 'draft', 'release', 'sbom.cdx.json')
for (let i = 0; i < args.length; i += 1) {
  if (args[i] === '--out' && args[i + 1]) { out = path.resolve(args[i + 1]); i += 1 }
}
const npmCli = path.join(path.dirname(process.execPath), 'node_modules', 'npm', 'bin', 'npm-cli.js')
const npmArgs = ['sbom', '--sbom-format=cyclonedx', '--omit=dev']
const result = fs.existsSync(npmCli)
  ? spawnSync(process.execPath, [npmCli, ...npmArgs], { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
  : spawnSync(process.platform === 'win32' ? 'npm.cmd' : 'npm', npmArgs, { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, shell: process.platform === 'win32' })
if (result.error) {
  console.error(`sbom generation failed to start: ${result.error.message}`)
  process.exit(1)
}
if (result.status !== 0) {
  console.error(`sbom generation failed (exit ${result.status}): ${(result.stderr || '').slice(0, 1000)}`)
  process.exit(result.status || 1)
}
let bom
try {
  bom = JSON.parse(result.stdout)
} catch {
  console.error('npm sbom did not return valid JSON')
  process.exit(1)
}
if (bom.bomFormat !== 'CycloneDX') {
  console.error('unexpected SBOM format from npm sbom')
  process.exit(1)
}
// Normalize the volatile serial/timestamp only for readability; checksum tools hash the exact file.
fs.mkdirSync(path.dirname(out), { recursive: true })
fs.writeFileSync(out, JSON.stringify(bom, null, 2) + '\n', 'utf8')
const componentCount = Array.isArray(bom.components) ? bom.components.length : 0
console.log(JSON.stringify({ ok: true, out, bomFormat: bom.bomFormat, specVersion: bom.specVersion, components: componentCount, signed: false }))
