#!/usr/bin/env node
// Minimal host adapter example: uses the host-independent SDK only.
// It never imports trusted-apply and never writes the target plan file.
import fs from 'node:fs'
import path from 'node:path'
import { createRunContext, confirmRunContext, exploreRun, reviewRun, mergeRun, getRunStatus } from '../../dist/index.js'

function usage() {
  console.error('usage: node adapters/example-host/host.mjs <name> <brief.md> <plan.md> <runId> [--runs-root <dir>] [--confirm-by <actor>]')
  process.exit(2)
}

const argv = process.argv.slice(2)
const positional = []
let runsRoot = process.cwd()
let confirmBy = null
for (let i = 0; i < argv.length; i += 1) {
  if (argv[i] === '--runs-root') { runsRoot = path.resolve(argv[i + 1] ?? ''); i += 1 }
  else if (argv[i] === '--confirm-by') { confirmBy = argv[i + 1] ?? ''; i += 1 }
  else positional.push(argv[i])
}
if (positional.length !== 4) usage()
const [name, briefFile, planFile, runId] = positional
const maxBytes = 5 * 1024 * 1024
let brief, plan
try {
  brief = fs.readFileSync(path.resolve(briefFile), 'utf8')
  plan = fs.readFileSync(path.resolve(planFile), 'utf8')
} catch (error) {
  console.error(`failed to read explicit inputs: ${error.message}`)
  process.exit(1)
}
if (Buffer.byteLength(brief, 'utf8') > maxBytes || Buffer.byteLength(plan, 'utf8') > maxBytes) {
  console.error('input exceeds example size guard')
  process.exit(1)
}

const created = createRunContext({
  runsRoot, runId, name, briefMarkdown: brief, planText: plan,
  briefLabel: path.basename(briefFile), planFile: path.resolve(planFile),
})
const draft = created.context
console.log(JSON.stringify({ stage: 'draft', runId: created.manifest.runId, runDir: created.runDir, status: draft.status, counts: { facts: draft.facts.length, hardConstraints: draft.hardConstraints.length, softConstraints: draft.softConstraints.length } }))

if (!confirmBy) {
  console.log(JSON.stringify({ stage: 'awaiting_human_confirmation', next: `Have a human review context.json, then re-run with --confirm-by "<actor>" or use the plan-divergence confirm-context CLI. This example never confirms on its own.` }))
  process.exit(0)
}

// In a real host, this branch is only reached after the host collected an actual human confirmation.
confirmRunContext(created.runDir, { confirmedBy: confirmBy, channel: 'host-human', statement: '示例宿主确认：由宿主记录的操作者声明；production 宿主需提供真实身份保证。' }, { runsRoot })
const explored = await exploreRun(created.runDir, { provider: 'mock', allowReal: false, runsRoot })
if (explored.candidateSet.status !== 'complete') {
  console.log(JSON.stringify({ stage: 'incomplete', status: explored.candidateSet.status, reason: explored.candidateSet.incompleteReason }))
  process.exit(7)
}
const reviewed = await reviewRun(created.runDir, { provider: 'mock', allowReal: false, runsRoot })
const recs = reviewed.selection?.recommendations.map((r) => ({ slot: r.slot, candidateId: r.candidateId, title: r.label, basis: r.selectionBasis })) ?? []
console.log(JSON.stringify({ stage: 'reviewed', candidates: explored.candidateSet.candidates.map((c) => ({ candidateId: c.candidateId, title: c.title })), recommendations: recs, recommendationStatus: reviewed.selection?.recommendationStatus ?? null }))
if (recs.length === 0) process.exit(0)
// A real host asks the human which candidate IDs to include; here the demo selects the first two recommendations.
const select = reviewed.selection.selectedCandidateIds.slice(0, 2)
const merged = mergeRun(created.runDir, { select, runsRoot }, { throwOnBlocked: false })
const status = getRunStatus(created.runDir, { runsRoot })
console.log(JSON.stringify({
  stage: 'delta', status: merged.delta.status, selected: select,
  files: merged.delta.status === 'ready' ? { proposedPlan: path.join(created.runDir, 'plan.proposed.md'), diff: path.join(created.runDir, 'plan.diff'), delta: path.join(created.runDir, 'plan.delta.json'), approvalRequest: path.join(created.runDir, 'approval-request.json') } : { delta: path.join(created.runDir, 'plan.delta.json') },
  conflicts: merged.delta.conflicts, integrity: status.integrity.ok, audit: status.audit.ok,
  note: 'Target plan was not modified. This example has no approval/apply capability; a human must review and merge manually or use the separate trusted-apply boundary with a trusted ApprovalAuthority.',
}))
