import { TOPICS, DICT, CSS } from './client/content.js'
import { topicById, localeIdOf, exampleFor, friendlyError, modelTaskLabel, willingnessLabel } from './client/helpers.js'

window.__ModuleLoader__.load({
  id: 'dsh-plan-divergence',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useState, useEffect, useRef } = React

    const NS = 'plan-divergence'
    const ROUTE = 'api/plan-divergence/game'


    function useT(ctx) {
      const [, setVersion] = useState(0)
      useEffect(() => {
        if (!ctx.locale || typeof ctx.locale.subscribe !== 'function') return undefined
        const dispose = ctx.locale.subscribe(() => setVersion((v) => v + 1))
        return typeof dispose === 'function' ? dispose : undefined
      }, [ctx])
      let bound = null
      try { bound = ctx.locale && typeof ctx.locale.bind === 'function' ? ctx.locale.bind(NS) : null } catch { bound = null }
      return (key, vars) => {
        let text = key
        if (bound) {
          try { text = bound(key) } catch { text = key }
        }
        if (typeof text !== 'string') text = key
        if (vars) {
          for (const k of Object.keys(vars)) text = text.split('{' + k + '}').join(String(vars[k]))
        }
        return text
      }
    }

    async function readNdjsonResponse(response, onEvent) {
      if (!response.ok) {
        let raw = ''
        try { raw = await response.text() } catch { raw = '' }
        let payload = null
        try { payload = raw ? JSON.parse(raw) : null } catch { payload = null }
        const message = (payload && (payload.summary || (payload.data && payload.data.error && payload.data.error.message))) || raw || ('HTTP ' + response.status)
        throw new Error(message)
      }
      if (!response.body || typeof response.body.getReader !== 'function') {
        const raw = await response.text()
        const payload = raw ? JSON.parse(raw) : null
        return payload && payload.type === 'result' ? payload.payload : payload
      }
      const reader = response.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''
      let resultPayload = null
      let streamError = null
      const handleLine = (line) => {
        const trimmed = line.trim()
        if (!trimmed) return
        let event
        try { event = JSON.parse(trimmed) } catch { throw new Error('模型请求流返回了无法解析的数据。') }
        if (!event || typeof event !== 'object') return
        if (event.type === 'result') {
          resultPayload = event.payload !== undefined ? event.payload : event
          return
        }
        if (event.type === 'error') {
          const msg = event.summary || (event.data && event.data.error && event.data.error.message) || '模型请求未完成'
          streamError = new Error(msg)
          return
        }
        onEvent(event)
      }
      for (;;) {
        const chunk = await reader.read()
        if (chunk.done) break
        buffer += decoder.decode(chunk.value, { stream: true })
        let newline = buffer.indexOf('\n')
        while (newline >= 0) {
          handleLine(buffer.slice(0, newline))
          buffer = buffer.slice(newline + 1)
          newline = buffer.indexOf('\n')
        }
      }
      buffer += decoder.decode()
      if (buffer.trim()) handleLine(buffer)
      if (streamError) throw streamError
      return resultPayload
    }

    function LiveProgress(props) {
      const t = props.t
      const route = props.route
      const events = Array.isArray(props.events) ? props.events : []
      const routeText = route
        ? (route.via === 'dsh'
            ? t('progressRouteDsh', { provider: route.upstreamProvider || route.provider || '—', model: route.upstreamModel || route.model || '—' })
            : t('progressRoute', { provider: route.provider || '—', model: route.model || '—' }))
        : t('progressWaiting')
      return h('div', { className: 'pd-live' },
        h('p', { className: 'pd-live-route' }, routeText),
        route && route.via === 'dsh' ? h('p', { className: 'pd-hint', style: { margin: '0' } }, t('progressNoteDsh')) : null,
        events.length > 0
          ? h('div', { className: 'pd-live-list', role: 'status', 'aria-live': 'polite' }, events.slice(-8).map((ev, i) => {
              const usage = ev.usage || {}
              let tokens = null
              if (typeof usage.totalTokens === 'number') tokens = usage.totalTokens
              else if (typeof usage.inputTokens === 'number' || typeof usage.outputTokens === 'number') tokens = (usage.inputTokens || 0) + (usage.outputTokens || 0)
              let detail = ''
              if (ev.state === 'running') detail = t('progressRunningRequest')
              else if (ev.state === 'failed') detail = t('progressRequestFailed', { msg: String((ev.error && (ev.error.message || ev.error.code)) || 'error').slice(0, 120) })
              else detail = t('progressRequestDone', { ms: typeof ev.latencyMs === 'number' ? ev.latencyMs : '—', tokens: tokens === null ? '—' : tokens })
              const key = ev.key || ((ev.requestId || '') + ':' + (ev.sequence === undefined ? i : ev.sequence))
              return h('div', { className: 'pd-live-row', key },
                h('span', { className: 'pd-live-task' }, '#' + (ev.sequence === undefined ? i + 1 : ev.sequence) + ' · ' + modelTaskLabel(ev.task, t)),
                h('span', { className: 'pd-live-detail' }, detail))
            }))
          : null)
    }

    function PanelIcon(props) {
      const size = props && typeof props.size === 'number' ? props.size : 20
      const active = Boolean(props && props.active)
      return h('svg', {
        viewBox: '0 0 24 24', width: size, height: size, fill: 'none', stroke: 'currentColor',
        strokeWidth: active ? 1.9 : 1.6, strokeLinecap: 'round', strokeLinejoin: 'round',
        'aria-hidden': true, style: { display: 'block', opacity: active ? 1 : 0.88 },
      },
      h('rect', { x: 3.2, y: 9.4, width: 11.4, height: 11.4, rx: 2.4 }),
      h('circle', { cx: 6.6, cy: 12.8, r: 0.9, fill: 'currentColor', stroke: 'none' }),
      h('circle', { cx: 11.2, cy: 12.8, r: 0.9, fill: 'currentColor', stroke: 'none' }),
      h('circle', { cx: 6.6, cy: 17.4, r: 0.9, fill: 'currentColor', stroke: 'none' }),
      h('circle', { cx: 11.2, cy: 17.4, r: 0.9, fill: 'currentColor', stroke: 'none' }),
      h('rect', { x: 11.6, y: 3.4, width: 9.2, height: 9.2, rx: 2.2 }),
      h('circle', { cx: 14.5, cy: 6.3, r: 0.85, fill: 'currentColor', stroke: 'none' }),
      h('circle', { cx: 18.0, cy: 6.3, r: 0.85, fill: 'currentColor', stroke: 'none' }),
      h('circle', { cx: 16.25, cy: 8.0, r: 0.85, fill: 'currentColor', stroke: 'none' }),
      h('circle', { cx: 14.5, cy: 9.7, r: 0.85, fill: 'currentColor', stroke: 'none' }),
      h('circle', { cx: 18.0, cy: 9.7, r: 0.85, fill: 'currentColor', stroke: 'none' }))
    }

    function Section(props) {
      return h('div', { className: props.className || 'pd-section' },
        props.label ? h('span', { className: 'pd-section-label' }, props.label) : null,
        props.children)
    }

    function SourceBadge(props) {
      return h('span', { className: 'pd-badge' + (props.arm === 'creative' ? ' is-accent' : '') }, props.label)
    }

    function IdeaCard(props) {
      const f = props.finalist
      const t = props.t
      return h('article', { className: 'pd-idea' },
        h('div', { className: 'pd-idea-head' },
          h('h3', { className: 'pd-idea-title' }, f.title),
          h('span', { className: 'pd-idea-id' }, f.id)),
        h('p', { className: 'pd-oneline' }, f.oneLine),
        h(Section, { label: t('sectionMechanism') }, h('p', { className: 'pd-section-text' }, f.mechanism)),
        h('div', { className: 'pd-grid2' },
          h(Section, { label: t('sectionNovelty') }, h('p', { className: 'pd-section-text' }, f.novelty)),
          h(Section, { label: t('sectionSelfInterest') }, h('p', { className: 'pd-section-text' }, f.keyActorSelfInterest)),
          h(Section, { label: t('sectionFeedback') }, h('p', { className: 'pd-section-text' }, f.feedbackLoop))),
        h('details', { className: 'pd-details' },
          h('summary', null, t('sectionMore')),
          h('div', { className: 'pd-details-body' },
            h(Section, { label: t('sectionTest') }, h('p', { className: 'pd-section-text' }, f.oneWeekTest)),
            h(Section, { label: t('sectionFail') }, h('p', { className: 'pd-section-text' }, f.failureCriteria)),
            h(Section, { label: t('sectionRisk') }, h('p', { className: 'pd-section-text' }, f.maxRisk)))))
    }

    function ProposalsView(props) {
      const data = props.data
      const t = props.t
      const direct = data.tracks && data.tracks.direct ? data.tracks.direct.finalists : []
      const creative = data.tracks && data.tracks.creative ? data.tracks.creative.finalists : []
      return h('div', { className: 'pd-body' },
        props.banner || null,
        h('section', { className: 'pd-track' },
          h('div', { className: 'pd-track-head' },
            h('h2', { className: 'pd-track-title' }, t('directTrack')),
            h(SourceBadge, { arm: 'direct', label: t('sourceDirect') }),
            h('span', { className: 'pd-badge' }, t('finalistCount', { n: direct.length }))),
          h('div', { className: 'pd-ideas' }, direct.map((f) => h(IdeaCard, { key: f.id, finalist: f, t })))),
        h('section', { className: 'pd-track' },
          h('div', { className: 'pd-track-head' },
            h('h2', { className: 'pd-track-title' }, t('creativeTrack')),
            h(SourceBadge, { arm: 'creative', label: t('sourceCreative') }),
            h('span', { className: 'pd-badge' }, t('finalistCount', { n: creative.length }))),
          h('div', { className: 'pd-ideas' }, creative.map((f) => h(IdeaCard, { key: f.id, finalist: f, t })))))
    }

    function Willingness(props) {
      const w = props.willingness || {}
      const t = props.t
      const game = props.game !== false
      const titleD = game ? t('reviewerDesigner') : t('reviewerDesignerGeneral')
      const titleP = game ? t('reviewerProducer') : t('reviewerProducerGeneral')
      return h('div', { className: 'pd-will' },
        h('span', { title: titleD }, (game ? t('designerShort') : 'A') + ' · ' + willingnessLabel(w.designer, t)),
        h('span', { title: titleP }, (game ? t('producerShort') : 'B') + ' · ' + willingnessLabel(w.producer, t)))
    }

    function ReviewView(props) {
      const review = props.review
      const t = props.t
      const rubric = review.rubric && Array.isArray(review.rubric.criteria) && review.rubric.criteria.length > 0
        ? review.rubric
        : { preset: 'game-default', domain: 'game', criteria: [
            { id: 'firstHook', label: t('colFirstHook') }, { id: 'emergentStories', label: t('colStories') }, { id: 'replayDepth', label: t('colReplay') },
            { id: 'originality', label: t('colOriginality') }, { id: 'feasibility', label: t('colFeasibility') },
          ] }
      const criteria = rubric.criteria
      const totalMax = typeof review.totalMax === 'number' ? review.totalMax : criteria.length * 10
      const gameDomain = (review.domain || rubric.domain) === 'game'
      const isCustom = rubric.preset === 'custom'
      const aggregates = Array.isArray(review.aggregates) ? review.aggregates : []
      const reviewers = Array.isArray(review.reviewers) ? review.reviewers : []
      const titleOf = (id) => {
        const a = aggregates.find((x) => x.candidateId === id)
        return a ? a.title : id
      }
      const criteriaSourceText = isCustom
        ? t('reviewCriteriaSourceCustom', { n: criteria.length }) + ' — ' + criteria.map((c) => c.label).join(' · ')
        : rubric.preset === 'general-default' ? t('reviewCriteriaSourceGeneral') : t('reviewCriteriaSourceGame')
      const reviewerTitle = (r) => gameDomain
        ? (r.reviewer === 'designer' ? t('reviewerDesigner') : t('reviewerProducer'))
        : (r.reviewer === 'designer' ? t('reviewerDesignerGeneral') : t('reviewerProducerGeneral'))
      const reviewerDesc = (r) => gameDomain
        ? (r.reviewer === 'designer' ? t('reviewerDesignerDesc') : t('reviewerProducerDesc'))
        : (r.reviewer === 'designer' ? t('reviewerDesignerGeneralDesc') : t('reviewerProducerGeneralDesc'))
      const pickTopKey = gameDomain ? 'reviewerPickTop' : 'reviewerPickTopGeneral'
      const pickSurprisingKey = gameDomain ? 'reviewerPickSurprising' : 'reviewerPickSurprisingGeneral'
      const pickOverhypedKey = gameDomain ? 'reviewerPickOverhyped' : 'reviewerPickOverhypedGeneral'
      return h('div', { className: 'pd-body' },
        h('div', { className: 'pd-review-banner is-pick' },
          h('div', { className: 'pd-review-kicker' }, t('reviewConsensus')),
          h('p', { className: 'pd-review-pick' }, review.topPick + ' · ' + review.topPickTitle),
          h('p', { className: 'pd-review-note' }, t('reviewConsensusMine')),
          h('p', { className: 'pd-review-note' }, t('reviewNote')),
          h('p', { className: 'pd-review-note', style: { marginTop: '4px', fontWeight: 560 } }, criteriaSourceText),
          !isCustom ? h('p', { className: 'pd-review-note' }, t('reviewScaleNote')) : null,
          h('p', { className: 'pd-review-note' }, t('reviewLanguageNote')),
          props.mock ? h('p', { className: 'pd-review-note', style: { marginTop: '4px' } }, t('reviewMockNote')) : null),
        h('h2', { className: 'pd-track-title', style: { marginBottom: '10px' } }, t('reviewRanking')),
        h('p', { className: 'pd-hint', style: { marginBottom: '6px' } }, t('tableScrollHint')),
        h('div', { className: 'pd-table-wrap', tabIndex: 0, role: 'region', 'aria-label': t('reviewRanking') + ' — ' + t('tableScrollHint') },
          h('table', { className: 'pd-table', style: { minWidth: Math.max(760, 360 + criteria.length * 72) } },
            h('thead', null, h('tr', null,
              h('th', { className: 'pd-num' }, t('colRank')),
              h('th', null, t('colIdea')),
              h('th', null, t('colSource')),
              h('th', { className: 'pd-num' }, t('colTotalDynamic', { max: totalMax })),
              criteria.map((c) => h('th', { className: 'pd-num', key: c.id, title: c.description || c.label, style: { whiteSpace: 'normal', minWidth: '84px', maxWidth: '150px', overflowWrap: 'anywhere', lineHeight: 1.4 } }, c.label)),
              h('th', { className: 'pd-num' }, gameDomain ? t('designerShort') : 'A'),
              h('th', { className: 'pd-num' }, gameDomain ? t('producerShort') : 'B'),
              h('th', null, t('colWillingness')))),
            h('tbody', null, aggregates.map((a, i) => h('tr', { key: a.candidateId },
              h('td', { className: 'pd-num' }, String(i + 1)),
              h('td', { className: 'pd-idea-cell' }, h('strong', null, a.title), h('span', null, a.candidateId + ' · ' + (a.arm === 'direct' ? t('sourceDirect') : t('sourceCreative')) + ' ' + a.originalId)),
              h('td', null, h(SourceBadge, { arm: a.arm, label: a.arm === 'direct' ? t('sourceDirect') : t('sourceCreative') })),
              h('td', { className: 'pd-num' }, h('strong', null, a.averageTotal.toFixed(1)), h('div', { className: 'pd-section-label', style: { margin: '2px 0 0', letterSpacing: 0, fontWeight: 500 } }, gameDomain ? t('scoreSplit', { d: a.designerTotal, p: a.producerTotal }) : 'A ' + a.designerTotal + ' / B ' + a.producerTotal)),
              criteria.map((c) => h('td', { className: 'pd-num', key: c.id }, (a.dimensions && typeof a.dimensions[c.id] === 'number' ? a.dimensions[c.id] : 0).toFixed(1))),
              h('td', { className: 'pd-num' }, a.designerTotal),
              h('td', { className: 'pd-num' }, a.producerTotal),
              h('td', null, h(Willingness, { willingness: a.willingness, t, game: gameDomain })) ))))),
        h('div', { className: 'pd-reviewers' }, reviewers.map((r) => {
          const ordered = Array.isArray(r.ranking) ? r.ranking.map((id) => (r.scores || []).find((s) => s.candidateId === id)).filter(Boolean) : []
          return h('section', { className: 'pd-reviewer', key: r.reviewer },
            h('div', { className: 'pd-reviewer-head' },
              h('h3', { className: 'pd-reviewer-title' }, reviewerTitle(r)),
              h('p', { className: 'pd-hint' }, reviewerDesc(r))),
            h('div', { className: 'pd-reviewer-picks' },
              h('div', null, h('span', { className: 'pd-reviewer-pick-label' }, t(pickTopKey)), r.topPick + ' · ' + titleOf(r.topPick)),
              h('div', null, h('span', { className: 'pd-reviewer-pick-label' }, t(pickSurprisingKey)), r.mostSurprising + ' · ' + titleOf(r.mostSurprising)),
              h('div', null, h('span', { className: 'pd-reviewer-pick-label' }, t(pickOverhypedKey)), r.mostOverhyped + ' · ' + titleOf(r.mostOverhyped))),
            h('h4', { className: 'pd-section-label' }, t('reviewerVerdicts')),
            h('ul', { className: 'pd-verdict-list' }, ordered.map((s) => h('li', { className: 'pd-verdict', key: s.candidateId },
              h('div', { className: 'pd-verdict-head' },
                h('span', null, s.candidateId + ' · ' + titleOf(s.candidateId)),
                h('span', { className: 'pd-verdict-score' }, s.total + '/' + totalMax + ' · ' + willingnessLabel(s.willingness, t))),
              h('p', { className: 'pd-verdict-text' }, s.verdict)))))
        })))
    }

    function CreativeProposalsView(props) {
      const data = props.data
      const t = props.t
      const finalists = Array.isArray(data.finalists) ? data.finalists : []
      const process = data.process || null
      const defaultAnswer = data.defaultAnswer || null
      const heading = data.mode === 'direct' ? t('directHeading') : t('creativeHeading')
      return h('div', { className: 'pd-body' },
        props.banner || null,
        h('section', { className: 'pd-track' },
          h('div', { className: 'pd-track-head' },
            h('h2', { className: 'pd-track-title' }, heading),
            h(SourceBadge, { arm: data.mode === 'direct' ? 'direct' : 'creative', label: data.mode === 'direct' ? t('sourceDirect') : t('sourceCreative') }),
            h('span', { className: 'pd-badge' }, t('finalistCount', { n: finalists.length }))),
          process ? h('div', { className: 'pd-process' },
            h('span', { className: 'pd-process-item' }, t('processSeeds', { n: process.seeds })),
            h('span', { className: 'pd-process-item' }, t('processHybrids', { n: process.hybrids })),
            h('span', { className: 'pd-process-item' }, t('processCritiques', { n: process.critiques }))) : null,
          defaultAnswer && defaultAnswer.summary ? h('div', { className: 'pd-default-answer' },
            h('strong', null, t('defaultAnswerTitle')),
            h('p', null, defaultAnswer.summary)) : null,
          h('div', { className: 'pd-ideas' }, finalists.map((f) => h(IdeaCard, { key: f.id, finalist: f, t })))))
    }

    function ResultView(props) {
      const payload = props.result
      const data = payload.data || {}
      const t = props.t
      const isCreativeEngine = data.engine === 'creative'
      const review = data.aiReview && data.aiReview.enabled ? data.aiReview : null
      const tab = props.tab
      const onTabChange = props.onTabChange
      const headingRef = useRef(null)
      useEffect(() => {
        if (headingRef.current) {
          try { headingRef.current.focus() } catch { /* focus best-effort */ }
        }
      }, [data.runId, review ? 'with-review' : 'without-review'])
      const requests = data.counts ? data.counts.totalRequests : 0
      const canReview = Boolean(data.runId || payload.runId)
      const badgeMode = isCreativeEngine ? (data.mode === 'direct' ? t('badgeDirect') : t('badgeCreative')) : t('badgeDual')
      const proposalsLabel = isCreativeEngine ? t('tabsCreative') : t('tabsProposals')
      const reviewMock = data.aiReview && typeof data.aiReview.realCalls === 'boolean' ? !data.aiReview.realCalls : !data.realCalls
      const reviewErrorText = props.reviewError
        ? props.reviewError
        : (data.reviewError ? t('reviewFailedInline', { msg: data.reviewError.message || data.reviewError.code }) : null)
      const providerText = data.provider === 'dsh' ? 'DSH' : (data.provider || '—')
      const reviewBanner = !review ? h('div', { className: 'pd-review-banner' },
        h('div', { className: 'pd-review-kicker' }, t('reviewOptionalTitle')),
        h('p', { className: 'pd-review-note' }, t('reviewOptionalHint')),
        reviewErrorText ? h('div', { className: 'pd-error', role: 'alert', style: { marginTop: '10px' } },
          h('strong', null, t('reviewFailedTitle')),
          h('p', null, reviewErrorText)) : null,
        props.reviewBusy ? h('div', { style: { marginTop: '10px' } },
            h('div', { className: 'pd-progressbar', role: 'progressbar', 'aria-label': t('tabsReview'), 'aria-valuetext': t('reviewRunning') }, h('span', null)),
            h('p', { className: 'pd-hint', style: { marginBottom: '8px' } }, t('reviewRunning')),
            h(LiveProgress, { t, route: props.liveRoute, events: props.liveEvents }),
            h('div', { className: 'pd-review-actions' },
            h('button', { type: 'button', className: 'pd-btn pd-btn-small', onClick: props.onCancelReview }, t('cancelReview'))))
          : h('div', { className: 'pd-review-actions' },
              h('button', { type: 'button', className: 'pd-btn pd-btn-primary', onClick: props.onRunReview, disabled: Boolean(props.busy) || !canReview }, t('runReview')),
              data.reviewError ? h('span', { className: 'pd-hint' }, t('reviewFailedRetry')) : null)) : null
      return h('section', { className: 'pd-result' },
        h('div', { className: 'pd-result-head' },
          h('div', { className: 'pd-result-title-row' },
            h('h2', { ref: headingRef, tabIndex: -1, className: 'pd-result-title' }, data.name || t('panelTitle')),
            h('span', { className: 'pd-badge' }, badgeMode),
            h('span', { className: 'pd-badge' + (data.realCalls ? ' is-accent' : '') }, data.realCalls ? t('realBadge') : t('mockBadge')),
            review ? h('span', { className: 'pd-badge is-accent' }, t('badgeWithReview')) : null),
          h('p', { className: 'pd-hint' }, t('resultMeta', { provider: providerText, model: data.model || '—', requests, runId: data.runId || payload.runId || '—' }))),
        data.realCalls ? null : h('div', { className: 'pd-mock', role: 'note' }, t('mockWarning')),
        review ? h('div', { className: 'pd-tabs', role: 'group', 'aria-label': t('tabsAria') },
          h('button', { type: 'button', 'aria-pressed': tab === 'proposals', className: 'pd-tab' + (tab === 'proposals' ? ' is-active' : ''), onClick: () => onTabChange('proposals') }, proposalsLabel),
          h('button', { type: 'button', 'aria-pressed': tab === 'review', className: 'pd-tab' + (tab === 'review' ? ' is-active' : ''), onClick: () => onTabChange('review') }, t('tabsReview'))) : null,
        tab === 'review' && review
          ? h(ReviewView, { review, t, mock: reviewMock })
          : (isCreativeEngine
              ? h(CreativeProposalsView, { data, t, banner: reviewBanner })
              : h(ProposalsView, { data, t, banner: reviewBanner })),
        h('div', { className: 'pd-files' },
          data.workspacePath ? h('div', { className: 'pd-file-row' }, h('span', { className: 'pd-file-label' }, t('fileWorkspace')), h('span', { className: 'pd-code' }, data.workspacePath)) : null,
          h('div', { className: 'pd-file-row' }, h('span', { className: 'pd-file-label' }, t('fileRunDir')), h('span', { className: 'pd-code' }, data.runDir || '')),
          h('div', { className: 'pd-file-row' }, h('span', { className: 'pd-file-label' }, isCreativeEngine ? t('fileSummary') : t('fileProposals')), h('span', { className: 'pd-code' }, data.proposalsPath || '')),
          review && data.aiReview.reportPath ? h('div', { className: 'pd-file-row' }, h('span', { className: 'pd-file-label' }, t('fileReview')), h('span', { className: 'pd-code' }, data.aiReview.reportPath)) : null),
        h('p', { className: 'pd-next' }, isCreativeEngine ? t('resultNextCreative') : t('resultNext')))
    }

    function GameDesignPanel(props) {
      const ctx = props.ctx || GLOBAL_CONTEXT
      const t = useT(ctx)
      const useWorkspaces = props.useWorkspaces
      let workspaces = null
      if (typeof useWorkspaces === 'function') {
        workspaces = useWorkspaces((s) => s)
      }
      const items = workspaces && Array.isArray(workspaces.items)
        ? workspaces.items.filter((w) => w && typeof w.path === 'string')
        : []
      const wsPhase = workspaces && workspaces.phase
      const wsState = workspaces && workspaces.state
      const wsLoading = Boolean(workspaces) && (wsPhase === 'pending' || wsState === 'loading')
      const wsFailed = Boolean(workspaces) && wsState === 'error'
      const wsReady = Boolean(workspaces) && items.length > 0 && !wsLoading && !wsFailed
      const [selectedWs, setSelectedWs] = useState('')
      const effectiveWs = selectedWs && items.some((w) => w.path === selectedWs) ? selectedWs : (items[0] ? items[0].path : '')
      const currentLocale = localeIdOf(ctx)
      const [topicId, setTopicId] = useState('game')
      const topic = topicById(topicId)
      const isGame = topic.id === 'game'
      const [engineId, setEngineId] = useState('creative')
      const engine = isGame ? 'game' : engineId
      const currentExample = exampleFor(topicId, ctx)
      const [brief, setBrief] = useState(() => exampleFor('game', ctx))
      const [isExample, setIsExample] = useState(true)
      const [aiReview, setAiReview] = useState(false)
      const [criteria, setCriteria] = useState('')
      const [phase, setPhase] = useState('idle')
      const [elapsed, setElapsed] = useState(0)
      const [result, setResult] = useState(null)
      const [error, setError] = useState(null)
      const [notice, setNotice] = useState(null)
      const [statusMessage, setStatusMessage] = useState('')
      const [tab, setTab] = useState('proposals')
      const [reviewBusy, setReviewBusy] = useState(false)
      const [reviewError, setReviewError] = useState(null)
      const [liveRoute, setLiveRoute] = useState(null)
      const [liveEvents, setLiveEvents] = useState([])
      const abortRef = useRef(null)
      const reviewAbortRef = useRef(null)
      const seqRef = useRef(0)
      const reviewSeqRef = useRef(0)
      const startRef = useRef(0)

      useEffect(() => {
        if (phase !== 'running') return undefined
        startRef.current = Date.now()
        setElapsed(0)
        const id = setInterval(() => {
          setElapsed(Math.max(0, Math.floor((Date.now() - startRef.current) / 1000)))
        }, 1000)
        return () => clearInterval(id)
      }, [phase])

      useEffect(() => {
        if (isExample) setBrief(currentExample)
      }, [currentLocale, topicId])

      useEffect(() => () => {
        if (abortRef.current) abortRef.current.abort()
        if (reviewAbortRef.current) reviewAbortRef.current.abort()
      }, [])

      const running = phase === 'running'
      const busy = running || reviewBusy

      function criteriaLineCount(text) {
        return String(text || '').split(/\r?\n/).map((line) => line.trim()).filter(Boolean).length
      }

      function selectTopic(nextId) {
        if (busy || nextId === topicId) return
        setTopicId(nextId)
        setError(null)
        setReviewError(null)
        setStatusMessage('')
        setResult(null)
        setTab('proposals')
        if (isExample || brief.trim() === '') {
          setBrief(exampleFor(nextId, ctx))
          setIsExample(true)
          setNotice(null)
        } else {
          setNotice('briefKeptNotice')
        }
      }

      function selectEngine(nextId) {
        if (busy || isGame || nextId === engineId) return
        setEngineId(nextId)
        setError(null)
        setReviewError(null)
        setStatusMessage('')
        setResult(null)
        setTab('proposals')
      }

      function applyLiveEvent(event) {
        if (!event || typeof event !== 'object') return
        if (event.type === 'start') {
          setLiveRoute(event)
          return
        }
        if (event.type === 'request-start') {
          setLiveEvents((prev) => [...prev, {
            key: String(event.requestId || '') + ':' + String(event.sequence === undefined ? prev.length : event.sequence),
            requestId: event.requestId,
            sequence: event.sequence,
            task: event.task,
            provider: event.provider,
            model: event.model,
            state: 'running',
          }])
          return
        }
        if (event.type === 'request-end') {
          setLiveEvents((prev) => {
            const index = prev.findIndex((item) => item.requestId === event.requestId && item.sequence === event.sequence)
            const merged = {
              ...(index >= 0 ? prev[index] : {
                key: String(event.requestId || '') + ':' + String(event.sequence),
                requestId: event.requestId,
                sequence: event.sequence,
                task: event.task,
                provider: event.provider,
                model: event.model,
              }),
              state: event.status === 'ok' ? 'done' : 'failed',
              latencyMs: event.latencyMs,
              usage: event.usage || null,
              error: event.error || null,
            }
            if (index < 0) return [...prev, merged]
            return prev.map((item, i) => (i === index ? merged : item))
          })
        }
      }

      async function readResponsePayload(response) {
        const contentType = response.headers.get('content-type') || ''
        if (contentType.includes('ndjson')) {
          return await readNdjsonResponse(response, applyLiveEvent)
        }
        let payload = null
        let raw = ''
        try {
          raw = await response.text()
          payload = raw ? JSON.parse(raw) : null
        } catch {
          payload = null
        }
        if (!response.ok || !payload || payload.ok !== true) {
          const message = (payload && (payload.summary || (payload.data && payload.data.error && payload.data.error.message))) || raw || ('HTTP ' + response.status)
          throw new Error(message)
        }
        return payload
      }

      async function generate() {
        const text = brief.trim()
        if (!text) {
          setError(t('emptyBrief'))
          return
        }
        if (aiReview && criteriaLineCount(criteria) > 8) {
          setError(t('reviewCriteriaTooMany'))
          return
        }
        if (!wsReady || !effectiveWs) {
          setError(wsLoading ? t('workspaceLoading') : wsFailed ? t('workspaceError') : t('workspaceEmpty'))
          return
        }
        if (abortRef.current) abortRef.current.abort()
        const controller = new AbortController()
        abortRef.current = controller
        const seq = ++seqRef.current
        setPhase('running')
        setError(null)
        setNotice(null)
        setReviewError(null)
        setLiveRoute(null)
        setLiveEvents([])
        setStatusMessage(t('statusStarted'))
        try {
          const routePath = engine === 'game' ? ROUTE : 'api/plan-divergence/creative'
          const url = new URL(routePath, document.baseURI)
          const reviewCriteria = aiReview && criteria.trim() ? { reviewCriteria: criteria.trim() } : {}
          const body = engine === 'game'
            ? { brief: text, aiReview: Boolean(aiReview), workspacePath: effectiveWs, stream: true, ...reviewCriteria }
            : { brief: text, mode: engine, aiReview: Boolean(aiReview), workspacePath: effectiveWs, stream: true, ...reviewCriteria }
          const response = await fetch(url.href, {
            method: 'POST',
            credentials: 'same-origin',
            cache: 'no-store',
            signal: controller.signal,
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify(body),
          })
          const payload = await readResponsePayload(response)
          if (seq !== seqRef.current) return
          setResult(payload)
          setPhase('done')
          setTab('proposals')
          const hasReview = Boolean(payload.data && payload.data.aiReview && payload.data.aiReview.enabled)
          if (engine === 'game') {
            const directCount = payload.data && payload.data.tracks && payload.data.tracks.direct ? payload.data.tracks.direct.finalists.length : 0
            const creativeCount = payload.data && payload.data.tracks && payload.data.tracks.creative ? payload.data.tracks.creative.finalists.length : 0
            setStatusMessage(hasReview
              ? t('statusCompletedReview', { direct: directCount, creative: creativeCount })
              : t('statusCompleted', { direct: directCount, creative: creativeCount }))
          } else {
            const n = payload.data && Array.isArray(payload.data.finalists) ? payload.data.finalists.length : 0
            setStatusMessage(hasReview ? t('statusCompletedCreativeReview', { n }) : t('statusCompletedCreative', { n }))
          }
        } catch (err) {
          if (seq !== seqRef.current) return
          if (err && err.name === 'AbortError') {
            setPhase('idle')
            setNotice('cancelled')
            setStatusMessage(t('cancelled'))
            return
          }
          setError(friendlyError(err, t))
          setPhase('error')
          setStatusMessage(t('statusFailed'))
        } finally {
          if (abortRef.current === controller) abortRef.current = null
        }
      }

      function cancelGeneration() {
        if (abortRef.current) abortRef.current.abort()
      }

      function cancelReview() {
        if (reviewAbortRef.current) reviewAbortRef.current.abort()
      }

      async function runReview() {
        const payload = result
        const data = payload && payload.data ? payload.data : {}
        const runId = data.runId || (payload && payload.runId) || ''
        const ws = data.workspacePath || (wsReady ? effectiveWs : '')
        if (!runId) {
          setReviewError(t('networkError'))
          return
        }
        if (!ws) {
          setReviewError(t('workspaceRequiredError'))
          return
        }
        if (criteriaLineCount(criteria) > 8) {
          setReviewError(t('reviewCriteriaTooMany'))
          return
        }
        if (reviewAbortRef.current) reviewAbortRef.current.abort()
        const controller = new AbortController()
        reviewAbortRef.current = controller
        const seq = ++reviewSeqRef.current
        setReviewBusy(true)
        setReviewError(null)
        setLiveRoute(null)
        setLiveEvents([])
        setStatusMessage(t('statusReviewStarted'))
        try {
          const reviewPath = data.engine === 'creative' ? 'api/plan-divergence/creative/review' : 'api/plan-divergence/game/review'
          const url = new URL(reviewPath, document.baseURI)
          const response = await fetch(url.href, {
            method: 'POST',
            credentials: 'same-origin',
            cache: 'no-store',
            signal: controller.signal,
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ runId, workspacePath: ws, stream: true, ...(criteria.trim() ? { reviewCriteria: criteria.trim() } : {}) }),
          })
          const out = await readResponsePayload(response)
          if (seq !== reviewSeqRef.current) return
          const review = out.data && out.data.aiReview
          if (!review || review.enabled !== true) throw new Error(t('reviewFailedTitle'))
          setResult((prev) => {
            if (!prev) return prev
            const prevData = prev.data || {}
            return {
              ...prev,
              data: {
                ...prevData,
                aiReview: review,
                counts: {
                  ...(prevData.counts || {}),
                  ...(out.data.counts || {}),
                  totalRequests: out.data.counts && typeof out.data.counts.totalRequests === 'number' ? out.data.counts.totalRequests : prevData.counts && prevData.counts.totalRequests,
                  reviewers: out.data.counts && typeof out.data.counts.reviewers === 'number' ? out.data.counts.reviewers : prevData.counts && prevData.counts.reviewers,
                },
                artifacts: out.data.artifacts || prevData.artifacts,
              },
            }
          })
          setTab('review')
          setStatusMessage(t('statusReviewCompleted', { title: review.topPickTitle || review.topPick }))
        } catch (err) {
          if (seq !== reviewSeqRef.current) return
          if (err && err.name === 'AbortError') {
            setNotice('reviewCancelled')
            setStatusMessage(t('reviewCancelled'))
            return
          }
          setReviewError(friendlyError(err, t))
          setStatusMessage(t('statusReviewFailed'))
        } finally {
          if (reviewAbortRef.current === controller) reviewAbortRef.current = null
          setReviewBusy(false)
        }
      }

      function loadExample() {
        if (busy) return
        setBrief(currentExample)
        setIsExample(true)
        setNotice('exampleLoaded')
        setError(null)
      }

      function onBriefChange(value) {
        setBrief(value)
        setIsExample(false)
        if (notice) setNotice(null)
        if (error) setError(null)
      }

      function onCriteriaChange(value) {
        setCriteria(value)
        if (notice && notice !== 'briefKeptNotice') setNotice(null)
        if (error) setError(null)
        if (reviewError) setReviewError(null)
      }

      function toggleAiReview() {
        setAiReview((v) => !v)
        if (error) setError(null)
      }

      const workspaceRow = (items.length > 0 && !wsFailed && !wsLoading)
        ? h('div', { className: 'pd-row' },
            h('label', { className: 'pd-label', htmlFor: 'pd-workspace' }, t('workspaceLabel')),
            h('select', { id: 'pd-workspace', className: 'pd-select', value: effectiveWs, disabled: busy || !wsReady, onChange: (e) => setSelectedWs(e.target.value) },
              items.map((w) => h('option', { key: w.path, value: w.path }, (w.title || w.path) + ' — ' + w.path))),
            h('span', { className: 'pd-hint' }, t('workspaceHint')))
        : h('div', { className: 'pd-row' },
            h('span', { className: 'pd-label' }, t('workspaceLabel')),
            h('span', { className: 'pd-hint' + (wsFailed || (!wsLoading) ? ' is-warning' : '') },
              wsLoading ? t('workspaceLoading') : wsFailed ? t('workspaceError') : t('workspaceEmpty')))

      const noticeIsKept = notice === 'briefKeptNotice'
      const noticeText = notice ? t(notice) : ''
      const counterText = (isExample ? t('examplePrefilled') + ' · ' : '') + (noticeText ? noticeText + ' · ' : '') + t('briefChars', { n: brief.length })
      const costText = engine === 'game'
        ? (aiReview ? t('costWithReview') : t('costNoReview'))
        : engine === 'direct'
          ? (aiReview ? t('costDirectReview') : t('costDirect'))
          : (aiReview ? t('costCreativeReview') : t('costCreative'))
      const generateLabel = running ? t('generatingBtn') : (error && !result ? t('retry') : (engine === 'game' ? t('generate') : t('generateCreative')))
      const progressItems = engine === 'game'
        ? [h('span', { key: 'direct', className: 'pd-progress-item' }, t('progressDirect')), h('span', { key: 'creative', className: 'pd-progress-item' }, t('progressCreative'))]
        : engine === 'direct'
          ? [h('span', { key: 'direct', className: 'pd-progress-item' }, t('progressDirect'))]
          : [h('span', { key: 'creative', className: 'pd-progress-item' }, t('progressCreativeFour'))]

      return h('div', { className: 'pd-root' },
        h('style', null, CSS),
        h('div', { className: 'pd-sr', role: 'status', 'aria-live': 'polite', 'aria-atomic': 'true' }, statusMessage),
        h('header', { className: 'pd-header' },
          h('div', { className: 'pd-eyebrow' }, t('eyebrow')),
          h('h1', { className: 'pd-title' }, t('panelTitle')),
          h('p', { className: 'pd-subtitle' }, t('panelSubtitle'))),
        h('section', { className: 'pd-card' },
          h('div', { className: 'pd-field-head', style: { marginBottom: '4px' } },
            h('span', { className: 'pd-label' }, t('modeLabel')),
            h('span', { className: 'pd-hint' }, t('modeLabelHint') || '')),
          h('div', { className: 'pd-modes', role: 'group', 'aria-label': t('modeLabel') },
            TOPICS.map((m) => h('button', {
              key: m.id, type: 'button', 'aria-pressed': topicId === m.id, disabled: busy,
              className: 'pd-mode' + (topicId === m.id ? ' is-active' : ''),
              onClick: () => selectTopic(m.id),
            },
            h('span', { className: 'pd-mode-name' }, t(m.labelKey) + (topicId === m.id ? ' ✓' : '')),
            h('span', { className: 'pd-mode-desc' }, t(m.descKey)),
            h('span', { className: 'pd-mode-meta' }, t(m.id === 'game' ? 'metaGame' : 'metaTopic'))))),
          isGame
            ? h('div', { className: 'pd-engine' }, h('p', { className: 'pd-hint' }, t('engineGameFixed')))
            : h('div', { className: 'pd-engine' },
                h('div', { className: 'pd-engine-row' },
                  h('span', { className: 'pd-label' }, t('engineLabel')),
                  h('div', { className: 'pd-engine-group', role: 'group', 'aria-label': t('engineLabel') },
                    h('button', { type: 'button', 'aria-pressed': engineId === 'creative', disabled: busy, className: 'pd-engine-btn' + (engineId === 'creative' ? ' is-active' : ''), onClick: () => selectEngine('creative') }, t('engineCreative') + (engineId === 'creative' ? ' ✓' : '')),
                    h('button', { type: 'button', 'aria-pressed': engineId === 'direct', disabled: busy, className: 'pd-engine-btn' + (engineId === 'direct' ? ' is-active' : ''), onClick: () => selectEngine('direct') }, t('engineDirect') + (engineId === 'direct' ? ' ✓' : ''))))),
          h('div', { className: 'pd-field-head', style: { marginTop: '18px' } },
            h('label', { className: 'pd-label', htmlFor: 'pd-brief' }, t(topic.briefKey)),
            h('button', { type: 'button', className: 'pd-link', onClick: loadExample, disabled: busy }, t('loadExample'))),
          h('textarea', {
            id: 'pd-brief', className: 'pd-textarea', value: brief, rows: 10,
            placeholder: t('briefPlaceholder'), 'aria-describedby': 'pd-brief-counter', disabled: busy,
            onChange: (e) => onBriefChange(e.target.value),
          }),
          h('div', { id: 'pd-brief-counter', className: 'pd-counter' + (noticeIsKept ? ' is-warning' : '') }, counterText),
          workspaceRow,
          h('div', { className: 'pd-switch-row' },
            h('button', {
              id: 'pd-ai-review', type: 'button', role: 'switch', 'aria-checked': aiReview,
              'aria-labelledby': 'pd-ai-review-label', 'aria-describedby': 'pd-ai-review-hint', disabled: busy,
              className: 'pd-switch' + (aiReview ? ' is-on' : ''),
              onClick: toggleAiReview,
            }, h('span', { className: 'pd-switch-thumb' })),
            h('div', { className: 'pd-switch-copy' },
              h('label', { id: 'pd-ai-review-label', className: 'pd-switch-label', htmlFor: 'pd-ai-review' }, t('aiReviewLabel')),
              h('span', { className: 'pd-switch-state', 'aria-hidden': 'true' }, aiReview ? t('switchOn') : t('switchOff')),
              h('p', { id: 'pd-ai-review-hint', className: 'pd-hint' }, t('aiReviewHint')))),
          h('div', { className: 'pd-criteria' },
            h('div', { className: 'pd-field-head', style: { marginBottom: '4px' } },
              h('label', { className: 'pd-label', htmlFor: 'pd-criteria' }, t('reviewCriteriaLabel')),
              criteria ? h('button', { type: 'button', className: 'pd-link', disabled: busy, onClick: () => onCriteriaChange('') }, t('clearCriteria')) : null),
            h('textarea', {
              id: 'pd-criteria', className: 'pd-textarea', rows: 4, value: criteria,
              placeholder: t('reviewCriteriaPlaceholder'), 'aria-describedby': 'pd-criteria-hint', disabled: busy,
              onChange: (e) => onCriteriaChange(e.target.value),
            }),
            h('p', { id: 'pd-criteria-hint', className: 'pd-hint', style: { marginTop: '5px' } }, t('reviewCriteriaHint') + ' ' + t('reviewScaleNote')),
            criteria.trim() && !aiReview ? h('p', { className: 'pd-hint', role: 'note', style: { marginTop: '5px', fontWeight: 560 } }, t('criteriaNotAppliedHint')) : null),
          h('div', { className: 'pd-actions' },
            h('button', { type: 'button', className: 'pd-btn pd-btn-primary', onClick: generate, disabled: busy || brief.trim() === '' || !wsReady || !effectiveWs }, generateLabel),
            h('span', { className: 'pd-hint' }, costText)),
          running ? h('div', { className: 'pd-progress' },
            h('div', { className: 'pd-progressbar', role: 'progressbar', 'aria-label': t('generating'), 'aria-valuetext': t('generating') }, h('span', null)),
            h('div', { className: 'pd-progress-list' }, progressItems, aiReview ? h('span', { className: 'pd-progress-item' }, t('progressReview')) : null),
            h(LiveProgress, { t, route: liveRoute, events: liveEvents }),
            h('div', { className: 'pd-progress-foot' },
              h('span', null, engine === 'game' ? t('progressIndeterminate') : t('progressIndeterminateGeneric')),
              h('span', { 'aria-hidden': 'true' }, t('elapsed', { s: elapsed }))),
            h('div', { className: 'pd-review-actions' },
              h('button', { type: 'button', className: 'pd-btn pd-btn-small', onClick: cancelGeneration }, t('cancel')))) : null,
          error ? h('div', { className: 'pd-error', role: 'alert' },
            h('strong', null, t('errorTitle')),
            h('p', null, error)) : null),
        result ? h(ResultView, { result, t, tab, onTabChange: setTab, onRunReview: runReview, onCancelReview: cancelReview, reviewBusy, reviewError, busy, liveRoute, liveEvents }) : null,
        h('footer', { className: 'pd-footer' }, t('footerNote')))
    }

    let GLOBAL_CONTEXT = null

    function bindPanel(ctx) {
      return function BoundGameDesignPanel(props) {
        GLOBAL_CONTEXT = ctx
        return h(GameDesignPanel, Object.assign({}, props, { ctx }))
      }
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        GLOBAL_CONTEXT = ctx
        if (ctx.effect && ctx.locale && typeof ctx.locale.register === 'function') {
          ctx.effect(() => ctx.locale.register(NS, DICT))
        } else if (ctx.locale && typeof ctx.locale.register === 'function') {
          ctx.locale.register(NS, DICT)
        }
        const getNavLabel = () => {
          try {
            const bound = ctx.locale && typeof ctx.locale.bind === 'function' ? ctx.locale.bind(NS) : null
            if (bound) {
              const resolved = bound('navLabel')
              if (typeof resolved === 'string') return resolved
            }
          } catch { /* keep fallback label */ }
          return 'PlanDivergence'
        }
        const Panel = bindPanel(ctx)
        ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
          name: 'sidebar.panellist', id: 'plan-divergence', order: 65, label: getNavLabel,
        }, PanelIcon))
        ctx.slots.inject('main', () => ctx.slots.register({
          name: 'main', key: 'plan-divergence',
        }, Panel))
      },
    }
  },
})
