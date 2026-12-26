// Generate audit copies of every prompt template and prompts/registry.json from the built registry.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const mod = await import(pathToFileURL(path.join(root, 'dist', 'prompts', 'index.js')).href)
const prompts = mod.ALL_PROMPTS
const dir = path.join(root, 'prompts')
fs.mkdirSync(dir, { recursive: true })
const registry = { registryVersion: '1.0.0', promptVersion: mod.PROMPT_VERSION, prompts: prompts.map((p) => ({ id: p.id, version: p.version, hash: p.hash, description: p.description, file: `prompts/${p.id}.md` })) }
fs.writeFileSync(path.join(dir, 'registry.json'), JSON.stringify(registry, null, 2) + '\n', 'utf8')
for (const p of prompts) {
  const md = `# Prompt: ${p.id}@${p.version}\n\n<!-- generated from src/prompts/index.ts; do not edit by hand -->\n\n- Description: ${p.description}\n- Hash: ${p.hash}\n- Data placeholders: {{DATA}}${p.userTemplate.includes('{{INDEX}}') ? ', {{INDEX}}, {{TOTAL}}' : ''}\n\n## System\n\n\`\`\`text\n${p.system}\n\`\`\`\n\n## User template\n\n\`\`\`text\n${p.userTemplate}\n\`\`\`\n`
  fs.writeFileSync(path.join(dir, `${p.id}.md`), md, 'utf8')
}
console.log(`exported ${prompts.length} prompts to prompts/`)
