import { structuredPatch } from 'diff';
/**
 * Deterministic unified diff (line based, three lines of context by default).
 * Returns an empty string when the texts are identical.
 */
export function unifiedDiff(oldText, newText, options = {}) {
    if (oldText === newText)
        return '';
    const name = (options.fileName ?? 'plan.md').replace(/[\r\n]/g, ' ');
    const patch = structuredPatch(`a/${name}`, `b/${name}`, oldText, newText, '', '', { context: options.context ?? 3 });
    if (!patch.hunks || patch.hunks.length === 0)
        return '';
    const lines = [`--- a/${name}`, `+++ b/${name}`];
    for (const hunk of patch.hunks) {
        lines.push(`@@ -${hunk.oldStart},${hunk.oldLines} +${hunk.newStart},${hunk.newLines} @@`);
        for (const line of hunk.lines)
            lines.push(line);
    }
    return `${lines.join('\n')}\n`;
}
//# sourceMappingURL=diff.js.map