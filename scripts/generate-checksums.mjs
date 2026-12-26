// Create a reproducible package tarball in a staging directory and write SHA256SUMS.txt.
// Usage: node scripts/generate-checksums.mjs [--out-dir <dir>]
// This does NOT sign the artifacts; signing requires a release key/identity controlled by humans.
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const args = process.argv.slice(2)
let outDir = path.join(root, 'draft', 'release')
for (let i = 0; i < args.length; i += 1) {
  if (args[i] === '--out-dir' && args[i + 1]) { outDir = path.resolve(args[i + 1]); i += 1 }
}
fs.mkdirSync(outDir, { recursive: true })
const npmCli = path.join(path.dirname(process.execPath), 'node_modules', 'npm', 'bin', 'npm-cli.js')
const npmArgs = ['pack', '--json', '--pack-destination', outDir]
const result = fs.existsSync(npmCli)
  ? spawnSync(process.execPath, [npmCli, ...npmArgs], { cwd: root, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 })
  : spawnSync(process.platform === 'win32' ? 'npm.cmd' : 'npm', npmArgs, { cwd: root, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024, shell: process.platform === 'win32' })
if (result.error || result.status !== 0) {
  console.error(`npm pack failed: ${result.error?.message ?? ''} ${(result.stderr || '').slice(0, 800)}`)
  process.exit(result.status || 1)
}
let packed
try {
  const parsed = JSON.parse(result.stdout)
  packed = Array.isArray(parsed) ? parsed[0] : null
} catch {
  console.error('npm pack did not return JSON')
  process.exit(1)
}
if (!packed || !packed.filename) { console.error('npm pack returned no filename'); process.exit(1) }
const tarball = path.join(outDir, packed.filename)
const sha256 = (file) => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex')
const lines = [`${sha256(tarball)}  ${path.basename(tarball)}`]
const sbom = path.join(outDir, 'sbom.cdx.json')
if (fs.existsSync(sbom)) lines.push(`${sha256(sbom)}  ${path.basename(sbom)}`)
const sums = path.join(outDir, 'SHA256SUMS.txt')
fs.writeFileSync(sums, lines.join('\n') + '\n', 'utf8')
console.log(JSON.stringify({ ok: true, tarball, bytes: fs.statSync(tarball).size, sha256: lines[0].split(' ')[0], sbomIncluded: fs.existsSync(sbom), checksums: sums, signed: false }))
