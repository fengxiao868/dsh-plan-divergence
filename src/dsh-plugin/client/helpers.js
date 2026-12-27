import { EXAMPLES, TOPICS } from './content.js'

// Pure display/localization helpers shared by the sidebar panel.
export function topicById(id) {
  return TOPICS.find((m) => m.id === id) || TOPICS[0]
}
export function exampleForMode(topicId, ctx) {
  const topic = topicById(topicId)
  const set = EXAMPLES[topic.exampleKey] || EXAMPLES.general
  return localeIdOf(ctx).startsWith('en') ? set.en : set.zh
}

export function localeIdOf(ctx) {
  try {
    const snap = ctx.locale && typeof ctx.locale.getLocale === 'function'
      ? ctx.locale.getLocale()
      : (ctx.locale && typeof ctx.locale.getSnapshot === 'function' ? ctx.locale.getSnapshot() : null)
    const rawValue = snap && (snap.active !== undefined ? snap.active : (snap.locale || snap.id || snap.lang || snap.current))
    const value = rawValue && typeof rawValue === 'object' ? (rawValue.id || rawValue.locale || rawValue.active || '') : rawValue
    return typeof value === 'string' && value ? value.toLowerCase() : 'zh'
  } catch {
    return 'zh'
  }
}

export function exampleFor(modeId, ctx) {
  return exampleForMode(modeId, ctx)
}

export function friendlyError(err, t) {
  const message = err && err.message ? String(err.message) : ''
  if (!message || /Failed to fetch|NetworkError|Load failed|fetch failed|ERR_NETWORK|network error/i.test(message)) return t('networkError')
  if (/GAME_HTTP_WORKSPACE_INVALID|CREATIVE_HTTP_WORKSPACE_INVALID/.test(message)) return t('workspaceInvalidError')
  if (/GAME_HTTP_WORKSPACE_REQUIRED|CREATIVE_HTTP_WORKSPACE_REQUIRED/.test(message)) return t('workspaceRequiredError')
  if (/GAME_HTTP_BRIEF_REQUIRED|CREATIVE_HTTP_BRIEF_REQUIRED/.test(message)) return t('emptyBrief')
  const stripped = message.replace(/^(?:GAME|CREATIVE)_[A-Z0-9_]+:\s*/, '')
  return stripped || message
}

export function modelTaskLabel(task, t) {
  switch (String(task || '')) {
    case 'creative:direct': return t('stageDirect')
    case 'creative:seed': return t('stageSeed')
    case 'creative:hybrid': return t('stageHybrid')
    case 'creative:critique': return t('stageCritique')
    case 'creative:finalize': return t('stageFinalize')
    case 'creative:game_review': return t('stageReview')
    default: return String(task || t('progressTitle'))
  }
}


export function willingnessLabel(value, t) {
  if (value === '愿意') return t('willingYes')
  if (value === '有条件愿意') return t('willingConditional')
  if (value === '不愿意') return t('willingNo')
  return value || '—'
}

