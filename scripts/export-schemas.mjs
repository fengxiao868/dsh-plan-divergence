// Export machine-readable JSON Schema files for the versioned data contracts.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { z } from 'zod'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const contracts = await import(pathToFileURL(path.join(root, 'dist', 'domain', 'contracts', 'index.js')).href)
const dir = path.join(root, 'schemas')
fs.mkdirSync(dir, { recursive: true })
const names = [
  'ContextSnapshotSchema', 'BriefInputSchema', 'ClaimSchema', 'ClaimDraftSchema', 'CandidateDraftSchema', 'CandidateSchema',
  'CandidateSetSchema', 'RawCandidateLogSchema', 'ReviewDraftSchema', 'ReviewSchema', 'ReviewSetSchema', 'SelectionSchema',
  'PlanDeltaCoreSchema', 'PlanDeltaSchema', 'ApprovalRequestSchema', 'FeedbackInputSchema', 'FeedbackRecordSchema', 'FeedbackBatchSchema',
  'ApprovalRecordSchema', 'ApprovalDecisionSchema', 'ApplyResultSchema', 'BudgetPolicySchema',
]
const index = { schemaVersion: '1.0.0', generatedBy: 'scripts/export-schemas.mjs', schemas: [] }
for (const name of names) {
  const schema = contracts[name]
  if (!schema) { console.error(`missing contract ${name}`); process.exit(1) }
  // io: 'input' keeps optional/default semantics usable by external validators.
  const jsonSchema = z.toJSONSchema(schema, { io: 'input', unrepresentable: 'any' })
  const file = `${name.replace(/Schema$/, '')}.schema.json`
  fs.writeFileSync(path.join(dir, file), JSON.stringify({ $schema: 'https://json-schema.org/draft/2020-12/schema', title: name, ...jsonSchema }, null, 2) + '\n', 'utf8')
  index.schemas.push({ name, file: `schemas/${file}` })
}
fs.writeFileSync(path.join(dir, 'index.json'), JSON.stringify(index, null, 2) + '\n', 'utf8')
console.log(`exported ${names.length} contract schemas to schemas/`)
