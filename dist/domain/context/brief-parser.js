import { BriefInputSchema } from '../contracts/context.js';
import { ValidationError } from '../shared/errors.js';
/**
 * Deterministic parser for the structured brief markdown format documented in
 * README. No model is involved: converting a brief into proposed facts and
 * constraints must not depend on an LLM, and every parsed item stays
 * "proposed" until a human confirms it.
 */
export function parseBriefMarkdown(markdown, fallbackName = '未命名项目') {
    const lines = markdown.replace(/\r\n?/g, '\n').split('\n');
    let name = '';
    let summaryLines = [];
    let section = 'summary';
    const sections = { summary: [], nonGoals: [], facts: [], hardConstraints: [], softConstraints: [], assumptions: [], unknowns: [] };
    const headingMap = {
        '摘要': 'summary', '概述': 'summary', '目标': 'summary', '背景': 'summary',
        '非目标': 'nonGoals',
        '事实': 'facts',
        '硬约束': 'hardConstraints', '硬性约束': 'hardConstraints',
        '软约束': 'softConstraints', '软性约束': 'softConstraints',
        '假设': 'assumptions',
        '未知项': 'unknowns', '未知': 'unknowns',
    };
    for (let index = 0; index < lines.length; index += 1) {
        const raw = lines[index];
        const lineNo = index + 1;
        const line = raw.trimEnd();
        const h1 = /^#\s+(.+?)\s*$/.exec(line.trim());
        if (h1 && !name) {
            name = h1[1];
            continue;
        }
        const h2 = /^##\s+(.+?)\s*$/.exec(line.trim());
        if (h2) {
            const key = headingMap[h2[1].trim()];
            if (!key)
                throw new ValidationError(`unknown brief section: ## ${h2[1]}`, { line: raw }, 'BRIEF_SECTION_UNKNOWN');
            section = key;
            continue;
        }
        if (section === 'summary')
            summaryLines.push(line);
        else
            sections[section].push({ text: line, lineNo });
    }
    summaryLines = summaryLines.filter((l) => l.trim() !== '');
    const summary = summaryLines.join('\n').trim();
    if (!summary)
        throw new ValidationError('brief is missing a summary (put text under "## 摘要" or below the title)', undefined, 'BRIEF_SUMMARY_MISSING');
    const bulletLines = (key) => (sections[key] ?? [])
        .map((entry) => ({ text: entry.text.trim(), lineNo: entry.lineNo }))
        .filter((entry) => entry.text.startsWith('- ') || entry.text.startsWith('* '))
        .map((entry) => ({ text: entry.text.slice(2).trim(), lineNo: entry.lineNo }))
        .filter((entry) => entry.text !== '');
    const parseItem = (line) => {
        // "- [F1] text | 验证: action" or "- [F1] text"
        const m = /^\[([A-Za-z][A-Za-z0-9_-]*)\]\s*(.+)$/.exec(line);
        let id;
        let rest = line;
        if (m) {
            id = m[1];
            rest = m[2];
        }
        const pipe = rest.split(/\s+\|\s+/);
        const text = (pipe[0] ?? '').trim();
        let extra;
        for (const part of pipe.slice(1)) {
            const cleaned = part.replace(/^(?:验证|说明|影响|所需证据)[:：]\s*/, '').trim();
            extra = extra ? `${extra}；${cleaned}` : cleaned;
        }
        return { ...(id ? { id } : {}), text, ...(extra ? { extra } : {}) };
    };
    const ensure = (text, label, index) => {
        if (!text)
            throw new ValidationError(`brief ${label} item #${index + 1} has empty text`, undefined, 'BRIEF_ITEM_EMPTY');
        return text;
    };
    const brief = {
        name: name || fallbackName,
        summary,
        nonGoals: bulletLines('nonGoals').map((entry) => entry.text.replace(/^\[[A-Za-z0-9_-]+\]\s*/, '').trim()).filter(Boolean),
        facts: bulletLines('facts').map((entry) => ({ ...parseItem(entry.text), lineNo: entry.lineNo })).map((item, i) => ({ factId: item.id ?? `F${i + 1}`, text: ensure(item.text, 'fact', i), sourceRefs: [{ locator: `line:${item.lineNo}` }] })),
        hardConstraints: bulletLines('hardConstraints').map((entry) => ({ ...parseItem(entry.text), lineNo: entry.lineNo })).map((item, i) => ({ constraintId: item.id ?? `H${i + 1}`, text: ensure(item.text, 'hard constraint', i), sourceRefs: [{ locator: `line:${item.lineNo}` }], ...(item.extra ? { rationale: item.extra } : {}) })),
        softConstraints: bulletLines('softConstraints').map((entry) => ({ ...parseItem(entry.text), lineNo: entry.lineNo })).map((item, i) => ({ constraintId: item.id ?? `S${i + 1}`, text: ensure(item.text, 'soft constraint', i), sourceRefs: [{ locator: `line:${item.lineNo}` }], ...(item.extra ? { rationale: item.extra } : {}) })),
        assumptions: bulletLines('assumptions').map((entry) => parseItem(entry.text)).map((item, i) => ({ assumptionId: item.id ?? `A${i + 1}`, text: ensure(item.text, 'assumption', i), ...(item.extra ? { validationAction: item.extra } : {}) })),
        unknowns: bulletLines('unknowns').map((entry) => parseItem(entry.text)).map((item, i) => ({ unknownId: item.id ?? `U${i + 1}`, text: ensure(item.text, 'unknown', i), ...(item.extra ? { neededEvidence: item.extra } : {}) })),
    };
    const parsed = BriefInputSchema.safeParse(brief);
    if (!parsed.success)
        throw new ValidationError('brief failed validation', parsed.error.issues.slice(0, 6), 'BRIEF_INVALID');
    const ids = new Set();
    for (const id of [
        ...parsed.data.facts.map((f) => f.factId),
        ...parsed.data.hardConstraints.map((c) => c.constraintId),
        ...parsed.data.softConstraints.map((c) => c.constraintId),
        ...parsed.data.assumptions.map((a) => a.assumptionId),
        ...parsed.data.unknowns.map((u) => u.unknownId),
    ]) {
        if (!id)
            continue;
        if (ids.has(id))
            throw new ValidationError(`brief reuses identifier: ${id}`, undefined, 'BRIEF_DUPLICATE_ID');
        ids.add(id);
    }
    return parsed.data;
}
/** Render a brief input back to the canonical markdown format (useful for examples and tests). */
export function renderBriefMarkdown(brief) {
    const out = [`# ${brief.name}`, '', '## 摘要', brief.summary, ''];
    const bullets = (title, items) => {
        if (items.length === 0)
            return;
        out.push(`## ${title}`);
        for (const item of items)
            out.push(`- [${item.id}] ${item.text}${item.extra ? ` | ${item.extra}` : ''}`);
        out.push('');
    };
    if ((brief.nonGoals ?? []).length > 0) {
        out.push('## 非目标');
        for (const ng of brief.nonGoals ?? [])
            out.push(`- ${ng}`);
        out.push('');
    }
    bullets('事实', brief.facts.map((f, i) => ({ id: f.factId ?? `F${i + 1}`, text: f.text })));
    bullets('硬约束', brief.hardConstraints.map((c, i) => ({ id: c.constraintId ?? `H${i + 1}`, text: c.text, ...(c.rationale ? { extra: c.rationale } : {}) })));
    bullets('软约束', brief.softConstraints.map((c, i) => ({ id: c.constraintId ?? `S${i + 1}`, text: c.text, ...(c.rationale ? { extra: c.rationale } : {}) })));
    bullets('假设', brief.assumptions.map((a, i) => ({ id: a.assumptionId ?? `A${i + 1}`, text: a.text, ...(a.validationAction ? { extra: `验证：${a.validationAction}` } : {}) })));
    bullets('未知项', brief.unknowns.map((u, i) => ({ id: u.unknownId ?? `U${i + 1}`, text: u.text, ...(u.neededEvidence ? { extra: u.neededEvidence } : u.impact ? { extra: `影响：${u.impact}` } : {}) })));
    return out.join('\n').replace(/\n{3,}/g, '\n\n').trimEnd() + '\n';
}
//# sourceMappingURL=brief-parser.js.map