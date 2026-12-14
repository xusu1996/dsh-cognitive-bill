window.__ModuleLoader__.load({
  id: 'dsh-cognitive-bill',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useState, useEffect, useRef, useCallback } = React

    const KEY = 'cognitive-bill-v1'
    const THEME_KEY = 'cognitive-bill-theme'
    const PREFS_KEY = 'cognitive-bill-prefs-v1'
    const VERSION = '0.4.0'
    const MAX_CLAIM = 480
    const MAX_ACTUAL = 480
    const MAX_OTHER = 60
    const MAX_AMOUNT_LEN = 10
    const MAX_FILES = 9
    const MAX_LINKS = 3
    // 门禁未过的草稿：留给用户改一版的时间，到点自动删除（训练一次性写好行动预判）
    const AUTO_DEL_MS = 30 * 60 * 1000
    // 时间投入没估时，系统按 3 天给予兜底封账日（账单宁可被现实打断，也不能永远挂着）
    const FALLBACK_DAYS = 3
    const EMPTY = () => ({ v: 1, bills: [], meta: { seq: 0, capCash: 0, capHours: 0 } })
    const ORIGIN = (typeof window !== 'undefined' && window.location && window.location.origin) || ''

    const DEFAULT_PREFS = {
      themeMode: 'dark',       // 'light' | 'dark' | 'system'
      lang: 'zh',              // 'zh' | 'en'
      density: 'standard',     // 'standard' | 'minimal'
      openSort: 'due-asc',     // 'due-asc' | 'due-desc' | 'created-desc'
      closedSort: 'created-desc', // 'created-desc' | 'created-asc'
      aiEnabled: true,         // boolean: 是否允许 AI 介入（挂账/结账/逃单）
      evidenceImages: false,   // boolean: 结账时是否把实证图片一并发送给模型
      exportEvidence: 'thumb', // 'thumb' | 'full'
      exportAi: true,          // boolean
      exportFooter: true,      // boolean
      exportAuthor: '',        // string: 导出落款署名（选填，最多 12 字）
    }

    const loadPrefs = () => {
      try {
        const legacyTheme = localStorage.getItem(THEME_KEY)
        const base = { ...DEFAULT_PREFS, themeMode: legacyTheme === 'light' ? 'light' : 'dark' }
        const raw = JSON.parse(localStorage.getItem(PREFS_KEY) || 'null')
        if (!raw || typeof raw !== 'object') return base
        return {
          themeMode: ['light', 'dark', 'system'].includes(raw.themeMode) ? raw.themeMode : base.themeMode,
          lang: raw.lang === 'en' ? 'en' : 'zh',
          density: raw.density === 'minimal' ? 'minimal' : 'standard',
          openSort: ['due-asc', 'due-desc', 'created-desc'].includes(raw.openSort) ? raw.openSort : 'due-asc',
          closedSort: ['created-desc', 'created-asc'].includes(raw.closedSort) ? raw.closedSort : 'created-desc',
          aiEnabled: raw.aiEnabled !== false,
          evidenceImages: raw.evidenceImages === true,
          exportEvidence: raw.exportEvidence === 'full' ? 'full' : 'thumb',
          exportAi: raw.exportAi !== false,
          exportFooter: raw.exportFooter !== false,
          exportAuthor: typeof raw.exportAuthor === 'string' ? raw.exportAuthor.slice(0, 12) : '',
        }
      } catch { return { ...DEFAULT_PREFS } }
    }
    const savePrefs = p => { try { localStorage.setItem(PREFS_KEY, JSON.stringify(p)) } catch {} }

    const I18N = {
      zh: {
        app: '认知账单', bills: '账单', review: '复盘', models: '巨人经验', settings: '设置', menu: '菜单',
        newBill: '+ 开一张', newBillTitle: '开一张', settleTitle: '结账',
        backBills: '← 返回账单', backReview: '← 返回复盘', backModels: '← 返回巨人经验', backModify: '← 返回修改', backBill: '← 返回账单', backStake: '← 回去改投入',
        byStatus: '按状态', byTime: '按时间', openGrp: '挂账中', doneGrp: '已结束',
        dueAsc: '到期升序', dueDesc: '到期降序', createdDesc: '开单倒序', createdAsc: '开单升序',
        open: '挂账中', win: '预判成功', lose: '预判失败', skipped: '已逃单',
        due: '到期', dueToday: '今日 23:59 截止', unlocked: '未锁定', emptyBills: '共 0 笔账单',
        general: '通用', appearance: '外观', light: '浅色', dark: '深色', system: '跟随系统',
        language: '语言', aiModel: 'AI 模型', aiSwitch: 'AI 洞察', modelSource: '模型来源',
        evidenceLbl: '实证材料', evidenceHint: '开启后连同图片一起发送给模型',
        overBadge: '超支', evidenceBadge: '实证',
        evidenceHintNoVision: '当前模型不支持图片，仅发送文字',
        modeDefault: '跟随 DSH', modeSelected: '指定已配', modeCustom: '自定义 API',
        currentDefault: '当前默认', provider: '厂商', model: '模型', noModels: '未检测到可用模型',
        baseUrl: 'Base URL', apiKey: 'API Key', modelName: '模型名称',
        apiKeyPh: '输入 API Key', apiKeyKeep: '已存本机，留空保持不变',
        testConn: '测试连接', testing: '测试中…', save: '保存', saved: '已保存', saving: '保存中…',
        testOk: '连接正常', testFail: '连接失败', clearKey: '清除 Key',
        listSection: '账单列表', density: '展示密度', standard: '标准', minimal: '极简',
        openSortLbl: '挂账中排序', closedSortLbl: '已结束 / 按时间',
        exportSection: '导出图片', expEvidence: '实证图片', expThumb: '缩略图', expFull: '完整图',
        expAi: 'AI 洞察', expFooter: '落款与二维码', optShow: '显示', optHide: '隐藏',
        expAuthor: '落款署名', expAuthorPh: '选填，如：徐宿', expCustomQr: '链接与二维码', comingSoon: '暂未开放',
        dataDir: '数据目录',
        pred: '预判', stake: '投入', money: '金钱', time: '时间', otherRes: '其他投入资源', otherShort: '其他投入', otherTag: '其他',
        uncertain: '不确定', noCash: '无需现金', lockCap: '锁定上限', estTerm: '预估期限',
        timeFallbackHint: '不设期限 → 按 3 天封账（{d} 23:59）',
        noHidden: '无额外隐性消耗', writeStake: '写明投入',
        equivAmt: '折合金额（选填）', amtPh: '输入金额', amtUnit: '元', dayUnit: '天', estDue: '预计到期',
        submitEval: '挂账并生成 AI 洞察', submitDirect: '直接挂账',
        claimPh: '打算做什么、预估会带来什么可观察的变化（更推荐连带原委和理由一并写入）……',
        otherPh: '例：高强度精神损耗 / 动用个人人情 / 某种信任成本',
        toSettle: '去结账', saveImg: '保存图片', savingImg: '生成中…',
        iosSaveHint: '长按图片 → 存储到照片', close: '关闭',
        loadingModel: '加载模型列表中…', backendUnavailable: '未连接后台设置接口（请完全重启 DSH 后生效）',
        // 洞察、小票与结账
        aiEval: '挂账 · AI 洞察', noEval: '暂无洞察', stampOpen: '挂 账 中', stampEnd: '已 结 束',
        generating: '内容生成中', genFailed: '生成失败', retry: '重试', editBack: '返回修改',
        outOfScope: '非行动预判，不满足挂账门槛', incomplete: '要素残缺',
        stubIdentify: '预判识别', autoDelTpl: '{t} 后自动删除',
        riskIrreversible: '损失较大且不可逆',
        gateAction: '行为', gateStructure: '预期', gateVerifiable: '证伪',
        gateMissAction: '没写明具体行为', gateMissStructure: '没写明预期变化', gateMissVerifiable: '不可证伪', gateOk: '已写明',
        refRewrite: '参考改写',
        inCtrlShort: '可控', inUnctrlShort: '不可控', resPredShort: '可预测', resUnpredShort: '不可预测',
        actual: '实际发生', linksLbl: '链接', reconcile: '结账 · AI 洞察', auditLbl: '对账',
        origBill: '原账单', actualPh: '写明实际结果与花费情况', evidenceOpt: '实证材料（选填）',
        uploading: '上传中…', uploadHint: '点击选图 / 拖拽图片',
        errImgOnly: '仅支持图片格式', errImgSize: '图片超过 8MB', errImgType: '不支持该图片格式', errImgMax: '最多上传 9 张实证图片', errUpload: '上传失败',
        verdictLbl: '结果判定', settleBtn: '结账', evidenceAlt: '实证',
        // 删除与重新洞察确认
        delBtn: '删除', delTitle: '删除这张账单？',
        delDesc: '删除后该账单及关联的实证图片会立即消失，无法复原。',
        cancel: '取消', confirmDel: '确认删除',
        reInsight: '重新洞察', addInsight: '补做洞察', reInsightRunning: '生成中…',
        reInsightTitle: '重新生成 AI 洞察',
        reInsightDesc: '将用当前模型与最新规则重新生成并覆盖原有 AI 洞察，账单本身记录与状态保持不变。',
        addInsightTitle: '补做 AI 洞察',
        addInsightDesc: '将用当前模型与最新规则为这张账单补充生成 AI 洞察。',
        confirmReInsight: '开始生成',
        // 账单草稿
        draftGrp: '账单草稿', draftChecking: '识别中', draftConfirm: '需确认', stampDraft: '草 稿',
        discard: '放弃', discardTitle: '放弃这张账单草稿？',
        discardDesc: '放弃后这张草稿会立即消失，无法复原。',
        // 复盘看板
        qCcSub: '稳健执行', qCuSub: '小成本试错', qUcSub: '边界缺失', qUuSub: '高风险失控',
        unassessedLbl: '未启用 AI 洞察',
        rvStatsSec: '账本统计', rvRangeAll: '全部', rvRange30: '30天', rvRange90: '90天',
        rvFulfill: '履约率', rvHit: '命中率', rvSpend: '真实投入', rvEvidence: '实证率',
        rvQuadSec: '决策四象限', rvQuadHint: '点任意项看账单', rvAxisPred: '可预测', rvAxisUnpred: '不可预测', rvAxisCap: '可控', rvAxisUncap: '失控',
        rvModelSec: '巨人经验命中频次', rvModelHint: '按累计触发排序', rvModelEmpty: '当前范围内暂无巨人经验命中记录',
        rvGateSec: '识别', rvGateHint: '纯代码统计',
        rvGatePass: '识别通过率', rvGateIncomplete: '要素残缺', rvGateOut: '非行动预判', rvGateAutoDel: '自动删除',
        rvGateEmpty: '当前范围内暂无识别记录', rvGateTotal: '共识别 {n} 次',
        rvSortDesc: '按开单时间倒序', rvShowAll: '展开全部', rvViewModel: '查看这条理论', rvNoBills: '暂无账单记录',
        // 错误细节
        errUnparsed: '模型返回格式异常（非有效 JSON）',
        errNoUrl: '未填写 Base URL', errNoModel: '未填写模型名称',
        errEmpty: '模型返回空内容', errTimeout: '请求超时',
        errInterrupted: '生成被中断，可重试',
        // 巨人经验库与结账数据
        modelsAll: '全部', baseModelSec: '常用',
        aiDebugNote: '注：模型还在调试期，洞察内容仅供参考',
        stagePreShort: '挂账', stagePostShort: '结账', stageBothShort: '通用',
        stageLbl: '状态图解 · 账单微标', whenTrigger: '什么时候触发（字面信号）', whenExclude: '什么时候别乱用（排除项）',
        casesSec: '正反校准案例', posCaseTag: '适用正例', negCaseTag: '误判反例',
        matchedBills: '你的历史命中账单', emptyMatched: '暂无命中账单',
        aiRuleToggle: '查看 AI 调用口径（Skill 单一真相）', expand: '展开', collapse: '收起',
      },
      en: {
        app: 'Cognitive Bill', bills: 'Bills', review: 'Review', models: 'Giants\' Wisdom', settings: 'Settings', menu: 'Menu',
        newBill: '+ New Bill', newBillTitle: 'New Bill', settleTitle: 'Settle',
        backBills: '← Bills', backReview: '← Review', backModels: '← Giants\' Wisdom', backModify: '← Edit', backBill: '← Bill', backStake: '← Adjust Input',
        byStatus: 'Status', byTime: 'Time', openGrp: 'Open', doneGrp: 'Closed',
        dueAsc: 'Due Earliest', dueDesc: 'Due Latest', createdDesc: 'Newest First', createdAsc: 'Oldest First',
        open: 'Open', win: 'Hit', lose: 'Miss', skipped: 'Skipped',
        due: 'Due', dueToday: 'Due today 23:59', unlocked: 'Uncapped', emptyBills: '0 bills',
        general: 'General', appearance: 'Appearance', light: 'Light', dark: 'Dark', system: 'System',
        language: 'Language', aiModel: 'AI Model', aiSwitch: 'AI Insight', modelSource: 'Source',
        evidenceLbl: 'Evidence', evidenceHint: 'Images are sent to the model when on',
        overBadge: 'Over', evidenceBadge: 'Proof',
        evidenceHintNoVision: 'This model has no image input; text only',
        modeDefault: 'DSH Default', modeSelected: 'DSH Model', modeCustom: 'Custom API',
        currentDefault: 'Active Default', provider: 'Provider', model: 'Model', noModels: 'No models detected',
        baseUrl: 'Base URL', apiKey: 'API Key', modelName: 'Model ID',
        apiKeyPh: 'Enter API Key', apiKeyKeep: 'Saved locally, leave blank to keep',
        testConn: 'Test', testing: 'Testing…', save: 'Save', saved: 'Saved', saving: 'Saving…',
        testOk: 'Connected', testFail: 'Failed', clearKey: 'Clear Key',
        listSection: 'Bill List', density: 'Density', standard: 'Standard', minimal: 'Minimal',
        openSortLbl: 'Open Sort', closedSortLbl: 'Closed / Time',
        exportSection: 'Export Image', expEvidence: 'Evidence', expThumb: 'Thumbnail', expFull: 'Full',
        expAi: 'AI Insight', expFooter: 'Brand & QR', optShow: 'Show', optHide: 'Hide',
        expAuthor: 'Signature', expAuthorPh: 'Optional, e.g. Alex', expCustomQr: 'Link & QR', comingSoon: 'Coming soon',
        dataDir: 'Data Dir',
        pred: 'Prediction', stake: 'Input', money: 'Money', time: 'Time', otherRes: 'Other Input', otherShort: 'Other Input', otherTag: 'Other',
        uncertain: 'Uncertain', noCash: 'No Cash', lockCap: 'Set Cap', estTerm: 'Timeline',
        timeFallbackHint: 'No deadline → closes in 3 days ({d} 23:59)',
        noHidden: 'No Hidden Cost', writeStake: 'Specify',
        equivAmt: 'Approx. Amount (optional)', amtPh: 'Amount', amtUnit: '', dayUnit: 'd', estDue: 'Due',
        submitEval: 'Create & Get AI Insight', submitDirect: 'Create Bill',
        claimPh: 'What action will you take, and what observable change do you predict (context & reasoning welcome)...',
        otherPh: 'e.g., High mental load / Personal favor / Reputation risk',
        toSettle: 'Settle', saveImg: 'Save Image', savingImg: 'Rendering…',
        iosSaveHint: 'Long-press the image → Save to Photos', close: 'Close',
        loadingModel: 'Loading models…', backendUnavailable: 'Settings API unavailable (restart DSH to load backend)',
        // Eval, receipt, settle
        aiEval: 'OPEN · AI INSIGHT', noEval: 'No insight', stampOpen: 'OPEN', stampEnd: 'CLOSED',
        generating: 'Generating…', genFailed: 'Generation failed', retry: 'Retry', editBack: 'Edit',
        outOfScope: 'Not an action prediction — below the bar', incomplete: 'Incomplete prediction',
        stubIdentify: 'Prediction Check', autoDelTpl: 'auto-delete in {t}',
        riskIrreversible: 'Large irreversible loss',
        gateAction: 'Action', gateStructure: 'Expected', gateVerifiable: 'Falsifiable',
        gateMissAction: 'No concrete action specified', gateMissStructure: 'No expected outcome specified', gateMissVerifiable: 'Not falsifiable', gateOk: 'Specified',
        refRewrite: 'Suggested rewrite',
        inCtrlShort: 'Capped', inUnctrlShort: 'Uncapped', resPredShort: 'Predictable', resUnpredShort: 'Unpredictable',
        actual: 'Actual Outcome', linksLbl: 'Links', reconcile: 'SETTLED · AI INSIGHT', auditLbl: 'Audit',
        origBill: 'Original Bill', actualPh: 'Describe what actually happened and the actual cost', evidenceOpt: 'Evidence (optional)',
        uploading: 'Uploading…', uploadHint: 'Click or drag images here',
        errImgOnly: 'Images only', errImgSize: 'Image exceeds 8MB', errImgType: 'Unsupported image format', errImgMax: 'Up to 9 evidence images', errUpload: 'Upload failed',
        verdictLbl: 'Verdict', settleBtn: 'Settle Bill', evidenceAlt: 'Evidence',
        // Delete & re-insight confirmation
        delBtn: 'Delete', delTitle: 'Delete this bill?',
        delDesc: 'This bill and its attached images will be permanently removed and cannot be recovered.',
        cancel: 'Cancel', confirmDel: 'Delete Permanently',
        reInsight: 'Re-run Insight', addInsight: 'Run Insight', reInsightRunning: 'Running…',
        reInsightTitle: 'Regenerate AI Insight',
        reInsightDesc: 'Regenerates and replaces existing AI insight using the current model and rules. Your bill record and status remain unchanged.',
        addInsightTitle: 'Generate AI Insight',
        addInsightDesc: 'Generates AI insight for this bill using the current model and rules.',
        confirmReInsight: 'Generate',
        // Pending draft
        draftGrp: 'Drafts', draftChecking: 'Reading', draftConfirm: 'Needs OK', stampDraft: 'DRAFT',
        discard: 'Discard', discardTitle: 'Discard this draft?',
        discardDesc: 'This draft will be permanently removed and cannot be recovered.',
        // Review dashboard
        qCcSub: 'Steady', qCuSub: 'Low-Cost Trial', qUcSub: 'Missing Cap', qUuSub: 'High Risk',
        unassessedLbl: 'No AI insight',
        rvStatsSec: 'Ledger Stats', rvRangeAll: 'All', rvRange30: '30d', rvRange90: '90d',
        rvFulfill: 'Settled', rvHit: 'Accuracy', rvSpend: 'Spend', rvEvidence: 'Evidence',
        rvQuadSec: 'Decision Quadrant', rvQuadHint: 'Tap to inspect', rvAxisPred: 'Predictable', rvAxisUnpred: 'Uncertain', rvAxisCap: 'Capped', rvAxisUncap: 'Uncapped',
        rvModelSec: 'Giants\' Wisdom Hits', rvModelHint: 'By total hits', rvModelEmpty: 'No model hits in this range yet',
        rvGateSec: 'Recognition', rvGateHint: 'Pure code stats',
        rvGatePass: 'Pass rate', rvGateIncomplete: 'Incomplete', rvGateOut: 'Not a prediction', rvGateAutoDel: 'Auto-deleted',
        rvGateEmpty: 'No recognition records in this range', rvGateTotal: '{n} checks',
        rvSortDesc: 'Newest first', rvShowAll: 'Show all', rvViewModel: 'View theory', rvNoBills: 'No bills yet',
        // Error details
        errUnparsed: 'Invalid JSON response from model',
        errNoUrl: 'Missing Base URL', errNoModel: 'Missing Model ID',
        errEmpty: 'Empty model response', errTimeout: 'Request timed out',
        errInterrupted: 'Generation interrupted, retry',
        // Giants' wisdom library & settle metrics
        modelsAll: 'All', baseModelSec: 'Core',
        aiDebugNote: 'Note: Model is in tuning; insights are for reference only.',
        stagePreShort: 'Open', stagePostShort: 'Settled', stageBothShort: 'Both',
        stageLbl: 'Concept Diagram · Bill Glyph', whenTrigger: 'When to Trigger (Literal Signals)', whenExclude: 'When NOT to Use (Exclusions)',
        casesSec: 'Calibration Examples', posCaseTag: 'Valid Hit', negCaseTag: 'False Positive',
        matchedBills: 'Your Matched Bills', emptyMatched: 'No matched bills yet',
        aiRuleToggle: 'AI Rule Reference (Skill Source of Truth)', expand: 'Show', collapse: 'Hide',
      },
    }
    const tr = (lang, k) => (I18N[lang] && I18N[lang][k]) || I18N.zh[k] || k

    const fragLabel = (lang, f) => {
      if (lang !== 'en') return f || '—'
      if (f === '反脆弱') return 'Antifragile'
      if (f === '强韧') return 'Robust'
      if (f === '脆弱') return 'Fragile'
      if (f === '封闭自洽') return 'Closed'
      return f || '—'
    }

    const domainLabel = (lang, d) => {
      if (lang !== 'en') return d || ''
      if (d === '薄尾') return 'Thin Tail'
      if (d === '右肥尾') return 'Right Fat Tail'
      if (d === '左肥尾') return 'Left Fat Tail'
      if (d === '双侧肥尾') return 'Two-Sided Fat Tail'
      return d || ''
    }

    const fmtErr = (err, lang) => {
      const s = String(err || '').trim()
      if (!s) return ''
      if (s === 'unparsed') return tr(lang, 'errUnparsed')
      if (s === 'missing-base-url') return tr(lang, 'errNoUrl')
      if (s === 'missing-model') return tr(lang, 'errNoModel')
      if (s === 'empty-response') return tr(lang, 'errEmpty')
      if (s === 'stream-interrupted' || s === 'stream-incomplete') return tr(lang, 'errInterrupted')
      if (/aborted|timeout/i.test(s)) return tr(lang, 'errTimeout')
      return s.slice(0, 120)
    }

    // 到期文案：时间没估的单按 3 天兜底封账，必须让用户看见"它一定会到期"
    const dueTextOf = (bill, lang = 'zh') => {
      const en = lang === 'en'
      const at = bill.dueAt
      if (!at) return en ? 'No deadline' : '未设到期'
      if (isDueToday(at)) return tr(lang, 'dueToday')
      const fb = bill.timeEstimated === false
      if (fb) return en ? `Unest · closes ${mmdd(at)}` : `未估 · ${mmdd(at)} 封账`
      return en ? `Due ${mmdd(at)}` : `${mmdd(at)} ${tr(lang, 'due')}`
    }

    const isDueToday = dueAt => {
      if (!dueAt) return false
      const now = new Date()
      if (now.getTime() > dueAt) return false
      const d = new Date(dueAt)
      return d.getFullYear() === now.getFullYear()
        && d.getMonth() === now.getMonth()
        && d.getDate() === now.getDate()
    }

    const endOfDay = t => {
      const d = new Date(t)
      d.setHours(23, 59, 59, 999)
      return d.getTime()
    }
    const endOfDayAfter = (baseMs, days) => {
      const d = new Date(baseMs)
      d.setDate(d.getDate() + Math.max(1, Number(days) || 1))
      d.setHours(23, 59, 59, 999)
      return d.getTime()
    }

    const loadInit = () => {
      try {
        const rawStr = localStorage.getItem(KEY)
        const hasLocalRecord = rawStr !== null
        const o = JSON.parse(rawStr || 'null')
        if (!o || o.v !== 1) return { db: EMPTY(), migrated: false, hasLocalRecord }
        const base = { ...EMPTY(), ...o, meta: { ...EMPTY().meta, ...(o.meta || {}) } }
        if (base.meta.migratedV2Clean) return { db: base, migrated: false, hasLocalRecord }
        // 一次性清理 v1 旧测试单（无 evaluation），保留 v2 账单按创建时间升序重编 001..N，并对齐到期日 23:59:59
        const kept = (base.bills || [])
          .filter(b => b && ((b.evaluation && b.evaluation.evalStatus) || b.status === 'draft'))
          .sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0))
          .map((b, i) => ({
            ...b,
            no: i + 1,
            dueAt: b.dueAt ? endOfDay(b.dueAt) : null,
          }))
          .reverse()
        const next = {
          ...base,
          bills: kept,
          meta: { ...base.meta, seq: kept.length, migratedV2Clean: true },
        }
        save(next)
        return { db: next, migrated: true, hasLocalRecord: true }
      } catch { return { db: EMPTY(), migrated: false, hasLocalRecord: false } }
    }
    const save = db => { try { localStorage.setItem(KEY, JSON.stringify(db)) } catch {} }

    /* =========================================================================
       1. 双主题视觉变量（纸质账本风 v2）
       ========================================================================= */
    const T = {
      light: {
        bg: '#F6F6F3', card: '#FFFFFF', fill2: '#F6F5F1', paper: '#FDFBF7', stub: '#F5F2EA',
        line: '#E7E5E0', lineStub: '#E3DFD6', lineStrong: '#D6D3CB', dash: '#D8D3C7',
        ink: '#1C1B19', mid: '#78716C', dim: '#A8A29E', fill: '#F2F2EF',
        red: '#C0524A', redBg: 'rgba(192,82,74,.08)', redLine: 'rgba(192,82,74,.26)', redBanner: '#FBF0EF',
        green: '#4A7C59', greenBg: 'rgba(74,124,89,.09)', greenLine: 'rgba(74,124,89,.25)', greenBanner: '#EEF5F0',
        amberInk: '#B45309', amberBg: '#FFFBEB', amberLine: '#F1E0BC',
        blue: '#2B6CB0', blueBg: 'rgba(43,108,176,.10)', blueLine: 'rgba(43,108,176,.26)',
        inkBanner: '#F2F1EC',
        shadow: '0 1px 2px rgba(28,27,25,.04), 0 4px 12px -4px rgba(28,27,25,.05), inset 0 1px 0 rgba(255,255,255,.75)',
        paperShadow: '0 1px 2px rgba(28,27,25,.04), 0 8px 24px -8px rgba(28,27,25,.09), 0 16px 36px -16px rgba(28,27,25,.06), inset 0 1px 0 rgba(255,255,255,.8)',
      },
      dark: {
        bg: '#141413', card: '#1B1B19', fill2: '#23211E', paper: '#22211E', stub: '#2A2824',
        line: '#2B2925', lineStub: '#36332E', lineStrong: '#3E3B35', dash: '#3A3833',
        ink: '#F2F0EA', mid: '#A8A29E', dim: '#78716C', fill: '#26241F',
        red: '#E0827A', redBg: 'rgba(224,130,122,.13)', redLine: 'rgba(224,130,122,.32)', redBanner: '#2E2120',
        green: '#7FAE8B', greenBg: 'rgba(127,174,139,.13)', greenLine: 'rgba(127,174,139,.30)', greenBanner: '#1F2922',
        amberInk: '#E0A76A', amberBg: 'rgba(180,83,9,.15)', amberLine: '#4A3624',
        blue: '#7FB3E0', blueBg: 'rgba(127,179,224,.16)', blueLine: 'rgba(127,179,224,.34)',
        inkBanner: '#282723',
        shadow: '0 1px 2px rgba(0,0,0,.28), 0 6px 18px -6px rgba(0,0,0,.38), inset 0 1px 0 rgba(255,255,255,.04)',
        paperShadow: '0 1px 2px rgba(0,0,0,.34), 0 10px 28px -8px rgba(0,0,0,.52), 0 20px 44px -18px rgba(0,0,0,.44), inset 0 1px 0 rgba(255,255,255,.05)',
      },
    }

    /* =========================================================================
       2. 组件样式表（单栏 580px / 小票舞台 440px / 丝滑滑块 / 微图 / 独立结账）
       ========================================================================= */
    const CSS = `
.cb-root{position:relative;background:var(--bg);color:var(--ink);height:100%;display:flex;flex-direction:column;overflow:hidden;font-family:-apple-system,BlinkMacSystemFont,"Inter","PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif;-webkit-font-smoothing:antialiased;}
.cb-root *{box-sizing:border-box;}
.cb-mono{font-family:ui-monospace,"SF Mono",Menlo,Monaco,Consolas,monospace;font-variant-numeric:tabular-nums;}

/* 顶栏（与主体 580px 精准左右对齐，三列网格保证中间严格居中） */
.cb-bar{flex:none;z-index:20;background:var(--bg);border-bottom:1px solid var(--line);}
.cb-scroll{flex:1;min-height:0;overflow-y:auto;overflow-x:hidden;overflow-anchor:none;scrollbar-gutter:stable;}
.cb-bar-in{max-width:580px;margin:0 auto;padding:0 18px;height:54px;display:grid;grid-template-columns:1fr auto 1fr;align-items:center;gap:12px;}
.cb-bar-l{display:flex;align-items:center;justify-content:flex-start;min-width:0;}
.cb-bar-c{display:flex;align-items:center;justify-content:center;min-width:0;}
.cb-bar-r{display:flex;align-items:center;justify-content:flex-end;min-width:0;}
.cb-brand{display:flex;align-items:center;font-size:14px;font-weight:600;letter-spacing:.02em;color:var(--ink);white-space:nowrap;}
.cb-brand-mob{display:inline-flex;font-size:14px;font-weight:600;letter-spacing:.02em;color:var(--ink);white-space:nowrap;}
.cb-brand-pc,.cb-tabs{display:none;}
.cb-tab{height:28px;padding:0 13px;border:none;background:transparent;color:var(--mid);font-size:12.5px;font-weight:500;border-radius:7px;cursor:pointer;font-family:inherit;transition:all .14s ease;}
.cb-tab:hover{color:var(--ink);}
.cb-tab.on{background:var(--card);color:var(--ink);box-shadow:0 1px 2px rgba(0,0,0,.06);}
.cb-gear{width:32px;height:32px;border-radius:8px;border:1px solid transparent;background:transparent;color:var(--mid);display:inline-flex;align-items:center;justify-content:center;cursor:pointer;flex:none;padding:0;transition:all .14s ease;}
.cb-gear:hover{color:var(--ink);background:var(--fill);}
.cb-gear.on{background:var(--card);color:var(--ink);border-color:var(--line);box-shadow:0 1px 2px rgba(0,0,0,.06);}

/* 全端统一极简顶栏（左上两横圆钮 + 动态居中标题 + 右上设置 + 侧滑抽屉） */
.cb-mbtn{display:inline-flex;width:32px;height:32px;border-radius:8px;border:1px solid transparent;background:transparent;color:var(--ink);align-items:center;justify-content:center;cursor:pointer;flex:none;padding:0;transition:background-color .14s ease;}
.cb-mbtn:hover{background:var(--fill);}
.cb-drawer-mask{position:absolute;inset:0;z-index:60;background:rgba(20,20,19,.30);opacity:0;pointer-events:none;transition:opacity .2s ease;}
.cb-drawer-mask.open{opacity:1;pointer-events:auto;}
.cb-drawer{position:absolute;top:0;left:0;bottom:0;z-index:61;width:248px;max-width:78%;background:var(--card);border-right:1px solid var(--line);display:flex;flex-direction:column;padding:calc(var(--dsh-frame-top-clearance, 48px) + 16px) 16px 20px;transform:translateX(-100%);transition:transform .22s cubic-bezier(.22,1,.36,1);box-shadow:0 12px 32px rgba(0,0,0,.18);}
.cb-drawer.open{transform:translateX(0);}
.cb-drawer-head{display:flex;align-items:center;justify-content:space-between;padding:4px 8px 16px;border-bottom:1px solid var(--line);margin-bottom:10px;}
.cb-drawer-nav{display:flex;flex-direction:column;gap:4px;flex:1;}
.cb-drawer-item{height:40px;padding:0 12px;border:none;border-radius:10px;background:transparent;color:var(--mid);font-size:13.5px;font-weight:500;cursor:pointer;font-family:inherit;display:flex;align-items:center;justify-content:space-between;text-align:left;transition:background-color .12s ease,color .12s ease;}
.cb-drawer-item:hover{background:var(--fill2);color:var(--ink);}
.cb-drawer-item.on{background:var(--fill);color:var(--ink);font-weight:600;}
.cb-drawer-foot{display:flex;align-items:center;justify-content:space-between;padding-top:12px;border-top:1px solid var(--line);font-size:11.5px;color:var(--dim);}
@media (max-width:639px){
  .cb-bar-in{padding:0 12px;}
  .cb-wrap{padding:16px 12px 64px;}
}

/* 设置页（沿用方案 A 无框浅底反套娃风格） */
.cb-sec-h{font-size:15px;font-weight:600;color:var(--ink);margin:0 0 12px;}
.cb-theme-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin:4px 0 14px;}
.cb-tcard{border-radius:12px;padding:13px 10px;background:var(--fill2);border:1px solid transparent;display:flex;flex-direction:column;align-items:center;gap:6px;font-size:12.5px;color:var(--mid);cursor:pointer;font-family:inherit;transition:all .14s ease;}
.cb-tcard:hover{color:var(--ink);}
.cb-tcard.on{background:var(--card);border-color:var(--lineStrong);color:var(--ink);font-weight:500;box-shadow:0 2px 6px rgba(28,27,25,.06);}
.cb-subbox{margin:4px 0 4px;background:var(--fill2);border-radius:12px;padding:14px 16px;display:flex;flex-direction:column;gap:10px;}
.cb-subfield{display:flex;align-items:center;justify-content:space-between;gap:12px;}
.cb-subfield label{font-size:12px;color:var(--mid);min-width:66px;flex:none;}
.cb-subin{flex:1;min-width:0;height:32px;border:1px solid transparent;border-radius:8px;background:var(--card);color:var(--ink);font-size:12px;padding:0 11px;font-family:inherit;outline:none;box-shadow:0 1px 1px rgba(0,0,0,.03);transition:border-color .14s ease;}
.cb-subin::placeholder{color:var(--dim);}
.cb-subin:focus{border-color:var(--lineStrong);}
.cb-subact{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:2px;flex-wrap:wrap;}
.cb-set-msg{font-size:11.5px;color:var(--mid);display:inline-flex;align-items:center;gap:5px;}
.cb-set-msg.ok{color:var(--green);}
.cb-set-msg.bad{color:var(--red);}
.cb-set-msg i{width:6px;height:6px;border-radius:99px;background:currentColor;display:inline-block;}
.cb-btn-xs{height:28px;padding:0 12px;border-radius:7px;border:none;background:var(--card);color:var(--ink);font-size:12px;font-weight:500;cursor:pointer;font-family:inherit;box-shadow:0 1px 2px rgba(0,0,0,.06);transition:opacity .12s ease;}
.cb-btn-xs:hover:not(:disabled){opacity:.86;}
.cb-btn-xs.pri{background:var(--ink);color:var(--card);}
.cb-btn-xs:disabled{opacity:.42;cursor:not-allowed;}
.cb-set-foot{margin-top:20px;padding-top:14px;border-top:1px solid var(--line);display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;font-size:11px;color:var(--dim);}
.cb-item.min{padding:11px 4px;}
.cb-item.min .claim{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}

/* 单栏主体 */
.cb-wrap{max-width:580px;margin:0 auto;padding:24px 18px 80px;}
.cb-stage{max-width:440px;margin:0 auto;}
.cb-subbar{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:14px;flex-wrap:wrap;}
.cb-back{border:none;background:transparent;color:var(--mid);font-size:12.5px;padding:4px 0;cursor:pointer;font-family:inherit;display:inline-flex;align-items:center;gap:5px;}
.cb-back:hover{color:var(--ink);}

/* 卡片与表单 */
.cb-card{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:24px;box-shadow:var(--shadow);}
.cb-step-head{display:flex;align-items:center;gap:9px;margin-bottom:14px;}
.cb-stepno{width:18px;height:18px;padding:0;display:inline-flex;align-items:center;justify-content:center;font-size:11px;font-weight:600;background:var(--ink);color:var(--card);border-radius:5px;line-height:1;flex:none;}
.cb-steptitle{font-size:15px;font-weight:600;color:var(--ink);letter-spacing:.01em;}
.cb-hint{font-size:11.5px;color:var(--dim);margin-left:auto;}
.cb-hr{border:none;border-top:1px solid var(--line);margin:24px 0;}
.cb-ta{width:100%;min-height:106px;background:var(--fill2);border:1px solid transparent;border-radius:12px;color:var(--ink);font-size:13.5px;line-height:1.75;padding:12px 14px;font-family:inherit;resize:vertical;outline:none;transition:border-color .14s ease,background-color .14s ease;}
.cb-ta::placeholder{color:var(--dim);}
.cb-ta:focus{border-color:var(--lineStrong);background:var(--card);}
.cb-in{width:100%;height:38px;background:var(--fill2);border:1px solid transparent;border-radius:10px;color:var(--ink);font-size:12.5px;padding:0 13px;font-family:inherit;outline:none;transition:border-color .14s ease,background-color .14s ease;}
.cb-in::placeholder{color:var(--dim);}
.cb-in:focus{border-color:var(--lineStrong);background:var(--card);}
.cb-in.sm{width:78px;height:24px;font-size:12px;padding:0 2px;border:none;border-bottom:1px dashed var(--lineStrong);border-radius:4px 4px 0 0;background:transparent;text-align:right;}
.cb-in.sm:hover{background:var(--fill);}
.cb-in.sm:focus{background:var(--fill);border-bottom-style:solid;border-bottom-color:var(--ink);}

/* 投入控件与 28px 触控热区丝滑滑块（方案 A：无框浅底色块，消灭套娃边框） */
.cb-fieldrow{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:12px;}
.cb-fieldrow .name{font-size:13px;font-weight:500;color:var(--ink);}
.cb-seg{display:inline-flex;background:var(--fill);border:none;border-radius:9px;padding:2px;gap:2px;}
.cb-seg button{height:26px;padding:0 11px;border:none;background:transparent;color:var(--mid);font-size:12px;border-radius:7px;cursor:pointer;font-family:inherit;transition:all .12s ease;}
.cb-seg button:hover{color:var(--ink);}
.cb-seg button.on{background:var(--card);color:var(--ink);font-weight:500;box-shadow:0 1px 2px rgba(0,0,0,.06);}
.cb-panel{background:var(--fill2);border:none;border-radius:12px;padding:14px 16px;margin:2px 0 16px;}
.cb-other-direct{margin:2px 0 14px;}
.cb-slider-top{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:10px;flex-wrap:wrap;}
.cb-tier{display:inline-flex;align-items:center;font-size:11.5px;font-weight:500;padding:0;background:transparent;border:none;}
.cb-tier.micro{color:var(--green);}
.cb-tier.mid{color:var(--mid);}
.cb-tier.heavy{color:var(--amberInk);}
.cb-tier.high{color:var(--red);}
.cb-stepper{display:inline-flex;align-items:baseline;}
.cb-stepper input{width:38px;height:24px;border:none;border-bottom:1px dashed var(--lineStrong);border-radius:4px 4px 0 0;background:transparent;color:var(--ink);font-size:15px;font-weight:600;text-align:center;outline:none;font-family:inherit;padding:0 2px;transition:background-color .14s ease,border-color .14s ease;-moz-appearance:textfield;}
.cb-stepper input:hover{background:var(--fill);}
.cb-stepper input:focus{background:var(--fill);border-bottom-style:solid;border-bottom-color:var(--ink);}
.cb-stepper input::-webkit-outer-spin-button,.cb-stepper input::-webkit-inner-spin-button{-webkit-appearance:none;margin:0;}
.cb-unit{font-size:12px;color:var(--mid);margin-left:3px;}

.cb-silky-wrap{position:relative;height:28px;display:flex;align-items:center;}
.cb-silky-track{position:relative;width:100%;height:5px;border-radius:9999px;background:var(--line);overflow:hidden;pointer-events:none;}
.cb-silky-fill{height:100%;background:var(--ink);border-radius:9999px;}
.cb-silky-in{position:absolute;inset:0;width:100%;height:100%;margin:0;background:transparent;-webkit-appearance:none;appearance:none;cursor:pointer;outline:none;touch-action:pan-y;}
.cb-silky-in::-webkit-slider-runnable-track{background:transparent;height:5px;}
.cb-silky-in::-webkit-slider-thumb{-webkit-appearance:none;appearance:none;width:18px;height:18px;border-radius:9999px;background:var(--card);border:2px solid var(--ink);box-shadow:0 1px 4px rgba(0,0,0,.16);margin-top:-6.5px;transition:transform .1s ease;}
.cb-silky-in:active::-webkit-slider-thumb{transform:scale(1.14);}
.cb-silky-in::-moz-range-track{background:transparent;height:5px;}
.cb-silky-in::-moz-range-thumb{width:18px;height:18px;border-radius:9999px;background:var(--card);border:2px solid var(--ink);box-shadow:0 1px 4px rgba(0,0,0,.16);}

.cb-qpills{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-top:8px;}
.cb-qpill{height:25px;padding:0 10px;border-radius:6px;border:none;background:var(--card);color:var(--mid);font-size:11.5px;cursor:pointer;font-family:inherit;box-shadow:0 1px 1px rgba(0,0,0,.04);transition:all .12s ease;}
.cb-qpill:hover{color:var(--ink);}
.cb-qpill.on{background:var(--ink);color:var(--card);font-weight:500;}
.cb-pfoot{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:12px;padding-top:10px;border-top:1px dashed var(--dash);font-size:12px;color:var(--mid);}

/* 状态条与按钮 */
.cb-status{display:flex;align-items:center;gap:8px;border-radius:10px;padding:10px 13px;font-size:12.5px;font-weight:500;margin:14px 0 18px;border:none;}
.cb-status .d{width:7px;height:7px;border-radius:9999px;flex:none;}
.cb-status.ok{background:var(--greenBg);color:var(--green);}
.cb-status.ok .d{background:var(--green);}
.cb-status.warn{background:var(--amberBg);color:var(--amberInk);}
.cb-status.warn .d{background:var(--amberInk);}
.cb-status.bad{background:var(--redBg);color:var(--red);}
.cb-status.bad .d{background:var(--red);}

.cb-btn{height:38px;padding:0 16px;border-radius:10px;font-size:13px;font-weight:500;cursor:pointer;font-family:inherit;border:1px solid var(--line);background:var(--card);color:var(--ink);display:inline-flex;align-items:center;justify-content:center;gap:6px;transition:all .14s ease;}
.cb-btn:hover:not(:disabled){border-color:var(--mid);}
.cb-btn-main{background:var(--ink);color:var(--card);border-color:var(--ink);}
.cb-btn-main:hover:not(:disabled){opacity:.9;}
.cb-btn-blue{background:var(--blue);color:#fff;border-color:var(--blue);}
.cb-btn-blue:hover:not(:disabled){opacity:.92;}
.cb-btn-danger{background:var(--red);color:#fff;border-color:var(--red);}
.cb-btn-danger:hover:not(:disabled){opacity:.92;}
.cb-btn-block{width:100%;height:44px;font-size:13.5px;border-radius:12px;}
.cb-btn:disabled{opacity:.36;cursor:not-allowed;}
.cb-exp{display:flex;gap:10px;margin-top:14px;}
.cb-exp .cb-btn{flex:1;}

/* 热敏小票 v3（F3 永远上白下灰两段式：上半纯白归用户，下半浅灰归 AI 与票根） */
.cb-receipt{background:var(--paper);border:1px solid var(--line);border-radius:16px;color:var(--ink);box-shadow:var(--paperShadow);position:relative;overflow:hidden;}
.cb-receipt.warn-border{border-color:var(--red);}
.cb-r-user{padding:24px 24px 0;background:var(--paper);}
.cb-r-user.has-actual{padding-bottom:20px;}
.cb-r-stub{padding:18px 24px 18px;background:var(--stub);border-top:1px solid var(--line);}

.cb-r-head{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:10px;}
.cb-r-head.settled{margin-bottom:14px;}
.cb-stamp{transform:rotate(-4deg);font-size:10px;letter-spacing:.14em;font-weight:600;padding:3px 8px;border-radius:4px;line-height:1.2;flex:none;}
.cb-stamp.open{color:var(--red);border:1.3px solid var(--red);background:transparent;}
.cb-stamp.end{color:var(--card);background:var(--ink);border:1.3px solid var(--ink);}
.cb-stamp.draft{color:var(--mid);border:1.3px solid var(--mid);background:transparent;}

.cb-r-sec{font-size:11px;letter-spacing:.08em;color:var(--dim);margin-bottom:8px;font-weight:400;}
.cb-r-gap{margin-top:20px;}
.cb-r-rule-soft{border-top:1px solid var(--line);margin:18px 0;}
.cb-r-rule-stub{border-top:1px solid var(--lineStub);margin:16px 0;}
.cb-r-claim,.cb-r-user-txt{font-size:14px;line-height:1.85;letter-spacing:.025em;font-weight:400;color:var(--ink);white-space:pre-wrap;word-break:break-word;}
.cb-r-sm{font-size:13px;line-height:1.78;letter-spacing:.02em;font-weight:400;color:var(--ink);white-space:pre-wrap;word-break:break-word;}
.cb-r-mid{font-size:13px;line-height:1.78;letter-spacing:.02em;font-weight:400;color:var(--mid);margin-top:8px;white-space:pre-wrap;word-break:break-word;}
.cb-r-kv{display:flex;justify-content:space-between;align-items:baseline;gap:12px;font-size:13px;padding:4px 0;}
.cb-r-kv .k{color:var(--mid);}
.cb-r-kv .v{color:var(--ink);text-align:right;word-break:break-all;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;}

/* 投入（50/50 均分双线网格：上行金钱|时间，下行其他） */
.cb-stake-ledger{margin-top:24px;border-top:1px solid var(--line);}
.cb-stake-ledger.with-bottom{border-bottom:1px solid var(--line);}
.cb-sg-top{display:grid;grid-template-columns:1.38fr 1fr;}
.cb-sg-cell{padding:12px 0;display:flex;align-items:baseline;justify-content:space-between;gap:8px;min-width:0;}
.cb-sg-cell:first-child{padding-right:14px;border-right:1px solid var(--line);}
.cb-sg-cell:last-child{padding-left:14px;}
.cb-sg-bot{padding:12px 0 15px;border-top:1px solid var(--line);display:flex;align-items:baseline;justify-content:space-between;gap:14px;}
.cb-stake-k{font-size:11px;font-weight:400;color:var(--dim);flex:none;}
.cb-stake-val{font-size:13px;font-weight:400;color:var(--ink);line-height:1.45;font-variant-numeric:tabular-nums;text-align:right;word-break:break-word;}
.cb-stake-val.warn{color:var(--amberInk);font-weight:500;}
.cb-stake-val.muted{color:var(--mid);font-weight:400;}

/* AI 洞察正文、单色动态消耗微标、调试小注与底行巨人经验微标 */
.cb-ai-advice{font-size:13px;line-height:1.78;letter-spacing:.02em;color:var(--ink);font-weight:400;white-space:pre-wrap;word-break:break-word;}
.cb-ai-reason{font-size:13px;line-height:1.78;letter-spacing:.02em;color:var(--mid);margin-top:8px;white-space:pre-wrap;word-break:break-word;}
.cb-spend-row{display:flex;align-items:center;gap:13px;margin-top:11px;color:var(--ink);font-variant-numeric:tabular-nums;}
.cb-spend-item{display:inline-flex;align-items:center;gap:5px;font-size:12px;font-weight:500;line-height:1;letter-spacing:.01em;}
.cb-spend-item svg{display:block;flex:none;}
.cb-spend-sep{width:1px;height:10px;background:var(--lineStub);flex:none;}
.cb-ai-note{font-size:11px;line-height:1.5;color:var(--dim);margin-top:9px;letter-spacing:.01em;}
.cb-caret{display:inline-block;width:2px;height:13px;margin-left:2px;background:var(--ink);vertical-align:-2px;animation:cb-blink 1s steps(1) infinite;}
@keyframes cb-blink{0%,50%{opacity:1}51%,100%{opacity:0}}
.cb-stream-meta{display:inline-flex;align-items:center;gap:6px;margin-top:8px;font-size:11px;color:var(--dim);letter-spacing:.01em;}
.cb-elapsed{font-variant-numeric:tabular-nums;}
.cb-sw{width:40px;height:23px;border-radius:9999px;background:var(--lineStrong);border:0;padding:2px;display:inline-flex;align-items:center;cursor:pointer;transition:background .18s ease;flex:none;-webkit-tap-highlight-color:transparent;}
.cb-sw:focus-visible{outline:2px solid var(--ink);outline-offset:2px;}
.cb-sw.on{background:var(--ink);}
.cb-sw-knob{width:19px;height:19px;border-radius:50%;background:#fff;box-shadow:0 1px 2px rgba(0,0,0,.18);transition:transform .18s cubic-bezier(.2,.8,.2,1);}
.cb-sw.on .cb-sw-knob{transform:translateX(17px);}
.cb-sw.off-disabled{opacity:.38;cursor:not-allowed;}
.cb-field-hint{font-size:11px;line-height:1.5;color:var(--dim);margin:-6px 0 12px;letter-spacing:.01em;}
@media (prefers-reduced-motion: reduce){.cb-caret{animation:none}.cb-sw,.cb-sw-knob{transition:none}}
.cb-glyph-row{margin-top:15px;padding-top:13px;border-top:1px dashed var(--lineStub);display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;}
.cb-glyph-unit{display:inline-flex;align-items:center;gap:6px;}
.cb-glyph-right{display:inline-flex;align-items:center;gap:10px;flex-wrap:wrap;}
.cb-frag-item{display:inline-flex;align-items:center;gap:5px;}
.cb-glyph-link{cursor:pointer;transition:opacity .14s ease;}
.cb-glyph-link:hover{opacity:.72;}
.cb-frag-glyph{display:inline-flex;align-items:center;flex:none;}
.cb-frag-glyph svg{display:block;}
.cb-frag-lbl{font-size:11px;font-weight:500;letter-spacing:.01em;line-height:1;}
.cb-frag-lbl.fragile{color:var(--red);}
.cb-frag-lbl.antifragile{color:var(--green);}
.cb-frag-lbl.robust{color:var(--ink);}
.cb-mquad{width:12px;height:12px;display:grid;grid-template-columns:1fr 1fr;grid-template-rows:1fr 1fr;gap:1.5px;flex:none;}
.cb-mq{border-radius:1.5px;background:rgba(128,125,118,.22);}
.cb-mq.on-ink{background:var(--ink);}
.cb-mq.on-green{background:var(--green);}
.cb-mq.on-amber{background:var(--amberInk);}
.cb-mq.on-red{background:var(--red);}
.cb-dim-txt{font-size:11px;font-weight:500;letter-spacing:.01em;line-height:1;color:var(--mid);}
.cb-dim-sep{color:var(--dim);margin:0 2.5px;font-weight:400;}
.cb-dim-pos{color:var(--mid);}
.cb-dim-pos.green{color:var(--green);}
.cb-dim-neg{color:var(--amberInk);}
.cb-dim-neg.red{color:var(--red);}
.cb-tail-glyph{display:inline-flex;align-items:center;gap:5px;}
.cb-tail-glyph svg{display:block;flex:none;}
.cb-tail-lbl{font-size:11px;font-weight:500;letter-spacing:.01em;line-height:1;}
.cb-tail-lbl.thin{color:var(--mid);}
.cb-tail-lbl.right{color:var(--green);}
.cb-tail-lbl.left,.cb-tail-lbl.double{color:var(--red);}

/* 结账复盘竖条与存根底栏（左起止时间，右编号） */
.cb-rec-box{border-left:2px solid var(--lineStrong);padding-left:12px;}
.cb-rec-box.win{border-left-color:var(--green);}
.cb-rec-box.lose{border-left-color:var(--mid);}
.cb-foot{margin-top:18px;padding-top:13px;border-top:1px solid var(--lineStub);}
.cb-foot-row{display:flex;align-items:baseline;justify-content:space-between;gap:12px;flex-wrap:wrap;}
.cb-foot-times{display:inline-flex;align-items:baseline;gap:5px;flex-wrap:wrap;font-size:11px;font-weight:400;color:var(--mid);}
.cb-foot-sep{color:var(--dim);}
.cb-foot-due{color:var(--mid);}
.cb-foot-due.warn{color:var(--amberInk);}
.cb-foot-no{font-size:11px;font-weight:400;color:var(--mid);flex:none;}

/* 徽章与加载/失败 */
.cb-pill{display:inline-flex;align-items:center;justify-content:center;font-size:11px;font-weight:500;line-height:1.5;padding:2px 8px;border-radius:9999px;white-space:nowrap;border:1px solid transparent;}
.cb-pill.domain{background:var(--card);border-color:var(--line);color:var(--mid);}
.cb-pill.win{background:var(--greenBg);color:var(--green);}
.cb-pill.lose{background:var(--redBg);color:var(--red);}
.cb-pill.skip{background:var(--fill);color:var(--mid);border-color:var(--line);}
.cb-pill.fact{background:var(--blueBg);color:var(--blue);}
.cb-pill.over{background:var(--redBg);color:var(--red);}
.cb-fact-sep{color:var(--lineStrong);margin:0 1px;}
.cb-fact-tag{display:inline-flex;align-items:center;gap:3px;font-size:11px;font-weight:500;line-height:1;}
.cb-fact-tag svg{display:block;flex:none;}
.cb-fact-tag.over{color:var(--red);}
.cb-fact-tag.proof{color:var(--blue);}
.cb-pill.open{background:var(--amberBg);color:var(--amberInk);border-color:var(--amberLine);}
.cb-pill.fragile{background:var(--redBg);color:var(--red);}
.cb-pill.antifragile{background:var(--greenBg);color:var(--green);}
.cb-pill.robust{background:var(--fill);color:var(--ink);}
.cb-pill.draft{background:var(--blueBg);color:var(--blue);border-color:var(--blueBg);}

.cb-load{display:flex;align-items:center;gap:8px;font-size:12.5px;color:var(--mid);padding:6px 0;}
.cb-spin{width:13px;height:13px;border-radius:9999px;border:1.5px solid var(--lineStrong);border-top-color:var(--ink);animation:cb-spin .9s linear infinite;flex:none;}
@keyframes cb-spin{to{transform:rotate(360deg)}}
.cb-fail{display:flex;align-items:center;gap:10px;font-size:12px;color:var(--red);padding:4px 0;}
.cb-retry{margin-left:auto;height:26px;padding:0 11px;border-radius:6px;border:1px solid var(--red);background:none;color:var(--red);font-size:11.5px;cursor:pointer;font-family:inherit;}

/* 校验拦截（DSH 圆点逐条检出动效） */
.cb-gate{display:flex;flex-direction:column;gap:10px;margin:14px 0 6px;}
.cb-gate-row{display:flex;align-items:flex-start;gap:10px;font-size:13px;line-height:1.55;color:var(--mid);opacity:0;animation:cb-gate-in .28s ease forwards;}
.cb-gate-dot{width:6px;height:6px;border-radius:9999px;margin-top:7px;flex:none;background:var(--green);transform:scale(.4);animation:cb-dot-pop .32s cubic-bezier(.22,1,.36,1) forwards;}
.cb-gate-row.miss .cb-gate-dot{background:var(--red);}
.cb-gate-lbl{flex:none;min-width:34px;font-weight:600;color:var(--ink);}
.cb-gate-msg{flex:1;min-width:0;color:var(--mid);word-break:break-word;}
.cb-gate-row.miss .cb-gate-msg{color:var(--ink);}
.cb-gateblock{background:var(--redBg);border-radius:10px;padding:11px 13px;margin-top:2px;}
.cb-gateblock-t{font-size:13.5px;font-weight:600;color:var(--red);letter-spacing:.01em;line-height:1.4;}
.cb-gateblock-m{margin-top:5px;font-size:11px;color:var(--mid);letter-spacing:.01em;}
.cb-autodel{font-variant-numeric:tabular-nums;}
.cb-gateblock-m .cb-autodel{color:var(--red);}
.cb-r-sec-row{display:flex;align-items:baseline;justify-content:space-between;gap:12px;}
.cb-r-sec-row .cb-autodel{color:var(--red);font-size:11px;letter-spacing:.01em;flex:none;}
.cb-gate-hit{font-size:13.5px;font-weight:600;color:var(--red);letter-spacing:.01em;line-height:1.5;}
.cb-flag-row{display:flex;align-items:center;gap:8px;margin-top:10px;}
.cb-flag{display:inline-flex;align-items:center;gap:5px;font-size:11px;letter-spacing:.02em;color:var(--mid);}
.cb-flag.red{color:var(--red);}
.cb-flag.red::before{content:'';width:5px;height:5px;border-radius:9999px;background:currentColor;flex:none;}
.cb-fallback-hint{margin:-2px 0 10px;font-size:11px;color:var(--mid);letter-spacing:.01em;}
.cb-draft-zone .cb-list-rt{color:var(--red);font-size:11px;flex:none;font-variant-numeric:tabular-nums;}
.cb-draft-zone{background:var(--redBg);border-radius:12px;padding:2px 16px;margin:2px 0 4px;}
.cb-draft-zone .cb-item{background:transparent;border-radius:0;padding-left:0;padding-right:0;border-bottom:1px dashed var(--redLine);}
.cb-draft-zone .cb-item:last-child{border-bottom:none;}
@keyframes cb-gate-in{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:none}}
@keyframes cb-dot-pop{from{transform:scale(.35)}to{transform:scale(1)}}
.cb-rewrite{background:var(--fill2);border:1px solid var(--line);border-radius:11px;padding:12px 14px;font-size:13px;line-height:1.7;margin:16px 0 0;}

/* 独立结账页 */
.cb-orig{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:16px 18px;margin-bottom:14px;}
.cb-orig-top{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px;}
.cb-orig-stakes{display:flex;gap:14px;flex-wrap:wrap;margin-top:10px;padding-top:10px;border-top:1px dashed var(--dash);font-size:11.5px;color:var(--mid);}
.cb-field{margin-bottom:16px;}
.cb-field .lbl{font-size:12px;font-weight:600;color:var(--ink);margin-bottom:8px;}
.cb-upload{border:1.5px dashed var(--lineStrong);border-radius:11px;padding:18px 14px;text-align:center;font-size:12px;color:var(--mid);cursor:pointer;background:var(--fill2);transition:all .14s ease;}
.cb-upload:hover,.cb-upload.drag{border-color:var(--ink);color:var(--ink);}
.cb-upload-err{margin-top:8px;font-size:12px;color:var(--red);}
.cb-evgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(84px,1fr));gap:8px;margin-top:10px;}
.cb-evthumb{position:relative;border-radius:8px;overflow:hidden;border:1px solid var(--line);aspect-ratio:4/3;background:var(--fill);cursor:pointer;}
.cb-evthumb img{width:100%;height:100%;object-fit:cover;display:block;}
.cb-evdel{position:absolute;top:4px;right:4px;width:20px;height:20px;border-radius:9999px;border:none;background:rgba(28,27,25,.75);color:#fff;font-size:13px;line-height:1;cursor:pointer;display:flex;align-items:center;justify-content:center;padding:0;}
.cb-vgrid{display:grid;grid-template-columns:1fr 1fr;gap:10px;}
.cb-vcard{height:46px;border-radius:11px;border:1px solid var(--line);background:var(--card);color:var(--mid);font-size:13px;font-weight:500;cursor:pointer;font-family:inherit;transition:all .14s ease;}
.cb-vcard:hover{border-color:var(--mid);color:var(--ink);}
.cb-vcard.on-win{background:var(--greenBg);border-color:var(--green);color:var(--green);font-weight:600;}
.cb-vcard.on-lose{background:var(--redBg);border-color:var(--red);color:var(--red);font-weight:600;}

/* 图片预览弹层 */
.cb-lightbox{position:fixed;inset:0;z-index:80;background:rgba(0,0,0,.72);display:flex;align-items:center;justify-content:center;padding:24px;cursor:zoom-out;}
.cb-lightbox img{max-width:100%;max-height:90vh;border-radius:10px;box-shadow:0 12px 40px rgba(0,0,0,.5);}

/* 移动端导出预览（iOS Safari 不支持直接下载时，长按图片保存） */
.cb-png-overlay{position:fixed;inset:0;z-index:85;background:rgba(20,20,19,.92);display:flex;flex-direction:column;align-items:center;gap:12px;padding:calc(var(--dsh-frame-top-clearance, 48px) + 12px) 16px 24px;overflow:auto;}
.cb-png-hint{font-size:12.5px;color:#F2F0EA;opacity:.92;text-align:center;line-height:1.5;}
.cb-png-overlay img{max-width:100%;height:auto;border-radius:10px;box-shadow:0 12px 40px rgba(0,0,0,.5);}
.cb-png-close{height:34px;padding:0 16px;border-radius:9px;border:1px solid rgba(242,240,234,.35);background:transparent;color:#F2F0EA;font-size:13px;font-family:inherit;cursor:pointer;}
.cb-act-link{border:none;background:none;color:var(--dim);font-size:12px;cursor:pointer;padding:4px 2px;font-family:inherit;transition:color .12s ease;}
.cb-act-link:hover:not(:disabled){color:var(--ink);}
.cb-act-link:disabled{opacity:.48;cursor:default;}
.cb-chk-list{display:flex;flex-direction:column;gap:8px;margin-bottom:16px;}
.cb-chk-row{display:flex;align-items:center;gap:9px;padding:10px 12px;border-radius:10px;background:var(--fill2);font-size:13px;color:var(--ink);cursor:pointer;user-select:none;}
.cb-chk-row input{accent-color:var(--ink);width:14px;height:14px;cursor:pointer;margin:0;}

/* 删单按钮与二次确认弹层 */
.cb-subbar-r{display:inline-flex;align-items:center;gap:12px;}
.cb-del-link{border:none;background:transparent;color:var(--dim);font-size:11.5px;padding:3px 6px;border-radius:6px;cursor:pointer;font-family:inherit;transition:color .14s ease,background-color .14s ease;}
.cb-del-link:hover{color:var(--red);background:var(--redBg);}
.cb-modal-mask{position:fixed;inset:0;z-index:90;background:rgba(20,20,19,.48);display:flex;align-items:center;justify-content:center;padding:20px;overflow:auto;}
.cb-modal{width:100%;max-width:360px;background:var(--card);border:1px solid var(--line);border-radius:16px;padding:22px 22px 20px;box-shadow:0 16px 40px rgba(0,0,0,.28);}
.cb-modal-t{font-size:15px;font-weight:600;color:var(--ink);margin:0 0 8px;}
.cb-modal-d{font-size:13px;line-height:1.6;color:var(--mid);margin:0 0 18px;}
.cb-modal-act{display:flex;justify-content:flex-end;gap:8px;}
.cb-fail-col{display:flex;flex-direction:column;gap:4px;min-width:0;flex:1;}
.cb-fail-detail{font-size:11px;color:var(--mid);line-height:1.45;word-break:break-word;}
.cb-due-today{color:var(--amberInk);font-weight:500;}
.cb-count-warn{color:var(--amberInk);}
.cb-count-max{color:var(--red);font-weight:500;}

/* 账单列表（方案 A+B：左上角「+ 开一张」+ 排序切换 + 分组）与复盘看板 */
.cb-ledger-head{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:16px;flex-wrap:wrap;}
.cb-new-btn{height:32px;padding:0 13px;border-radius:8px;border:none;background:var(--ink);color:var(--card);font-size:12.5px;font-weight:500;cursor:pointer;font-family:inherit;display:inline-flex;align-items:center;gap:5px;letter-spacing:.01em;transition:opacity .14s ease;}
.cb-new-btn:hover{opacity:.88;}
.cb-sort-seg{display:inline-flex;background:var(--fill);padding:2px;border-radius:8px;border:1px solid var(--line);gap:2px;}
.cb-sort-btn{height:24px;padding:0 10px;border:none;background:transparent;color:var(--mid);font-size:11.5px;font-weight:500;border-radius:6px;cursor:pointer;font-family:inherit;transition:all .12s ease;}
.cb-sort-btn:hover{color:var(--ink);}
.cb-sort-btn.on{background:var(--card);color:var(--ink);box-shadow:0 1px 2px rgba(0,0,0,.06);}
.cb-grp-head{display:flex;align-items:center;justify-content:space-between;padding:8px 2px 7px;margin-top:4px;}
.cb-grp-head.second{margin-top:16px;}
.cb-grp-title{font-size:11px;font-weight:600;letter-spacing:.08em;color:var(--mid);display:inline-flex;align-items:center;gap:6px;}
.cb-grp-dot{width:5px;height:5px;border-radius:9999px;background:var(--amberInk);}
.cb-grp-dot.done{background:var(--dim);}
.cb-grp-dot.draft{background:var(--blue);}
.cb-grp-meta{font-size:11px;color:var(--dim);}
.cb-list{border-top:1px solid var(--line);}
.cb-item{display:flex;align-items:center;justify-content:space-between;gap:14px;padding:14px 4px;border-bottom:1px solid var(--line);cursor:pointer;transition:background-color .12s ease;}
.cb-item:last-child{border-bottom:none;}
.cb-item:hover{background:var(--fill2);}
.cb-item .no{font-size:11.5px;color:var(--dim);width:48px;flex:none;}
.cb-item .main{flex:1;min-width:0;}
.cb-item .claim{font-size:13.5px;line-height:1.5;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;}
.cb-item .meta{display:flex;align-items:center;gap:7px;flex-wrap:wrap;margin-top:5px;font-size:11px;color:var(--mid);}
.cb-empty{font-size:12px;color:var(--dim);padding:28px 2px;text-align:center;}

/* 复盘看板 v2（冰冷统计：方案 A 横向仪表带 + 方案 D1 中心生长面积四象限 + 同框下延翻页 + 巨人经验频次） */
.cb-rv-wrap{display:flex;flex-direction:column;gap:18px;padding-bottom:140px;}
.cb-rv-sec{display:flex;align-items:center;justify-content:space-between;gap:10px;margin:0 2px 8px;}
.cb-rv-stitle{font-size:12px;font-weight:600;color:var(--mid);letter-spacing:.02em;}
.cb-rv-shint{font-size:11px;color:var(--dim);}
.cb-rv-card{background:var(--card);border:1px solid var(--line);border-radius:14px;box-shadow:var(--shadow);overflow:hidden;}
.cb-rv-kpis{display:grid;grid-template-columns:repeat(4,1fr);padding:16px 8px 12px;}
.cb-rv-kpi{text-align:center;padding:2px 6px;position:relative;min-width:0;}
.cb-rv-kpi+.cb-rv-kpi::before{content:"";position:absolute;left:0;top:14%;bottom:14%;width:1px;background:var(--line);}
.cb-rv-kv{font-size:19px;font-weight:700;line-height:1.2;color:var(--ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.cb-rv-kl{font-size:11px;color:var(--dim);margin-top:4px;white-space:nowrap;}
.cb-rv-bar-wrap{padding:0 16px 14px;}
.cb-rv-bar{display:flex;gap:2px;height:6px;border-radius:9999px;background:var(--fill2);overflow:hidden;}
.cb-rv-bseg{height:100%;border-radius:9999px;transition:width .24s cubic-bezier(.22,1,.36,1);}
.cb-rv-foot{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-top:9px;font-size:11px;color:var(--mid);}
.cb-rv-foot-r{color:var(--dim);}
.cb-rv-quad-body{display:grid;grid-template-columns:196px 1fr;align-items:center;padding:12px 14px 12px 10px;gap:6px;}
.cb-rv-qchart{display:flex;align-items:center;justify-content:center;}
.cb-rv-qrows{border-left:1px solid var(--line);padding-left:10px;display:flex;flex-direction:column;gap:2px;min-width:0;}
.cb-rv-qrow{width:100%;border:none;background:transparent;font-family:inherit;text-align:left;padding:9px 10px;border-radius:9px;display:flex;align-items:center;justify-content:space-between;gap:8px;cursor:pointer;transition:background-color .12s ease;}
.cb-rv-qrow:hover{background:var(--fill2);}
.cb-rv-qrow.on{background:var(--fill);}
.cb-rv-qrow-l{display:flex;align-items:center;gap:8px;min-width:0;}
.cb-rv-dot{width:7px;height:7px;border-radius:9999px;flex:none;}
.cb-rv-qname{font-size:12.5px;font-weight:500;color:var(--ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.cb-rv-qrow.zero .cb-rv-qname,.cb-rv-qrow.zero .cb-rv-qpct{color:var(--dim);font-weight:400;}
.cb-rv-qrow-r{display:flex;align-items:baseline;gap:7px;flex:none;}
.cb-rv-qpct{font-size:13.5px;font-weight:600;color:var(--ink);}
.cb-rv-qcnt{font-size:10.5px;color:var(--dim);min-width:34px;text-align:right;white-space:nowrap;}
/* 复盘展开存根：严格对齐账单卡片「上白下灰无缝存根 + 缩进轻虚线」，零套娃、零通栏硬线 */
.cb-rv-acc{display:grid;grid-template-rows:0fr;opacity:0;transition:grid-template-rows .2s cubic-bezier(.22,1,.36,1),opacity .16s ease;}
.cb-rv-acc.open{grid-template-rows:1fr;opacity:1;}
.cb-rv-acc-in{overflow:hidden;min-height:0;}
.cb-rv-drawer{display:block;background:var(--stub);border-top:1px solid var(--lineStub);padding:4px 0 2px;}
.cb-rv-drawer.cb-rv-drawer-mid{border-bottom:1px solid var(--lineStub);}
.cb-rv-dhdr{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:10px 18px 4px;font-size:10.5px;color:var(--dim);}
.cb-rv-dlist{padding:0 18px;}
.cb-rv-drow{width:100%;border:none;background:transparent;font-family:inherit;text-align:left;padding:10px 0;border-bottom:1px dashed var(--dash);display:flex;align-items:center;justify-content:space-between;gap:10px;cursor:pointer;transition:opacity .12s ease;}
.cb-rv-drow:last-child{border-bottom:none;}
.cb-rv-drow:hover{opacity:.72;}
.cb-rv-drow-l{display:flex;align-items:flex-start;gap:10px;min-width:0;flex:1;}
.cb-rv-ddate{font-size:10.5px;color:var(--dim);padding-top:2px;flex:none;width:38px;}
.cb-rv-dmain{min-width:0;flex:1;}
.cb-rv-dclaim{font-size:12.5px;color:var(--ink);line-height:1.45;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.cb-rv-dmeta{font-size:10.5px;margin-top:2px;display:flex;align-items:center;gap:8px;}
.cb-rv-pager-wrap{padding:0 18px;}
.cb-rv-pager{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 0 11px;border-top:1px dashed var(--dash);}
.cb-rv-pgrp{display:inline-flex;align-items:center;gap:5px;}
.cb-rv-pbtn{width:24px;height:22px;border:1px solid var(--lineStub);background:var(--card);color:var(--ink);border-radius:6px;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;font-family:inherit;font-size:11px;transition:background-color .12s ease,opacity .12s ease;}
.cb-rv-pbtn:hover:not(:disabled){background:var(--fill);}
.cb-rv-pbtn:disabled{opacity:.32;cursor:default;}
.cb-rv-pnum{font-size:11px;color:var(--ink);min-width:36px;text-align:center;white-space:nowrap;}
.cb-rv-pacts{display:inline-flex;align-items:center;gap:14px;flex:none;}
.cb-rv-link{border:none;background:transparent;padding:2px 0;font-family:inherit;font-size:11.5px;font-weight:500;color:var(--mid);cursor:pointer;white-space:nowrap;transition:color .12s ease;}
.cb-rv-link:hover{color:var(--ink);}
.cb-rv-link.primary{color:var(--ink);}
.cb-rv-mrows{padding:6px 0;}
.cb-rv-mrow{width:100%;border:none;background:transparent;font-family:inherit;text-align:left;padding:11px 18px;display:grid;grid-template-columns:minmax(84px,112px) minmax(54px,70px) 1fr auto;align-items:center;gap:10px;cursor:pointer;transition:background-color .12s ease;}
.cb-rv-mrow:hover{background:var(--paper);}
.cb-rv-mrow.on .cb-rv-mname{font-weight:600;}
.cb-rv-mname{font-size:12.5px;color:var(--ink);font-weight:500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.cb-rv-mtag{font-size:11px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.cb-rv-mtrack{display:block;height:4px;border-radius:9999px;background:var(--fill2);overflow:hidden;}
.cb-rv-mfill{display:block;height:100%;border-radius:9999px;opacity:.48;transition:width .24s cubic-bezier(.22,1,.36,1);}
.cb-rv-mr{display:inline-flex;align-items:center;justify-content:flex-end;gap:6px;font-size:12px;color:var(--mid);min-width:34px;white-space:nowrap;}
.cb-rv-unass{padding:8px 16px;border-top:1px solid var(--line);font-size:11px;color:var(--dim);display:flex;align-items:center;justify-content:space-between;background:var(--paper);}
@media (max-width:460px){
  .cb-rv-kv{font-size:16.5px;}
  .cb-rv-quad-body{grid-template-columns:156px 1fr;padding:10px 10px 10px 6px;gap:4px;}
  .cb-rv-qrows{padding-left:6px;}
  .cb-rv-qrow{padding:8px 6px;}
  .cb-rv-qname{font-size:12px;}
  .cb-rv-qpct{font-size:12.5px;}
  .cb-rv-mrow{grid-template-columns:minmax(72px,96px) minmax(48px,64px) 1fr auto;gap:7px;padding:10px 12px;}
}
@media (max-width:350px){
  .cb-rv-quad-body{grid-template-columns:1fr;}
  .cb-rv-qrows{border-left:none;border-top:1px solid var(--line);padding-left:0;padding-top:8px;}
}

/* 决策模型库（580px 单栏列表 + 详情子页，严格沿用纸面双主题变量） */
.cb-mdl-pills{display:flex;align-items:center;gap:6px;overflow-x:auto;scrollbar-width:none;padding-bottom:2px;margin-bottom:18px;}
.cb-mdl-pills::-webkit-scrollbar{display:none;}
.cb-mdl-pill{flex:none;height:28px;padding:0 11px;border-radius:9999px;border:1px solid var(--line);background:transparent;color:var(--mid);font-size:12px;font-weight:400;cursor:pointer;font-family:inherit;white-space:nowrap;transition:all .14s ease;}
.cb-mdl-pill:hover{color:var(--ink);background:var(--fill2);}
.cb-mdl-pill.on{background:var(--ink);color:var(--card);border-color:var(--ink);font-weight:500;}
.cb-mdl-sec{font-size:11px;color:var(--dim);letter-spacing:.03em;margin:0 0 8px 2px;display:flex;align-items:center;justify-content:space-between;}
.cb-mdl-base{width:100%;text-align:left;font-family:inherit;background:var(--card);border:1px solid var(--line);border-radius:14px;padding:14px 16px;margin-bottom:20px;cursor:pointer;display:flex;align-items:center;gap:14px;box-shadow:var(--shadow);transition:border-color .14s ease,transform .14s cubic-bezier(.22,1,.36,1);}
.cb-mdl-base:hover{border-color:var(--lineStrong);}
.cb-mdl-base:active{transform:scale(.99);}
.cb-mdl-base-ico{width:42px;height:42px;border-radius:10px;background:var(--fill);display:flex;align-items:center;justify-content:center;flex:none;}
.cb-mdl-base-main{flex:1;min-width:0;}
.cb-mdl-base-top{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:3px;}
.cb-mdl-base-name{font-size:14px;font-weight:600;color:var(--ink);}
.cb-mdl-base-tag{font-size:10.5px;padding:1px 7px;border-radius:9999px;background:var(--fill);color:var(--mid);}
.cb-mdl-base-desc{font-size:12.5px;color:var(--mid);line-height:1.5;text-wrap:pretty;}
.cb-mdl-grp{margin-bottom:18px;}
.cb-mdl-list{background:var(--card);border:1px solid var(--line);border-radius:14px;overflow:hidden;box-shadow:var(--shadow);}
.cb-mdl-row{width:100%;border:none;background:transparent;padding:12px 15px;cursor:pointer;text-align:left;font-family:inherit;display:flex;align-items:center;gap:12px;border-bottom:1px solid var(--line);transition:background-color .12s ease;}
.cb-mdl-row:last-child{border-bottom:none;}
.cb-mdl-row:hover{background:var(--paper);}
.cb-mdl-ico{width:34px;height:28px;border-radius:8px;background:var(--fill);display:inline-flex;align-items:center;justify-content:center;flex:none;}
.cb-mdl-main{flex:1;min-width:0;}
.cb-mdl-name{font-size:13.5px;font-weight:600;color:var(--ink);line-height:1.3;margin-bottom:2px;}
.cb-mdl-one{font-size:12px;color:var(--mid);line-height:1.45;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.cb-mdl-r{display:inline-flex;align-items:center;gap:6px;flex:none;}
.cb-mdl-hit{font-size:11px;color:var(--dim);padding:1px 7px;border-radius:9999px;background:var(--fill2);}
.cb-mdl-card{background:var(--card);border:1px solid var(--line);border-radius:16px;overflow:hidden;box-shadow:var(--shadow);animation:cb-rise-in .18s cubic-bezier(.22,1,.36,1) backwards;}
.cb-mdl-stage{background:var(--paper);border-bottom:1px solid var(--line);padding:16px 18px 18px;}
.cb-mdl-stage-top{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:14px;flex-wrap:wrap;}
.cb-mdl-seg{display:inline-flex;background:var(--fill2);padding:2px;border-radius:8px;gap:2px;}
.cb-mdl-segb{border:none;background:transparent;color:var(--mid);font-size:11.5px;font-weight:500;padding:4px 10px;border-radius:6px;cursor:pointer;font-family:inherit;transition:all .14s ease;}
.cb-mdl-segb.on{background:var(--card);color:var(--ink);box-shadow:0 1px 2px rgba(0,0,0,.07);}
.cb-mdl-vis{display:flex;flex-direction:column;align-items:center;gap:12px;padding:6px 0 4px;}
.cb-mdl-chip{display:inline-flex;align-items:center;gap:6px;font-size:12.5px;font-weight:600;}
.cb-mdl-cap{text-align:center;font-size:12px;color:var(--mid);line-height:1.55;max-width:380px;text-wrap:pretty;}
.cb-mdl-body{padding:20px 20px 22px;display:flex;flex-direction:column;gap:18px;}
.cb-mdl-meta{display:flex;flex-wrap:wrap;align-items:center;gap:6px;font-size:11px;color:var(--dim);margin-bottom:6px;}
.cb-mdl-mtag{padding:1px 8px;border-radius:9999px;background:var(--fill);color:var(--mid);}
.cb-mdl-title{font-size:20px;font-weight:700;line-height:1.25;color:var(--ink);margin:0 0 8px;text-wrap:balance;}
.cb-mdl-lead{font-size:14px;color:var(--ink);line-height:1.72;margin:0;text-wrap:pretty;}
.cb-mdl-box{background:var(--fill);border-radius:12px;padding:13px 15px;display:flex;flex-direction:column;gap:8px;}
.cb-mdl-box.alt{background:var(--fill2);}
.cb-mdl-bk{font-size:11px;color:var(--dim);display:flex;align-items:center;gap:6px;}
.cb-mdl-dot{width:6px;height:6px;border-radius:9999px;display:inline-block;flex:none;}
.cb-mdl-dot.g{background:var(--green);}
.cb-mdl-dot.r{background:var(--red);}
.cb-mdl-ul{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:6px;}
.cb-mdl-ul li{font-size:13px;color:var(--ink);line-height:1.58;padding-left:11px;position:relative;text-wrap:pretty;}
.cb-mdl-ul li::before{content:"·";position:absolute;left:0;color:var(--dim);font-weight:700;}
.cb-mdl-case{background:var(--paper);border:1px solid var(--line);border-radius:12px;padding:12px 14px;}
.cb-mdl-ctag{display:inline-block;font-size:11px;font-weight:500;padding:1px 8px;border-radius:9999px;margin-bottom:6px;}
.cb-mdl-ctag.pos{background:var(--greenBg);color:var(--green);}
.cb-mdl-ctag.neg{background:var(--redBg);color:var(--red);}
.cb-mdl-cq{font-size:13px;font-weight:600;color:var(--ink);margin-bottom:4px;line-height:1.5;}
.cb-mdl-ca{font-size:12.5px;color:var(--mid);line-height:1.6;text-wrap:pretty;}
.cb-mdl-fold{width:100%;border:none;background:var(--fill2);border-radius:10px;padding:10px 14px;color:var(--mid);font-size:12px;font-family:inherit;display:flex;align-items:center;justify-content:space-between;cursor:pointer;transition:color .14s ease;}
.cb-mdl-fold:hover{color:var(--ink);}
.cb-mdl-fold-body{margin-top:8px;padding:12px 14px;border-radius:10px;background:var(--fill2);font-size:12.5px;color:var(--ink);line-height:1.68;text-wrap:pretty;}
.cb-mdl-brow{width:100%;border:none;text-align:left;font-family:inherit;display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 12px;border-radius:10px;background:var(--fill);font-size:12.5px;cursor:pointer;transition:background-color .14s ease;}
.cb-mdl-brow:hover{background:var(--fill2);}
.cb-mdl-brow-l{display:flex;align-items:center;gap:8px;min-width:0;}
.cb-mdl-btxt{color:var(--ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}

/* 视觉舒适度与物理微动效（Press / Directional / Stagger / Scrim / Text Balance / Hover Reveal） */
@keyframes cb-rise-in{from{opacity:0;transform:translateY(5px)}to{opacity:1;transform:none}}
@keyframes cb-fade-in{from{opacity:0}to{opacity:1}}
@keyframes cb-pop-in{from{opacity:0;transform:scale(.96) translateY(6px)}to{opacity:1;transform:none}}

.cb-card,.cb-receipt{animation:cb-rise-in .18s cubic-bezier(.22,1,.36,1) backwards;}

.cb-modal-mask,.cb-lightbox{backdrop-filter:blur(4px);-webkit-backdrop-filter:blur(4px);animation:cb-fade-in .16s ease backwards;}
.cb-drawer-mask.open{backdrop-filter:blur(3px);-webkit-backdrop-filter:blur(3px);}
.cb-modal,.cb-lightbox img{animation:cb-pop-in .2s cubic-bezier(.22,1,.36,1) backwards;}

.cb-btn,.cb-new-btn,.cb-vcard,.cb-tcard,.cb-chk-row{transition:transform .14s cubic-bezier(.22,1,.36,1),background-color .14s ease,border-color .14s ease,box-shadow .18s ease,opacity .14s ease,color .14s ease;}
.cb-btn:active:not(:disabled),.cb-new-btn:active:not(:disabled),.cb-vcard:active,.cb-tcard:active,.cb-chk-row:active{transform:scale(.985);}
.cb-tab:active,.cb-sort-btn:active,.cb-qpill:active,.cb-gear:active,.cb-back:active,.cb-act-link:active:not(:disabled),.cb-del-link:active,.cb-btn-xs:active:not(:disabled){transform:scale(.96);}

.cb-item{border-radius:8px;padding:14px 8px;margin:0 -4px;transition:background-color .14s ease,transform .14s cubic-bezier(.22,1,.36,1);}
.cb-item:active{transform:scale(.993);}
.cb-evthumb img{transition:transform .22s cubic-bezier(.22,1,.36,1);}
.cb-evthumb:hover img{transform:scale(1.035);}
.cb-chk-row:hover{background:var(--fill);}

.cb-modal-t,.cb-sec-h,.cb-steptitle{text-wrap:balance;}
.cb-modal-d,.cb-r-claim,.cb-r-user-txt,.cb-r-sm,.cb-r-mid,.cb-ai-advice,.cb-ai-reason{text-wrap:pretty;}

@media (prefers-reduced-motion:reduce){
  .cb-card,.cb-receipt,.cb-modal-mask,.cb-lightbox,.cb-modal,.cb-lightbox img{animation:none !important;}
  .cb-btn,.cb-new-btn,.cb-vcard,.cb-tcard,.cb-chk-row,.cb-item,.cb-evthumb img{transition:none !important;transform:none !important;}
}
`

    /* =========================================================================
       3. 工具函数、投入分区与可控性判定（v2 规则）
       ========================================================================= */
    const pad2 = n => String(n).padStart(2, '0')
    const mmdd = t => { const d = new Date(t); return `${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}` }
    const hhmm = t => { const d = new Date(t); return `${pad2(d.getHours())}:${pad2(d.getMinutes())}` }
    const stamped = t => { const d = new Date(t); return `${d.getFullYear()}-${mmdd(t)} ${hhmm(t)}` }
    const id = () => 'b' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6)
    const noStr = n => String(Number(n) || 0).padStart(3, '0')
    const yymmdd = t => { const d = new Date(t || Date.now()); return `${String(d.getFullYear()).slice(-2)}${pad2(d.getMonth() + 1)}${pad2(d.getDate())}` }
    const nextDayCode = (ts, bills) => {
      const prefix = yymmdd(ts)
      let maxIdx = 0
      ;(bills || []).forEach(b => {
        const c = b && b.code
        if (typeof c === 'string' && c.startsWith(prefix + '-')) {
          const n = Number(c.slice(prefix.length + 1)) || 0
          if (n > maxIdx) maxIdx = n
        } else if (b && b.createdAt && yymmdd(b.createdAt) === prefix) {
          maxIdx += 1
        }
      })
      return `${prefix}-${maxIdx + 1}`
    }
    const codeOf = bill => {
      if (bill && bill.code) return bill.code
      const prefix = yymmdd((bill && bill.createdAt) || Date.now())
      const suffix = (bill && Number(bill.no)) ? String(bill.no) : '1'
      return `${prefix}-${suffix}`
    }
    const fileUrl = (billId, file) =>
      `${ORIGIN}/cognitive-bill-api/file?billId=${encodeURIComponent(billId)}&file=${encodeURIComponent(file)}`

    /* 移动端适配：iPhone 相册给的是 HEIC，后端白名单不收；超过 8MB 也过不去。
       先在浏览器里解码、缩到长边 2400、重编码成 JPEG，再上传。 */
    const looksLikeImage = f => {
      const type = String((f && f.type) || '')
      const name = String((f && f.name) || '')
      if (type.startsWith('image/')) return true
      return !type && /\.(heic|heif|jpe?g|png|webp|gif|avif)$/i.test(name)
    }

    const prepareImageFile = async file => {
      const type = String(file.type || '')
      const name = String(file.name || '')
      const isHeic = /hei[cf]/i.test(type) || /\.(heic|heif)$/i.test(name)
      const tooBig = file.size > 8 * 1024 * 1024
      if (!isHeic && !tooBig) return file
      let bitmap = null
      try {
        if (typeof createImageBitmap === 'function') bitmap = await createImageBitmap(file)
      } catch {}
      if (!bitmap) {
        bitmap = await new Promise((resolve, reject) => {
          const url = URL.createObjectURL(file)
          const img = new Image()
          img.onload = () => { URL.revokeObjectURL(url); resolve(img) }
          img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('decode-failed')) }
          img.src = url
        })
      }
      const w = bitmap.width || bitmap.naturalWidth || 0
      const h = bitmap.height || bitmap.naturalHeight || 0
      if (!w || !h) throw new Error('decode-failed')
      const scale = Math.min(1, 2400 / Math.max(w, h))
      const cw = Math.max(1, Math.round(w * scale))
      const ch = Math.max(1, Math.round(h * scale))
      const canvas = document.createElement('canvas')
      canvas.width = cw
      canvas.height = ch
      const ctx = canvas.getContext('2d')
      ctx.drawImage(bitmap, 0, 0, cw, ch)
      if (bitmap.close) bitmap.close()
      const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.9))
      if (!blob) throw new Error('encode-failed')
      const base = name.replace(/\.[^.]+$/, '') || 'photo'
      return new File([blob], base + '.jpg', { type: 'image/jpeg' })
    }

    const isIOSLike = () =>
      /iPad|iPhone|iPod/.test(navigator.userAgent || '') ||
      (navigator.platform === 'MacIntel' && (navigator.maxTouchPoints || 0) > 1)

    /** 导出结果落地：能分享就调系统面板（iOS 上可直接"存储到照片"），
        否则退回下载；iOS Safari 不支持下载时返回 'preview' 交给界面长按保存。 */
    const savePngOutput = async (dataUrl, filename) => {
      try {
        const blob = await (await fetch(dataUrl)).blob()
        const file = new File([blob], filename, { type: 'image/png' })
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          await navigator.share({ files: [file] })
          return 'shared'
        }
      } catch (e) {
        if (e && e.name === 'AbortError') return 'cancel'
      }
      if (isIOSLike()) return 'preview'
      try {
        const link = document.createElement('a')
        link.download = filename
        link.href = dataUrl
        link.click()
        return 'downloaded'
      } catch {
        return 'preview'
      }
    }

    const ANCHOR = { fragile: '脆弱', closed: '封闭自洽', robust: '强韧', antifragile: '反脆弱' }

    const api = async (p, body) => {
      try {
        const r = await fetch(ORIGIN + p, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(body),
        })
        return await r.json()
      } catch (e) { return { ok: false, error: String((e && e.message) || e) } }
    }

    /** SSE：接收阶段进度与逐字增量；不支持流式时抛错，由调用方退回普通请求 */
    const apiStream = async (p, body, onEvent) => {
      const r = await fetch(ORIGIN + p, {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'text/event-stream' },
        body: JSON.stringify({ ...body, stream: true }),
      })
      const ct = String(r.headers.get('content-type') || '')
      if (!r.ok || !r.body || !r.body.getReader || !ct.includes('text/event-stream')) {
        throw new Error('stream-unavailable')
      }
      const reader = r.body.getReader()
      const dec = new TextDecoder()
      let buf = ''
      for (;;) {
        const { done, value } = await reader.read()
        if (done) break
        buf += dec.decode(value, { stream: true })
        let cut
        while ((cut = buf.indexOf('\n\n')) >= 0) {
          const raw = buf.slice(0, cut)
          buf = buf.slice(cut + 2)
          let ev = ''
          let data = ''
          for (const line of raw.split('\n')) {
            if (line.startsWith('event: ')) ev = line.slice(7).trim()
            else if (line.startsWith('data: ')) data += line.slice(6)
          }
          if (!ev) continue
          let payload = {}
          try { payload = JSON.parse(data || '{}') } catch {}
          onEvent(ev, payload)
        }
      }
    }

    const apiGet = async p => {
      try {
        const r = await fetch(ORIGIN + p, { method: 'GET' })
        return await r.json()
      } catch (e) { return { ok: false, error: String((e && e.message) || e) } }
    }

    const moneyTier = (pct, lang = 'zh') => {
      const v = Number(pct) || 1
      const en = lang === 'en'
      if (v <= 2) return { label: en ? 'Micro · ≤2%' : '微投入 · ≤2%', cls: 'micro', level: 1, tone: 'green' }
      if (v <= 10) return { label: en ? 'Moderate · 3%–10%' : '中度投入 · 3%–10%', cls: 'mid', level: 2, tone: 'ink' }
      if (v <= 30) return { label: en ? 'Heavy · 11%–30%' : '重度投入 · 11%–30%', cls: 'heavy', level: 3, tone: 'amber' }
      return { label: en ? 'High Risk · >30%' : '高风险投入 · >30%', cls: 'high', level: 4, tone: 'red' }
    }

    const timeTier = (days, lang = 'zh') => {
      const v = Number(days) || 1
      const en = lang === 'en'
      if (v <= 3) return { label: en ? 'Fast · 1–3d' : '快反馈周期 · 1–3 天', cls: 'micro', level: 1, tone: 'green' }
      if (v <= 15) return { label: en ? 'Medium · 4–15d' : '中反馈周期 · 4–15 天', cls: 'mid', level: 2, tone: 'ink' }
      if (v <= 30) return { label: en ? 'Slow · 16–30d' : '慢反馈周期 · 16–30 天', cls: 'heavy', level: 3, tone: 'amber' }
      return { label: en ? 'Very Slow · >30d' : '超慢反馈周期 · 30 天以上', cls: 'high', level: 4, tone: 'red' }
    }

    const modesOf = st => {
      const x = st || {}
      return {
        money: x.moneyMode || (Number(x.cashPct) > 0 ? 'locked' : (x.cashPct === 0 ? 'none' : 'uncertain')),
        time: x.timeMode || (Number(x.days) > 0 ? 'locked' : 'uncertain'),
        other: x.otherMode || (String(x.other || '').trim() ? 'locked' : 'uncertain'),
      }
    }

    /** 投入锁定状态检查：仅客观提示是否锁完上限，是否「不可控/脆弱」交由 AI 结合场景判定 */
    const stakesJudge = (st, lang = 'zh') => {
      const x = st || {}
      const m = modesOf(x)
      const en = lang === 'en'
      if (m.other === 'locked' && !String(x.other || '').trim()) {
        return { ok: false, reason: en ? 'Please specify other input' : '请补充写明其他投入' }
      }
      if (m.money === 'uncertain' || m.time === 'uncertain' || m.other === 'uncertain') {
        return { ok: false, reason: en ? 'Some inputs are uncapped' : '部分投入未锁定' }
      }
      return { ok: true, reason: en ? 'All inputs capped' : '投入上限已锁定' }
    }

    const evalOf = b => {
      const e = b && b.evaluation
      if (e && typeof e.inputControllable === 'boolean') {
        return { controllable: e.inputControllable, predictable: e.resultPredictable === true }
      }
      const q = String((b && b.quadrant) || '')
      return { controllable: stakesJudge(b && b.stake).ok, predictable: q === 'cc' || q === 'uc' }
    }

    const fmtAmount = raw => {
      const s = String(raw || '').trim()
      if (!s) return ''
      const n = Number(s)
      if (!Number.isFinite(n) || n < 0) return s
      const clean = (v, dec) => String(Number(v.toFixed(dec)))
      if (n >= 1e9) return clean(n / 1e9, 2) + 'B'
      if (n >= 1e6) return clean(n / 1e6, 2) + 'M'
      if (n >= 1e3) return clean(n / 1e3, 1) + 'K'
      return s
    }

    const moneyText = (st, lang = 'zh') => {
      const m = modesOf(st)
      const en = lang === 'en'
      if (m.money === 'uncertain') return en ? 'Uncertain' : '不确定'
      if (m.money === 'none') return en ? 'No cash' : '无需现金'
      const pct = `${Number(st.cashPct) || 0}%`
      const amt = fmtAmount(st.cashAmount)
      return amt ? (en ? `${amt} RMB (${pct})` : `${amt} RMB（${pct}）`) : pct
    }
    const timeText = (st, lang = 'zh') => {
      const en = lang === 'en'
      return modesOf(st).time === 'locked' ? (en ? `${Number(st.days) || 0}d` : `${Number(st.days) || 0} 天`) : (en ? 'Uncertain' : '不确定')
    }
    const otherText = (st, lang = 'zh') => {
      const m = modesOf(st)
      const en = lang === 'en'
      if (m.other === 'uncertain') return en ? 'Uncertain' : '不确定'
      if (m.other === 'none') return en ? 'No hidden cost' : '无额外隐性消耗'
      return String(st.other || '').trim() || (en ? 'Uncertain' : '不确定')
    }

    const stakeVisualOf = st => {
      const m = modesOf(st)
      let money = { level: -1, tone: 'warn', valCls: 'warn' }
      if (m.money === 'none') money = { level: 0, tone: 'muted', valCls: 'muted' }
      else if (m.money === 'locked') {
        const mt = moneyTier(st.cashPct)
        money = { level: mt.level, tone: mt.tone, valCls: '' }
      }

      let time = { level: -1, tone: 'warn', valCls: 'warn' }
      if (m.time === 'locked') {
        const tt = timeTier(st.days)
        time = { level: tt.level, tone: tt.tone, valCls: '' }
      }

      const otherState = m.other === 'locked' && String(st.other || '').trim()
        ? 'locked'
        : m.other === 'none' ? 'none' : 'uncertain'

      return { money, time, otherState }
    }

    const quadMetaOf = ev => {
      if (ev.inputControllable && ev.resultPredictable) return { key: 'cc', label: '稳健执行' }
      if (ev.inputControllable && !ev.resultPredictable) return { key: 'cu', label: '小成本试错' }
      if (!ev.inputControllable && ev.resultPredictable) return { key: 'uc', label: '边界缺失' }
      return { key: 'uu', label: '高风险失控' }
    }

    /* =========================================================================
       4. 极简几何微图组件（曲率微图 / 2×2 象限格 / 分布曲线 / 4 格刻度条）
       ========================================================================= */
    function FragilityGlyph({ fragility }) {
      if (fragility === '反脆弱') {
        return h('span', { className: 'cb-frag-glyph', style: { color: 'var(--green)' } },
          h('svg', { width: 20, height: 12, viewBox: '0 0 26 16', fill: 'none', 'aria-hidden': 'true' },
            h('line', { x1: 2, y1: 12.5, x2: 24, y2: 12.5, stroke: 'currentColor', strokeOpacity: 0.22, strokeWidth: 1, strokeDasharray: '2 2' }),
            h('path', { d: 'M 10 12.5 C 16 12.5, 19.5 9.2, 24 2.5 L 24 12.5 Z', fill: 'currentColor', fillOpacity: 0.18 }),
            h('path', { d: 'M 2 12.5 L 10 12.5 C 16 12.5, 19.5 9.2, 24 2.5', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' })))
      }
      if (fragility === '脆弱') {
        return h('span', { className: 'cb-frag-glyph', style: { color: 'var(--red)' } },
          h('svg', { width: 20, height: 12, viewBox: '0 0 26 16', fill: 'none', 'aria-hidden': 'true' },
            h('line', { x1: 2, y1: 3.5, x2: 24, y2: 3.5, stroke: 'currentColor', strokeOpacity: 0.22, strokeWidth: 1, strokeDasharray: '2 2' }),
            h('path', { d: 'M 10 3.5 C 16 3.5, 19.5 6.8, 24 13.5 L 24 3.5 Z', fill: 'currentColor', fillOpacity: 0.18 }),
            h('path', { d: 'M 2 3.5 L 10 3.5 C 16 3.5, 19.5 6.8, 24 13.5', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' })))
      }
      return h('span', { className: 'cb-frag-glyph', style: { color: 'var(--ink)' } },
        h('svg', { width: 20, height: 12, viewBox: '0 0 26 16', fill: 'none', 'aria-hidden': 'true' },
          h('line', { x1: 2, y1: 8.5, x2: 24, y2: 8.5, stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' }),
          h('line', { x1: 2, y1: 5.5, x2: 2, y2: 11.5, stroke: 'currentColor', strokeOpacity: 0.45, strokeWidth: 1.5, strokeLinecap: 'round' }),
          h('line', { x1: 24, y1: 5.5, x2: 24, y2: 11.5, stroke: 'currentColor', strokeOpacity: 0.45, strokeWidth: 1.5, strokeLinecap: 'round' })))
    }

    function TailGlyph({ domain, lang = 'zh' }) {
      if (!domain) return null
      let cls = 'thin'
      let colorVar = 'var(--mid)'
      let curvePath = 'M 2 13.5 L 5 13.5 C 10 13.5, 11.5 2.5, 16 2.5 C 20.5 2.5, 22 13.5, 27 13.5 L 30 13.5'
      let fillPath = 'M 5 13.5 C 10 13.5, 11.5 2.5, 16 2.5 C 20.5 2.5, 22 13.5, 27 13.5 Z'

      if (domain === '右肥尾') {
        cls = 'right'; colorVar = 'var(--green)'
        curvePath = 'M 2 13.5 C 5 13.5, 5.5 2.5, 9 2.5 C 12.5 2.5, 14.5 9.8, 30 10.6'
        fillPath = 'M 14 9.2 C 18 10.2, 23 10.4, 30 10.6 L 30 13.5 L 14 13.5 Z'
      } else if (domain === '左肥尾') {
        cls = 'left'; colorVar = 'var(--red)'
        curvePath = 'M 2 10.6 C 17.5 9.8, 19.5 2.5, 23 2.5 C 26.5 2.5, 27 13.5, 30 13.5'
        fillPath = 'M 2 10.6 C 9 10.4, 14 10.2, 18 9.2 L 18 13.5 L 2 13.5 Z'
      } else if (domain === '双侧肥尾') {
        cls = 'double'; colorVar = 'var(--red)'
        curvePath = 'M 2 10.8 C 11 10.2, 13.5 2.5, 16 2.5 C 18.5 2.5, 21 10.2, 30 10.8'
        fillPath = 'M 2 10.8 C 11 10.2, 13.5 2.5, 16 2.5 C 18.5 2.5, 21 10.2, 30 10.8 L 30 13.5 L 2 13.5 Z'
      }

      return h('span', { className: 'cb-tail-glyph', style: { color: colorVar } },
        h('svg', { width: 22, height: 12, viewBox: '0 0 32 15', fill: 'none', 'aria-hidden': 'true' },
          h('line', { x1: 2, y1: 13.5, x2: 30, y2: 13.5, stroke: 'currentColor', strokeOpacity: 0.2, strokeWidth: 1, strokeLinecap: 'round' }),
          h('path', { d: fillPath, fill: 'currentColor', fillOpacity: 0.2 }),
          h('path', { d: curvePath, stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round' })),
        h('span', { className: 'cb-tail-lbl ' + cls }, domainLabel(lang, domain)))
    }

    function MiniQuad({ ev }) {
      const q = quadMetaOf(ev)
      const cells = [['cc', 'on-ink'], ['cu', 'on-green'], ['uc', 'on-amber'], ['uu', 'on-red']]
      return h('div', { className: 'cb-mquad', 'aria-hidden': 'true' },
        cells.map(([k, cls]) => h('span', { key: k, className: 'cb-mq ' + (q.key === k ? cls : '') })))
    }

    function MeterBars({ level, tone }) {
      return h('span', { className: 'cb-bars', 'aria-hidden': 'true' },
        [1, 2, 3, 4].map(i => h('span', {
          key: i,
          className: 'cb-bar-item ' + (level === -1 ? 'uncertain' : (i <= level ? 'on-' + tone : '')),
        })))
    }

    function GateList({ missing, checks, lang = 'zh' }) {
      const m = Array.isArray(missing) ? missing : []
      const c = (checks && typeof checks === 'object') ? checks : {}
      const labelMap = {
        action: tr(lang, 'gateAction'),
        structure: tr(lang, 'gateStructure'),
        verifiable: tr(lang, 'gateVerifiable'),
      }
      const fallbackMiss = {
        action: tr(lang, 'gateMissAction'),
        structure: tr(lang, 'gateMissStructure'),
        verifiable: tr(lang, 'gateMissVerifiable'),
      }
      return h('div', { className: 'cb-gate' }, ['action', 'structure', 'verifiable'].map((k, idx) => {
        const miss = m.includes(k)
        const delay = (idx * 110) + 'ms'
        const detail = String(c[k] || '').trim() || (miss ? fallbackMiss[k] : tr(lang, 'gateOk'))
        return h('div', { key: k, className: 'cb-gate-row' + (miss ? ' miss' : ''), style: { animationDelay: delay } },
          h('span', { className: 'cb-gate-dot', style: { animationDelay: delay } }),
          h('span', { className: 'cb-gate-lbl', style: lang === 'en' ? { minWidth: '68px' } : null }, labelMap[k]),
          h('span', { className: 'cb-gate-msg' }, detail))
      }))
    }

    /* =========================================================================
       5. 热敏小票组件（定版：顶部横幅 + 双微图 + 图形化投入 + 单行底栏）
       ========================================================================= */
    const calcCompactSpend = (bill, lang = 'zh') => {
      const en = lang === 'en'
      const s = bill.stake || {}
      const rc = bill.reconcile || {}
      const rm = (rc.metrics && typeof rc.metrics === 'object') ? rc.metrics : {}
      const parseNum = v => {
        const m = String(v || '').replace(/,/g, '').match(/-?\d+(?:\.\d+)?/)
        return m ? Number(m[0]) : 0
      }
      const fmtCompactAmt = n => {
        const a = Math.abs(Number(n) || 0)
        if (a >= 1e9) return (a / 1e9).toFixed(1).replace(/\.0$/, '') + 'B'
        if (a >= 1e6) return (a / 1e6).toFixed(1).replace(/\.0$/, '') + 'M'
        if (a >= 1e4) return (a / 1e3).toFixed(1).replace(/\.0$/, '') + 'K'
        return String(Math.round(a))
      }

      // 1. 时间消耗（动态沙漏比例：优先识别实际发生里的明文耗时，未提及再回退结账时间戳差）
      let timeRatio = 0
      let timeLabel = '—'
      const cAt = Number(bill.createdAt) || 0
      const sAt = Number(bill.settle && bill.settle.at) || 0
      const estDays = (s.timeMode === 'locked' || (!s.timeMode && Number(s.days) > 0)) ? (Number(s.days) || 0) : 0
      const parseExplicitDurationMs = txt => {
        const m = String(txt || '').match(/(?:实际|总共|一共|共|仅|只)?(?:花了?|用了?|耗时|耗掉|用时|历时|磨掉|折腾了?)\s*(?:了)?\s*(半|\d+(?:\.\d+)?)\s*(?:个)?\s*(小时|钟头|天|日|分钟|分|周|(?:hrs?|hours?|h|days?|d|mins?|m)\b)/i)
        if (!m) return 0
        const v = m[1] === '半' ? 0.5 : Number(m[1])
        if (!Number.isFinite(v) || v <= 0) return 0
        const u = m[2].toLowerCase()
        if (u === '小时' || u === '钟头' || u.startsWith('h')) return v * 3600000
        if (u === '天' || u === '日' || u.startsWith('d')) return v * 86400000
        if (u === '周') return v * 7 * 86400000
        if (u === '分钟' || u === '分' || u.startsWith('m')) return v * 60000
        return 0
      }
      const explicitMs = parseExplicitDurationMs(bill.settle && bill.settle.text)
      const ms = explicitMs > 0 ? explicitMs : (cAt > 0 && sAt >= cAt ? (sAt - cAt) : -1)
      if (ms >= 0) {
        if (estDays > 0) {
          const rawPct = Math.max(1, Math.round((ms / (estDays * 86400000)) * 100))
          timeRatio = Math.min(1, rawPct / 100)
          timeLabel = rawPct > 200 ? '-200%+' : `-${rawPct}%`
        } else {
          timeRatio = 0.5
          timeLabel = ms < 86400000
            ? `-${Math.max(1, Math.round(ms / 3600000))}h`
            : `-${Math.max(1, Math.round(ms / 86400000))}${en ? 'd' : '天'}`
        }
      } else if (estDays > 0) {
        timeRatio = 0.5
        timeLabel = `-${estDays}${en ? 'd' : '天'}`
      }

      // 2. 金钱消耗（动态储蓄罐水位：0 空心，0<r<=1 波浪水位，>1 全实）
      let moneyRatio = 0
      let moneyLabel = '0'
      const isNoCash = s.moneyMode === 'none' || (!s.moneyMode && s.cashPct === 0)
      const estAmt = parseNum(s.cashAmount)
      const actAmt = parseNum(rm.moneyActual)
      const hasDelta = /[+-]?\d/.test(String(rm.moneyDelta || ''))
      const deltaNum = hasDelta ? parseNum(rm.moneyDelta) : 0

      if (actAmt > 0 && estAmt > 0) {
        const rawPct = Math.max(1, Math.round((actAmt / estAmt) * 100))
        moneyRatio = rawPct / 100
        moneyLabel = rawPct > 200 ? '-200%+' : `-${rawPct}%`
      } else if (hasDelta && String(rm.moneyDelta || '').includes('%')) {
        const rawPct = Math.max(1, Math.round(100 + deltaNum))
        moneyRatio = rawPct / 100
        moneyLabel = rawPct > 200 ? '-200%+' : `-${rawPct}%`
      } else if (actAmt > 0) {
        moneyRatio = 1.1
        moneyLabel = `-${fmtCompactAmt(actAmt)}`
      } else if (isNoCash) {
        moneyRatio = 0
        moneyLabel = '0'
      } else if (estAmt > 0) {
        moneyRatio = 0.65
        moneyLabel = `-${fmtCompactAmt(estAmt)}`
      } else if (Number(s.cashPct) > 0) {
        moneyRatio = 0.65
        moneyLabel = `-${Number(s.cashPct)}%`
      } else {
        moneyRatio = 0
        moneyLabel = '—'
      }

      return { timeRatio, timeLabel, moneyRatio, moneyLabel }
    }

    function HourglassGlyph({ ratio = 0.5, uid = 'hg' }) {
      const r = Math.max(0, Math.min(1, Number(ratio) || 0))
      const topH = (1 - r) * 4.6
      const botH = r * 4.8
      const topY = 7.4 - topH
      const botY = 13.5 - botH
      return h('svg', { width: 14, height: 14, viewBox: '0 0 16 16', fill: 'none', 'aria-hidden': 'true' },
        h('defs', null,
          h('clipPath', { id: `${uid}-t` }, h('path', { d: 'M4.2 2.5H11.8L8.6 7.4H7.4Z' })),
          h('clipPath', { id: `${uid}-b` }, h('path', { d: 'M7.4 8.6H8.6L11.8 13.5H4.2Z' }))),
        topH > 0.2 ? h('rect', { x: 3, y: topY, width: 10, height: topH + 0.3, fill: 'currentColor', fillOpacity: 0.4, clipPath: `url(#${uid}-t)` }) : null,
        botH > 0.2 ? h('rect', { x: 3, y: botY, width: 10, height: botH + 0.3, fill: 'currentColor', clipPath: `url(#${uid}-b)` }) : null,
        h('path', {
          d: 'M3 2H13M3 14H13M4 2V3.2C4 5.2 6.8 6.8 7.5 8C6.8 9.2 4 10.8 4 12.8V14M12 2V3.2C12 5.2 9.2 6.8 8.5 8C9.2 9.2 12 10.8 12 12.8V14',
          stroke: 'currentColor', strokeWidth: 1.25, strokeLinecap: 'round', strokeLinejoin: 'round',
        }))
    }

    function PiggyGlyph({ ratio = 0, uid = 'pg' }) {
      const r = Math.max(0, Number(ratio) || 0)
      const full = r > 1
      const bodyD = 'M14.5 7.2C14.5 4.8 12.2 3.2 9.1 3.2C6 3.2 3.7 4.8 3.7 7.2C3.7 8.4 4.2 9.5 5 10.3V12.5H6.8V11.3C7.5 11.5 8.3 11.6 9.1 11.6C9.9 11.6 10.7 11.5 11.4 11.3V12.5H13.2V10.3C14 9.5 14.5 8.4 14.5 7.2Z'
      const waveY = 12.4 - Math.min(1, r) * 8.4
      return h('svg', { width: 15, height: 14, viewBox: '0 0 18 16', fill: 'none', 'aria-hidden': 'true' },
        !full && r > 0 ? h('defs', null, h('clipPath', { id: `${uid}-c` }, h('path', { d: bodyD }))) : null,
        full
          ? h('path', { d: bodyD, fill: 'currentColor', fillOpacity: 0.88, stroke: 'currentColor', strokeWidth: 1.15, strokeLinejoin: 'round' })
          : h(React.Fragment, null,
            r > 0 ? h('path', {
              d: `M2 ${waveY} Q5.5 ${waveY - 1.3} 9 ${waveY} T16 ${waveY} L16 14 L2 14 Z`,
              fill: 'currentColor', fillOpacity: 0.72, clipPath: `url(#${uid}-c)`,
            }) : null,
            h('path', { d: bodyD, stroke: 'currentColor', strokeWidth: 1.15, strokeLinejoin: 'round' })),
        h('path', { d: 'M14.5 6.8H16.2V8.8H14.5', stroke: 'currentColor', strokeWidth: 1.15, strokeLinejoin: 'round' }),
        h('path', { d: 'M11.6 3.4L12.6 1.8L13.5 3.8', stroke: 'currentColor', strokeWidth: 1.1, strokeLinejoin: 'round' }),
        h('line', {
          x1: 7.4, y1: 5.2, x2: 10.4, y2: 5.2,
          stroke: full ? 'var(--stub)' : 'currentColor',
          strokeWidth: full ? 1.3 : 1.1, strokeLinecap: 'round',
        }))
    }

    const fmtMMSS = ms => {
      const total = Math.max(0, Math.ceil(ms / 1000))
      const m = Math.floor(total / 60)
      const s = total % 60
      return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
    }

    // 门禁未过的草稿：卡面与列表都挂一个真实倒计时，到点由 App 层自动删除
    function AutoDelText({ expireAt, lang = 'zh', cls = '' }) {
      const [now, setNow] = useState(Date.now())
      useEffect(() => {
        const id = setInterval(() => setNow(Date.now()), 1000)
        return () => clearInterval(id)
      }, [])
      if (!expireAt) return null
      const left = expireAt - now
      if (left <= 0) return null
      return h('span', { className: 'cb-autodel cb-mono' + (cls ? ' ' + cls : '') }, String(tr(lang, 'autoDelTpl')).replace('{t}', fmtMMSS(left)))
    }

    function ElapsedText({ startAt, lang = 'zh' }) {
      const [now, setNow] = useState(Date.now())
      useEffect(() => {
        const id = setInterval(() => setNow(Date.now()), 1000)
        return () => clearInterval(id)
      }, [])
      const base = Number(startAt) || now
      const sec = Math.max(0, Math.round((now - base) / 1000))
      return h('span', { className: 'cb-elapsed' }, lang === 'en' ? `${sec}s` : `用时 ${sec} 秒`)
    }

    function Paper({ bill, lang = 'zh', warnBorder, noStamp, onRetry, onZoomImg, onOpenModel }) {
      const s = bill.stake || {}
      const sv = stakeVisualOf(s)
      const ev = (bill.evaluation && bill.evaluation.evalStatus) ? bill.evaluation : null
      const legacy = !ev && bill.anchor ? bill.anchor : null
      const rc = bill.reconcile || null
      const hasLegacyAudit = Boolean(bill.audit && Array.isArray(bill.audit.checks) && bill.audit.checks.length)

      // 整卡红边只用于「没过门禁」
      const gateHit = Boolean(bill.status === 'draft' && ev && ev.evalStatus && ev.evalStatus !== 'valid')
      const fragCls = ev && ev.evalStatus === 'valid'
        ? (ev.fragility === '脆弱' ? 'fragile' : ev.fragility === '反脆弱' ? 'antifragile' : 'robust')
        : (legacy
          ? (legacy.anchorType === 'antifragile' ? 'antifragile' : legacy.anchorType === 'robust' ? 'robust' : 'fragile')
          : 'robust')

      const stampNode = noStamp ? null : (
        bill.status === 'draft'
          ? h('span', { className: 'cb-stamp draft' }, tr(lang, 'stampDraft'))
          : bill.status === 'settled' || bill.status === 'skipped'
          ? h('span', { className: 'cb-stamp end' }, tr(lang, 'stampEnd'))
          : h('span', { className: 'cb-stamp open' }, tr(lang, 'stampOpen'))
      )

      const verdictPill = bill.status === 'settled'
        ? h('span', { className: 'cb-pill ' + (bill.verdict === 'win' ? 'win' : 'lose') }, tr(lang, bill.verdict === 'win' ? 'win' : 'lose'))
        : bill.status === 'skipped'
          ? h('span', { className: 'cb-pill skip' }, tr(lang, 'skipped'))
          : null

      const failRow = (err, kind) => {
        const detail = fmtErr(err, lang)
        return h('div', { className: 'cb-fail' },
          h('div', { className: 'cb-fail-col' },
            h('span', null, tr(lang, 'genFailed')),
            detail ? h('span', { className: 'cb-fail-detail cb-mono' }, detail) : null),
          onRetry ? h('button', { className: 'cb-retry', onClick: () => onRetry(kind) }, tr(lang, 'retry')) : null)
      }

      const linkProps = mid => onOpenModel ? {
        className: 'cb-frag-item cb-glyph-link',
        role: 'button',
        tabIndex: 0,
        onClick: () => onOpenModel(mid),
        onKeyDown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onOpenModel(mid) } },
      } : { className: 'cb-frag-item' }

      const renderBadgeRow = (coordObj, modelsList, allowLegacyFallback = false) => {
        const hasCoord = coordObj && typeof coordObj.inputControllable === 'boolean'
        const list = Array.isArray(modelsList) && modelsList.length > 0 ? modelsList.slice(0, 2) : null
        if (!hasCoord && !list && !(allowLegacyFallback && ev)) return null
        return h('div', { className: 'cb-glyph-row' },
          hasCoord ? h('div', {
            className: 'cb-glyph-unit' + (onOpenModel ? ' cb-glyph-link' : ''),
            role: onOpenModel ? 'button' : undefined,
            tabIndex: onOpenModel ? 0 : undefined,
            onClick: onOpenModel ? () => onOpenModel('decision-quad') : undefined,
            onKeyDown: onOpenModel ? e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onOpenModel('decision-quad') } } : undefined,
          },
            h(MiniQuad, { ev: coordObj }),
            h('div', { className: 'cb-dim-txt' },
              h('span', { className: coordObj.inputControllable ? 'cb-dim-pos' : 'cb-dim-neg red' }, coordObj.inputControllable ? tr(lang, 'inCtrlShort') : tr(lang, 'inUnctrlShort')),
              h('span', { className: 'cb-dim-sep' }, '·'),
              h('span', { className: coordObj.resultPredictable ? 'cb-dim-pos' : (coordObj.inputControllable ? 'cb-dim-pos green' : 'cb-dim-neg') }, coordObj.resultPredictable ? tr(lang, 'resPredShort') : tr(lang, 'resUnpredShort')))) : h('div', null),
          h('div', { className: 'cb-glyph-right' },
            list
              ? list.map(m => h('span', { key: m.id, ...linkProps(m.id) },
                h(ModelGlyph, { id: m.id, stateKey: m.state, tone: m.tone }),
                h('span', { className: 'cb-frag-lbl', style: { color: toneVar(m.tone) } }, modelStateLabel(m, lang))))
              : (allowLegacyFallback && ev ? h(React.Fragment, null,
                h('span', linkProps('fragility'),
                  h(FragilityGlyph, { fragility: ev.fragility }),
                  h('span', { className: 'cb-frag-lbl ' + fragCls }, fragLabel(lang, ev.fragility))),
                ev.domain ? h('span', linkProps('fat-tail'), h(TailGlyph, { domain: ev.domain, lang })) : null) : null)))
      }

      // 上半纯白用户区：结账后的「实际发生 + 实证」
      let actualBlock = null
      if (bill.settle) {
        const links = bill.settle.links || []
        const files = bill.settle.files || []
        actualBlock = h('div', { className: 'cb-r-gap' },
          h('div', { className: 'cb-r-sec' }, tr(lang, 'actual')),
          h('div', { className: 'cb-r-user-txt' }, bill.settle.text || ''),
          links.length ? h('div', { className: 'cb-r-kv', style: { marginTop: '6px' } },
            h('span', { className: 'k' }, tr(lang, 'linksLbl')),
            h('span', { className: 'v cb-mono', style: { fontSize: '11.5px' } }, links.join(' / '))) : null,
          files.length ? h('div', { className: 'cb-evgrid' },
            files.map(f => {
              const src = fileUrl(bill.id, f)
              return h('div', { key: f, className: 'cb-evthumb', onClick: () => onZoomImg && onZoomImg(src) },
                h('img', { src, alt: tr(lang, 'evidenceAlt') }))
            })) : null)
      }

      // 结账单 AI 洞察直接覆盖挂账单 AI 洞察：单张账单永远只有一个 AI 洞察区
      const useSettledAi = Boolean(bill.settle && (bill.auditPending || bill.auditFailed || rc || hasLegacyAudit))
      let stubTitle = ''
      let stubBody = null

      if (useSettledAi) {
        stubTitle = tr(lang, 'reconcile')
        if (bill.auditPending) {
          const draft = String(bill.auditDraft || '')
          const phaseTxt = bill.auditPhase === 'write'
            ? (lang === 'en' ? 'Writing…' : '正在撰写')
            : (lang === 'en' ? 'Reading…' : '正在识别')
          stubBody = draft
            ? h(React.Fragment, null,
              h('div', { className: 'cb-ai-advice' }, draft, h('span', { className: 'cb-caret' })),
              h('div', { className: 'cb-stream-meta' }, phaseTxt, '·', h(ElapsedText, { startAt: bill.pendingAt, lang })))
            : h('div', { className: 'cb-stream-meta', style: { marginTop: 0 } },
              h('span', { className: 'cb-spin' }), phaseTxt, '·', h(ElapsedText, { startAt: bill.pendingAt, lang }))
        } else if (bill.auditFailed) {
          stubBody = failRow(bill.auditError, 'audit')
        } else if (rc) {
          const sp = calcCompactSpend(bill, lang)
          const uid = String(bill.id || 'b').replace(/[^a-zA-Z0-9]/g, '').slice(-8) || 'b'
          const rcText = rc.summary || [rc.prediction, rc.structure].filter(Boolean).join('\n')
          const rcCoord = typeof rc.inputControllable === 'boolean'
            ? { inputControllable: rc.inputControllable, resultPredictable: rc.resultPredictable === true }
            : (ev && ev.evalStatus === 'valid' ? ev : null)
          const rcModels = Array.isArray(rc.models) && rc.models.length > 0
            ? rc.models
            : (ev && Array.isArray(ev.models) ? ev.models : null)
          stubBody = h(React.Fragment, null,
            rcText ? h('div', { className: 'cb-ai-advice' }, rcText) : null,
            h('div', { className: 'cb-spend-row' },
              h('span', { className: 'cb-spend-item' },
                h(HourglassGlyph, { ratio: sp.timeRatio, uid: `hg-${uid}` }),
                h('span', null, sp.timeLabel)),
              h('span', { className: 'cb-spend-sep' }),
              h('span', { className: 'cb-spend-item' },
                h(PiggyGlyph, { ratio: sp.moneyRatio, uid: `pg-${uid}` }),
                h('span', null, sp.moneyLabel))),
            h('div', { className: 'cb-ai-note' }, tr(lang, 'aiDebugNote')),
            renderBadgeRow(rcCoord, rcModels, false))
        } else if (hasLegacyAudit) {
          stubTitle = tr(lang, 'auditLbl')
          stubBody = bill.audit.checks.map((c, i) => h('div', { key: i, className: 'cb-r-kv' },
            h('span', { className: 'k' }, c.point),
            h('span', { className: 'v', style: c.hit === 'miss' ? { color: 'var(--amberInk)' } : null },
              (c.hit === 'hit' ? '✓ ' : c.hit === 'miss' ? '✗ ' : '? ') + c.found)))
        }
      } else if (ev || legacy || bill.anchorPending || bill.anchorFailed) {
        // 门禁未过（或识别还没跑完）时，存根区承载的是「识别」而不是「洞察」
        const gateOnly = bill.status === 'draft' && (!ev || ev.evalStatus !== 'valid')
        stubTitle = gateOnly ? tr(lang, 'stubIdentify') : tr(lang, 'aiEval')
        if (bill.anchorPending) {
          const draft = String(bill.anchorDraft || '')
          const phaseTxt = bill.anchorPhase === 'write'
            ? (lang === 'en' ? 'Writing…' : '正在撰写')
            : (lang === 'en' ? 'Checking…' : '正在识别')
          stubBody = draft
            ? h(React.Fragment, null,
              h('div', { className: 'cb-ai-advice' }, draft, h('span', { className: 'cb-caret' })),
              h('div', { className: 'cb-stream-meta' }, phaseTxt, '·', h(ElapsedText, { startAt: bill.pendingAt, lang })))
            : h('div', { className: 'cb-stream-meta', style: { marginTop: 0 } },
              h('span', { className: 'cb-spin' }), phaseTxt, '·', h(ElapsedText, { startAt: bill.pendingAt, lang }))
        } else if (bill.anchorFailed) {
          stubBody = failRow(bill.anchorError, 'anchor')
        } else if (ev && ev.evalStatus === 'valid') {
          stubBody = h(React.Fragment, null,
            ev.advice ? h('div', { className: 'cb-ai-advice' }, ev.advice) : null,
            ev.domainReason ? h('div', { className: 'cb-ai-reason' }, ev.domainReason) : null,
            h('div', { className: 'cb-ai-note' }, tr(lang, 'aiDebugNote')),
            renderBadgeRow(ev, ev.models, true),
            (ev.downside && ev.downside.irreversible)
              ? h('div', { className: 'cb-flag-row' },
                h('span', { className: 'cb-flag red' }, tr(lang, 'riskIrreversible')))
              : null)
        } else if (ev && bill.status === 'draft') {
          // 门禁未通过的草稿：一句识别结论 + 三条检查（红色只由整卡边框承担）
          const hasRewrite = Boolean(ev.gateMessage && String(ev.gateMessage).trim())
          stubBody = h(React.Fragment, null,
            h('div', { className: 'cb-gate-hit' },
              ev.evalStatus === 'out_of_scope' ? tr(lang, 'outOfScope') : tr(lang, 'incomplete')),
            h(GateList, { missing: ev.missing, checks: ev.checks, lang }),
            hasRewrite ? h('div', { className: 'cb-rewrite' },
              h('div', { className: 'cb-r-sec', style: { marginBottom: '4px' } }, tr(lang, 'refRewrite')),
              h('div', null, ev.gateMessage)) : null)
        } else if (legacy) {
          stubBody = h(React.Fragment, null,
            legacy.quote ? h('div', { className: 'cb-ai-advice' }, '「' + legacy.quote + '」') : null,
            legacy.why ? h('div', { className: 'cb-ai-reason' }, legacy.why) : null,
            h('div', { className: 'cb-ai-note' }, tr(lang, 'aiDebugNote')),
            h('div', { className: 'cb-glyph-row' },
              h('span', { className: 'cb-frag-item' },
                h('span', { className: 'cb-frag-lbl ' + fragCls }, fragLabel(lang, ANCHOR[legacy.anchorType])))))
        } else {
          stubBody = h('div', { className: 'cb-ai-reason', style: { marginTop: 0 } }, tr(lang, 'noEval'))
        }
      }

      const todayDue = bill.status === 'open' && isDueToday(bill.dueAt)
      const dueStr = dueTextOf(bill, lang)
      const dueCls = (!bill.dueAt || todayDue || bill.timeEstimated === false) ? 'warn' : ''
      const otherValCls = sv.otherState === 'uncertain' ? 'warn' : sv.otherState === 'none' ? 'muted' : ''
      const hasAiSection = Boolean(stubBody)
      const footNode = h('div', { className: 'cb-foot', style: hasAiSection ? null : { borderTopColor: 'var(--line)', marginTop: actualBlock ? '20px' : '0' } },
        h('div', { className: 'cb-foot-row' },
          h('span', { className: 'cb-foot-times cb-mono' },
            h('span', { className: 'cb-foot-due ' + dueCls }, dueStr)),
          h('span', { className: 'cb-foot-no cb-mono' }, '#BG-' + codeOf(bill))))

      // 整卡红边只有两种来源：脆弱的通过单、以及门禁未过的草稿（同一套视觉语言）
      const warnByRule = warnBorder || gateHit
      return h('div', { className: 'cb-receipt' + (warnByRule ? ' warn-border' : '') },
        // 上半纯白：100% 属于用户的记录（预判 → 投入 → 实际发生与实证）
        h('div', { className: 'cb-r-user' + ((actualBlock || !hasAiSection) ? ' has-actual' : '') },
          verdictPill
            ? h(React.Fragment, null,
              h('div', { className: 'cb-r-head settled' }, verdictPill, stampNode),
              h('div', { className: 'cb-r-sec' }, tr(lang, 'pred')))
            : h('div', { className: 'cb-r-head' },
              h('div', { className: 'cb-r-sec', style: { marginBottom: 0 } }, tr(lang, 'pred')),
              stampNode),
          h('div', { className: 'cb-r-claim' }, bill.claim || ''),
          h('div', { className: 'cb-stake-ledger' + (actualBlock ? ' with-bottom' : '') },
            h('div', { className: 'cb-sg-top' },
              h('div', { className: 'cb-sg-cell' },
                h('span', { className: 'cb-stake-k' }, tr(lang, 'money')),
                h('span', { className: 'cb-stake-val ' + sv.money.valCls }, moneyText(s, lang))),
              h('div', { className: 'cb-sg-cell' },
                h('span', { className: 'cb-stake-k' }, tr(lang, 'time')),
                h('span', { className: 'cb-stake-val ' + sv.time.valCls }, timeText(s, lang)))),
            h('div', { className: 'cb-sg-bot' },
              h('span', { className: 'cb-stake-k' }, tr(lang, 'otherShort')),
              h('span', { className: 'cb-stake-val ' + otherValCls }, otherText(s, lang)))),
          actualBlock,
          !hasAiSection ? footNode : null),
        // 下半浅灰：唯一 AI 洞察区（结账后覆盖挂账洞察，顶行右侧留空）
        hasAiSection ? h('div', { className: 'cb-r-stub' },
          h('div', { className: 'cb-r-sec' + (gateHit ? ' cb-r-sec-row' : '') },
            h('span', null, stubTitle),
            gateHit ? h(AutoDelText, { expireAt: bill.expireAt, lang }) : null),
          stubBody,
          footNode) : null)
    }

    /* =========================================================================
       6. 390pt × 3 (1170px) 手机高清 PNG 导出（与定版视觉 1:1 对齐）
       ========================================================================= */
    const NO_LINE_START = new Set([...'，。、；：！？）》」】”’,.!?;:)'])
    const wrapText = (ctx, text, maxW) => {
      const out = []
      let cur = ''
      for (const ch of Array.from(String(text || ''))) {
        if (ch === '\n') { out.push(cur); cur = ''; continue }
        const t = cur + ch
        if (ctx.measureText(t).width > maxW && cur) {
          // 英文单词尽量在空格处换行，避免把单词拦腰折断
          if (/[A-Za-z0-9]/.test(ch)) {
            const sp = cur.lastIndexOf(' ')
            if (sp > 0 && sp >= cur.length - 18) {
              out.push(cur.slice(0, sp))
              cur = cur.slice(sp + 1) + ch
              continue
            }
          }
          const chars = Array.from(cur)
          if (NO_LINE_START.has(ch) && chars.length > 1) {
            const carried = chars.pop()
            out.push(chars.join(''))
            cur = carried + ch
          } else {
            out.push(cur)
            cur = ch === ' ' ? '' : ch
          }
        } else {
          cur = t
        }
      }
      if (cur) out.push(cur)
      return out.length ? out : ['']
    }

    const clampWrappedLines = (ctx, lines, maxLines, maxW) => {
      if (!maxLines || lines.length <= maxLines) return lines
      const kept = lines.slice(0, maxLines)
      let chars = Array.from(kept[maxLines - 1] || '')
      while (chars.length > 0 && ctx.measureText(chars.join('') + '…').width > maxW) {
        chars.pop()
      }
      while (chars.length > 1 && /[，。、；：！？,.;:!?\s]/.test(chars[chars.length - 1])) {
        chars.pop()
      }
      kept[maxLines - 1] = chars.join('') + '…'
      return kept
    }

    const loadImage = src => new Promise(resolve => {
      const img = new Image()
      img.onload = () => resolve(img)
      img.onerror = () => resolve(null)
      img.src = src
    })

    const roundRect = (ctx, x, y, w, h, r) => {
      ctx.beginPath()
      ctx.moveTo(x + r, y)
      ctx.lineTo(x + w - r, y)
      ctx.quadraticCurveTo(x + w, y, x + w, y + r)
      ctx.lineTo(x + w, y + h - r)
      ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h)
      ctx.lineTo(x + r, y + h)
      ctx.quadraticCurveTo(x, y + h, x, y + h - r)
      ctx.lineTo(x, y + r)
      ctx.quadraticCurveTo(x, y, x + r, y)
      ctx.closePath()
    }

    const drawCanvasFragility = (ctx, fragility, x, y, color) => {
      ctx.save()
      ctx.translate(x, y)
      ctx.strokeStyle = color
      ctx.fillStyle = color
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      if (fragility === '反脆弱') {
        ctx.save(); ctx.globalAlpha = 0.22; ctx.lineWidth = 1; ctx.setLineDash([2, 2])
        ctx.beginPath(); ctx.moveTo(0, 12); ctx.lineTo(22, 12); ctx.stroke(); ctx.restore()
        ctx.globalAlpha = 0.18
        ctx.beginPath(); ctx.moveTo(8, 12); ctx.bezierCurveTo(14, 12, 17.5, 8.8, 22, 2); ctx.lineTo(22, 12); ctx.closePath(); ctx.fill()
        ctx.globalAlpha = 1; ctx.lineWidth = 2
        ctx.beginPath(); ctx.moveTo(0, 12); ctx.lineTo(8, 12); ctx.bezierCurveTo(14, 12, 17.5, 8.8, 22, 2); ctx.stroke()
      } else if (fragility === '脆弱') {
        ctx.save(); ctx.globalAlpha = 0.22; ctx.lineWidth = 1; ctx.setLineDash([2, 2])
        ctx.beginPath(); ctx.moveTo(0, 3); ctx.lineTo(22, 3); ctx.stroke(); ctx.restore()
        ctx.globalAlpha = 0.18
        ctx.beginPath(); ctx.moveTo(8, 3); ctx.bezierCurveTo(14, 3, 17.5, 6.2, 22, 13); ctx.lineTo(22, 3); ctx.closePath(); ctx.fill()
        ctx.globalAlpha = 1; ctx.lineWidth = 2
        ctx.beginPath(); ctx.moveTo(0, 3); ctx.lineTo(8, 3); ctx.bezierCurveTo(14, 3, 17.5, 6.2, 22, 13); ctx.stroke()
      } else {
        ctx.globalAlpha = 1; ctx.lineWidth = 2
        ctx.beginPath(); ctx.moveTo(0, 8); ctx.lineTo(22, 8); ctx.stroke()
        ctx.globalAlpha = 0.45; ctx.lineWidth = 1.5
        ctx.beginPath(); ctx.moveTo(0, 5); ctx.lineTo(0, 11); ctx.moveTo(22, 5); ctx.lineTo(22, 11); ctx.stroke()
      }
      ctx.restore()
    }

    const drawCanvasTail = (ctx, domain, x, y, color) => {
      ctx.save()
      ctx.translate(x, y)
      ctx.strokeStyle = color
      ctx.fillStyle = color
      ctx.globalAlpha = 0.2; ctx.lineWidth = 1
      ctx.beginPath(); ctx.moveTo(0, 12); ctx.lineTo(28, 12); ctx.stroke()
      ctx.globalAlpha = 0.2
      ctx.beginPath()
      if (domain === '右肥尾') {
        ctx.moveTo(12, 8); ctx.bezierCurveTo(16, 9, 21, 9.2, 28, 9.5); ctx.lineTo(28, 12); ctx.lineTo(12, 12); ctx.closePath()
      } else if (domain === '左肥尾') {
        ctx.moveTo(0, 9.5); ctx.bezierCurveTo(7, 9.2, 12, 9, 16, 8); ctx.lineTo(16, 12); ctx.lineTo(0, 12); ctx.closePath()
      } else if (domain === '双侧肥尾') {
        ctx.moveTo(0, 9.6); ctx.bezierCurveTo(9, 9, 11.5, 1.5, 14, 1.5); ctx.bezierCurveTo(16.5, 1.5, 19, 9, 28, 9.6); ctx.lineTo(28, 12); ctx.lineTo(0, 12); ctx.closePath()
      } else {
        ctx.moveTo(3, 12); ctx.bezierCurveTo(8, 12, 9.5, 1.5, 14, 1.5); ctx.bezierCurveTo(18.5, 1.5, 20, 12, 25, 12); ctx.closePath()
      }
      ctx.fill()
      ctx.globalAlpha = 1; ctx.lineWidth = 1.6; ctx.lineCap = 'round'; ctx.lineJoin = 'round'
      ctx.beginPath()
      if (domain === '右肥尾') {
        ctx.moveTo(0, 12); ctx.bezierCurveTo(3, 12, 3.5, 1.5, 7, 1.5); ctx.bezierCurveTo(10.5, 1.5, 12.5, 8.6, 28, 9.5)
      } else if (domain === '左肥尾') {
        ctx.moveTo(0, 9.5); ctx.bezierCurveTo(15.5, 8.6, 17.5, 1.5, 21, 1.5); ctx.bezierCurveTo(24.5, 1.5, 25, 12, 28, 12)
      } else if (domain === '双侧肥尾') {
        ctx.moveTo(0, 9.6); ctx.bezierCurveTo(9, 9, 11.5, 1.5, 14, 1.5); ctx.bezierCurveTo(16.5, 1.5, 19, 9, 28, 9.6)
      } else {
        ctx.moveTo(0, 12); ctx.lineTo(3, 12); ctx.bezierCurveTo(8, 12, 9.5, 1.5, 14, 1.5); ctx.bezierCurveTo(18.5, 1.5, 20, 12, 25, 12); ctx.lineTo(28, 12)
      }
      ctx.stroke()
      ctx.restore()
    }

    const drawCanvasModelGlyph = (ctx, id, stateKey, x, y, color) => {
      if (id === 'fragility') {
        const f = stateKey === 'fragile' ? '脆弱' : stateKey === 'robust' ? '强韧' : '反脆弱'
        ctx.save(); ctx.translate(x, y); ctx.scale(0.84, 0.84); drawCanvasFragility(ctx, f, 0, 0, color); ctx.restore()
        return
      }
      if (id === 'fat-tail') {
        const d = stateKey === 'right-tail' ? '右肥尾' : stateKey === 'left-tail' ? '左肥尾' : '薄尾'
        ctx.save(); ctx.translate(x, y + 0.5); ctx.scale(0.72, 0.78); drawCanvasTail(ctx, d, 0, 0, color); ctx.restore()
        return
      }
      ctx.save()
      ctx.translate(x, y)
      ctx.scale(20 / 24, 12 / 14)
      ctx.strokeStyle = color
      ctx.fillStyle = color
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      ctx.lineWidth = 1.6
      if (id === 'one-two-way-door') {
        if (stateKey === 'two-way') {
          ctx.beginPath(); ctx.moveTo(3, 4.5); ctx.lineTo(20, 4.5); ctx.moveTo(16.5, 1.8); ctx.lineTo(20.5, 4.5); ctx.lineTo(16.5, 7.2); ctx.stroke()
          ctx.globalAlpha = 0.65
          ctx.beginPath(); ctx.moveTo(21, 9.5); ctx.lineTo(4, 9.5); ctx.moveTo(7.5, 6.8); ctx.lineTo(3.5, 9.5); ctx.lineTo(7.5, 12.2); ctx.stroke()
        } else {
          ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(12, 2); ctx.lineTo(12, 12); ctx.stroke()
          ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(3, 7); ctx.lineTo(20, 7); ctx.moveTo(16, 3.5); ctx.lineTo(20.5, 7); ctx.lineTo(16, 10.5); ctx.stroke()
        }
      } else if (id === 'opportunity-cost') {
        ctx.beginPath(); ctx.moveTo(3, 7); ctx.lineTo(10, 7); ctx.lineTo(19, 3); ctx.moveTo(10, 7); ctx.lineTo(19, 11); ctx.stroke()
        ctx.beginPath(); ctx.arc(19, 3, 1.5, 0, Math.PI * 2); ctx.fill()
      } else if (id === 'sunk-cost') {
        ctx.globalAlpha = 0.35; ctx.setLineDash([2, 2]); ctx.beginPath(); ctx.moveTo(3, 7); ctx.lineTo(21, 7); ctx.stroke()
        ctx.globalAlpha = 1; ctx.setLineDash([]); ctx.beginPath(); ctx.moveTo(6, 3); ctx.lineTo(6, 11); ctx.moveTo(12, 5); ctx.lineTo(12, 12); ctx.moveTo(18, 4); ctx.lineTo(18, 10); ctx.stroke()
      } else if (id === 'planning-fallacy') {
        if (stateKey === 'bounded') {
          roundRect(ctx, 2, 5, 15, 4, 2); ctx.fill()
          ctx.beginPath(); ctx.moveTo(20, 2); ctx.lineTo(20, 12); ctx.stroke()
        } else {
          roundRect(ctx, 2, 2.5, 8, 3.2, 1.5); ctx.fill()
          ctx.lineWidth = 1.3; ctx.setLineDash([2, 1.5]); roundRect(ctx, 2, 8.2, 19, 3.2, 1.5); ctx.stroke()
        }
      } else if (id === 'falsifiability') {
        if (stateKey === 'clean') {
          ctx.beginPath(); ctx.arc(4, 7, 2, 0, Math.PI * 2); ctx.fill()
          ctx.beginPath(); ctx.moveTo(7, 7); ctx.lineTo(19, 7); ctx.moveTo(16, 4); ctx.lineTo(19.5, 7); ctx.lineTo(16, 10); ctx.stroke()
        } else {
          ctx.beginPath(); ctx.moveTo(3, 3); ctx.lineTo(19, 7); ctx.moveTo(3, 11); ctx.lineTo(19, 7); ctx.stroke()
          ctx.beginPath(); ctx.arc(20, 7, 2, 0, Math.PI * 2); ctx.fill()
        }
      } else if (id === 'goodhart') {
        if (stateKey === 'aligned') {
          ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(12, 7, 5, 0, Math.PI * 2); ctx.stroke()
          ctx.beginPath(); ctx.arc(12, 7, 2, 0, Math.PI * 2); ctx.fill()
        } else {
          ctx.globalAlpha = 0.4; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(15.5, 7, 4.5, 0, Math.PI * 2); ctx.stroke()
          ctx.globalAlpha = 1; ctx.beginPath(); ctx.arc(7, 7, 2.3, 0, Math.PI * 2); ctx.fill()
        }
      } else if (id === 'control-dichotomy') {
        ctx.setLineDash([2, 2]); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(12, 2); ctx.lineTo(12, 12); ctx.stroke()
        ctx.setLineDash([]); ctx.beginPath(); ctx.arc(6, 7, 2.8, 0, Math.PI * 2); ctx.fill()
        ctx.beginPath(); ctx.arc(18, 7, 2.8, 0, Math.PI * 2); ctx.stroke()
      } else if (id === 'pre-mortem') {
        ctx.beginPath(); ctx.moveTo(2, 7); ctx.lineTo(9, 7); ctx.moveTo(15, 7); ctx.lineTo(22, 7); ctx.moveTo(10.5, 4.5); ctx.lineTo(13.5, 9.5); ctx.moveTo(13.5, 4.5); ctx.lineTo(10.5, 9.5); ctx.stroke()
      } else if (id === 'second-order') {
        ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(3, 4.5); ctx.lineTo(19, 4.5); ctx.lineTo(16, 2); ctx.stroke()
        ctx.setLineDash([2, 1.5]); ctx.beginPath(); ctx.moveTo(19, 9.5); ctx.lineTo(5, 9.5); ctx.lineTo(8, 12); ctx.stroke()
      } else if (id === 'bayesian-updating') {
        ctx.globalAlpha = 0.35; ctx.lineWidth = 1.4
        ctx.beginPath(); ctx.moveTo(2, 11); ctx.quadraticCurveTo(8, 1, 14, 11); ctx.stroke()
        ctx.globalAlpha = 1; ctx.lineWidth = 1.7
        ctx.beginPath(); ctx.moveTo(8, 11); ctx.quadraticCurveTo(15, 1, 22, 11); ctx.stroke()
      } else if (id === 'path-dependence') {
        ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(3, 7); ctx.lineTo(11, 7); ctx.lineTo(19, 3); ctx.moveTo(11, 7); ctx.lineTo(19, 11); ctx.stroke()
        ctx.beginPath(); ctx.arc(19, stateKey === 'flexible' ? 3 : 11, 2, 0, Math.PI * 2); ctx.fill()
      } else if (id === 'learning-curve') {
        ctx.lineWidth = 1.6; ctx.beginPath()
        if (stateKey === 'flat') {
          ctx.moveTo(3, 7); ctx.lineTo(21, 7)
        } else {
          ctx.moveTo(3, 3); ctx.quadraticCurveTo(9, 11, 21, 11)
        }
        ctx.stroke()
      } else if (id === 'naval-leverage') {
        ctx.lineWidth = 1.6; ctx.beginPath()
        if (stateKey === 'linear') {
          ctx.moveTo(3, 11); ctx.lineTo(21, 3)
        } else {
          ctx.moveTo(3, 11); ctx.lineTo(10, 11); ctx.moveTo(10, 11); ctx.lineTo(21, 2); ctx.moveTo(10, 11); ctx.lineTo(21, 7); ctx.moveTo(10, 11); ctx.lineTo(21, 12)
        }
        ctx.stroke()
      } else if (id === 'base-rate') {
        ctx.lineWidth = 1.5; ctx.beginPath()
        ctx.moveTo(4, 11); ctx.lineTo(4, 7); ctx.moveTo(9, 11); ctx.lineTo(9, 4); ctx.moveTo(14, 11); ctx.lineTo(14, 8)
        ctx.stroke()
        ctx.beginPath(); ctx.arc(20, 3.5, 2, 0, Math.PI * 2); ctx.fill()
      } else if (id === 'outcome-bias') {
        ctx.lineWidth = 1.5; ctx.beginPath()
        ctx.moveTo(3, 7); ctx.lineTo(10, 7); ctx.moveTo(14, 4); ctx.lineTo(21, 4); ctx.moveTo(14, 10); ctx.lineTo(21, 10)
        ctx.stroke()
        ctx.beginPath(); ctx.arc(12, 7, 1.8, 0, Math.PI * 2); ctx.fill()
      } else if (id === 'map-territory') {
        ctx.lineWidth = 1.4; ctx.strokeRect(3, 3, 8, 8)
        ctx.setLineDash([2, 1.5]); ctx.beginPath(); ctx.moveTo(14, 10); ctx.lineTo(17, 4); ctx.lineTo(21, 9); ctx.stroke()
      } else if (id === 'speech-act') {
        ctx.lineWidth = 1.5; ctx.beginPath()
        ctx.moveTo(3, 3.5); ctx.lineTo(14, 3.5); ctx.lineTo(14, 9.5); ctx.lineTo(8, 9.5); ctx.lineTo(5, 12); ctx.lineTo(5, 9.5); ctx.lineTo(3, 9.5); ctx.closePath()
        ctx.stroke()
        ctx.beginPath(); ctx.moveTo(17, 4); ctx.lineTo(21, 7); ctx.lineTo(17, 10); ctx.stroke()
      } else {
        ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(4, 11); ctx.lineTo(20, 11); ctx.moveTo(12, 3); ctx.lineTo(12, 11); ctx.moveTo(6, 6); ctx.lineTo(12, 4); ctx.lineTo(18, 8); ctx.stroke()
      }
      ctx.restore()
    }

    // https://xusulabs.com/cognitive-bill (ISO/IEC 18004 QR Version 3-M, 29x29, Mask 2)
    const QR_BILL_URL_ROWS = [
      0x1fcb3f7f, 0x10480941, 0x175e525d, 0x175b085d, 0x1750e75d, 0x105fe941, 0x1fd5557f,
      0x0010b300, 0x17cf4a7c, 0x01251ef1, 0x0bdd2970, 0x051075ba, 0x13fb0a2c, 0x141adff1,
      0x0e49f5ac, 0x1aa9a312, 0x11d04a2c, 0x1d2113f5, 0x117321b4, 0x173146f2, 0x17f229f7,
      0x0016dd1f, 0x1fc1f75c, 0x1058b311, 0x175d49f6, 0x1758812f, 0x1755bb7e, 0x104b759a,
      0x1fd3a84c,
    ]

    const drawCanvasQr = (ctx, x, y, size, fg) => {
      const n = QR_BILL_URL_ROWS.length
      const cell = size / n
      ctx.save()
      ctx.fillStyle = fg
      for (let r = 0; r < n; r++) {
        const row = QR_BILL_URL_ROWS[r]
        for (let c = 0; c < n; c++) {
          if ((row >> (n - 1 - c)) & 1) {
            ctx.fillRect(x + c * cell, y + r * cell, cell + 0.08, cell + 0.08)
          }
        }
      }
      ctx.restore()
    }

    const drawCanvasBars = (ctx, x, y, level, tone, C) => {
      const cmap = { green: C.green, ink: C.ink, amber: C.amber, red: C.red, muted: C.dim }
      for (let i = 1; i <= 4; i++) {
        const bx = x + (i - 1) * 12
        ctx.save()
        if (level === -1) {
          ctx.strokeStyle = C.amber; ctx.lineWidth = 1; ctx.setLineDash([2, 1.5])
          ctx.strokeRect(bx, y, 9, 5)
        } else {
          ctx.fillStyle = i <= level ? (cmap[tone] || C.ink) : (C.mutedTrack || 'rgba(28,27,25,0.12)')
          roundRect(ctx, bx, y + 0.5, 9, 4, 2)
          ctx.fill()
        }
        ctx.restore()
      }
    }

    const exportPng = async (bill, themeOverride, lang = 'zh', exportOpts = {}) => {
      const evidenceMode = exportOpts.evidence === 'full' ? 'full' : 'thumb'
      const showFooter = exportOpts.showFooter !== false
      const isDark = themeOverride
        ? themeOverride === 'dark'
        : (() => { try { return localStorage.getItem(THEME_KEY) !== 'light' } catch { return true } })()
      const en = lang === 'en'
      const SCALE = 3
      const W = 390
      const OUTER_X = 18
      const OUTER_TOP = 20
      const OUTER_BOT = 24
      const CARD_X = OUTER_X
      const CARD_W = W - OUTER_X * 2
      const CARD_R = 16
      const PAD = 24
      const CX = CARD_X + PAD
      const CR = CARD_X + CARD_W - PAD
      const CW = CARD_W - PAD * 2
      const s = bill.stake || {}
      const sv = stakeVisualOf(s)
      const ev = bill.evaluation && bill.evaluation.evalStatus === 'valid' ? bill.evaluation : null
      const legacy = !ev && bill.anchor ? bill.anchor : null
      const hasAnyAi = Boolean(ev || legacy || bill.reconcile || (bill.audit && Array.isArray(bill.audit.checks) && bill.audit.checks.length))
      const showAi = (exportOpts.showAi !== false) && hasAnyAi
      const files = (bill.settle && bill.settle.files) || []
      const links = (bill.settle && bill.settle.links) || []
      const imgs = await Promise.all(files.map(f => loadImage(fileUrl(bill.id, f))))

      const F = (size, weight) => `${weight || 400} ${size}px "PingFang SC","Noto Sans SC","Source Han Sans SC","Hiragino Sans GB","Microsoft YaHei","HarmonyOS Sans SC",sans-serif`
      const MO = (size, weight) => `${weight || 400} ${size}px "SF Mono",Menlo,Monaco,Consolas,monospace`
      const fragRaw = ev ? ev.fragility : (legacy ? (ANCHOR[legacy.anchorType] || '—') : '')
      const fragText = fragLabel(lang, fragRaw)
      const domRaw = ev ? ev.domain : ''
      const domText = domainLabel(lang, domRaw)
      const C = isDark ? {
        outer: '#141413',
        paper: '#22211E', stub: '#2A2824', line: '#32302B', lineStub: '#36332E',
        ink: '#F2F0EA', mid: '#A8A29E', dim: '#78716C',
        footMuted: '#857F78', footSub: '#68635D',
        mutedTrack: 'rgba(242,240,234,0.14)',
        cardBorder: 'rgba(242,240,234,0.08)',
        cardShadow: 'rgba(0,0,0,0.42)',
        stampFill: '#F2F0EA', stampInk: '#141413',
        red: '#E0827A', green: '#7FAE8B', amber: '#E0A76A',
        greenBg: 'rgba(127,174,139,0.16)', redBg: 'rgba(224,130,122,0.16)', skipBg: '#2A2824',
        fragColor: fragRaw === '脆弱' ? '#E0827A' : fragRaw === '反脆弱' ? '#7FAE8B' : '#F2F0EA',
        tailColor: domRaw === '右肥尾' ? '#7FAE8B' : (domRaw === '左肥尾' || domRaw === '双侧肥尾') ? '#E0827A' : '#A8A29E',
      } : {
        outer: '#EFECE6',
        paper: '#FDFBF7', stub: '#F5F2EA', line: '#E7E5E0', lineStub: '#E3DFD6',
        ink: '#1C1B19', mid: '#78716C', dim: '#A8A29E',
        footMuted: '#8B847C', footSub: '#9E978F',
        mutedTrack: 'rgba(28,27,25,0.12)',
        cardBorder: 'rgba(28,27,25,0.08)',
        cardShadow: 'rgba(28,27,25,0.065)',
        stampFill: '#1C1B19', stampInk: '#FFFFFF',
        red: '#C0524A', green: '#4A7C59', amber: '#B45309',
        greenBg: '#EBF3ED', redBg: '#F9EAE9', skipBg: '#F2F2EF',
        fragColor: fragRaw === '脆弱' ? '#C0524A' : fragRaw === '反脆弱' ? '#4A7C59' : '#1C1B19',
        tailColor: domRaw === '右肥尾' ? '#4A7C59' : (domRaw === '左肥尾' || domRaw === '双侧肥尾') ? '#C0524A' : '#78716C',
      }

      const canvas = document.createElement('canvas')
      const ctx = canvas.getContext('2d')
      let y = 0
      let stubStartY = 0
      let cardEndY = 0
      let drawing = false

      // 3 档字阶（14 用户正文 / 13 辅助正文 / 11 元信息）+ 无衬线舒展字距
      const T2 = F(14, 400)
      const T3 = F(13, 400)
      const T3B = F(13, 400)
      const T3W = F(13, 500)
      const T4 = F(11, 400)
      const T4B = F(11, 500)
      const T4M = MO(11, 400)
      const S_TIGHT = 8
      const S_MID = 16

      const setLS = (ls) => { try { ctx.letterSpacing = ls || '0px' } catch {} }
      const text = (str, x, yy, font, color, align, ls) => {
        ctx.font = font
        setLS(ls || '0.2px')
        if (!drawing) return
        ctx.textBaseline = 'top'
        ctx.fillStyle = color
        ctx.textAlign = align || 'left'
        ctx.fillText(str, x, yy)
      }
      const para = (str, font, color, lh, maxW, startX, maxLines, ls) => {
        ctx.font = font
        setLS(ls || '0.25px')
        const limitW = maxW || CW
        const lines = clampWrappedLines(ctx, wrapText(ctx, str, limitW), maxLines, limitW)
        lines.forEach((line, idx) => {
          if (drawing) {
            ctx.textBaseline = 'top'
            ctx.fillStyle = color
            ctx.textAlign = 'left'
            ctx.fillText(line, startX || CX, y)
          }
          y += idx < lines.length - 1 ? lh : Math.round(lh * 0.72)
        })
      }
      const ruleLine = (clr, gapAfter) => {
        if (drawing) {
          ctx.strokeStyle = clr || C.line; ctx.lineWidth = 1
          ctx.beginPath(); ctx.moveTo(CX, y + 0.5); ctx.lineTo(CR, y + 0.5); ctx.stroke()
        }
        y += gapAfter != null ? gapAfter : S_MID
      }

      const layout = () => {
        y = OUTER_TOP
        if (drawing) {
          ctx.save()
          ctx.shadowColor = C.cardShadow
          ctx.shadowBlur = isDark ? 24 : 22
          ctx.shadowOffsetX = 0
          ctx.shadowOffsetY = isDark ? 8 : 6
          ctx.fillStyle = C.paper
          roundRect(ctx, CARD_X, OUTER_TOP, CARD_W, cardEndY - OUTER_TOP, CARD_R)
          ctx.fill()
          ctx.restore()

          ctx.save()
          roundRect(ctx, CARD_X, OUTER_TOP, CARD_W, cardEndY - OUTER_TOP, CARD_R)
          ctx.clip()

          if (stubStartY > OUTER_TOP && cardEndY > stubStartY) {
            ctx.fillStyle = C.stub
            ctx.fillRect(CARD_X, stubStartY, CARD_W, cardEndY - stubStartY)
            ctx.strokeStyle = C.line; ctx.lineWidth = 1
            ctx.beginPath(); ctx.moveTo(CARD_X, stubStartY + 0.5); ctx.lineTo(CARD_X + CARD_W, stubStartY + 0.5); ctx.stroke()
          }
        }

        // =====================================================================
        // 上半纯白：100% 属于用户的记录（抬头 → 预判 → 投入 → 实际发生与实证）
        // =====================================================================
        y += 22
        const hasVerdict = bill.status === 'settled' || bill.status === 'skipped'
        if (hasVerdict) {
          const vTxt = bill.status === 'settled' ? tr(lang, bill.verdict === 'win' ? 'win' : 'lose') : tr(lang, 'skipped')
          const vBg = bill.status === 'settled' ? (bill.verdict === 'win' ? C.greenBg : C.redBg) : C.skipBg
          const vFg = bill.status === 'settled' ? (bill.verdict === 'win' ? C.green : C.red) : C.mid
          ctx.font = T4B
          const vw = ctx.measureText(vTxt).width
          const pillW = vw + 18
          const pillH = 20
          if (drawing) {
            ctx.fillStyle = vBg
            roundRect(ctx, CX, y, pillW, pillH, 10)
            ctx.fill()
            text(vTxt, CX + 9, y + 4.5, T4B, vFg)
          }
          if (drawing) {
            ctx.save()
            ctx.translate(CR - 28, y + 10)
            ctx.rotate(-4 * Math.PI / 180)
            ctx.textBaseline = 'middle'
            ctx.fillStyle = C.stampFill
            roundRect(ctx, -28, -10, 56, 20, 4); ctx.fill()
            ctx.fillStyle = C.stampInk; ctx.font = F(10, 600); ctx.textAlign = 'center'
            ctx.fillText(tr(lang, 'stampEnd'), 0, 0.5)
            ctx.restore()
          }
          y += pillH + 14
          text(tr(lang, 'pred'), CX, y, T4, C.dim)
          y += 14 + 10
        } else {
          text(tr(lang, 'pred'), CX, y + 3, T4, C.dim)
          if (drawing) {
            ctx.save()
            ctx.translate(CR - 28, y + 10)
            ctx.rotate(-4 * Math.PI / 180)
            ctx.textBaseline = 'middle'
            ctx.strokeStyle = C.red; ctx.lineWidth = 1.3
            roundRect(ctx, -28, -10, 56, 20, 4); ctx.stroke()
            ctx.fillStyle = C.red; ctx.font = F(10, 600); ctx.textAlign = 'center'
            ctx.fillText(tr(lang, 'stampOpen'), 0, 0.5)
            ctx.restore()
          }
          y += 20 + 10
        }

        // 预判（用户正文 T2：14px / 400 / 行高 26 / 舒展字距）
        para(bill.claim || '', T2, C.ink, 26, CW, CX, 0, '0.35px')

        // 投入：58% / 42% 双线网格（上行金钱|时间，下行其他）
        y += 24
        const halfW = Math.round(CW * 0.58)
        const rightWCol = CW - halfW
        const midX = CX + halfW
        ctx.font = T4
        const moneyLblW = ctx.measureText(tr(lang, 'money')).width
        const timeLblW = ctx.measureText(tr(lang, 'time')).width
        const otherLblW = ctx.measureText(tr(lang, 'otherShort')).width
        const mFont = sv.money.valCls === 'warn' ? T3W : T3
        const mColor = sv.money.valCls === 'warn' ? C.amber : sv.money.valCls === 'muted' ? C.mid : C.ink
        const tFont = sv.time.valCls === 'warn' ? T3W : T3
        const tColor = sv.time.valCls === 'warn' ? C.amber : C.ink
        const oFont = sv.otherState === 'uncertain' ? T3W : T3
        const oColor = sv.otherState === 'uncertain' ? C.amber : sv.otherState === 'none' ? C.mid : C.ink

        ctx.font = mFont
        setLS('0.2px')
        const moneyLines = wrapText(ctx, moneyText(s, lang), Math.max(48, halfW - 14 - moneyLblW - 8))
        ctx.font = tFont
        setLS('0.2px')
        const timeLines = wrapText(ctx, timeText(s, lang), Math.max(48, rightWCol - 14 - timeLblW - 8))
        const row1Lh = 18
        const row1Lines = Math.max(moneyLines.length, timeLines.length)
        const row1BlockH = (row1Lines - 1) * row1Lh + 13
        const row1H = Math.max(42, row1BlockH + 26)
        const row1ValY = y + (row1H - row1BlockH) / 2 + 0.5
        const row1LblY = row1Lines === 1 ? (y + (row1H - 11) / 2 + 0.5) : (row1ValY + 1.5)

        if (drawing) {
          ctx.strokeStyle = C.line; ctx.lineWidth = 1
          ctx.beginPath()
          ctx.moveTo(CX, y + 0.5); ctx.lineTo(CR, y + 0.5)
          ctx.moveTo(midX + 0.5, y); ctx.lineTo(midX + 0.5, y + row1H)
          ctx.stroke()
        }
        text(tr(lang, 'money'), CX, row1LblY, T4, C.dim)
        moneyLines.forEach((ln, idx) => text(ln, midX - 12, row1ValY + idx * row1Lh, mFont, mColor, 'right', '0.2px'))
        text(tr(lang, 'time'), midX + 12, row1LblY, T4, C.dim)
        timeLines.forEach((ln, idx) => text(ln, CR, row1ValY + idx * row1Lh, tFont, tColor, 'right', '0.2px'))
        y += row1H

        ctx.font = oFont
        setLS('0.2px')
        const oLines = wrapText(ctx, otherText(s, lang), Math.max(80, CW - otherLblW - 16))
        const row2Lh = 18
        const row2BlockH = (oLines.length - 1) * row2Lh + 13
        const row2H = Math.max(42, row2BlockH + 26)
        const row2ValY = y + (row2H - row2BlockH) / 2 + 0.5
        const row2LblY = oLines.length === 1 ? (y + (row2H - 11) / 2 + 0.5) : (row2ValY + 1.5)
        if (drawing) {
          ctx.strokeStyle = C.line; ctx.lineWidth = 1
          ctx.beginPath(); ctx.moveTo(CX, y + 0.5); ctx.lineTo(CR, y + 0.5); ctx.stroke()
        }
        text(tr(lang, 'otherShort'), CX, row2LblY, T4, C.dim)
        oLines.forEach((ln, idx) => text(ln, CR, row2ValY + idx * row2Lh, oFont, oColor, 'right', '0.2px'))
        y += row2H

        // 结账单：实际发生与实证留在上半纯白用户区（与预判完全同字阶 T2）
        if (bill.settle) {
          ruleLine(C.line, 18)
          text(tr(lang, 'actual'), CX, y, T4, C.dim)
          y += 14 + 10
          para(bill.settle.text || '', T2, C.ink, 26, CW, CX, 0, '0.35px')
          if (links.length) {
            y += S_TIGHT
            text(tr(lang, 'linksLbl'), CX, y, T4, C.dim)
            y += 14 + 4
            links.slice(0, MAX_LINKS).forEach(l => para(l, T4M, C.mid, 16, CW, CX, 2, '0px'))
          }
          const validImgs = imgs.filter(img => img && img.width && img.height)
          if (validImgs.length) {
            y += 12
            if (evidenceMode === 'thumb') {
              const cols = 3
              const gap = 8
              const tw = Math.floor((CW - gap * (cols - 1)) / cols)
              const th = Math.round(tw * 0.75)
              validImgs.forEach((img, idx) => {
                const col = idx % cols
                const row = Math.floor(idx / cols)
                const tx = CX + col * (tw + gap)
                const ty = y + row * (th + gap)
                if (drawing) {
                  ctx.save()
                  roundRect(ctx, tx, ty, tw, th, 8)
                  ctx.clip()
                  // 居中 cover 裁切，与界面缩略图一致
                  const scale = Math.max(tw / img.width, th / img.height)
                  const dw = img.width * scale
                  const dh = img.height * scale
                  ctx.drawImage(img, tx + (tw - dw) / 2, ty + (th - dh) / 2, dw, dh)
                  ctx.restore()
                  ctx.strokeStyle = C.line; ctx.lineWidth = 1
                  roundRect(ctx, tx + 0.5, ty + 0.5, tw - 1, th - 1, 7.5)
                  ctx.stroke()
                }
              })
              const rows = Math.ceil(validImgs.length / cols)
              y += rows * th + (rows - 1) * gap
            } else {
              validImgs.forEach(img => {
                const ratio = Math.min(CW / img.width, 280 / img.height)
                const iw = Math.round(img.width * ratio)
                const ih = Math.round(img.height * ratio)
                const ix = CX + Math.round((CW - iw) / 2)
                if (drawing) {
                  ctx.save()
                  roundRect(ctx, ix, y, iw, ih, 8)
                  ctx.clip()
                  ctx.drawImage(img, ix, y, iw, ih)
                  ctx.restore()
                }
                y += ih + 10
              })
            }
          }
          const bad = imgs.filter(x => !x).length
          if (bad) { text(en ? `▣ ${bad} image(s) attached` : `▣ 图片实证 · ${bad} 张`, CX, y + 6, T4, C.mid); y += 22 }
          if (showAi) y += 18
        }

        // =====================================================================
        // 下半浅灰：唯一 AI 洞察区（结账后覆盖挂账洞察，可由设置页控制隐藏）
        // =====================================================================
        if (showAi) {
          stubStartY = y
          y += 20
          const rc = bill.reconcile || null
          const hasAuditChecks = !!(bill.audit && Array.isArray(bill.audit.checks) && bill.audit.checks.length)
          const useSettledAi = Boolean(bill.settle && (rc || hasAuditChecks))

          const drawCanvasBadgeRow = (coordObj, modelsList, allowLegacyFallback = false) => {
            const hasCoord = coordObj && typeof coordObj.inputControllable === 'boolean'
            const dynModels = Array.isArray(modelsList) && modelsList.length > 0 ? modelsList.slice(0, 2) : null
            if (!hasCoord && !dynModels && !(allowLegacyFallback && ev)) return
            y += 14
            if (drawing) {
              ctx.save()
              ctx.strokeStyle = C.lineStub
              ctx.lineWidth = 1
              ctx.setLineDash([3, 3])
              ctx.beginPath(); ctx.moveTo(CX, y); ctx.lineTo(CR, y); ctx.stroke()
              ctx.restore()
            }
            y += 13

            const q = hasCoord ? quadMetaOf(coordObj) : null
            const p1 = hasCoord ? (coordObj.inputControllable ? tr(lang, 'inCtrlShort') : tr(lang, 'inUnctrlShort')) : ''
            const pSep = ' · '
            const p2 = hasCoord ? (coordObj.resultPredictable ? tr(lang, 'resPredShort') : tr(lang, 'resUnpredShort')) : ''
            const p1Col = hasCoord ? (coordObj.inputControllable ? C.mid : C.red) : C.mid
            const p2Col = hasCoord ? (coordObj.resultPredictable ? C.mid : (coordObj.inputControllable ? C.green : C.dim)) : C.mid
            ctx.font = T4B
            setLS('0.2px')
            const w1 = hasCoord ? ctx.measureText(p1).width : 0
            const wSep = hasCoord ? ctx.measureText(pSep).width : 0
            const w2 = hasCoord ? ctx.measureText(p2).width : 0
            const leftW = hasCoord ? (18 + w1 + wSep + w2) : 0
            const toneColorOf = tone => tone === 'green' ? C.green : tone === 'red' ? C.red : tone === 'amber' ? C.amber : tone === 'mid' ? C.mid : C.ink

            let rightW = 0
            const dynItems = dynModels ? dynModels.map(m => {
              const lbl = modelStateLabel(m, lang)
              const tw = ctx.measureText(lbl).width
              return { ...m, lbl, tw, col: toneColorOf(m.tone) }
            }) : null

            if (dynItems) {
              rightW = dynItems.reduce((acc, it, idx) => acc + (idx ? 10 : 0) + 20 + 5 + it.tw, 0)
            } else if (allowLegacyFallback && ev) {
              const fragW = ctx.measureText(fragText).width
              const tailW = domRaw ? ctx.measureText(domText).width : 0
              rightW = (20 + 5 + fragW) + (domRaw ? (10 + 22 + 5 + tailW) : 0)
            }

            const totalW = leftW + rightW + 8
            const rowScale = totalW > CW ? Math.max(0.76, CW / totalW) : 1

            if (drawing) {
              ctx.save()
              if (rowScale < 1) {
                ctx.translate(CX, y + 6)
                ctx.scale(rowScale, rowScale)
                ctx.translate(-CX, -(y + 6))
              }
              const rowRight = rowScale < 1 ? (CX + CW / rowScale) : CR
              if (hasCoord && q) {
                const cMap = { cc: C.ink, cu: C.green, uc: C.amber, uu: C.red }
                ;[['cc', 0, 0], ['cu', 6.75, 0], ['uc', 0, 6.75], ['uu', 6.75, 6.75]].forEach(([k, dx, dy]) => {
                  ctx.fillStyle = q.key === k ? cMap[k] : C.mutedTrack
                  roundRect(ctx, CX + dx, y + dy, 5.25, 5.25, 1.5); ctx.fill()
                })
                text(p1, CX + 18, y + 0.5, T4B, p1Col, 'left', '0.2px')
                text(pSep, CX + 18 + w1, y + 0.5, T4B, C.dim, 'left', '0.2px')
                text(p2, CX + 18 + w1 + wSep, y + 0.5, T4B, p2Col, 'left', '0.2px')
              }

              let rx = rowRight
              if (dynItems) {
                for (let i = dynItems.length - 1; i >= 0; i--) {
                  const it = dynItems[i]
                  text(it.lbl, rx, y + 0.5, T4B, it.col, 'right', '0.2px')
                  rx -= it.tw + 5 + 20
                  drawCanvasModelGlyph(ctx, it.id, it.state, rx, y + 0.5, it.col)
                  rx -= 10
                }
              } else if (allowLegacyFallback && ev) {
                const fragW = ctx.measureText(fragText).width
                const tailW = domRaw ? ctx.measureText(domText).width : 0
                if (domRaw) {
                  text(domText, rx, y + 0.5, T4B, C.tailColor, 'right', '0.2px')
                  rx -= tailW + 5 + 22
                  ctx.save()
                  ctx.translate(rx, y + 1)
                  ctx.scale(0.79, 0.8)
                  drawCanvasTail(ctx, domRaw, 0, 0, C.tailColor)
                  ctx.restore()
                  rx -= 10
                }
                text(fragText, rx, y + 0.5, T4B, C.fragColor, 'right', '0.2px')
                rx -= fragW + 5 + 19
                ctx.save()
                ctx.translate(rx, y + 0.5)
                ctx.scale(0.84, 0.84)
                drawCanvasFragility(ctx, fragRaw, 0, 0, C.fragColor)
                ctx.restore()
              }
              ctx.restore()
            }
            y += 15
          }

          if (useSettledAi && rc) {
            text(tr(lang, 'reconcile'), CX, y, T4, C.dim)
            y += 14 + 10

            // 1. 覆写文本反馈
            const rcText = rc.summary || [rc.prediction, rc.structure].filter(Boolean).join('\n')
            if (rcText) para(rcText, T3, C.ink, 23, CW, CX, 0, '0.25px')

            // 2. 单色动态沙漏 + 储蓄罐消耗行
            const sp = calcCompactSpend(bill, lang)
            y += 10
            if (drawing) {
              const drawHourglass = (gx, gy, ratio) => {
                const r = Math.max(0, Math.min(1, Number(ratio) || 0))
                ctx.save()
                ctx.translate(gx, gy)
                ctx.scale(14 / 16, 14 / 16)
                ctx.fillStyle = C.ink
                ctx.strokeStyle = C.ink
                ctx.lineWidth = 1.25
                ctx.lineCap = 'round'
                ctx.lineJoin = 'round'
                const topH = (1 - r) * 4.6
                if (topH > 0.2) {
                  ctx.save()
                  ctx.beginPath(); ctx.moveTo(4.2, 2.5); ctx.lineTo(11.8, 2.5); ctx.lineTo(8.6, 7.4); ctx.lineTo(7.4, 7.4); ctx.closePath(); ctx.clip()
                  ctx.globalAlpha = 0.4; ctx.fillRect(3, 7.4 - topH, 10, topH + 0.3)
                  ctx.restore()
                }
                const botH = r * 4.8
                if (botH > 0.2) {
                  ctx.save()
                  ctx.beginPath(); ctx.moveTo(7.4, 8.6); ctx.lineTo(8.6, 8.6); ctx.lineTo(11.8, 13.5); ctx.lineTo(4.2, 13.5); ctx.closePath(); ctx.clip()
                  ctx.fillRect(3, 13.5 - botH, 10, botH + 0.3)
                  ctx.restore()
                }
                ctx.beginPath()
                ctx.moveTo(3, 2); ctx.lineTo(13, 2)
                ctx.moveTo(3, 14); ctx.lineTo(13, 14)
                ctx.moveTo(4, 2); ctx.lineTo(4, 3.2); ctx.bezierCurveTo(4, 5.2, 6.8, 6.8, 7.5, 8); ctx.bezierCurveTo(6.8, 9.2, 4, 10.8, 4, 12.8); ctx.lineTo(4, 14)
                ctx.moveTo(12, 2); ctx.lineTo(12, 3.2); ctx.bezierCurveTo(12, 5.2, 9.2, 6.8, 8.5, 8); ctx.bezierCurveTo(9.2, 9.2, 12, 10.8, 12, 12.8); ctx.lineTo(12, 14)
                ctx.stroke()
                ctx.restore()
              }
              const drawPiggy = (gx, gy, ratio) => {
                const r = Math.max(0, Number(ratio) || 0)
                const full = r > 1
                const bodyPath = () => {
                  ctx.beginPath()
                  ctx.moveTo(14.5, 7.2)
                  ctx.bezierCurveTo(14.5, 4.8, 12.2, 3.2, 9.1, 3.2)
                  ctx.bezierCurveTo(6, 3.2, 3.7, 4.8, 3.7, 7.2)
                  ctx.bezierCurveTo(3.7, 8.4, 4.2, 9.5, 5, 10.3)
                  ctx.lineTo(5, 12.5); ctx.lineTo(6.8, 12.5); ctx.lineTo(6.8, 11.3)
                  ctx.bezierCurveTo(7.5, 11.5, 8.3, 11.6, 9.1, 11.6)
                  ctx.bezierCurveTo(9.9, 11.6, 10.7, 11.5, 11.4, 11.3)
                  ctx.lineTo(11.4, 12.5); ctx.lineTo(13.2, 12.5); ctx.lineTo(13.2, 10.3)
                  ctx.bezierCurveTo(14, 9.5, 14.5, 8.4, 14.5, 7.2)
                  ctx.closePath()
                }
                ctx.save()
                ctx.translate(gx, gy)
                ctx.scale(15 / 18, 14 / 16)
                ctx.fillStyle = C.ink
                ctx.strokeStyle = C.ink
                ctx.lineWidth = 1.15
                ctx.lineCap = 'round'
                ctx.lineJoin = 'round'
                if (full) {
                  bodyPath(); ctx.save(); ctx.globalAlpha = 0.88; ctx.fill(); ctx.restore(); ctx.stroke()
                } else {
                  if (r > 0) {
                    const waveY = 12.4 - Math.min(1, r) * 8.4
                    ctx.save()
                    bodyPath(); ctx.clip()
                    ctx.globalAlpha = 0.72
                    ctx.beginPath()
                    ctx.moveTo(2, waveY)
                    ctx.quadraticCurveTo(5.5, waveY - 1.3, 9, waveY)
                    ctx.quadraticCurveTo(12.5, waveY + 1.3, 16, waveY)
                    ctx.lineTo(16, 14); ctx.lineTo(2, 14); ctx.closePath(); ctx.fill()
                    ctx.restore()
                  }
                  bodyPath(); ctx.stroke()
                }
                ctx.beginPath()
                ctx.moveTo(14.5, 6.8); ctx.lineTo(16.2, 6.8); ctx.lineTo(16.2, 8.8); ctx.lineTo(14.5, 8.8)
                ctx.moveTo(11.6, 3.4); ctx.lineTo(12.6, 1.8); ctx.lineTo(13.5, 3.8)
                ctx.stroke()
                ctx.beginPath()
                ctx.strokeStyle = full ? C.stub : C.ink
                ctx.lineWidth = full ? 1.3 : 1.1
                ctx.moveTo(7.4, 5.2); ctx.lineTo(10.4, 5.2)
                ctx.stroke()
                ctx.restore()
              }
              let sx = CX
              drawHourglass(sx, y, sp.timeRatio)
              sx += 19
              text(sp.timeLabel, sx, y + 1, T4B, C.ink, 'left', '0.1px')
              ctx.font = T4B
              sx += ctx.measureText(sp.timeLabel).width + 12
              ctx.fillStyle = C.lineStub
              ctx.fillRect(sx, y + 2, 1, 10)
              sx += 13
              drawPiggy(sx, y, sp.moneyRatio)
              sx += 20
              text(sp.moneyLabel, sx, y + 1, T4B, C.ink, 'left', '0.1px')
            }
            y += 16

            // 3. 调试期小注
            y += 7
            para(tr(lang, 'aiDebugNote'), T4, C.dim, 16, CW, CX, 0, '0.1px')

            // 4. 复盘/继承巨人经验标识
            const rcCoord = typeof rc.inputControllable === 'boolean'
              ? { inputControllable: rc.inputControllable, resultPredictable: rc.resultPredictable === true }
              : (ev && ev.evalStatus === 'valid' ? ev : null)
            const rcModels = Array.isArray(rc.models) && rc.models.length > 0
              ? rc.models
              : (ev && Array.isArray(ev.models) ? ev.models : null)
            drawCanvasBadgeRow(rcCoord, rcModels, false)
          } else if (useSettledAi && hasAuditChecks) {
            text(tr(lang, 'auditLbl'), CX, y, T4, C.dim)
            y += 14 + S_TIGHT
            bill.audit.checks.forEach(c => {
              const mark = c.hit === 'hit' ? '✓ ' : c.hit === 'miss' ? '✗ ' : '? '
              para(`${c.point}：${mark}${c.found || ''}`, T4, c.hit === 'miss' ? C.amber : C.mid, 18)
            })
          } else {
            text(tr(lang, 'aiEval'), CX, y, T4, C.dim)
            y += 14 + 10
            if (ev) {
              if (ev.advice) para(ev.advice, T3, C.ink, 23, CW, CX, 0, '0.25px')
              if (ev.domainReason) { y += 10; para(ev.domainReason, T3, C.mid, 23, CW, CX, 0, '0.25px') }
              y += 7
              para(tr(lang, 'aiDebugNote'), T4, C.dim, 16, CW, CX, 0, '0.1px')
              drawCanvasBadgeRow(ev, ev.models, true)
            } else if (legacy) {
              if (legacy.quote) para('「' + legacy.quote + '」', T3B, C.ink, 23, CW, CX, 0, '0.25px')
              if (legacy.why) { y += 8; para(legacy.why, T3, C.mid, 23, CW, CX, 0, '0.25px') }
              y += 7
              para(tr(lang, 'aiDebugNote'), T4, C.dim, 16, CW, CX, 0, '0.1px')
              y += 10
              text(fragText, CX, y, T4B, C.fragColor)
              y += 14
            } else {
              text(tr(lang, 'noEval'), CX, y, T4, C.mid)
              y += 14
            }
          }
        } else {
          stubStartY = 0
        }

        // 卡片内部底栏（左起止时间，右编号；隐藏 AI 时自然收在白纸底边）
        const todayDue = bill.status === 'open' && isDueToday(bill.dueAt)
        const dueStr = !bill.dueAt
          ? (en ? `${tr(lang, 'due')} ${tr(lang, 'unlocked')}` : `${tr(lang, 'unlocked')}${tr(lang, 'due')}`)
          : todayDue
            ? tr(lang, 'dueToday')
            : (en ? `${tr(lang, 'due')} ${mmdd(bill.dueAt)}` : `${mmdd(bill.dueAt)} ${tr(lang, 'due')}`)
        const dueClr = (!bill.dueAt || todayDue) ? C.amber : C.mid
        if (showAi || bill.settle) {
          y += 18
          ruleLine(showAi ? C.lineStub : C.line, 13)
        } else {
          ruleLine(C.line, 13)
        }
        text(dueStr, CX, y, T4M, dueClr, 'left', '0px')
        text(`#BG-${codeOf(bill)}`, CR, y, T4M, C.mid, 'right', '0px')
        y += 14 + 18
        cardEndY = y

        if (drawing) {
          ctx.restore()
          ctx.strokeStyle = C.cardBorder
          ctx.lineWidth = 1
          roundRect(ctx, CARD_X + 0.5, OUTER_TOP + 0.5, CARD_W - 1, cardEndY - OUTER_TOP - 1, CARD_R - 0.5)
          ctx.stroke()
        }

        // 卡片外底栏（可由设置页控制隐藏；支持追加用户署名；光学内收 6pt 贴合 16pt 圆角重心）
        if (showFooter) {
          y += S_MID + 2
          const qrSize = 46
          const optInset = 6
          const author = String(exportOpts.author || '').trim().slice(0, 12)
          const brandLine = author ? `${tr(lang, 'app')} · ${author}` : tr(lang, 'app')
          text(brandLine, CARD_X + optInset, y + 8, F(12, 500), C.footMuted)
          text('xusulabs.com/cognitive-bill', CARD_X + optInset, y + 26, MO(10, 400), C.footSub, 'left', '0px')
          if (drawing) drawCanvasQr(ctx, CARD_X + CARD_W - qrSize - optInset, y, qrSize, C.footMuted)
          y += qrSize + OUTER_BOT
        } else {
          y += OUTER_BOT
        }
      }

      layout()
      const H = Math.ceil(y)
      canvas.width = W * SCALE
      canvas.height = H * SCALE
      ctx.scale(SCALE, SCALE)
      ctx.fillStyle = C.outer
      ctx.fillRect(0, 0, W, H)
      drawing = true
      layout()

      return canvas.toDataURL('image/png')
    }

    const pngFileName = (bill, lang = 'zh') =>
      `${lang === 'en' ? 'CognitiveBill' : '认知账单'}_${codeOf(bill)}.png`

    /* =========================================================================
       7. 视图一：开一张（580px 单栏居中 + 丝滑滑块 + 投入设定）
       ========================================================================= */
    function StepInput({ value, min, max, onChange }) {
      const [txt, setTxt] = useState(String(value))
      useEffect(() => { setTxt(String(value)) }, [value])
      const clamp = v => Math.max(min, Math.min(max, Math.round(Number(v) || min)))
      const commit = () => {
        const next = clamp(txt)
        setTxt(String(next))
        onChange(next)
      }
      return h('div', { className: 'cb-stepper' },
        h('input', {
          className: 'cb-mono', type: 'text', inputMode: 'numeric', value: txt,
          onChange: e => {
            const raw = e.target.value.replace(/[^\d]/g, '')
            setTxt(raw)
            if (raw !== '') {
              const n = Number(raw)
              if (n >= min && n <= max) onChange(n)
            }
          },
          onBlur: commit,
          onKeyDown: e => { if (e.key === 'Enter') commit() },
        }))
    }

    function NewBill({ initial, lang = 'zh', aiEnabled = true, onCancel, onCreate }) {
      const d0 = initial || {}
      const s0 = d0.stake || {}
      const [claim, setClaim] = useState(d0.claim || '')
      const [moneyMode, setMoneyMode] = useState(s0.moneyMode || 'uncertain')
      const [cashPct, setCashPct] = useState(s0.cashPct != null && s0.cashPct > 0 ? s0.cashPct : 5)
      const [cashAmount, setCashAmount] = useState(s0.cashAmount || '')
      const [timeMode, setTimeMode] = useState(s0.timeMode || 'uncertain')
      const [days, setDays] = useState(s0.days != null && s0.days > 0 ? s0.days : 7)
      const [otherMode, setOtherMode] = useState(s0.otherMode || 'uncertain')
      const [other, setOther] = useState(s0.other || '')

      const stake = {
        moneyMode, timeMode, otherMode,
        cashPct: moneyMode === 'locked' ? cashPct : 0,
        cashAmount: moneyMode === 'locked' ? String(cashAmount || '').trim() : '',
        days: timeMode === 'locked' ? days : 0,
        other: otherMode === 'locked' ? String(other || '').trim() : '',
      }
      const judge = stakesJudge(stake, lang)
      const previewDueAt = timeMode === 'locked' ? endOfDayAfter(Date.now(), days) : null
      const mt = moneyTier(cashPct, lang)
      const tt = timeTier(days, lang)
      const claimLen = claim.length
      const otherMissing = otherMode === 'locked' && !String(other || '').trim()
      const canSubmit = claim.trim().length > 0 && claimLen <= MAX_CLAIM && !otherMissing
      const countCls = claimLen >= MAX_CLAIM ? 'cb-count-max' : claimLen >= 420 ? 'cb-count-warn' : ''

      const seg = (val, setter, opts) => h('div', { className: 'cb-seg' },
        opts.map(o => h('button', {
          key: o.v, type: 'button', className: val === o.v ? 'on' : '', onClick: () => setter(o.v),
        }, o.label)))

      const submit = () => {
        if (!canSubmit) return
        onCreate({ claim: claim.trim().slice(0, MAX_CLAIM), stake })
      }

      return h('div', null,
        h('div', { className: 'cb-subbar' },
          h('button', { type: 'button', className: 'cb-back', onClick: onCancel }, tr(lang, 'backBills'))),
        h('div', { className: 'cb-card' },
          h('div', { className: 'cb-step-head' },
            h('span', { className: 'cb-stepno cb-mono' }, '1'),
            h('span', { className: 'cb-steptitle' }, tr(lang, 'pred')),
            h('span', { className: 'cb-hint cb-mono ' + countCls }, `${claimLen} / ${MAX_CLAIM}`)),
          h('textarea', {
            className: 'cb-ta', rows: 4, value: claim, maxLength: MAX_CLAIM,
            placeholder: tr(lang, 'claimPh'),
            onChange: e => setClaim(e.target.value.slice(0, MAX_CLAIM)),
          }),

          h('hr', { className: 'cb-hr' }),

          h('div', { className: 'cb-step-head' },
            h('span', { className: 'cb-stepno cb-mono' }, '2'),
            h('span', { className: 'cb-steptitle' }, tr(lang, 'stake'))),

          // 金钱
          h('div', { className: 'cb-fieldrow' },
            h('span', { className: 'name' }, tr(lang, 'money')),
            seg(moneyMode, setMoneyMode, [
              { v: 'uncertain', label: tr(lang, 'uncertain') },
              { v: 'none', label: tr(lang, 'noCash') },
              { v: 'locked', label: tr(lang, 'lockCap') },
            ])),
          moneyMode === 'locked' ? h('div', { className: 'cb-panel' },
            h('div', { className: 'cb-slider-top' },
              h('span', { className: 'cb-tier ' + mt.cls }, mt.label),
              h('div', { style: { display: 'flex', alignItems: 'center' } },
                h(StepInput, { value: cashPct, min: 1, max: 100, onChange: setCashPct }),
                h('span', { className: 'cb-unit cb-mono' }, '%'))),
            h('div', { className: 'cb-silky-wrap' },
              h('div', { className: 'cb-silky-track' },
                h('div', { className: 'cb-silky-fill', style: { width: (((cashPct - 1) / 99) * 100) + '%' } })),
              h('input', { className: 'cb-silky-in', type: 'range', min: 1, max: 100, value: cashPct, onChange: e => setCashPct(Number(e.target.value)) })),
            h('div', { className: 'cb-qpills' },
              [1, 5, 10, 20, 35, 50].map(v => h('button', {
                key: v, type: 'button', className: 'cb-qpill cb-mono' + (cashPct === v ? ' on' : ''), onClick: () => setCashPct(v),
              }, v + '%'))),
            h('div', { className: 'cb-pfoot' },
              h('span', null, tr(lang, 'equivAmt')),
              h('div', { style: { display: 'flex', alignItems: 'center', gap: '6px' } },
                h('input', {
                  className: 'cb-in sm cb-mono', value: cashAmount, placeholder: tr(lang, 'amtPh'),
                  maxLength: MAX_AMOUNT_LEN,
                  onChange: e => {
                    const cleaned = e.target.value.replace(/[^\d.]/g, '')
                    const firstDot = cleaned.indexOf('.')
                    const normalized = firstDot === -1 ? cleaned : cleaned.slice(0, firstDot + 1) + cleaned.slice(firstDot + 1).replace(/\./g, '')
                    setCashAmount(normalized.slice(0, MAX_AMOUNT_LEN))
                  },
                }),
                tr(lang, 'amtUnit') ? h('span', null, tr(lang, 'amtUnit')) : null))) : null,

          // 时间
          h('div', { className: 'cb-fieldrow' },
            h('span', { className: 'name' }, tr(lang, 'time')),
            seg(timeMode, setTimeMode, [
              { v: 'uncertain', label: tr(lang, 'uncertain') },
              { v: 'locked', label: tr(lang, 'estTerm') },
            ])),
          // 时间没估也必须有封账日：3 天兜底，当场告知
          timeMode !== 'locked' ? h('div', { className: 'cb-fallback-hint' },
            String(tr(lang, 'timeFallbackHint')).replace('{d}', mmdd(endOfDayAfter(Date.now(), FALLBACK_DAYS)))) : null,
          timeMode === 'locked' ? h('div', { className: 'cb-panel' },
            h('div', { className: 'cb-slider-top' },
              h('span', { className: 'cb-tier ' + tt.cls }, tt.label),
              h('div', { style: { display: 'flex', alignItems: 'center' } },
                h(StepInput, { value: days, min: 1, max: 90, onChange: setDays }),
                h('span', { className: 'cb-unit' }, tr(lang, 'dayUnit')))),
            h('div', { className: 'cb-silky-wrap' },
              h('div', { className: 'cb-silky-track' },
                h('div', { className: 'cb-silky-fill', style: { width: (((days - 1) / 89) * 100) + '%' } })),
              h('input', { className: 'cb-silky-in', type: 'range', min: 1, max: 90, value: days, onChange: e => setDays(Number(e.target.value)) })),
            h('div', { className: 'cb-qpills' },
              [1, 3, 7, 14, 30, 60].map(v => h('button', {
                key: v, type: 'button', className: 'cb-qpill cb-mono' + (days === v ? ' on' : ''), onClick: () => setDays(v),
              }, lang === 'en' ? (v + 'd') : (v + ' 天')))),
            h('div', { className: 'cb-pfoot' },
              h('span', null, tr(lang, 'estDue')),
              h('span', { className: 'cb-mono', style: { color: 'var(--ink)', fontWeight: 600 } }, mmdd(previewDueAt) + ' 23:59'))) : null,

          // 其他投入资源
          h('div', { className: 'cb-fieldrow' },
            h('span', { className: 'name' }, tr(lang, 'otherRes')),
            seg(otherMode, setOtherMode, [
              { v: 'uncertain', label: tr(lang, 'uncertain') },
              { v: 'none', label: tr(lang, 'noHidden') },
              { v: 'locked', label: tr(lang, 'writeStake') },
            ])),
          otherMode === 'locked' ? h('div', { className: 'cb-other-direct' },
            h('input', {
              className: 'cb-in', value: other, maxLength: MAX_OTHER,
              placeholder: tr(lang, 'otherPh'),
              onChange: e => setOther(e.target.value.slice(0, MAX_OTHER)),
            }),
            other.length >= 45 ? h('div', {
              className: 'cb-mono ' + (other.length >= MAX_OTHER ? 'cb-count-max' : 'cb-count-warn'),
              style: { fontSize: '11px', textAlign: 'right', marginTop: '4px' },
            }, `${other.length} / ${MAX_OTHER}`) : null) : null,

          h('div', { className: 'cb-status ' + (judge.ok ? 'ok' : 'warn') },
            h('span', { className: 'd' }),
            h('span', null, judge.reason)),

          h('button', {
            type: 'button', className: 'cb-btn cb-btn-main cb-btn-block', disabled: !canSubmit, onClick: submit,
          }, aiEnabled ? tr(lang, 'submitEval') : tr(lang, 'submitDirect'))))
    }

    /* =========================================================================
       8. 门禁结论并入挂账单详情页：提交后先成「账单草稿」并立即落盘，
          识别结论写在同这张票的下半存根区。
       ========================================================================= */

    /* =========================================================================
       9. 视图三：挂账单 / 结账单详情页（440px 居中舞台 + 顶部返回与删单确认）
       ========================================================================= */
    function BillScreen({ bill, theme = 'dark', lang = 'zh', aiEnabled = true, exportOpts, backLabel, onBack, onOpenSettle, onDelete, onRetry, onReInsight, onOpenModel, onEditDraft }) {
      const [zoomSrc, setZoomSrc] = useState(null)
      const [confirmDel, setConfirmDel] = useState(false)
      const [confirmRe, setConfirmRe] = useState(false)
      const [pngPreview, setPngPreview] = useState(null)
      const [exporting, setExporting] = useState(false)

      const isSettled = bill.status === 'settled' && Boolean(bill.settle)
      const isDraft = bill.status === 'draft'
      const evOf = (bill.evaluation && bill.evaluation.evalStatus) ? bill.evaluation : null
      const hasExistingAi = isSettled
        ? Boolean(bill.reconcile)
        : Boolean((bill.evaluation && bill.evaluation.evalStatus === 'valid') || bill.anchor)
      const aiRunning = Boolean(bill.anchorPending || bill.auditPending)

      // 账单草稿：底部只放「让它变成正式账单 / 放弃它」的动作，不出结账与导出
      // 账单草稿只有两种：识别没跑完（失败可重试）、没过门禁（返回修改 / 放弃）
      const draftActions = (() => {
        if (!isDraft || bill.anchorPending) return null
        if (bill.anchorFailed) {
          return [
            h('button', { key: 'retry', type: 'button', className: 'cb-btn cb-btn-main', onClick: () => onRetry && onRetry('anchor') }, tr(lang, 'retry')),
            h('button', { key: 'edit', type: 'button', className: 'cb-btn', onClick: onEditDraft }, tr(lang, 'editBack')),
          ]
        }
        return [
          h('button', { key: 'edit', type: 'button', className: 'cb-btn cb-btn-blue', onClick: onEditDraft }, tr(lang, 'editBack')),
          h('button', { key: 'drop', type: 'button', className: 'cb-btn cb-btn-danger', onClick: () => setConfirmDel(true) }, tr(lang, 'discard')),
        ]
      })()

      const openReModal = () => {
        setConfirmRe(true)
      }

      const doExport = async () => {
        if (exporting) return
        setExporting(true)
        try {
          const dataUrl = await exportPng(bill, theme, lang, exportOpts)
          if (dataUrl) {
            const mode = await savePngOutput(dataUrl, pngFileName(bill, lang))
            if (mode === 'preview') setPngPreview(dataUrl)
          }
        } catch {}
        setExporting(false)
      }

      return h('div', { className: 'cb-stage' },
        h('div', { className: 'cb-subbar' },
          h('button', { type: 'button', className: 'cb-back', onClick: onBack }, backLabel || tr(lang, 'backBills')),
          h('div', { className: 'cb-subbar-r' },
            h('span', { className: 'cb-mono', style: { fontSize: '11.5px', color: 'var(--dim)' } }, '#BG-' + codeOf(bill)),
            (aiEnabled && onReInsight && !isDraft) ? h('button', {
              type: 'button', className: 'cb-act-link', disabled: aiRunning, onClick: openReModal,
            }, aiRunning ? tr(lang, 'reInsightRunning') : tr(lang, hasExistingAi ? 'reInsight' : 'addInsight')) : null,
            onDelete ? h('button', {
              type: 'button', className: 'cb-del-link', onClick: () => setConfirmDel(true),
            }, tr(lang, 'delBtn')) : null)),
        h(Paper, { bill, lang, onRetry, onZoomImg: setZoomSrc, onOpenModel }),
        (() => {
          const row = (isDraft ? (draftActions || []) : [
            bill.status === 'open'
              ? h('button', { key: 'settle', type: 'button', className: 'cb-btn cb-btn-main', onClick: onOpenSettle }, tr(lang, 'toSettle'))
              : null,
            h('button', { key: 'save', type: 'button', className: 'cb-btn', disabled: exporting, onClick: doExport }, exporting ? tr(lang, 'savingImg') : tr(lang, 'saveImg')),
          ]).filter(Boolean)
          return row.length ? h('div', { className: 'cb-exp' }, row) : null
        })(),
        zoomSrc ? h('div', { className: 'cb-lightbox', onClick: () => setZoomSrc(null) },
          h('img', { src: zoomSrc, alt: tr(lang, 'evidenceAlt') })) : null,
        pngPreview ? h('div', { className: 'cb-png-overlay' },
          h('div', { className: 'cb-png-hint' }, tr(lang, 'iosSaveHint')),
          h('img', { src: pngPreview, alt: tr(lang, 'saveImg') }),
          h('button', { type: 'button', className: 'cb-png-close', onClick: () => setPngPreview(null) }, tr(lang, 'close'))) : null,
        confirmRe ? h('div', { className: 'cb-modal-mask', onClick: () => setConfirmRe(false) },
          h('div', { className: 'cb-modal', onClick: e => e.stopPropagation() },
            h('div', { className: 'cb-modal-t' }, `${tr(lang, hasExistingAi ? 'reInsightTitle' : 'addInsightTitle')} · #BG-${codeOf(bill)}`),
            h('div', { className: 'cb-modal-d' }, tr(lang, hasExistingAi ? 'reInsightDesc' : 'addInsightDesc')),
            h('div', { className: 'cb-modal-act' },
              h('button', { type: 'button', className: 'cb-btn', onClick: () => setConfirmRe(false) }, tr(lang, 'cancel')),
              h('button', {
                type: 'button', className: 'cb-btn cb-btn-main',
                onClick: () => {
                  setConfirmRe(false)
                  onReInsight(isSettled ? { anchor: false, audit: true } : { anchor: true, audit: false })
                },
              }, tr(lang, 'confirmReInsight'))))) : null,
        confirmDel ? h('div', { className: 'cb-modal-mask', onClick: () => setConfirmDel(false) },
          h('div', { className: 'cb-modal', onClick: e => e.stopPropagation() },
            h('div', { className: 'cb-modal-t' }, `${tr(lang, isDraft ? 'discardTitle' : 'delTitle')} · #BG-${codeOf(bill)}`),
            h('div', { className: 'cb-modal-d' }, tr(lang, isDraft ? 'discardDesc' : 'delDesc')),
            (isDraft && bill.expireAt) ? h('div', { className: 'cb-modal-d', style: { marginTop: '6px' } }, h(AutoDelText, { expireAt: bill.expireAt, lang })) : null,
            h('div', { className: 'cb-modal-act' },
              h('button', { type: 'button', className: 'cb-btn', onClick: () => setConfirmDel(false) }, tr(lang, 'cancel')),
              h('button', {
                type: 'button', className: 'cb-btn cb-btn-danger',
                onClick: () => { setConfirmDel(false); onDelete(bill.id) },
              }, tr(lang, isDraft ? 'discard' : 'confirmDel'))))) : null)
    }

    /* =========================================================================
       10. 视图四：独立结账页（常驻文件选择器选图 / 拖拽上传，支持多图与缩略图放大）
       ========================================================================= */
    function SettleScreen({ bill, lang = 'zh', onPickFiles, onBack, onDone }) {
      const [text, setText] = useState('')
      const [link, setLink] = useState('')
      const [files, setFiles] = useState([])
      const [verdict, setVerdict] = useState(null) // 默认未选，防误触
      const [drag, setDrag] = useState(false)
      const [uploading, setUploading] = useState(false)
      const [uploadErr, setUploadErr] = useState('')
      const [zoomSrc, setZoomSrc] = useState(null)

      const uploadFiles = async fileList => {
        const list = Array.from(fileList || []).filter(Boolean)
        if (!list.length) return
        setUploadErr('')
        const remain = Math.max(0, MAX_FILES - files.length)
        if (remain <= 0) {
          setUploadErr(tr(lang, 'errImgMax'))
          return
        }
        const batch = list.slice(0, remain)
        let lastErr = list.length > remain ? tr(lang, 'errImgMax') : ''
        setUploading(true)
        for (const raw of batch) {
          if (!looksLikeImage(raw)) {
            lastErr = tr(lang, 'errImgOnly')
            continue
          }
          let file = raw
          try {
            file = await prepareImageFile(raw)
          } catch {
            lastErr = tr(lang, 'errImgType')
            continue
          }
          if (file.size > 8 * 1024 * 1024) {
            lastErr = tr(lang, 'errImgSize')
            continue
          }
          try {
            const dataUrl = await new Promise((resolve, reject) => {
              const fr = new FileReader()
              fr.onload = () => resolve(String(fr.result || ''))
              fr.onerror = reject
              fr.readAsDataURL(file)
            })
            const r = await api('/cognitive-bill-api/upload', { billId: bill.id, dataUrl })
            if (r && r.ok && r.file) {
              setFiles(cur => cur.concat([r.file]))
            } else if (r && r.error === 'bad-size') {
              lastErr = tr(lang, 'errImgSize')
            } else if (r && r.error === 'bad-type') {
              lastErr = tr(lang, 'errImgType')
            } else {
              lastErr = tr(lang, 'errUpload')
            }
          } catch {
            lastErr = tr(lang, 'errUpload')
          }
        }
        if (lastErr) setUploadErr(lastErr)
        setUploading(false)
      }

      const handleDrop = e => {
        e.preventDefault()
        setDrag(false)
        if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) {
          uploadFiles(e.dataTransfer.files)
        }
      }

      const canSubmit = text.trim().length > 0 && text.length <= MAX_ACTUAL && verdict !== null && !uploading
      const actualCountCls = text.length >= MAX_ACTUAL ? 'cb-count-max' : text.length >= 420 ? 'cb-count-warn' : ''
      const s = bill.stake || {}
      const dom = bill.evaluation && bill.evaluation.domain

      const submit = () => {
        if (!canSubmit) return
        onDone({
          text: text.trim().slice(0, MAX_ACTUAL),
          links: link.split(/[\s,，]+/).map(x => x.trim()).filter(Boolean).slice(0, MAX_LINKS),
          files: files.slice(0, MAX_FILES),
          verdict,
          at: Date.now(),
        })
      }

      return h('div', null,
        h('div', { className: 'cb-subbar' },
          h('button', { type: 'button', className: 'cb-back', onClick: onBack }, tr(lang, 'backBill')),
          h('span', { className: 'cb-mono', style: { fontSize: '12px', color: 'var(--mid)' } }, `${tr(lang, 'settleTitle')} · #BG-${codeOf(bill)}`)),

        // 原账单速览
        h('div', { className: 'cb-orig' },
          h('div', { className: 'cb-orig-top' },
            h('span', { className: 'cb-r-sec', style: { margin: 0 } }, tr(lang, 'origBill')),
            dom ? h('span', { className: 'cb-pill domain' }, domainLabel(lang, dom)) : null),
          h('div', { className: 'cb-r-sm' }, bill.claim || ''),
          h('div', { className: 'cb-orig-stakes cb-mono' },
            h('span', null, `${tr(lang, 'money')} ${moneyText(s, lang)}`),
            h('span', null, `${tr(lang, 'time')} ${timeText(s, lang)}`),
            h('span', null, `${tr(lang, 'otherTag')} ${otherText(s, lang)}`))),

        // 3 块极简输入
        h('div', { className: 'cb-card' },
          h('div', { className: 'cb-field' },
            h('div', { className: 'cb-lbl' },
              h('span', { className: 'lbl', style: { marginBottom: 0 } }, tr(lang, 'actual')),
              h('span', { className: 'cb-hint cb-mono ' + actualCountCls }, `${text.length} / ${MAX_ACTUAL}`)),
            h('textarea', {
              className: 'cb-ta', rows: 4, value: text, maxLength: MAX_ACTUAL,
              placeholder: tr(lang, 'actualPh'),
              onChange: e => setText(e.target.value.slice(0, MAX_ACTUAL)),
            })),

          h('div', { className: 'cb-field' },
            h('div', { className: 'cb-lbl' },
              h('span', { className: 'lbl', style: { marginBottom: 0 } }, tr(lang, 'evidenceOpt')),
              h('span', { className: 'cb-hint cb-mono' }, `${files.length} / ${MAX_FILES}`)),
            h('input', {
              className: 'cb-in', style: { marginBottom: '10px' }, value: link,
              placeholder: tr(lang, 'linksLbl'),
              onChange: e => setLink(e.target.value),
            }),
            files.length < MAX_FILES ? h('div', {
              className: 'cb-upload' + (drag ? ' drag' : ''),
              onClick: () => onPickFiles && onPickFiles(uploadFiles),
              onDragOver: e => { e.preventDefault(); setDrag(true) },
              onDragLeave: () => setDrag(false),
              onDrop: handleDrop,
            }, uploading ? tr(lang, 'uploading') : tr(lang, 'uploadHint')) : null,
            uploadErr ? h('div', { className: 'cb-upload-err' }, uploadErr) : null,
            files.length ? h('div', { className: 'cb-evgrid' },
              files.map((f, idx) => {
                const src = fileUrl(bill.id, f)
                return h('div', { key: f + idx, className: 'cb-evthumb', onClick: () => setZoomSrc(src) },
                  h('img', { src, alt: tr(lang, 'evidenceAlt') }),
                  h('button', {
                    type: 'button', className: 'cb-evdel',
                    onClick: e => { e.stopPropagation(); setFiles(list => list.filter((_, i) => i !== idx)) },
                  }, '×'))
              })) : null),

          h('div', { className: 'cb-field', style: { marginBottom: '20px' } },
            h('div', { className: 'lbl' }, tr(lang, 'verdictLbl')),
            h('div', { className: 'cb-vgrid' },
              h('button', { type: 'button', className: 'cb-vcard' + (verdict === 'win' ? ' on-win' : ''), onClick: () => setVerdict('win') }, tr(lang, 'win')),
              h('button', { type: 'button', className: 'cb-vcard' + (verdict === 'lose' ? ' on-lose' : ''), onClick: () => setVerdict('lose') }, tr(lang, 'lose')))),

          h('button', {
            type: 'button', className: 'cb-btn cb-btn-main cb-btn-block', disabled: !canSubmit, onClick: submit,
          }, tr(lang, 'settleBtn'))),
        zoomSrc ? h('div', { className: 'cb-lightbox', onClick: () => setZoomSrc(null) },
          h('img', { src: zoomSrc, alt: tr(lang, 'evidenceAlt') })) : null)
    }

    /* =========================================================================
       11. 视图五：账单列表（方案 A+B：分组 + 排序切换）& 视图六：复盘看板
       ========================================================================= */
    const byCreatedDesc = (a, b) => (b.createdAt || 0) - (a.createdAt || 0)
    const byCreatedAsc = (a, b) => (a.createdAt || 0) - (b.createdAt || 0)
    const byDueAsc = (a, b) => {
      const da = a.dueAt || Number.MAX_SAFE_INTEGER
      const db = b.dueAt || Number.MAX_SAFE_INTEGER
      return da !== db ? da - db : byCreatedDesc(a, b)
    }
    const byDueDesc = (a, b) => {
      const da = a.dueAt || -1
      const db = b.dueAt || -1
      return da !== db ? db - da : byCreatedDesc(a, b)
    }

    /** 列表页只放确定性事实：超支比例、实证数量 */
    const listFactsOf = bill => {
      const s = bill.stake || {}
      const rm = (bill.reconcile && bill.reconcile.metrics) || {}
      const num = v => {
        const m = String(v || '').replace(/,/g, '').match(/-?\d+(?:\.\d+)?/)
        return m ? Number(m[0]) : 0
      }
      let over = 0
      const delta = String(rm.moneyDelta || '')
      if (delta) {
        const n = num(delta)
        if (n > 0) over = Math.round(n)
      } else {
        const est = num(s.cashAmount)
        const act = num(rm.moneyActual)
        if (est > 0 && act > est) over = Math.round(((act - est) / est) * 100)
      }
      const st = bill.settle || {}
      const evCnt = ((st.files || []).length) + ((st.links || []).length)
      return { over: over > 0 ? over : 0, evCnt }
    }

    function BillRow({ bill, density, lang, onOpen }) {
      const ev = bill.evaluation || {}
      const minimal = density === 'minimal'
      const facts = listFactsOf(bill)
      // 门禁未过的草稿：整行淡红底、不挂状态胶囊，右侧直接给自动删除倒计时
      const gateFailed = bill.status === 'draft' && Boolean(bill.expireAt)
      const todayDue = bill.status === 'open' && isDueToday(bill.dueAt)
      const dueStr = dueTextOf(bill, lang)

      let statusNode
      if (gateFailed) {
        statusNode = h(AutoDelText, { expireAt: bill.expireAt, lang, cls: 'cb-list-rt' })
      } else if (bill.status === 'draft') {
        // 草稿区里只剩两种：正在识别 / 通过门禁但需你确认
        statusNode = bill.anchorPending
          ? h('span', { className: 'cb-pill skip' }, tr(lang, 'draftChecking'))
          : h('span', { className: 'cb-pill draft' }, tr(lang, 'draftConfirm'))
      } else if (bill.status === 'open') {
        statusNode = h('span', { className: 'cb-pill open' }, tr(lang, 'open'))
      } else if (bill.status === 'settled') {
        statusNode = h('span', { className: 'cb-pill ' + (bill.verdict === 'win' ? 'win' : 'lose') }, tr(lang, bill.verdict === 'win' ? 'win' : 'lose'))
      } else {
        statusNode = h('span', { className: 'cb-pill skip' }, tr(lang, 'skipped'))
      }

      return h('div', { className: 'cb-item' + (minimal ? ' min' : ''), onClick: () => onOpen(bill.id) },
        h('span', { className: 'no cb-mono' }, mmdd(bill.createdAt || Date.now())),
        h('div', { className: 'main' },
          h('div', { className: 'claim' }, bill.claim || ''),
          (minimal || gateFailed) ? null : h('div', { className: 'meta' },
            h('span', { className: 'cb-mono' + (todayDue ? ' cb-due-today' : '') }, dueStr),
            facts.over ? h(React.Fragment, null,
              h('span', { className: 'cb-fact-sep' }, '·'),
              h('span', { className: 'cb-fact-tag over' },
                h('svg', { width: 10, height: 10, viewBox: '0 0 12 12', fill: 'none', 'aria-hidden': 'true' },
                  h('path', { d: 'M2.5 8.5L9.5 2.5M9.5 2.5H4.5M9.5 2.5V7.5', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round', strokeLinejoin: 'round' })),
                `${tr(lang, 'overBadge')} ${facts.over}%`)) : null,
            facts.evCnt ? h(React.Fragment, null,
              h('span', { className: 'cb-fact-sep' }, '·'),
              h('span', { className: 'cb-fact-tag proof' },
                h('svg', { width: 10, height: 10, viewBox: '0 0 12 12', fill: 'none', 'aria-hidden': 'true' },
                  h('path', { d: 'M9.5 5.6L5.3 9.8a2.2 2.2 0 01-3.1-3.1l4.4-4.4a1.4 1.4 0 012 2L4.3 8.6a.7.7 0 01-1-1l3.6-3.6', stroke: 'currentColor', strokeWidth: 1.2, strokeLinecap: 'round' })),
                `${tr(lang, 'evidenceBadge')} ${facts.evCnt}`)) : null)),
        statusNode)
    }

    function Ledger({ db, sortMode, prefs, onSortChange, onNew, onOpen }) {
      const lang = (prefs && prefs.lang) || 'zh'
      const density = (prefs && prefs.density) || 'standard'
      const openSort = (prefs && prefs.openSort) || 'due-asc'
      const closedSort = (prefs && prefs.closedSort) || 'created-desc'

      const openCmp = openSort === 'due-desc' ? byDueDesc : openSort === 'created-desc' ? byCreatedDesc : byDueAsc
      const closedCmp = closedSort === 'created-asc' ? byCreatedAsc : byCreatedDesc
      const openMetaLbl = openSort === 'due-desc' ? tr(lang, 'dueDesc') : openSort === 'created-desc' ? tr(lang, 'createdDesc') : tr(lang, 'dueAsc')
      const closedMetaLbl = closedSort === 'created-asc' ? tr(lang, 'createdAsc') : tr(lang, 'createdDesc')

      const draftList = db.bills.filter(b => b.status === 'draft').sort(byCreatedDesc)
      const active = db.bills.filter(b => b.status !== 'void' && b.status !== 'draft')
      const openList = active.filter(b => b.status === 'open').sort(openCmp)
      const doneList = active.filter(b => b.status !== 'open').sort(closedCmp)
      const timeList = [...active].sort(closedCmp)

      let listNode
      if (!active.length && !draftList.length) {
        listNode = h('div', { className: 'cb-empty' }, tr(lang, 'emptyBills'))
      } else {
        const draftGrp = draftList.length ? h(React.Fragment, null,
          h('div', { className: 'cb-grp-head' },
            h('span', { className: 'cb-grp-title' }, h('span', { className: 'cb-grp-dot draft' }), tr(lang, 'draftGrp') + ' · ' + draftList.length),
            h('span', { className: 'cb-grp-meta' }, tr(lang, 'createdDesc'))),
          h('div', { className: 'cb-draft-zone' }, draftList.map(b => h(BillRow, { key: b.id, bill: b, density, lang, onOpen })))) : null
        if (sortMode === 'time') {
          listNode = h(React.Fragment, null, draftGrp,
            h('div', { className: 'cb-list' }, timeList.map(b => h(BillRow, { key: b.id, bill: b, density, lang, onOpen }))))
        } else {
          listNode = h(React.Fragment, null, draftGrp,
            openList.length ? h(React.Fragment, null,
              h('div', { className: 'cb-grp-head' + (draftList.length ? ' second' : '') },
                h('span', { className: 'cb-grp-title' }, h('span', { className: 'cb-grp-dot' }), tr(lang, 'openGrp') + ' · ' + openList.length),
                h('span', { className: 'cb-grp-meta' }, openMetaLbl)),
              h('div', { className: 'cb-list' }, openList.map(b => h(BillRow, { key: b.id, bill: b, density, lang, onOpen })))) : null,
            doneList.length ? h(React.Fragment, null,
              h('div', { className: 'cb-grp-head' + (openList.length || draftList.length ? ' second' : '') },
                h('span', { className: 'cb-grp-title' }, h('span', { className: 'cb-grp-dot done' }), tr(lang, 'doneGrp') + ' · ' + doneList.length),
                h('span', { className: 'cb-grp-meta' }, closedMetaLbl)),
              h('div', { className: 'cb-list' }, doneList.map(b => h(BillRow, { key: b.id, bill: b, density, lang, onOpen })))) : null)
        }
      }

      return h('div', { className: 'cb-card' },
        h('div', { className: 'cb-ledger-head' },
          h('button', { type: 'button', className: 'cb-new-btn', onClick: onNew }, tr(lang, 'newBill')),
          h('div', { className: 'cb-sort-seg' },
            h('button', {
              type: 'button', className: 'cb-sort-btn' + (sortMode === 'status' ? ' on' : ''),
              onClick: () => onSortChange('status'),
            }, tr(lang, 'byStatus')),
            h('button', {
              type: 'button', className: 'cb-sort-btn' + (sortMode === 'time' ? ' on' : ''),
              onClick: () => onSortChange('time'),
            }, tr(lang, 'byTime')))),
        listNode)
    }

    /* =========================================================================
       11.5 视图七：设置页（外观/语言 + AI 模型配置 + 列表密度与排序）
       ========================================================================= */
    function SettingsScreen({ prefs, onUpdatePrefs, onBack }) {
      const lang = prefs.lang || 'zh'
      const [loading, setLoading] = useState(true)
      const [apiErr, setApiErr] = useState(false)
      const [providers, setProviders] = useState([])
      const [defaultSel, setDefaultSel] = useState(null)
      const [dataDir, setDataDir] = useState('')
      const [modelMode, setModelMode] = useState('dsh-default')
      const [provider, setProvider] = useState('')
      const [model, setModel] = useState('')
      const [customBaseUrl, setCustomBaseUrl] = useState('')
      const [customApiKey, setCustomApiKey] = useState('')
      const [customModel, setCustomModel] = useState('')
      const [hasApiKey, setHasApiKey] = useState(false)
      const [apiKeyMask, setApiKeyMask] = useState('')
      const [statusMsg, setStatusMsg] = useState(null) // { kind: 'ok'|'bad'|'info', text }
      const [testing, setTesting] = useState(false)
      const [saving, setSaving] = useState(false)
      const [visionOk, setVisionOk] = useState(false)

      useEffect(() => {
        let alive = true
        apiGet('/cognitive-bill-api/settings').then(r => {
          if (!alive) return
          setLoading(false)
          if (!r || !r.ok) { setApiErr(true); return }
          setVisionOk(Boolean(r.visionSupported))
          const s = r.settings || {}
          const ps = Array.isArray(r.providers) ? r.providers : []
          setProviders(ps)
          setDefaultSel(r.defaultSelection || null)
          setDataDir(r.dataDir || '')
          setModelMode(s.modelMode || 'dsh-default')
          const initProv = s.provider || (ps[0] && ps[0].id) || ''
          const pObj = ps.find(p => p.id === initProv) || ps[0]
          const initMod = s.model || (pObj && pObj.models && pObj.models[0] && pObj.models[0].id) || ''
          setProvider(initProv)
          setModel(initMod)
          setCustomBaseUrl(s.customBaseUrl || '')
          setCustomModel(s.customModel || '')
          setHasApiKey(Boolean(s.hasApiKey))
          setApiKeyMask(s.apiKeyMask || '')
        }).catch(() => { if (alive) { setLoading(false); setApiErr(true) } })
        return () => { alive = false }
      }, [])

      const curProviderObj = providers.find(p => p.id === provider) || null
      const curModels = (curProviderObj && curProviderObj.models) || []

      const onProviderChange = nextP => {
        setProvider(nextP)
        const obj = providers.find(p => p.id === nextP)
        const firstM = obj && obj.models && obj.models[0] ? obj.models[0].id : ''
        setModel(firstM)
        setStatusMsg(null)
      }

      const saveModelCfg = async (override = {}) => {
        setSaving(true)
        setStatusMsg(null)
        const payload = {
          modelMode: override.modelMode !== undefined ? override.modelMode : modelMode,
          provider, model, customBaseUrl, customApiKey, customModel,
          clearApiKey: override.clearApiKey === true,
        }
        const r = await api('/cognitive-bill-api/settings', payload)
        setSaving(false)
        if (r && r.ok && r.settings) {
          setHasApiKey(Boolean(r.settings.hasApiKey))
          setApiKeyMask(r.settings.apiKeyMask || '')
          setCustomApiKey('')
          setStatusMsg({ kind: 'ok', text: tr(lang, 'saved') })
        } else {
          setStatusMsg({ kind: 'bad', text: (r && r.error) || tr(lang, 'testFail') })
        }
      }

      const testModelCfg = async () => {
        setTesting(true)
        setStatusMsg(null)
        const r = await api('/cognitive-bill-api/test-model', {
          modelMode, provider, model, customBaseUrl, customApiKey, customModel,
        })
        setTesting(false)
        if (r && r.ok) {
          setStatusMsg({ kind: 'ok', text: `${tr(lang, 'testOk')} (${r.latencyMs || 0}ms)` })
        } else {
          setStatusMsg({ kind: 'bad', text: `${tr(lang, 'testFail')}: ${(r && r.error) || ''}`.slice(0, 90) })
        }
      }

      const seg = (val, onSet, opts) => h('div', { className: 'cb-seg' },
        opts.map(o => h('button', {
          key: o.v, type: 'button', className: val === o.v ? 'on' : '', onClick: () => onSet(o.v),
        }, o.label)))

      const sunIcon = h('svg', { width: 17, height: 17, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' },
        h('circle', { cx: 12, cy: 12, r: 4 }),
        h('path', { d: 'M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41' }))
      const moonIcon = h('svg', { width: 17, height: 17, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' },
        h('path', { d: 'M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z' }))
      const sysIcon = h('svg', { width: 17, height: 17, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' },
        h('rect', { x: 2, y: 3, width: 20, height: 14, rx: 2 }),
        h('path', { d: 'M8 21h8M12 17v4' }))

      return h('div', null,
        h('div', { className: 'cb-subbar' },
          h('button', { type: 'button', className: 'cb-back', onClick: onBack }, tr(lang, 'backBills')),
          h('span', { style: { fontSize: '12px', color: 'var(--mid)' } }, tr(lang, 'settings'))),
        h('div', { className: 'cb-card' },
          h('div', { className: 'cb-sec-h' }, tr(lang, 'general')),
          h('div', { className: 'cb-fieldrow', style: { marginBottom: '6px' } },
            h('span', { className: 'name' }, tr(lang, 'appearance'))),
          h('div', { className: 'cb-theme-grid' },
            [
              { v: 'light', label: tr(lang, 'light'), icon: sunIcon },
              { v: 'dark', label: tr(lang, 'dark'), icon: moonIcon },
              { v: 'system', label: tr(lang, 'system'), icon: sysIcon },
            ].map(o => h('button', {
              key: o.v, type: 'button',
              className: 'cb-tcard' + (prefs.themeMode === o.v ? ' on' : ''),
              onClick: () => onUpdatePrefs({ themeMode: o.v }),
            }, o.icon, h('span', null, o.label)))),
          h('div', { className: 'cb-fieldrow', style: { marginBottom: 0 } },
            h('span', { className: 'name' }, tr(lang, 'language')),
            seg(prefs.lang, v => onUpdatePrefs({ lang: v }), [
              { v: 'zh', label: '中文' },
              { v: 'en', label: 'English' },
            ])),

          h('hr', { className: 'cb-hr' }),

          h('div', { className: 'cb-sec-h' }, tr(lang, 'aiModel')),
          h('div', { className: 'cb-fieldrow', style: { marginBottom: prefs.aiEnabled !== false ? '12px' : '0' } },
            h('span', { className: 'name' }, tr(lang, 'aiSwitch')),
            h('button', {
              type: 'button',
              role: 'switch',
              'aria-checked': prefs.aiEnabled !== false ? 'true' : 'false',
              'aria-label': tr(lang, 'aiSwitch'),
              className: 'cb-sw' + (prefs.aiEnabled !== false ? ' on' : ''),
              onClick: () => onUpdatePrefs({ aiEnabled: prefs.aiEnabled === false }),
            }, h('span', { className: 'cb-sw-knob' }))),

          prefs.aiEnabled !== false ? h(React.Fragment, null,
          h('div', { className: 'cb-fieldrow', style: { marginBottom: visionOk ? '14px' : '2px' } },
            h('span', { className: 'name' }, tr(lang, 'evidenceLbl')),
            h('button', {
              type: 'button',
              role: 'switch',
              'aria-checked': prefs.evidenceImages === true && visionOk ? 'true' : 'false',
              'aria-label': tr(lang, 'evidenceLbl'),
              disabled: !visionOk,
              className: 'cb-sw' + (prefs.evidenceImages === true && visionOk ? ' on' : '') + (visionOk ? '' : ' off-disabled'),
              onClick: () => { if (visionOk) onUpdatePrefs({ evidenceImages: prefs.evidenceImages !== true }) },
            }, h('span', { className: 'cb-sw-knob' }))),
          h('div', { className: 'cb-field-hint' },
            visionOk ? tr(lang, 'evidenceHint') : tr(lang, 'evidenceHintNoVision')),

          h('div', { className: 'cb-fieldrow', style: { marginBottom: '8px' } },
            h('span', { className: 'name' }, tr(lang, 'modelSource')),
            seg(modelMode, v => {
              setModelMode(v)
              setStatusMsg(null)
              if (v === 'dsh-default' && !apiErr) saveModelCfg({ modelMode: 'dsh-default' })
            }, [
              { v: 'dsh-default', label: tr(lang, 'modeDefault') },
              { v: 'dsh-selected', label: tr(lang, 'modeSelected') },
              { v: 'custom', label: tr(lang, 'modeCustom') },
            ])),

          loading ? h('div', { className: 'cb-subbox' }, h('span', { className: 'cb-set-msg' }, tr(lang, 'loadingModel')))
            : apiErr ? h('div', { className: 'cb-subbox' }, h('span', { className: 'cb-set-msg bad' }, tr(lang, 'backendUnavailable')))
            : modelMode === 'dsh-default' ? h('div', { className: 'cb-subbox' },
              h('div', { className: 'cb-subfield' },
                h('label', null, tr(lang, 'currentDefault')),
                h('span', { className: 'cb-mono', style: { fontSize: '12px', color: 'var(--ink)' } },
                  defaultSel ? `${defaultSel.provider} / ${defaultSel.model}` : '—')))
            : modelMode === 'dsh-selected' ? h('div', { className: 'cb-subbox' },
              providers.length ? h(React.Fragment, null,
                h('div', { className: 'cb-subfield' },
                  h('label', null, tr(lang, 'provider')),
                  h('select', {
                    className: 'cb-subin', value: provider, onChange: e => onProviderChange(e.target.value),
                  }, providers.map(p => h('option', { key: p.id, value: p.id }, p.name || p.id)))),
                h('div', { className: 'cb-subfield' },
                  h('label', null, tr(lang, 'model')),
                  curModels.length
                    ? h('select', {
                      className: 'cb-subin cb-mono', value: model, onChange: e => { setModel(e.target.value); setStatusMsg(null) },
                    }, curModels.map(m => h('option', { key: m.id, value: m.id }, m.name || m.id)))
                    : h('input', {
                      className: 'cb-subin cb-mono', value: model, placeholder: 'model id',
                      onChange: e => { setModel(e.target.value); setStatusMsg(null) },
                    })),
                h('div', { className: 'cb-subact' },
                  statusMsg ? h('span', { className: 'cb-set-msg ' + statusMsg.kind }, h('i'), statusMsg.text) : h('span'),
                  h('div', { style: { display: 'flex', gap: '8px' } },
                    h('button', { type: 'button', className: 'cb-btn-xs', disabled: testing || !provider || !model, onClick: testModelCfg }, testing ? tr(lang, 'testing') : tr(lang, 'testConn')),
                    h('button', { type: 'button', className: 'cb-btn-xs pri', disabled: saving || !provider || !model, onClick: () => saveModelCfg() }, saving ? tr(lang, 'saving') : tr(lang, 'save')))))
              : h('span', { className: 'cb-set-msg' }, tr(lang, 'noModels')))
            : h('div', { className: 'cb-subbox' },
              h('div', { className: 'cb-subfield' },
                h('label', null, tr(lang, 'baseUrl')),
                h('input', {
                  className: 'cb-subin cb-mono', value: customBaseUrl, placeholder: 'https://api.openai.com/v1',
                  onChange: e => { setCustomBaseUrl(e.target.value); setStatusMsg(null) },
                })),
              h('div', { className: 'cb-subfield' },
                h('label', null, tr(lang, 'apiKey')),
                h('input', {
                  className: 'cb-subin cb-mono', type: 'password', value: customApiKey,
                  placeholder: hasApiKey ? `${apiKeyMask} (${tr(lang, 'apiKeyKeep')})` : tr(lang, 'apiKeyPh'),
                  onChange: e => { setCustomApiKey(e.target.value); setStatusMsg(null) },
                })),
              h('div', { className: 'cb-subfield' },
                h('label', null, tr(lang, 'modelName')),
                h('input', {
                  className: 'cb-subin cb-mono', value: customModel, placeholder: 'deepseek-chat / gpt-4o-mini',
                  onChange: e => { setCustomModel(e.target.value); setStatusMsg(null) },
                })),
              h('div', { className: 'cb-subact' },
                statusMsg ? h('span', { className: 'cb-set-msg ' + statusMsg.kind }, h('i'), statusMsg.text) : h('span'),
                h('div', { style: { display: 'flex', gap: '8px' } },
                  hasApiKey ? h('button', { type: 'button', className: 'cb-btn-xs', disabled: saving, onClick: () => saveModelCfg({ clearApiKey: true }) }, tr(lang, 'clearKey')) : null,
                  h('button', { type: 'button', className: 'cb-btn-xs', disabled: testing || !customBaseUrl.trim() || !customModel.trim(), onClick: testModelCfg }, testing ? tr(lang, 'testing') : tr(lang, 'testConn')),
                  h('button', { type: 'button', className: 'cb-btn-xs pri', disabled: saving || !customBaseUrl.trim() || !customModel.trim(), onClick: () => saveModelCfg() }, saving ? tr(lang, 'saving') : tr(lang, 'save'))))))
          : null,

          h('hr', { className: 'cb-hr' }),

          h('div', { className: 'cb-sec-h' }, tr(lang, 'listSection')),
          h('div', { className: 'cb-fieldrow' },
            h('span', { className: 'name' }, tr(lang, 'density')),
            seg(prefs.density, v => onUpdatePrefs({ density: v }), [
              { v: 'standard', label: tr(lang, 'standard') },
              { v: 'minimal', label: tr(lang, 'minimal') },
            ])),
          h('div', { className: 'cb-fieldrow' },
            h('span', { className: 'name' }, tr(lang, 'openSortLbl')),
            seg(prefs.openSort, v => onUpdatePrefs({ openSort: v }), [
              { v: 'due-asc', label: tr(lang, 'dueAsc') },
              { v: 'due-desc', label: tr(lang, 'dueDesc') },
              { v: 'created-desc', label: tr(lang, 'createdDesc') },
            ])),
          h('div', { className: 'cb-fieldrow', style: { marginBottom: 0 } },
            h('span', { className: 'name' }, tr(lang, 'closedSortLbl')),
            seg(prefs.closedSort, v => onUpdatePrefs({ closedSort: v }), [
              { v: 'created-desc', label: tr(lang, 'createdDesc') },
              { v: 'created-asc', label: tr(lang, 'createdAsc') },
            ])),

          h('hr', { className: 'cb-hr' }),

          h('div', { className: 'cb-sec-h' }, tr(lang, 'exportSection')),
          h('div', { className: 'cb-fieldrow' },
            h('span', { className: 'name' }, tr(lang, 'expEvidence')),
            seg(prefs.exportEvidence || 'thumb', v => onUpdatePrefs({ exportEvidence: v }), [
              { v: 'thumb', label: tr(lang, 'expThumb') },
              { v: 'full', label: tr(lang, 'expFull') },
            ])),
          h('div', { className: 'cb-fieldrow' },
            h('span', { className: 'name' }, tr(lang, 'expAi')),
            seg(prefs.exportAi !== false ? 'show' : 'hide', v => onUpdatePrefs({ exportAi: v === 'show' }), [
              { v: 'show', label: tr(lang, 'optShow') },
              { v: 'hide', label: tr(lang, 'optHide') },
            ])),
          h('div', { className: 'cb-fieldrow', style: { marginBottom: prefs.exportFooter !== false ? '8px' : '0' } },
            h('span', { className: 'name' }, tr(lang, 'expFooter')),
            seg(prefs.exportFooter !== false ? 'show' : 'hide', v => onUpdatePrefs({ exportFooter: v === 'show' }), [
              { v: 'show', label: tr(lang, 'optShow') },
              { v: 'hide', label: tr(lang, 'optHide') },
            ])),
          prefs.exportFooter !== false ? h('div', { className: 'cb-subbox' },
            h('div', { className: 'cb-subfield' },
              h('label', null, tr(lang, 'expAuthor')),
              h('input', {
                className: 'cb-subin', value: prefs.exportAuthor || '', maxLength: 12,
                placeholder: tr(lang, 'expAuthorPh'),
                onChange: e => onUpdatePrefs({ exportAuthor: e.target.value.slice(0, 12) }),
              })),
            h('div', { className: 'cb-subfield', style: { opacity: 0.52 } },
              h('label', null, tr(lang, 'expCustomQr')),
              h('div', { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flex: 1, minWidth: 0, cursor: 'not-allowed' } },
                h('span', { className: 'cb-mono', style: { fontSize: '11.5px', color: 'var(--mid)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, 'xusulabs.com/cognitive-bill'),
                h('span', { style: { fontSize: '10.5px', color: 'var(--dim)', background: 'var(--fill)', border: '1px solid var(--line)', borderRadius: '9999px', padding: '1px 7px', flex: 'none' } }, tr(lang, 'comingSoon'))))) : null,

          h('div', { className: 'cb-set-foot cb-mono' },
            h('span', null, dataDir ? `${tr(lang, 'dataDir')} ${dataDir}` : ''),
            h('span', null, 'v' + VERSION))))
    }

    function SmoothDrawer({ open, children }) {
      const [mounted, setMounted] = useState(open)
      const [vis, setVis] = useState(open)
      const cacheRef = useRef(children)
      if (open) cacheRef.current = children
      useEffect(() => {
        if (open) {
          setMounted(true)
          const raf = requestAnimationFrame(() => setVis(true))
          return () => cancelAnimationFrame(raf)
        }
        setVis(false)
        const t = setTimeout(() => setMounted(false), 210)
        return () => clearTimeout(t)
      }, [open])
      if (!mounted) return null
      return h('div', { className: 'cb-rv-acc' + (vis ? ' open' : '') },
        h('div', { className: 'cb-rv-acc-in' }, open ? children : cacheRef.current))
    }

    function Dashboard({ db, prefs, catalog, filterKey, onFilterChange, onOpen, onOpenModel }) {
      const lang = (prefs && prefs.lang) || 'zh'
      const en = lang === 'en'
      const [range, setRange] = useState('all')
      const [quadPage, setQuadPage] = useState(1)
      const [selModelId, setSelModelId] = useState(null)
      const [modelPage, setModelPage] = useState(1)
      const [showAllModels, setShowAllModels] = useState(false)
      const PAGE_SIZE = 5

      const now = Date.now()
      const cutoff = range === '30' ? now - 30 * 86400000 : range === '90' ? now - 90 * 86400000 : 0
      const bills = (db.bills || []).filter(b => b.status !== 'void' && b.status !== 'draft' && (!cutoff || (b.createdAt || 0) >= cutoff))
      const total = bills.length

      // 1. 纯代码计算的确定性硬事实
      const openCnt = bills.filter(b => b.status === 'open').length
      const settledBills = bills.filter(b => b.status === 'settled')
      const settledCnt = settledBills.length
      const skipCnt = bills.filter(b => b.status === 'skipped').length
      const closedCnt = settledCnt + skipCnt
      const fulfillRate = closedCnt ? Math.round((settledCnt / closedCnt) * 100) : null
      const winCnt = settledBills.filter(b => b.verdict === 'win').length
      const loseCnt = settledCnt - winCnt
      const hitRate = settledCnt ? Math.round((winCnt / settledCnt) * 100) : null
      const eviCnt = settledBills.filter(b => listFactsOf(b).evCnt > 0).length
      const eviRate = settledCnt ? Math.round((eviCnt / settledCnt) * 100) : null
      const overCnt = bills.filter(b => listFactsOf(b).over > 0).length

      const parsePosNum = v => {
        const m = String(v || '').replace(/,/g, '').match(/\d+(?:\.\d+)?/)
        return m ? Number(m[0]) : 0
      }
      const totalMoney = bills.reduce((sum, b) => {
        if (b.status === 'skipped') return sum
        const rm = (b.reconcile && b.reconcile.metrics) || {}
        const act = b.status === 'settled' ? parsePosNum(rm.moneyActual) : 0
        const est = parsePosNum(b.stake && b.stake.cashAmount)
        return sum + (act > 0 ? act : est)
      }, 0)
      const fmtShortYen = n => {
        if (!n) return '¥0'
        if (n >= 1e6) return '¥' + (n / 1e6).toFixed(1).replace(/\.0$/, '') + 'M'
        if (n >= 1e3) return '¥' + (n / 1e3).toFixed(1).replace(/\.0$/, '') + 'K'
        return '¥' + Math.round(n)
      }

      // 2. 决策四象限归组
      const groups = { cc: [], cu: [], uc: [], uu: [], none: [] }
      bills.forEach(b => {
        const hasEval = Boolean((b.evaluation && typeof b.evaluation.inputControllable === 'boolean') || b.anchor || b.quadrant)
        if (!hasEval) {
          groups.none.push(b)
          return
        }
        const e = evalOf(b)
        const k = (e.controllable ? 'c' : 'u') + (e.predictable ? 'c' : 'u')
        groups[k].push(b)
      })
      const assessedTotal = total - groups.none.length
      const pct = n => (assessedTotal ? Math.round((n / assessedTotal) * 100) : 0)

      const quadMeta = [
        { k: 'cc', name: tr(lang, 'qCcSub'), dir: [-1, -1], col: 'var(--mid)', bg: 'var(--fill)', tone: 'ink' },
        { k: 'cu', name: tr(lang, 'qCuSub'), dir: [-1, 1], col: 'var(--green)', bg: 'var(--greenBg)', tone: 'green' },
        { k: 'uc', name: tr(lang, 'qUcSub'), dir: [1, -1], col: 'var(--amberInk)', bg: 'var(--amberBg)', tone: 'amber' },
        { k: 'uu', name: tr(lang, 'qUuSub'), dir: [1, 1], col: 'var(--red)', bg: 'var(--redBg)', tone: 'red' },
      ]
      const activeQuad = filterKey && groups[filterKey] ? filterKey : null
      const quadBills = activeQuad ? [...groups[activeQuad]].sort(byCreatedDesc) : []
      const quadTotalPages = Math.max(1, Math.ceil(quadBills.length / PAGE_SIZE))
      const safeQuadPage = Math.min(quadPage, quadTotalPages)
      const quadSlice = quadBills.slice((safeQuadPage - 1) * PAGE_SIZE, safeQuadPage * PAGE_SIZE)

      const toggleQuad = k => {
        setQuadPage(1)
        onFilterChange(filterKey === k ? null : k)
      }

      // 3. 巨人经验命中频次统计
      const allModels = (catalog && Array.isArray(catalog.models) ? catalog.models : FALLBACK_MODELS.models) || []
      const modelMap = new Map(allModels.map(m => [m.id, m]))
      const hitStats = new Map()
      bills.forEach(b => {
        const rc = b.reconcile || {}
        const ev = b.evaluation || {}
        const raw = (Array.isArray(rc.models) && rc.models.length) ? rc.models
          : (Array.isArray(ev.models) && ev.models.length ? ev.models : [])
        const seen = new Set()
        raw.forEach(item => {
          if (!item || !item.id || seen.has(item.id) || !modelMap.has(item.id)) return
          seen.add(item.id)
          if (!hitStats.has(item.id)) hitStats.set(item.id, { id: item.id, bills: [], stateCounts: new Map(), tone: item.tone || 'mid' })
          const rec = hitStats.get(item.id)
          rec.bills.push(b)
          const def = modelMap.get(item.id)
          const stDef = def && Array.isArray(def.states) ? def.states.find(s => s.key === item.state) : null
          const lbl = (stDef && ((lang === 'en' ? stDef.en && stDef.en.label : stDef.zh && stDef.zh.label) || ''))
            || modelStateLabel(item, lang)
          const stTone = (stDef && stDef.tone) || item.tone || (def && def.tone)
          if (lbl) {
            const prev = rec.stateCounts.get(lbl) || { n: 0, tone: stTone || 'mid' }
            rec.stateCounts.set(lbl, { n: prev.n + 1, tone: stTone || prev.tone })
          } else if (stTone) {
            rec.tone = stTone
          }
        })
      })
      const modelRanking = [...hitStats.values()]
        .map(r => {
          const meta = modelMap.get(r.id)
          const loc = meta && (meta[lang] || meta.zh)
          let topLbl = ''
          let topN = 0
          let topTone = ''
          r.stateCounts.forEach((v, l) => { if (v.n > topN) { topN = v.n; topLbl = l; topTone = v.tone } })
          return {
            id: r.id,
            name: (loc && loc.name) || r.id,
            topLbl,
            tone: topTone || r.tone || (meta && meta.tone) || 'mid',
            bills: r.bills.sort(byCreatedDesc),
            count: r.bills.length,
          }
        })
        .sort((a, b) => b.count - a.count)
      const modelDenom = Math.max(1, assessedTotal)
      const visibleModels = showAllModels ? modelRanking : modelRanking.slice(0, 6)
      const activeModelObj = selModelId ? modelRanking.find(x => x.id === selModelId) || null : null
      const modelTotalPages = activeModelObj ? Math.max(1, Math.ceil(activeModelObj.bills.length / PAGE_SIZE)) : 1
      const safeModelPage = Math.min(modelPage, modelTotalPages)
      const modelSlice = activeModelObj ? activeModelObj.bills.slice((safeModelPage - 1) * PAGE_SIZE, safeModelPage * PAGE_SIZE) : []

      const cntTxt = n => (en ? String(n) : `${n} 笔`)
      const chevR = h('svg', { width: 12, height: 12, viewBox: '0 0 16 16', fill: 'none', style: { color: 'var(--dim)', flex: 'none' } },
        h('path', { d: 'M6 4L10 8L6 12', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round' }))
      const chevL = h('svg', { width: 12, height: 12, viewBox: '0 0 16 16', fill: 'none' },
        h('path', { d: 'M10 4L6 8L10 12', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round' }))
      const chevD = h('svg', { width: 12, height: 12, viewBox: '0 0 16 16', fill: 'none', style: { color: 'var(--ink)', flex: 'none' } },
        h('path', { d: 'M4 6L8 10L12 6', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round' }))

      const billStatusInfo = b => {
        if (b.status === 'settled') {
          return b.verdict === 'win'
            ? [en ? 'Settled · Right' : '已结清 · 对', 'var(--green)']
            : [en ? 'Settled · Wrong' : '已结清 · 错', 'var(--red)']
        }
        if (b.status === 'skipped') return [tr(lang, 'skipped'), 'var(--mid)']
        return [tr(lang, 'open'), 'var(--dim)']
      }

      const renderDrawer = (title, allList, slice, page, totalPages, onPage, onClose, extraAct, opts) => {
        const startIdx = (page - 1) * PAGE_SIZE + 1
        const endIdx = Math.min(allList.length, page * PAGE_SIZE)
        const isMid = Boolean(opts && opts.isMid)
        const hideHdr = Boolean(opts && opts.hideHdr)
        return h('div', { className: 'cb-rv-drawer' + (isMid ? ' cb-rv-drawer-mid' : '') },
          !hideHdr ? h('div', { className: 'cb-rv-dhdr' },
            h('span', null, `${title} · ${tr(lang, 'rvSortDesc')}`),
            h('span', { className: 'cb-mono' }, allList.length ? `${startIdx}–${endIdx} / ${allList.length}` : '0')) : null,
          h('div', { className: 'cb-rv-dlist' },
            slice.length ? slice.map(b => {
              const [stTxt, stCol] = billStatusInfo(b)
              return h('button', {
                key: b.id, type: 'button', className: 'cb-rv-drow',
                onClick: () => onOpen(b.id),
              },
              h('div', { className: 'cb-rv-drow-l' },
                h('span', { className: 'cb-rv-ddate cb-mono' }, mmdd(b.createdAt)),
                h('div', { className: 'cb-rv-dmain' },
                  h('div', { className: 'cb-rv-dclaim' }, b.claim),
                  h('div', { className: 'cb-rv-dmeta' },
                    h('span', { style: { color: stCol } }, stTxt)))),
              chevR)
            }) : h('div', { className: 'cb-empty', style: { padding: '16px 0' } }, tr(lang, 'rvNoBills'))),
          h('div', { className: 'cb-rv-pager-wrap' },
            h('div', { className: 'cb-rv-pager' },
              totalPages > 1
                ? h('div', { className: 'cb-rv-pgrp' },
                  totalPages > 5 ? h('button', { type: 'button', className: 'cb-rv-pbtn cb-mono', disabled: page <= 1, onClick: () => onPage(1), title: en ? 'First page' : '第一页' }, '«') : null,
                  h('button', { type: 'button', className: 'cb-rv-pbtn', disabled: page <= 1, onClick: () => onPage(page - 1) }, chevL),
                  h('span', { className: 'cb-rv-pnum cb-mono' }, `${page} / ${totalPages}`),
                  h('button', { type: 'button', className: 'cb-rv-pbtn', disabled: page >= totalPages, onClick: () => onPage(page + 1) }, chevR),
                  totalPages > 5 ? h('button', { type: 'button', className: 'cb-rv-pbtn cb-mono', disabled: page >= totalPages, onClick: () => onPage(totalPages), title: en ? 'Last page' : '末页' }, '»') : null)
                : h('span', { className: 'cb-mono', style: { fontSize: '11px', color: 'var(--dim)' } }, en ? `${allList.length} bill(s)` : `共 ${allList.length} 笔`),
              h('div', { className: 'cb-rv-pacts' },
                extraAct || null,
                h('button', { type: 'button', className: 'cb-rv-link', onClick: onClose }, tr(lang, 'collapse'))))))
      }

      // D1 SVG：中心生长面积块（原点向外按面积比例生长）
      const renderD1Chart = () => {
        const cx = 90, cy = 88, rx = 56, ry = 56, pad = 4, maxS = 48
        return h('svg', { width: '100%', viewBox: '0 0 180 176', style: { maxWidth: '184px', display: 'block' } },
          h('line', { x1: cx - rx, y1: cy, x2: cx + rx, y2: cy, stroke: 'var(--lineStrong)', strokeWidth: 1, strokeDasharray: '2.5 2.5' }),
          h('line', { x1: cx, y1: cy - ry, x2: cx, y2: cy + ry, stroke: 'var(--lineStrong)', strokeWidth: 1, strokeDasharray: '2.5 2.5' }),
          h('text', { x: cx, y: cy - ry - 7, textAnchor: 'middle', fontSize: 8.5, fill: 'var(--dim)' }, tr(lang, 'rvAxisPred')),
          h('text', { x: cx, y: cy + ry + 13, textAnchor: 'middle', fontSize: 8.5, fill: 'var(--dim)' }, tr(lang, 'rvAxisUnpred')),
          h('text', { x: cx - rx - 4, y: cy + 3, textAnchor: 'end', fontSize: 8.5, fill: 'var(--dim)' }, tr(lang, 'rvAxisCap')),
          h('text', { x: cx + rx + 4, y: cy + 3, textAnchor: 'start', fontSize: 8.5, fill: 'var(--dim)' }, tr(lang, 'rvAxisUncap')),
          quadMeta.map(q => {
            const cnt = groups[q.k].length
            const ratio = assessedTotal ? cnt / assessedTotal : 0
            const [dx, dy] = q.dir
            const isSel = activeQuad === q.k
            if (ratio <= 0) {
              const px = cx + (dx > 0 ? pad + 7 : -pad - 7)
              const py = cy + (dy > 0 ? pad + 7 : -pad - 7)
              return h('circle', { key: q.k, cx: px, cy: py, r: 2.3, fill: 'var(--card)', stroke: 'var(--lineStrong)', strokeWidth: 1 })
            }
            const side = Math.max(13, Math.min(maxS, 9 + (maxS - 9) * Math.sqrt(ratio)))
            const x0 = cx + (dx > 0 ? pad : -pad - side)
            const y0 = cy + (dy > 0 ? pad : -pad - side)
            const px = cx + (dx > 0 ? pad + 6.5 : -pad - 6.5)
            const py = cy + (dy > 0 ? pad + 6.5 : -pad - 6.5)
            return h('g', {
              key: q.k,
              style: { cursor: 'pointer', opacity: activeQuad && !isSel ? 0.38 : 1, transition: 'opacity .15s ease' },
              onClick: () => toggleQuad(q.k),
            },
            h('rect', { x: x0, y: y0, width: side, height: side, rx: 6, fill: q.bg, stroke: q.col, strokeWidth: isSel ? 2 : 1.2 }),
            h('circle', { cx: px, cy: py, r: 2.2, fill: q.col }))
          }))
      }

      const fulfillColor = fulfillRate === null ? 'var(--dim)' : 'var(--ink)'
      const hitColor = hitRate === null ? 'var(--dim)' : 'var(--ink)'
      const barPct = n => (total ? `${(n / total) * 100}%` : '0%')

      // 第 4 层：识别硬统计（按天累计的门禁结论，纯代码，不做判断）
      const gateAll = (db && db.meta && db.meta.gate) || {}
      const gateDayTs = k => {
        const s = String(k)
        return new Date(2000 + Number(s.slice(0, 2)), Number(s.slice(2, 4)) - 1, Number(s.slice(4, 6))).getTime()
      }
      const gateSum = { v: 0, i: 0, o: 0, d: 0 }
      Object.keys(gateAll).forEach(k => {
        if (cutoff && gateDayTs(k) < cutoff) return
        const g = gateAll[k] || {}
        gateSum.v += Number(g.v) || 0
        gateSum.i += Number(g.i) || 0
        gateSum.o += Number(g.o) || 0
        gateSum.d += Number(g.d) || 0
      })
      const gateChecks = gateSum.v + gateSum.i + gateSum.o
      const gatePassRate = gateChecks ? Math.round((gateSum.v / gateChecks) * 100) : null

      return h('div', { className: 'cb-rv-wrap' },
        // === 第 1 层：方案 A 横向仪表带 + 三色状态分段条 ===
        h('section', null,
          h('div', { className: 'cb-rv-sec' },
            h('span', { className: 'cb-rv-stitle' }, tr(lang, 'rvStatsSec')),
            h('div', { className: 'cb-sort-seg' },
              [['all', tr(lang, 'rvRangeAll')], ['30', tr(lang, 'rvRange30')], ['90', tr(lang, 'rvRange90')]].map(([rk, rl]) =>
                h('button', {
                  key: rk, type: 'button',
                  className: 'cb-sort-btn' + (range === rk ? ' on' : ''),
                  onClick: () => { setRange(rk); setQuadPage(1); setModelPage(1) },
                }, rl)))),
          h('div', { className: 'cb-rv-card' },
            h('div', { className: 'cb-rv-kpis' },
              h('div', { className: 'cb-rv-kpi' },
                h('div', { className: 'cb-rv-kv cb-mono', style: { color: fulfillColor } }, fulfillRate === null ? '—' : fulfillRate + '%'),
                h('div', { className: 'cb-rv-kl' }, tr(lang, 'rvFulfill'))),
              h('div', { className: 'cb-rv-kpi' },
                h('div', { className: 'cb-rv-kv cb-mono', style: { color: hitColor } }, hitRate === null ? '—' : hitRate + '%'),
                h('div', { className: 'cb-rv-kl' }, tr(lang, 'rvHit'))),
              h('div', { className: 'cb-rv-kpi' },
                h('div', { className: 'cb-rv-kv cb-mono' }, fmtShortYen(totalMoney)),
                h('div', { className: 'cb-rv-kl' }, tr(lang, 'rvSpend'))),
              h('div', { className: 'cb-rv-kpi' },
                h('div', { className: 'cb-rv-kv cb-mono', style: { color: eviRate === null ? 'var(--dim)' : 'var(--ink)' } }, eviRate === null ? '—' : eviRate + '%'),
                h('div', { className: 'cb-rv-kl' }, tr(lang, 'rvEvidence')))),
            h('div', { className: 'cb-rv-bar-wrap' },
              h('div', { className: 'cb-rv-bar' },
                winCnt ? h('div', { className: 'cb-rv-bseg', style: { width: barPct(winCnt), background: 'var(--green)' } }) : null,
                loseCnt ? h('div', { className: 'cb-rv-bseg', style: { width: barPct(loseCnt), background: 'var(--red)' } }) : null,
                openCnt ? h('div', { className: 'cb-rv-bseg', style: { width: barPct(openCnt), background: 'var(--line)' } }) : null,
                skipCnt ? h('div', { className: 'cb-rv-bseg', style: { width: barPct(skipCnt), background: 'var(--lineStrong)' } }) : null),
              h('div', { className: 'cb-rv-foot' },
                h('span', null, en
                  ? `${total} total · ${winCnt} right · ${loseCnt} wrong · ${openCnt} open · ${skipCnt} skipped`
                  : `共 ${total} 笔 · 对 ${winCnt} · 错 ${loseCnt} · 挂账 ${openCnt} · 逃单 ${skipCnt}`),
                h('span', { className: 'cb-rv-foot-r' }, overCnt
                  ? (en ? `${overCnt} over budget` : `超支 ${overCnt} 笔`)
                  : ''))))),

        // === 第 2 层：方案 D1 单一白卡（左中心生长面积块 + 右 4 行表 + 同框下延翻页） ===
        h('section', null,
          h('div', { className: 'cb-rv-sec' },
            h('span', { className: 'cb-rv-stitle' }, tr(lang, 'rvQuadSec')),
            h('span', { className: 'cb-rv-shint' }, en
              ? `${assessedTotal} assessed · ${tr(lang, 'rvQuadHint')}`
              : `已洞察 ${assessedTotal} 笔 · ${tr(lang, 'rvQuadHint')}`)),
          h('div', { className: 'cb-rv-card' },
            h('div', { className: 'cb-rv-quad-body' },
              h('div', { className: 'cb-rv-qchart' }, renderD1Chart()),
              h('div', { className: 'cb-rv-qrows' }, quadMeta.map(q => {
                const cnt = groups[q.k].length
                const isSel = activeQuad === q.k
                return h('button', {
                  key: q.k, type: 'button',
                  className: 'cb-rv-qrow' + (isSel ? ' on' : '') + (!cnt ? ' zero' : ''),
                  onClick: () => toggleQuad(q.k),
                },
                h('span', { className: 'cb-rv-qrow-l' },
                  h('span', { className: 'cb-rv-dot', style: { background: cnt ? q.col : 'var(--lineStrong)' } }),
                  h('span', { className: 'cb-rv-qname', style: isSel ? { color: q.col } : undefined }, q.name)),
                h('span', { className: 'cb-rv-qrow-r' },
                  h('span', { className: 'cb-rv-qpct cb-mono', style: isSel ? { color: q.col } : undefined }, pct(cnt) + '%'),
                  h('span', { className: 'cb-rv-qcnt cb-mono' }, cntTxt(cnt))))
              }))),
            h(SmoothDrawer, { open: Boolean(activeQuad) },
              activeQuad ? renderDrawer(
                activeQuad === 'none' ? tr(lang, 'unassessedLbl') : (quadMeta.find(x => x.k === activeQuad) || {}).name,
                quadBills, quadSlice, safeQuadPage, quadTotalPages, setQuadPage,
                () => onFilterChange(null), null) : null),
            groups.none.length && activeQuad !== 'none' ? h('div', { className: 'cb-rv-unass' },
              h('span', null, en ? `${groups.none.length} bill(s) without AI insight` : `另有 ${groups.none.length} 笔${tr(lang, 'unassessedLbl')}`),
              h('button', { type: 'button', className: 'cb-rv-link', onClick: () => toggleQuad('none') }, en ? 'View' : '查看')) : null)),

        // === 第 3 层：巨人经验命中频次榜（就地手风琴无缝存根下拉 + 极限翻页） ===
        h('section', null,
          h('div', { className: 'cb-rv-sec' },
            h('span', { className: 'cb-rv-stitle' }, tr(lang, 'rvModelSec')),
            h('span', { className: 'cb-rv-shint' }, tr(lang, 'rvModelHint'))),
          h('div', { className: 'cb-rv-card' },
            modelRanking.length
              ? h(React.Fragment, null,
                h('div', { className: 'cb-rv-mrows' }, visibleModels.map((m, idx) => {
                  const isSel = selModelId === m.id
                  const col = toneVar(m.tone)
                  const isLast = idx === visibleModels.length - 1
                  return h(React.Fragment, { key: m.id },
                    h('button', {
                      type: 'button',
                      className: 'cb-rv-mrow' + (isSel ? ' on' : ''),
                      onClick: () => { setModelPage(1); setSelModelId(isSel ? null : m.id) },
                    },
                    h('span', { className: 'cb-rv-mname' }, m.name),
                    h('span', { className: 'cb-rv-mtag', style: { color: col } }, m.topLbl),
                    h('span', { className: 'cb-rv-mtrack' },
                      h('span', { className: 'cb-rv-mfill', style: { width: Math.max(4, Math.min(100, Math.round((m.count / modelDenom) * 100))) + '%', background: col } })),
                    h('span', { className: 'cb-rv-mr cb-mono' }, m.count, isSel ? chevD : chevR)),
                    h(SmoothDrawer, { open: Boolean(isSel && activeModelObj) },
                      isSel && activeModelObj ? renderDrawer(
                        activeModelObj.name, activeModelObj.bills, modelSlice, safeModelPage, modelTotalPages, setModelPage,
                        () => setSelModelId(null),
                        onOpenModel ? h('button', { type: 'button', className: 'cb-rv-link primary', onClick: () => onOpenModel(activeModelObj.id) }, tr(lang, 'rvViewModel')) : null,
                        { isMid: !isLast, hideHdr: true }) : null))
                })),
                modelRanking.length > 6 ? h('div', { className: 'cb-rv-unass' },
                  h('span', null, en ? `${modelRanking.length} models triggered` : `共命中 ${modelRanking.length} 条巨人经验`),
                  h('button', { type: 'button', className: 'cb-rv-link', onClick: () => setShowAllModels(v => !v) },
                    showAllModels ? tr(lang, 'collapse') : `${tr(lang, 'rvShowAll')} (${modelRanking.length})`)) : null)
              : h('div', { className: 'cb-empty', style: { padding: '22px 14px' } }, tr(lang, 'rvModelEmpty')))),

        // === 第 4 层：识别硬统计（门禁结论分布，纯代码，不做判断） ===
        h('section', null,
          h('div', { className: 'cb-rv-sec' },
            h('span', { className: 'cb-rv-stitle' }, tr(lang, 'rvGateSec')),
            h('span', { className: 'cb-rv-shint' }, tr(lang, 'rvGateHint'))),
          h('div', { className: 'cb-rv-card' },
            gateChecks || gateSum.d
              ? h(React.Fragment, null,
                h('div', { className: 'cb-rv-kpis' },
                  h('div', { className: 'cb-rv-kpi' },
                    h('div', { className: 'cb-rv-kv cb-mono', style: { color: gatePassRate === null ? 'var(--dim)' : 'var(--ink)' } }, gatePassRate === null ? '—' : gatePassRate + '%'),
                    h('div', { className: 'cb-rv-kl' }, tr(lang, 'rvGatePass'))),
                  h('div', { className: 'cb-rv-kpi' },
                    h('div', { className: 'cb-rv-kv cb-mono' }, gateSum.i),
                    h('div', { className: 'cb-rv-kl' }, tr(lang, 'rvGateIncomplete'))),
                  h('div', { className: 'cb-rv-kpi' },
                    h('div', { className: 'cb-rv-kv cb-mono' }, gateSum.o),
                    h('div', { className: 'cb-rv-kl' }, tr(lang, 'rvGateOut'))),
                  h('div', { className: 'cb-rv-kpi' },
                    h('div', { className: 'cb-rv-kv cb-mono', style: { color: gateSum.d ? 'var(--red)' : 'var(--dim)' } }, gateSum.d),
                    h('div', { className: 'cb-rv-kl' }, tr(lang, 'rvGateAutoDel')))),
                h('div', { className: 'cb-rv-bar-wrap' },
                  h('div', { className: 'cb-rv-foot' },
                    h('span', null, String(tr(lang, 'rvGateTotal')).replace('{n}', String(gateChecks))),
                    h('span', { className: 'cb-rv-foot-r' }, ''))))
              : h('div', { className: 'cb-empty', style: { padding: '22px 14px' } }, tr(lang, 'rvGateEmpty')))))
    }

    /* =========================================================================
       11.5 决策模型库（单一真相优先读 /cognitive-bill-api/models，未重启时无缝兜底）
       ========================================================================= */
    const toneVar = tone => {
      if (tone === 'green') return 'var(--green)'
      if (tone === 'red') return 'var(--red)'
      if (tone === 'amber') return 'var(--amberInk)'
      if (tone === 'mid') return 'var(--mid)'
      return 'var(--ink)'
    }

    const toneBgVar = tone => {
      if (tone === 'green') return 'var(--greenBg)'
      if (tone === 'red') return 'var(--redBg)'
      if (tone === 'amber') return 'var(--amberBg)'
      return 'var(--fill)'
    }

    function ModelGlyph({ id, stateKey, tone }) {
      const color = toneVar(tone)
      if (id === 'decision-quad') {
        const hi = stateKey || 'cu'
        const cells = [['cc', 'var(--ink)'], ['cu', 'var(--green)'], ['uc', 'var(--amberInk)'], ['uu', 'var(--red)']]
        return h('span', { style: { display: 'inline-grid', gridTemplateColumns: 'repeat(2,7px)', gap: '2px' }, 'aria-hidden': 'true' },
          cells.map(([k, c]) => h('span', { key: k, style: { width: '7px', height: '7px', borderRadius: '1.5px', background: hi === k ? c : 'var(--lineStrong)' } })))
      }
      if (id === 'fragility') {
        const f = stateKey === 'fragile' ? '脆弱' : stateKey === 'robust' ? '强韧' : '反脆弱'
        return h(FragilityGlyph, { fragility: f })
      }
      if (id === 'fat-tail') {
        const d = stateKey === 'right-tail' ? '右肥尾' : stateKey === 'left-tail' ? '左肥尾' : '薄尾'
        return h('span', { style: { color, display: 'inline-flex', alignItems: 'center' }, 'aria-hidden': 'true' },
          h('svg', { width: 22, height: 12, viewBox: '0 0 32 15', fill: 'none' },
            h('line', { x1: 2, y1: 13.5, x2: 30, y2: 13.5, stroke: 'currentColor', strokeOpacity: 0.22, strokeWidth: 1 }),
            d === '右肥尾'
              ? h('path', { d: 'M 2 13.5 C 5 13.5, 5.5 2.5, 9 2.5 C 12.5 2.5, 14.5 9.8, 30 10.6', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round' })
              : d === '左肥尾'
                ? h('path', { d: 'M 2 10.6 C 17.5 9.8, 19.5 2.5, 23 2.5 C 26.5 2.5, 27 13.5, 30 13.5', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round' })
                : h('path', { d: 'M 2 13.5 L 5 13.5 C 10 13.5, 11.5 2.5, 16 2.5 C 20.5 2.5, 22 13.5, 27 13.5 L 30 13.5', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round' })))
      }
      const wrap = children => h('span', { style: { color, display: 'inline-flex', alignItems: 'center' }, 'aria-hidden': 'true' },
        h('svg', { width: 20, height: 12, viewBox: '0 0 24 14', fill: 'none' }, children))
      if (id === 'one-two-way-door') {
        if (stateKey === 'two-way') {
          return wrap([
            h('path', { key: 'a', d: 'M3 4.5H20M16.5 1.8L20.5 4.5L16.5 7.2', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round' }),
            h('path', { key: 'b', d: 'M21 9.5H4M7.5 6.8L3.5 9.5L7.5 12.2', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round', strokeOpacity: 0.65 }),
          ])
        }
        return wrap([
          h('line', { key: 'l', x1: 12, y1: 2, x2: 12, y2: 12, stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' }),
          h('path', { key: 'p', d: 'M3 7H20M16 3.5L20.5 7L16 10.5', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round' }),
        ])
      }
      if (id === 'opportunity-cost') {
        return wrap([
          h('path', { key: 'p', d: 'M3 7H10L19 3M10 7L19 11', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round' }),
          h('circle', { key: 'c', cx: 19, cy: 3, r: 1.5, fill: 'currentColor' }),
        ])
      }
      if (id === 'sunk-cost') {
        return wrap([
          h('line', { key: 'l', x1: 3, y1: 7, x2: 21, y2: 7, stroke: 'currentColor', strokeOpacity: 0.35, strokeDasharray: '2 2' }),
          h('path', { key: 'p', d: 'M6 3V11M12 5V12M18 4V10', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round' }),
        ])
      }
      if (id === 'planning-fallacy') {
        if (stateKey === 'bounded') {
          return wrap([
            h('rect', { key: 'r', x: 2, y: 5, width: 15, height: 4, rx: 2, fill: 'currentColor' }),
            h('line', { key: 'l', x1: 20, y1: 2, x2: 20, y2: 12, stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round' }),
          ])
        }
        return wrap([
          h('rect', { key: 'r1', x: 2, y: 2.5, width: 8, height: 3.2, rx: 1.5, fill: 'currentColor' }),
          h('rect', { key: 'r2', x: 2, y: 8.2, width: 19, height: 3.2, rx: 1.5, stroke: 'currentColor', strokeWidth: 1.3, strokeDasharray: '2 1.5' }),
        ])
      }
      if (id === 'falsifiability') {
        if (stateKey === 'clean') {
          return wrap([
            h('circle', { key: 'c', cx: 4, cy: 7, r: 2, fill: 'currentColor' }),
            h('path', { key: 'p', d: 'M7 7H19M16 4L19.5 7L16 10', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round' }),
          ])
        }
        return wrap([
          h('path', { key: 'p', d: 'M3 3L19 7M3 11L19 7', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round' }),
          h('circle', { key: 'c', cx: 20, cy: 7, r: 2, fill: 'currentColor' }),
        ])
      }
      if (id === 'goodhart') {
        if (stateKey === 'aligned') {
          return wrap([
            h('circle', { key: 'o', cx: 12, cy: 7, r: 5, stroke: 'currentColor', strokeWidth: 1.4 }),
            h('circle', { key: 'i', cx: 12, cy: 7, r: 2, fill: 'currentColor' }),
          ])
        }
        return wrap([
          h('circle', { key: 'o', cx: 15.5, cy: 7, r: 4.5, stroke: 'currentColor', strokeOpacity: 0.4, strokeWidth: 1.4 }),
          h('circle', { key: 'i', cx: 7, cy: 7, r: 2.3, fill: 'currentColor' }),
        ])
      }
      if (id === 'control-dichotomy') {
        return wrap([
          h('line', { key: 'l', x1: 12, y1: 2, x2: 12, y2: 12, stroke: 'currentColor', strokeWidth: 1.5, strokeDasharray: '2 2' }),
          h('circle', { key: 'a', cx: 6, cy: 7, r: 2.8, fill: 'currentColor' }),
          h('circle', { key: 'b', cx: 18, cy: 7, r: 2.8, stroke: 'currentColor', strokeWidth: 1.5 }),
        ])
      }
      if (id === 'pre-mortem') {
        return wrap([
          h('path', { key: 'p1', d: 'M2 7H9M15 7H22', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round' }),
          h('path', { key: 'p2', d: 'M10.5 4.5L13.5 9.5M13.5 4.5L10.5 9.5', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round' }),
        ])
      }
      if (id === 'second-order') {
        return wrap([
          h('path', { key: 'p1', d: 'M3 4.5H19L16 2', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round' }),
          h('path', { key: 'p2', d: 'M19 9.5H5L8 12', stroke: 'currentColor', strokeWidth: 1.5, strokeDasharray: '2 1.5', strokeLinecap: 'round', strokeLinejoin: 'round' }),
        ])
      }
      if (id === 'bayesian-updating') {
        return wrap([
          h('path', { key: 'p1', d: 'M2 11 Q8 1 14 11', stroke: 'currentColor', strokeOpacity: 0.35, strokeWidth: 1.4, strokeLinecap: 'round' }),
          h('path', { key: 'p2', d: 'M8 11 Q15 1 22 11', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round' }),
        ])
      }
      if (id === 'path-dependence') {
        return wrap([
          h('path', { key: 'p', d: 'M3 7H11L19 3M11 7L19 11', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round' }),
          h('circle', { key: 'c', cx: 19, cy: stateKey === 'flexible' ? 3 : 11, r: 2, fill: 'currentColor' }),
        ])
      }
      if (id === 'learning-curve') {
        return wrap([
          h('path', {
            key: 'p',
            d: stateKey === 'flat' ? 'M3 7H21' : 'M3 3Q9 11 21 11',
            stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round',
          }),
        ])
      }
      if (id === 'naval-leverage') {
        return wrap(stateKey === 'linear' ? [
          h('path', { key: 'p', d: 'M3 11L21 3', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round' }),
        ] : [
          h('path', { key: 'p', d: 'M3 11H10M10 11L21 2M10 11L21 7M10 11L21 12', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round' }),
        ])
      }
      if (id === 'base-rate') {
        return wrap([
          h('path', { key: 'b', d: 'M4 11V7M9 11V4M14 11V8', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' }),
          h('circle', { key: 'd', cx: 20, cy: 3.5, r: 2, fill: 'currentColor' }),
        ])
      }
      if (id === 'outcome-bias') {
        return wrap([
          h('path', { key: 'p', d: 'M3 7H10M14 4H21M14 10H21', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round' }),
          h('circle', { key: 'c', cx: 12, cy: 7, r: 1.8, fill: 'currentColor' }),
        ])
      }
      if (id === 'map-territory') {
        return wrap([
          h('rect', { key: 'm', x: 3, y: 3, width: 8, height: 8, rx: 1.2, stroke: 'currentColor', strokeWidth: 1.4 }),
          h('path', { key: 't', d: 'M14 10L17 4L21 9', stroke: 'currentColor', strokeWidth: 1.5, strokeDasharray: '2 1.5', strokeLinecap: 'round', strokeLinejoin: 'round' }),
        ])
      }
      if (id === 'speech-act') {
        return wrap([
          h('path', { key: 'q', d: 'M3 3.5H14V9.5H8L5 12V9.5H3Z', stroke: 'currentColor', strokeWidth: 1.4, strokeLinejoin: 'round' }),
          h('path', { key: 'a', d: 'M17 4L21 7L17 10', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round' }),
        ])
      }
      return wrap([
        h('path', { key: 'p', d: 'M4 11H20M12 3V11M6 6L12 4L18 8', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round' }),
      ])
    }

    function ModelStageArt({ id, stateKey, tone }) {
      const c = toneVar(tone)
      const bg = toneBgVar(tone)
      const svg = children => h('svg', { width: 156, height: 78, viewBox: '0 0 156 84', fill: 'none', 'aria-hidden': 'true' }, children)
      if (id === 'decision-quad') {
        const hi = stateKey || 'cu'
        const cells = [['cc', 44, 14, 'var(--ink)'], ['cu', 82, 14, 'var(--green)'], ['uc', 44, 46, 'var(--amberInk)'], ['uu', 82, 46, 'var(--red)']]
        return svg([
          ...cells.map(([k, x, y, col]) => h('rect', {
            key: k, x, y, width: 30, height: 24, rx: 5,
            fill: hi === k ? col : 'var(--fill)', fillOpacity: hi === k ? 0.22 : 1,
            stroke: hi === k ? col : 'var(--lineStrong)', strokeWidth: hi === k ? 1.8 : 1.2,
          })),
        ])
      }
      if (id === 'fragility') {
        if (stateKey === 'fragile') {
          return svg([
            h('line', { key: 'l', x1: 18, y1: 20, x2: 138, y2: 20, stroke: 'var(--dim)', strokeOpacity: 0.4, strokeDasharray: '3 3' }),
            h('path', { key: 'f', d: 'M58 20 C92 20, 114 36, 136 68 L136 20 Z', fill: c, fillOpacity: 0.16 }),
            h('path', { key: 'p', d: 'M20 20 L58 20 C92 20, 114 36, 136 68', stroke: c, strokeWidth: 2.4, strokeLinecap: 'round' }),
          ])
        }
        if (stateKey === 'robust') {
          return svg([
            h('line', { key: 'a', x1: 22, y1: 42, x2: 134, y2: 42, stroke: c, strokeWidth: 2.4, strokeLinecap: 'round' }),
            h('line', { key: 'b', x1: 22, y1: 28, x2: 22, y2: 56, stroke: 'var(--mid)', strokeWidth: 2, strokeLinecap: 'round' }),
            h('line', { key: 'c', x1: 134, y1: 28, x2: 134, y2: 56, stroke: 'var(--mid)', strokeWidth: 2, strokeLinecap: 'round' }),
          ])
        }
        return svg([
          h('line', { key: 'l', x1: 18, y1: 64, x2: 138, y2: 64, stroke: 'var(--dim)', strokeOpacity: 0.4, strokeDasharray: '3 3' }),
          h('path', { key: 'f', d: 'M58 64 C92 64, 114 48, 136 16 L136 64 Z', fill: c, fillOpacity: 0.16 }),
          h('path', { key: 'p', d: 'M20 64 L58 64 C92 64, 114 48, 136 16', stroke: c, strokeWidth: 2.4, strokeLinecap: 'round' }),
        ])
      }
      if (id === 'fat-tail') {
        if (stateKey === 'right-tail') {
          return svg([
            h('line', { key: 'l', x1: 16, y1: 68, x2: 140, y2: 68, stroke: 'var(--dim)', strokeOpacity: 0.35 }),
            h('path', { key: 'f', d: 'M68 48 C90 54, 114 55, 138 56 L138 68 L68 68 Z', fill: c, fillOpacity: 0.18 }),
            h('path', { key: 'p', d: 'M18 68 C32 68, 36 16, 52 16 C66 16, 72 52, 138 56', stroke: c, strokeWidth: 2.2, strokeLinecap: 'round' }),
          ])
        }
        if (stateKey === 'left-tail') {
          return svg([
            h('line', { key: 'l', x1: 16, y1: 68, x2: 140, y2: 68, stroke: 'var(--dim)', strokeOpacity: 0.35 }),
            h('path', { key: 'f', d: 'M18 56 C42 55, 66 54, 88 48 L88 68 L18 68 Z', fill: c, fillOpacity: 0.18 }),
            h('path', { key: 'p', d: 'M18 56 C84 52, 90 16, 104 16 C120 16, 124 68, 138 68', stroke: c, strokeWidth: 2.2, strokeLinecap: 'round' }),
          ])
        }
        return svg([
          h('line', { key: 'l', x1: 16, y1: 68, x2: 140, y2: 68, stroke: 'var(--dim)', strokeOpacity: 0.35 }),
          h('path', { key: 'f', d: 'M24 68 C52 68, 60 16, 78 16 C96 16, 104 68, 132 68 Z', fill: 'var(--mid)', fillOpacity: 0.14 }),
          h('path', { key: 'p', d: 'M18 68 L24 68 C52 68, 60 16, 78 16 C96 16, 104 68, 132 68 L138 68', stroke: c, strokeWidth: 2.2, strokeLinecap: 'round' }),
        ])
      }
      if (id === 'one-two-way-door') {
        if (stateKey === 'two-way') {
          return svg([
            h('rect', { key: 'r', x: 66, y: 12, width: 24, height: 60, rx: 4, stroke: c, strokeWidth: 1.6, fill: bg }),
            h('line', { key: 'd', x1: 78, y1: 12, x2: 78, y2: 72, stroke: c, strokeOpacity: 0.35, strokeDasharray: '3 3' }),
            h('path', { key: 'a', d: 'M22 33 H130 M122 26 L132 33 L122 40', stroke: c, strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' }),
            h('path', { key: 'b', d: 'M132 52 H24 M32 45 L22 52 L32 59', stroke: c, strokeWidth: 2, strokeOpacity: 0.7, strokeLinecap: 'round', strokeLinejoin: 'round' }),
          ])
        }
        return svg([
          h('rect', { key: 'r', x: 66, y: 12, width: 24, height: 60, rx: 4, stroke: c, strokeWidth: 1.6, fill: bg }),
          h('line', { key: 's', x1: 90, y1: 12, x2: 90, y2: 72, stroke: c, strokeWidth: 2.4 }),
          h('path', { key: 'a', d: 'M22 42 H130 M122 35 L132 42 L122 49', stroke: c, strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' }),
          h('path', { key: 'x', d: 'M112 58 H96 M97 53 L103 63 M103 53 L97 63', stroke: c, strokeWidth: 1.6, strokeLinecap: 'round' }),
        ])
      }
      if (id === 'opportunity-cost') {
        return svg([
          h('path', { key: 'a', d: 'M24 44 H70 L126 22', stroke: c, strokeWidth: 2.2, strokeLinecap: 'round', strokeLinejoin: 'round' }),
          h('path', { key: 'b', d: 'M70 44 L126 64', stroke: 'var(--dim)', strokeWidth: 1.8, strokeDasharray: '4 3', strokeLinecap: 'round' }),
          h('circle', { key: 'c1', cx: 128, cy: 22, r: 4.5, fill: c }),
          h('circle', { key: 'c2', cx: 128, cy: 64, r: 4.5, stroke: 'var(--dim)', strokeWidth: 1.6 }),
        ])
      }
      if (id === 'sunk-cost') {
        return svg([
          h('line', { key: 'l', x1: 20, y1: 42, x2: 136, y2: 42, stroke: 'var(--dim)', strokeDasharray: '3 3' }),
          h('rect', { key: 'r1', x: 32, y: 26, width: 16, height: 42, rx: 4, fill: 'var(--dim)', fillOpacity: 0.25 }),
          h('rect', { key: 'r2', x: 64, y: 34, width: 16, height: 34, rx: 4, fill: 'var(--dim)', fillOpacity: 0.25 }),
          h('rect', { key: 'r3', x: 102, y: 20, width: 18, height: 22, rx: 4, fill: c, fillOpacity: 0.24, stroke: c, strokeWidth: 1.8 }),
        ])
      }
      if (id === 'planning-fallacy') {
        if (stateKey === 'bounded') {
          return svg([
            h('rect', { key: 'a', x: 26, y: 24, width: 86, height: 12, rx: 4, fill: bg, stroke: c, strokeWidth: 1.5 }),
            h('rect', { key: 'b', x: 26, y: 46, width: 80, height: 12, rx: 4, fill: c, fillOpacity: 0.8 }),
            h('line', { key: 'l', x1: 118, y1: 16, x2: 118, y2: 68, stroke: c, strokeWidth: 1.6, strokeDasharray: '3 3' }),
          ])
        }
        return svg([
          h('rect', { key: 'a', x: 20, y: 24, width: 44, height: 12, rx: 4, fill: 'var(--ink)', fillOpacity: 0.85 }),
          h('rect', { key: 'b', x: 20, y: 46, width: 44, height: 12, rx: 4, fill: c, fillOpacity: 0.35 }),
          h('rect', { key: 'c', x: 68, y: 46, width: 68, height: 12, rx: 4, stroke: c, strokeWidth: 1.6, strokeDasharray: '3 3', fill: bg }),
        ])
      }
      if (id === 'falsifiability') {
        if (stateKey === 'clean') {
          return svg([
            h('circle', { key: 'a', cx: 34, cy: 42, r: 7, fill: c }),
            h('path', { key: 'p', d: 'M46 42 H110 M103 36 L112 42 L103 48', stroke: c, strokeWidth: 2.2, strokeLinecap: 'round', strokeLinejoin: 'round' }),
            h('circle', { key: 'b', cx: 124, cy: 42, r: 7, stroke: c, strokeWidth: 2, fill: bg }),
          ])
        }
        return svg([
          h('circle', { key: 'a', cx: 34, cy: 24, r: 6, fill: c }),
          h('circle', { key: 'b', cx: 34, cy: 60, r: 6, fill: 'var(--dim)' }),
          h('path', { key: 'p', d: 'M43 26 L112 40 M43 58 L112 44', stroke: c, strokeWidth: 2, strokeLinecap: 'round' }),
          h('circle', { key: 'c', cx: 122, cy: 42, r: 7, stroke: c, strokeWidth: 2, fill: bg }),
        ])
      }
      if (id === 'goodhart') {
        if (stateKey === 'aligned') {
          return svg([
            h('circle', { key: 'o', cx: 78, cy: 42, r: 24, stroke: c, strokeOpacity: 0.3, strokeWidth: 2 }),
            h('circle', { key: 'm', cx: 78, cy: 42, r: 14, stroke: c, strokeOpacity: 0.55, strokeWidth: 1.6 }),
            h('circle', { key: 'i', cx: 78, cy: 42, r: 5, fill: c }),
          ])
        }
        return svg([
          h('circle', { key: 'o', cx: 96, cy: 42, r: 24, stroke: 'var(--lineStrong)', strokeWidth: 2 }),
          h('circle', { key: 'm', cx: 96, cy: 42, r: 14, stroke: 'var(--dim)', strokeWidth: 1.5 }),
          h('circle', { key: 'd', cx: 96, cy: 42, r: 4, fill: 'var(--dim)' }),
          h('circle', { key: 'a', cx: 50, cy: 42, r: 10, stroke: c, strokeWidth: 2, fill: bg }),
          h('circle', { key: 'b', cx: 50, cy: 42, r: 3.5, fill: c }),
        ])
      }
      if (id === 'control-dichotomy') {
        return svg([
          h('line', { key: 'l', x1: 78, y1: 14, x2: 78, y2: 70, stroke: 'var(--dim)', strokeWidth: 1.6, strokeDasharray: '4 3' }),
          h('circle', { key: 'a', cx: 46, cy: 42, r: 14, fill: c, fillOpacity: 0.18, stroke: c, strokeWidth: 2 }),
          h('circle', { key: 'b', cx: 110, cy: 42, r: 14, stroke: 'var(--dim)', strokeWidth: 1.8, strokeDasharray: '3 3' }),
        ])
      }
      if (id === 'pre-mortem') {
        return svg([
          h('path', { key: 'a', d: 'M22 44 H66', stroke: 'var(--ink)', strokeWidth: 2.2, strokeLinecap: 'round' }),
          h('path', { key: 'b', d: 'M90 44 H134', stroke: 'var(--dim)', strokeWidth: 2, strokeDasharray: '4 4', strokeLinecap: 'round' }),
          h('path', { key: 'x', d: 'M72 34 L84 54 M84 34 L72 54', stroke: c, strokeWidth: 2.4, strokeLinecap: 'round' }),
        ])
      }
      if (id === 'second-order') {
        return svg([
          h('line', { key: 'w', x1: 120, y1: 18, x2: 120, y2: 66, stroke: 'var(--mid)', strokeWidth: 2, strokeLinecap: 'round' }),
          h('path', { key: 'a', d: 'M26 34 H114 M107 28 L115 34 L107 40', stroke: 'var(--ink)', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' }),
          h('path', { key: 'b', d: 'M114 52 H34 M41 46 L32 52 L41 58', stroke: c, strokeWidth: 2, strokeDasharray: '4 3', strokeLinecap: 'round', strokeLinejoin: 'round' }),
        ])
      }
      if (id === 'bayesian-updating') {
        const anchored = stateKey === 'anchored'
        return svg([
          h('line', { key: 'ax', x1: 20, y1: 66, x2: 136, y2: 66, stroke: 'var(--lineStrong)', strokeWidth: 1.4 }),
          h('path', { key: 'pr', d: 'M26 66 Q58 14 90 66', stroke: 'var(--dim)', strokeWidth: 1.8, strokeDasharray: '4 3', fill: 'none' }),
          h('path', { key: 'po', d: anchored ? 'M30 66 Q62 16 94 66' : 'M62 66 Q98 10 132 66', stroke: c, strokeWidth: 2.2, fill: bg }),
          h('path', { key: 'ar', d: anchored ? 'M58 32 H64' : 'M60 32 H92 M86 27 L93 32 L86 37', stroke: c, strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' }),
        ])
      }
      if (id === 'path-dependence') {
        const flex = stateKey === 'flexible'
        return svg([
          h('path', { key: 'a', d: 'M24 44 H66 L124 22', stroke: flex ? c : 'var(--dim)', strokeWidth: flex ? 2.2 : 1.6, strokeDasharray: flex ? undefined : '4 3', strokeLinecap: 'round', strokeLinejoin: 'round' }),
          h('path', { key: 'b', d: 'M66 44 L124 64', stroke: flex ? 'var(--dim)' : c, strokeWidth: flex ? 1.6 : 2.2, strokeLinecap: 'round', strokeLinejoin: 'round' }),
          h('circle', { key: 'n', cx: 66, cy: 44, r: 4.5, fill: 'var(--ink)' }),
          h('circle', { key: 'e', cx: 124, cy: flex ? 22 : 64, r: 5.5, fill: c }),
        ])
      }
      if (id === 'learning-curve') {
        const flat = stateKey === 'flat'
        return svg([
          h('line', { key: 'ax', x1: 24, y1: 66, x2: 134, y2: 66, stroke: 'var(--lineStrong)', strokeWidth: 1.4 }),
          h('line', { key: 'ay', x1: 24, y1: 16, x2: 24, y2: 66, stroke: 'var(--lineStrong)', strokeWidth: 1.4 }),
          h('path', { key: 'cv', d: flat ? 'M32 36 H128' : 'M32 20 Q56 58 128 60', stroke: c, strokeWidth: 2.4, strokeLinecap: 'round', fill: 'none' }),
          h('circle', { key: 'd1', cx: 32, cy: flat ? 36 : 20, r: 4, fill: c }),
          h('circle', { key: 'd2', cx: 128, cy: flat ? 36 : 60, r: 4.5, fill: c }),
        ])
      }
      if (id === 'naval-leverage') {
        const lin = stateKey === 'linear'
        return svg(lin ? [
          h('line', { key: 'ax', x1: 24, y1: 66, x2: 134, y2: 66, stroke: 'var(--lineStrong)', strokeWidth: 1.4 }),
          h('line', { key: 'ln', x1: 30, y1: 60, x2: 126, y2: 24, stroke: c, strokeWidth: 2.2, strokeLinecap: 'round' }),
          h('circle', { key: 'd1', cx: 30, cy: 60, r: 4, fill: c }),
          h('circle', { key: 'd2', cx: 126, cy: 24, r: 4, fill: c }),
        ] : [
          h('path', { key: 'in', d: 'M24 44 H62', stroke: 'var(--ink)', strokeWidth: 2.2, strokeLinecap: 'round' }),
          h('path', { key: 'f1', d: 'M62 44 L126 18', stroke: c, strokeWidth: 2, strokeLinecap: 'round' }),
          h('path', { key: 'f2', d: 'M62 44 L126 44', stroke: c, strokeWidth: 2, strokeLinecap: 'round' }),
          h('path', { key: 'f3', d: 'M62 44 L126 68', stroke: c, strokeWidth: 2, strokeLinecap: 'round' }),
          h('circle', { key: 'n', cx: 62, cy: 44, r: 5, fill: c }),
        ])
      }
      if (id === 'base-rate') {
        return svg([
          h('line', { key: 'ax', x1: 20, y1: 66, x2: 136, y2: 66, stroke: 'var(--lineStrong)', strokeWidth: 1.4 }),
          h('rect', { key: 'b1', x: 30, y: 46, width: 14, height: 20, rx: 3, fill: 'var(--fill)', stroke: 'var(--lineStrong)', strokeWidth: 1.2 }),
          h('rect', { key: 'b2', x: 52, y: 28, width: 14, height: 38, rx: 3, fill: 'var(--fill)', stroke: 'var(--lineStrong)', strokeWidth: 1.2 }),
          h('rect', { key: 'b3', x: 74, y: 42, width: 14, height: 24, rx: 3, fill: 'var(--fill)', stroke: 'var(--lineStrong)', strokeWidth: 1.2 }),
          h('circle', { key: 'out', cx: 120, cy: 22, r: 6.5, fill: bg, stroke: c, strokeWidth: 2.2 }),
        ])
      }
      if (id === 'outcome-bias') {
        const sep = stateKey === 'separated'
        return svg([
          h('rect', { key: 'd', x: 24, y: 30, width: 34, height: 26, rx: 6, fill: 'var(--fill)', stroke: 'var(--ink)', strokeWidth: 1.6 }),
          h('path', { key: 'a1', d: 'M58 43 H82 L116 24', stroke: sep ? c : 'var(--dim)', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' }),
          h('path', { key: 'a2', d: 'M82 43 L116 62', stroke: sep ? 'var(--dim)' : c, strokeWidth: 2, strokeDasharray: sep ? '4 3' : undefined, strokeLinecap: 'round' }),
          h('circle', { key: 'c1', cx: 122, cy: 24, r: 5, fill: sep ? c : 'var(--dim)' }),
          h('circle', { key: 'c2', cx: 122, cy: 62, r: 5, fill: sep ? 'var(--dim)' : c }),
        ])
      }
      if (id === 'map-territory') {
        return svg([
          h('rect', { key: 'm', x: 24, y: 22, width: 42, height: 42, rx: 6, fill: 'var(--fill)', stroke: 'var(--ink)', strokeWidth: 1.8 }),
          h('path', { key: 'mg', d: 'M24 43 H66 M45 22 V64', stroke: 'var(--lineStrong)', strokeWidth: 1.2 }),
          h('path', { key: 't', d: 'M82 58 L98 28 L112 46 L124 24 L136 58 Z', fill: bg, stroke: c, strokeWidth: 2, strokeLinejoin: 'round' }),
        ])
      }
      if (id === 'speech-act') {
        const shift = stateKey === 'moved-goalposts'
        return svg(shift ? [
          h('path', { key: 'g1', d: 'M34 62 V26 H62 V62', stroke: 'var(--dim)', strokeWidth: 1.8, strokeDasharray: '4 3', strokeLinecap: 'round', strokeLinejoin: 'round', fill: 'none' }),
          h('path', { key: 'ar', d: 'M68 44 H90 M84 38 L92 44 L84 50', stroke: c, strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' }),
          h('path', { key: 'g2', d: 'M98 62 V26 H126 V62', stroke: c, strokeWidth: 2.2, strokeLinecap: 'round', strokeLinejoin: 'round', fill: 'none' }),
        ] : [
          h('path', { key: 'q', d: 'M26 24 H84 V56 H50 L36 68 V56 H26 Z', fill: bg, stroke: c, strokeWidth: 2, strokeLinejoin: 'round' }),
          h('path', { key: 'ac', d: 'M96 40 H128 M120 33 L129 40 L120 47', stroke: 'var(--ink)', strokeWidth: 2, strokeDasharray: '4 3', strokeLinecap: 'round', strokeLinejoin: 'round' }),
        ])
      }
      return svg([
        h('line', { key: 'b', x1: 30, y1: 64, x2: 126, y2: 64, stroke: 'var(--mid)', strokeWidth: 2, strokeLinecap: 'round' }),
        h('line', { key: 'p', x1: 78, y1: 24, x2: 78, y2: 64, stroke: 'var(--mid)', strokeWidth: 2, strokeLinecap: 'round' }),
        h('path', { key: 's', d: 'M36 36 L78 26 L120 46', stroke: c, strokeWidth: 2.2, strokeLinecap: 'round', strokeLinejoin: 'round' }),
        h('circle', { key: 'l', cx: 36, cy: 36, r: 5, fill: 'var(--green)' }),
        h('circle', { key: 'r', cx: 120, cy: 46, r: 6.5, fill: c }),
      ])
    }

    const FALLBACK_MODELS = {
      version: 4,
      groups: [
        { key: 'env', zh: '进环境', en: 'Environment' },
        { key: 'risk', zh: '担风险', en: 'Risk' },
        { key: 'cost', zh: '付代价', en: 'Cost' },
        { key: 'learn', zh: '得认知', en: 'Learning' },
        { key: 'other', zh: '其他', en: 'Other' },
      ],
      base: {
        id: 'decision-quad',
        zh: {
          name: '决策四象限', tag: '投入可控 × 结果可预测', source: '弗兰克·奈特《风险、不确定性与利润》(1921) · 边界控制框架',
          one: '每笔账单常驻底座，用来观察你长期处在稳健区、试错区还是失控区。',
          lead: '所有行动先落在这张二维底座上：横轴看投入上限有没有锁住，纵轴看结果是否处于已知可预测区间。单看一笔定底线，攒够几十笔就能照出你的真实行动分布。',
          triggers: ['每一笔进入账单的有效预判都会落位四象限，作为复盘看板的统一主坐标', '投入不可控时无论结果能否预测，都优先触发风险边界警示'],
          exclusions: ['结果不可预测本身不是坏事：小成本试错往往是最有认知增量的探索区'],
          posCase: { title: '小成本试错：花 1 天做标准报价清单测试客户响应', desc: '金钱与时间上限清晰，结果强依赖外部客户反应，落在「投入可控 · 结果不可预测」探索象限。' },
          negCase: { title: '高风险失控：不设改稿上限接非标大单，或交出对外发声权', desc: '代价边界失守且结果不可控，落在「投入不可控 · 结果不可预测」红区。' },
          aiRule: '每笔有效预判必须结合场景客观判定 inputControllable 与 resultPredictable。',
        },
        en: {
          name: 'Decision Quadrant', tag: 'Capped Input × Predictable Outcome', source: 'Frank Knight (1921) · Boundary Control',
          one: 'Base coordinate on every bill, mapping steady execution, bounded trials, and uncapped risk.',
          lead: 'Every valid bill maps onto two axes: whether downside input is truly capped, and whether the outcome falls within a predictable range.',
          triggers: ['Applied to every valid bill as the primary Review axis', 'Uncapped downside triggers a risk warning regardless of predictability'],
          exclusions: ['Unpredictable outcomes are not inherently bad—bounded trials drive real learning'],
          posCase: { title: 'Bounded trial: 1 day on a transparent quote sheet', desc: 'Capped downside with uncertain market response.' },
          negCase: { title: 'High-risk zone: unlimited revisions or untested public auto-reply', desc: 'Uncapped downside with unpredictable fallout.' },
          aiRule: 'Judge inputControllable and resultPredictable from real context.',
        },
        states: [
          { key: 'cc', tone: 'ink', zh: { label: '稳健执行', caption: '投入可控 · 结果可预测：熟手常规动作，重点守住效率与纪律。' }, en: { label: 'Steady', caption: 'Capped input & predictable outcome.' } },
          { key: 'cu', tone: 'green', zh: { label: '小成本试错', caption: '投入可控 · 结果不可预测：输得起的探索区，最适合检验新认知。' }, en: { label: 'Bounded Trial', caption: 'Capped input & unpredictable outcome.' } },
          { key: 'uc', tone: 'amber', zh: { label: '边界缺失', caption: '投入不可控 · 结果可预测：事情熟悉但没锁止损，容易拖成黑洞。' }, en: { label: 'Missing Cap', caption: 'Uncapped input & predictable outcome.' } },
          { key: 'uu', tone: 'red', zh: { label: '高风险失控', caption: '投入不可控 · 结果不可预测：既没退路又没把握，易酿不可逆损失。' }, en: { label: 'High Risk', caption: 'Uncapped input & unpredictable outcome.' } },
        ],
      },
      models: [
        { id: 'fragility', group: 'risk', tone: 'green', zh: { name: '脆弱与反脆弱', source: '塔勒布《反脆弱》(2012) · 延森不等式', one: '误差一来是受伤暴增，还是下行封死且借波动放大', lead: '看收益函数对波动的弯曲方向：误差越大伤害呈非线性暴增是脆弱，输赢有界是强韧，下行封死且能从试错波动中规模获益才是反脆弱。', triggers: ['同时存在下行封死与无上限规模杠杆博弈'], exclusions: ['「成本低 + 能复用」不等于反脆弱，个人排障与知识库一律归强韧'], posCase: { title: '真反脆弱：可复用到大批客户的透明报价表', desc: '成本封顶，跑通后零边际成本规模复制。' }, negCase: { title: '误判反例：自建 VPN 节点解决个人断连', desc: '收益上限即不再断连，属强韧。' }, aiRule: '严守反脆弱硬门槛，个人效率工具一律归强韧。' }, en: { name: 'Fragile vs Antifragile', source: 'Nassim Taleb (2012)', one: 'Does volatility amplify harm, stay bounded, or unlock scalable upside?', lead: 'Inspect payoff curvature under error and volatility.', triggers: ['Clear asymmetry between capped downside and scalable upside'], exclusions: ['Cheap + reusable personal tools are robust, not antifragile'], posCase: { title: 'Standardized quote sheet for leads', desc: 'Capped downside with scalable reuse.' }, negCase: { title: 'Personal VPN node fix', desc: 'Bounded upside—robust, not antifragile.' }, aiRule: 'Reserve antifragile for capped downside plus scalable upside.' }, states: [{ key: 'antifragile', tone: 'green', zh: { label: '反脆弱', caption: '凸性曲线：下行硬封死且具备规模化无上限上行。' }, en: { label: 'Antifragile', caption: 'Convex payoff with capped downside.' } }, { key: 'robust', tone: 'ink', zh: { label: '强韧', caption: '平直有界：输得起、抗常规波动，收益有天花板。' }, en: { label: 'Robust', caption: 'Bounded payoff.' } }, { key: 'fragile', tone: 'red', zh: { label: '脆弱', caption: '凹性曲线：一旦出错代价非线性放大甚至清零。' }, en: { label: 'Fragile', caption: 'Concave downside explosion.' } }] },
        { id: 'fat-tail', group: 'risk', tone: 'mid', zh: { name: '薄尾与肥尾', source: '塔勒布《黑天鹅》(2007) · 极值分布', one: '结果锁在均值附近，还是由极少数极端事件决定全局', lead: '区分平均斯坦（薄尾）与极端斯坦（肥尾）——防左肥尾清零，找右肥尾放大。', triggers: ['先查一次致命左尾，再查脱离线性工时的规模右尾'], exclusions: ['单客交付、按小时计费、内部整理均属薄尾'], posCase: { title: '真左肥尾：主号发擦边争议内容', desc: '撞上一次审核阈值即主号清零。' }, negCase: { title: '误判反例：整理部门绩效模板', desc: '产出有明确上限，属薄尾。' }, aiRule: '左尾检查优先于右尾，个人小幅提效一律归薄尾。' }, en: { name: 'Thin vs Fat Tails', source: 'Nassim Taleb (2007)', one: 'Bounded near average, or dominated by rare extremes?', lead: 'Separate thin-tailed linear domains from fat-tailed extremes.', triggers: ['Screen for ruinous left tails first, then scalable right tails'], exclusions: ['Hourly labor and single-client work are thin-tailed'], posCase: { title: 'Borderline bait on main account', desc: 'One strike wipes out equity.' }, negCase: { title: 'Internal KPI template', desc: 'Bounded scope—thin tail.' }, aiRule: 'Screen left tails before right tails.' }, states: [{ key: 'thin', tone: 'ink', zh: { label: '薄尾', caption: '结果集中在可预估区间。' }, en: { label: 'Thin Tail', caption: 'Outcomes cluster near average.' } }, { key: 'right-tail', tone: 'green', zh: { label: '右肥尾', caption: '左侧截断、右侧拖出极长爆发尾巴。' }, en: { label: 'Right Fat Tail', caption: 'Capped downside, open-ended upside.' } }, { key: 'left-tail', tone: 'red', zh: { label: '左肥尾', caption: '平时小赢封顶，左侧藏致命清零风险。' }, en: { label: 'Left Fat Tail', caption: 'Capped gains hiding ruinous tail risk.' } }] },
        { id: 'one-two-way-door', group: 'risk', tone: 'red', zh: { name: '单向门与双向门', source: '不可逆投资理论（Dixit & Pindyck, 1994）· 贝索斯框架', one: '走错后能不能原路撤回，还是跨过去就没有退路', lead: '行动前先判断可逆性：可逆的双向门快试，不可逆的单向门先锁死最坏代价。', triggers: ['对外发消息、公开发布、签合约、大额资金或交出账号代理权'], exclusions: ['纯本地可随时删除回滚的练习不渲染单向门焦虑'], posCase: { title: '真单向门：让未验证 AI 直接代回飞书消息', desc: '发出去即本人表态，说错无法真正撤回。' }, negCase: { title: '误判反例：本地试用一款新笔记工具', desc: '随时卸载退回旧工具，属双向门。' }, aiRule: '核对是否存在外部不可撤销后果，若忽略隐性消耗直接点明落差。' }, en: { name: 'One-Way vs Two-Way Doors', source: 'Dixit & Pindyck (1994) · Bezos', one: 'Can you walk back out cheaply, or is there no undo button?', lead: 'Check reversibility before acting.', triggers: ['Public speech, client replies, binding contracts, major cash'], exclusions: ['Local reversible trials'], posCase: { title: 'Bot auto-replying on work chat', desc: 'Every message speaks as you irreversibly.' }, negCase: { title: 'Testing a local note app', desc: 'Easy uninstall—two-way door.' }, aiRule: 'Flag irreversible external fallout when hidden cost is marked none.' }, states: [{ key: 'two-way', tone: 'green', zh: { label: '双向门', caption: '可低成本原路退回，适合快试。' }, en: { label: 'Two-Way Door', caption: 'Low-cost reversible trial.' } }, { key: 'one-way', tone: 'red', zh: { label: '单向门', caption: '跨过去没有撤回键，对外信誉/合约受损难复原。' }, en: { label: 'One-Way Door', caption: 'Irreversible external consequence.' } }] },
        { id: 'opportunity-cost', group: 'cost', tone: 'amber', zh: { name: '机会成本', source: '维塞尔 (1889/1914) · 经济学核心定律', one: '选了这件事，同时悄悄放弃掉的最优替代项是什么', lead: '真实代价不只是账面花掉的钱和时间，还包括被迫放弃的更高优替代事项。', triggers: ['把数天以上连续时间投向低紧迫支线且认为「不花钱=零成本」'], exclusions: ['1–2 小时轻试探不强行说教'], posCase: { title: '关键交付周花 5 天从零折腾完美知识库', desc: '账面无需现金，实际挤占核心交付窗口。' }, negCase: { title: '周末花 1 小时改简历标题', desc: '无明显高优挤压。' }, aiRule: '当大块时间押在支线且自认零成本时，点出被挤占的核心时间窗口。' }, en: { name: 'Opportunity Cost', source: 'Friedrich von Wieser (1889)', one: 'What next-best option are you silently giving up?', lead: 'True cost includes the highest-value alternative displaced.', triggers: ['Multi-day focus on low-urgency tweaks framed as free'], exclusions: ['Quick 1-2 hour tests'], posCase: { title: '5 days tweaking a wiki during launch week', desc: 'Zero cash, high displaced delivery.' }, negCase: { title: '1 hour updating a headline', desc: 'Negligible displacement.' }, aiRule: 'Surface displaced core focus on multi-day side work.' }, states: [{ key: 'hidden-tradeoff', tone: 'amber', zh: { label: '隐性挤占', caption: '不花钱不等于零成本，大块注意力正挤占高优主线。' }, en: { label: 'Hidden Trade-off', caption: 'Scarce attention displacing higher priorities.' } }, { key: 'clean-slot', tone: 'green', zh: { label: '置换清晰', caption: '投入窗口轻且边界明确。' }, en: { label: 'Low Displacement', caption: 'Light bounded slot.' } }] },
        { id: 'sunk-cost', group: 'cost', tone: 'red', zh: { name: '沉没成本', source: 'Arkes & Blumer (1985) · 塞勒', one: '是在为未来收益买单，还是为过去收不回的投入填坑', lead: '已经花出去的钱和时间拿不回来了，只看从今天起新增一笔值不值。', triggers: ['原话出现「已经投了 X 个月 / 买都买了 / 不甘心」等回望式加码理由'], exclusions: ['无历史套牢投入的首次尝试绝不触发'], posCase: { title: '在不回消息的合作方磨了 2 个月，打算再出钱请吃饭推进', desc: '理由来自前面花太多时间不甘心，而非眼下有新推进信号。' }, negCase: { title: '首次联系新客户发报价', desc: '无历史沉没投入。' }, aiRule: '仅当原文显式提及过去已投入不甘心时，拆开历史沉没与今天新增一笔。' }, en: { name: 'Sunk Cost Fallacy', source: 'Arkes & Blumer (1985)', one: 'Paying for future upside, or throwing effort after past spend?', lead: 'Judge the next step solely on forward payoff.', triggers: ['Citing prior spend or months invested as the reason to continue'], exclusions: ['Fresh first-time actions'], posCase: { title: 'Spending more on a 2-month stalled deal', desc: 'Driven by past spend rather than forward signal.' }, negCase: { title: 'First quote to a new lead', desc: 'No prior sunk cost.' }, aiRule: 'Separate unrecoverable past from today’s fresh stake.' }, states: [{ key: 'sunk-trap', tone: 'red', zh: { label: '沉没加码', caption: '理由混入了「不甘心过去白费」，需独立算今天这一笔值不值。' }, en: { label: 'Sunk-Cost Drag', caption: 'Evaluate today’s stake independently of past spend.' } }] },
        { id: 'planning-fallacy', group: 'cost', tone: 'amber', zh: { name: '规划谬误', source: '卡尼曼 & 特沃斯基 (1979)', one: '按一切顺利估工期，漏算排障、返工与跨人对齐黑洞', lead: '预估时天然按顺风理想脚本算耗时，系统性忽略排障、修改与他人配合延迟。', triggers: ['含排障、体系搭建、跨人推进或非标改稿，但工期填极短/不确定或无隐性消耗'], exclusions: ['有稳定历史工时基准的熟手常规活不触发'], posCase: { title: '花半天整理绩效方法并在新公司推进落地', desc: '半天只够写文档，跨部门对齐才是真耗口。' }, negCase: { title: '按固定模板出老客户月报', desc: '历史工时稳定。' }, aiRule: '交叉核对行动隐含耗时与所填投入，直指最容易超支的一环。' }, en: { name: 'Planning Fallacy', source: 'Kahneman & Tversky (1979)', one: 'Best-case schedule missing debugging, rework, and alignment drag', lead: 'People systematically underestimate hidden friction and delays.', triggers: ['Debugging, rollouts, or subjective design with short/uncapped time'], exclusions: ['Known repeatable tasks'], posCase: { title: 'Half a day to build & roll out a KPI system', desc: 'Alignment eats weeks beyond drafting.' }, negCase: { title: 'Fixed-template monthly report', desc: 'Known baseline.' }, aiRule: 'Name the hidden step most likely to overrun.' }, states: [{ key: 'overflow', tone: 'amber', zh: { label: '超支黑洞', caption: '排障、返工与跨人对齐常把真实耗时拉长 2–3 倍。' }, en: { label: 'Overrun Trap', caption: 'Hidden friction multiplies actual hours.' } }, { key: 'bounded', tone: 'green', zh: { label: '工期清晰', caption: '动作单一且少外部依赖。' }, en: { label: 'Well-Bounded', caption: 'Low schedule-creep risk.' } }] },
        { id: 'falsifiability', group: 'verify', tone: 'green', zh: { name: '可证伪性与变量控制', source: '波普尔 (1934) · 密尔五法 (1843)', one: '到期凭什么算错，有没有把两个独立变量混在一单验', lead: '必须说清什么事实算错，且避免把两层独立因果绑在一单里导致归错因。', triggers: ['一句话捆绑两层独立因果，或存在显见替代归因'], exclusions: ['单动作对应单事实时严禁强行硬拆'], posCase: { title: '自建节点学会技能 + 解决模型断连', desc: '节点通了但接口超时仍会断连。' }, negCase: { title: '发透明报价缩短回复时间', desc: '因果单一，不强拆。' }, aiRule: '仅在文本确实混入双变量或显见替代原因时拆解，零模板复读。' }, en: { name: 'Falsifiability & Control', source: 'Popper (1934) · Mill (1843)', one: 'What proves you wrong—and are two causes tangled?', lead: 'Keep predictions disprovable and causes untangled.', triggers: ['Two independent causal steps bundled in one sentence'], exclusions: ['Clean 1-to-1 claims'], posCase: { title: 'Hosting a node AND curing LLM drops', desc: 'Timeouts can still break sessions.' }, negCase: { title: 'Quote sheet to cut reply time', desc: 'Clean single claim.' }, aiRule: 'Split variables only when genuinely tangled.' }, states: [{ key: 'bundled', tone: 'amber', zh: { label: '多因捆绑', caption: '一句话混了两个独立因果，到期易归错因。' }, en: { label: 'Tangled Causes', caption: 'Two independent claims bundled together.' } }, { key: 'clean', tone: 'green', zh: { label: '单因可验', caption: '单一动作直指可观察现实事实。' }, en: { label: 'Clean Test', caption: 'Single variable, clear observable fact.' } }] },
        { id: 'goodhart', group: 'verify', tone: 'amber', zh: { name: '古德哈特定律', source: '查尔斯·古德哈特 (1975)', one: '警惕把文档齐、分类细等过程指标当成真实结果', lead: '当衡量指标变成目标本身时，它就不再是好指标。', triggers: ['把整理进度、分类层级、存够条数、表面客气当验收目标'], exclusions: ['直接锚定成交、故障率、检索耗时等终局事实不触发'], posCase: { title: '建四层分类知识库并投喂全部信息流', desc: '容易把存够条数当完成，却没验用时能否捞出来。' }, negCase: { title: '实测 30 秒内找到半年前资料', desc: '直击真实使用效用。' }, aiRule: '目标停留在中间产物时，点出它与终局效果的落差。' }, en: { name: "Goodhart's Law", source: 'Charles Goodhart (1975)', one: 'Beware mistaking neat process artifacts for real outcomes', lead: 'When a measure becomes a target, it ceases to be a good measure.', triggers: ['Tracking folder neatness, item counts, or polite replies as success'], exclusions: ['End-outcome metrics'], posCase: { title: '4-tier wiki with all notes fed in', desc: 'Count rises without proving fast retrieval.' }, negCase: { title: 'Finding a 6-month note in 30s', desc: 'Tests real utility.' }, aiRule: 'Point out the gap between intermediate proxy and end result.' }, states: [{ key: 'proxy', tone: 'amber', zh: { label: '虚指标', caption: '瞄准好看的中间产物，偏离真正想解决的结果。' }, en: { label: 'Proxy Metric', caption: 'Optimizing a tidy proxy over real utility.' } }, { key: 'aligned', tone: 'green', zh: { label: '对齐终局', caption: '验收标准直指最终效用。' }, en: { label: 'Outcome Aligned', caption: 'Anchored in real utility.' } }] },
        { id: 'control-dichotomy', group: 'verify', tone: 'ink', zh: { name: '控制二分法', source: '爱比克泰德《手册》· 斯多葛学派', one: '拆清自己可控的动作，和完全取决于他人反应的不可控结果', lead: '分清掌握在自己手里的动作，和取决于他人配合、情绪与平台规则的结果。', triggers: ['社交、销售、职场推进中把他人配合写成自己动作的必然结果'], exclusions: ['纯个人单机执行任务不触发'], posCase: { title: '整理完绩效方案在新公司顺利推下去', desc: '整理在你手里，老板与业务配不配合不在你手里。' }, negCase: { title: '连续 7 天晨跑 3 公里', desc: '纯个人执行。' }, aiRule: '拆清可控动作边界与外部他人依赖点。' }, en: { name: 'Dichotomy of Control', source: 'Epictetus (Stoic Philosophy)', one: 'Separate your controllable action from others’ reactions', lead: 'Split what is up to you from what depends on other people.', triggers: ['Social or workplace claims assuming others’ buy-in'], exclusions: ['Solo execution tasks'], posCase: { title: 'Drafting and rolling out a KPI plan', desc: 'Drafting is yours; buy-in is not.' }, negCase: { title: 'Running 3 km daily', desc: 'Purely self-controlled.' }, aiRule: 'Separate controllable effort from external gates.' }, states: [{ key: 'ext-dep', tone: 'ink', zh: { label: '依赖他人', caption: '动作在自己手里，但结果关键阀门握在他人手中。' }, en: { label: 'External Gate', caption: 'Key outcome gate rests with others.' } }] },
        { id: 'pre-mortem', group: 'bias', tone: 'amber', zh: { name: '事前验尸', source: '加里·克莱因 (2007) · 前瞻性后见之明', one: '假设到期这笔单已失败，倒推最可能断在哪个前提', lead: '假设到期那天已经判了失败，倒推最可能卡死在哪个具体环节。', triggers: ['高自信许诺、大比例量化预期（如蒸馏 60%）或宏大改造'], exclusions: ['已写清失败边界的克制小切口实验不触发'], posCase: { title: '用新 Agent 蒸馏 60% 日常工作', desc: '假设 7 天后失败，最可能死在核对返工比自己回更耗时。' }, negCase: { title: '拿 3 条低敏消息试跑 1 天', desc: '切口已足够克制。' }, aiRule: '遇到高自信或宏大许诺时，平实倒推最可能断裂的具体前提。' }, en: { name: 'Pre-mortem', source: 'Gary Klein (2007)', one: 'Assume failure at deadline and trace the likely breaking point', lead: 'Work backward from hypothetical failure to spot hidden weak links.', triggers: ['Bold promises or sweeping percentage claims'], exclusions: ['Tightly scoped small trials'], posCase: { title: 'Distill 60% of work via a new agent', desc: 'Likely breaks on verification overhead.' }, negCase: { title: 'Test 3 low-stakes messages for 1 day', desc: 'Already tightly scoped.' }, aiRule: 'Name the single assumption most likely to break by deadline.' }, states: [{ key: 'blindspot', tone: 'amber', zh: { label: '隐含断点', caption: '高自信叙事下藏着关键断点，假设已败更容易看清前提。' }, en: { label: 'Key Blindspot', caption: 'Working backward from failure reveals weak links.' } }] },
        { id: 'second-order', group: 'bias', tone: 'mid', zh: { name: '二阶效应', source: '巴斯夏 (1850) · 霍华德·马克斯', one: '不止看第一步直接反应，多问一步对方会怎么反向出招', lead: '客户、同行与平台不是静止靶子，拿到你的动作后会反向调整策略。', triggers: ['面向外部博弈对手的透明报价、降价、公开对比或规则套利'], exclusions: ['纯个人闭环任务无外部对手盘，绝不触发'], posCase: { title: '给客户发全市透明报价清单', desc: '一阶拉信任，二阶可能被拿去最低价同行处压价。' }, negCase: { title: '在家搭本地工具', desc: '无外部博弈方。' }, aiRule: '存在明确外部博弈方时，补一句对方最可能的反向动作。' }, en: { name: 'Second-Order Effects', source: 'Bastiat (1850) · Howard Marks', one: 'How will the other side respond after your first move?', lead: 'Counterparties adapt—think one step past the immediate effect.', triggers: ['Quotes, price moves, public comparisons, or rule arbitrage'], exclusions: ['Solo local work'], posCase: { title: 'Transparent citywide quote sheet', desc: 'May be used to squeeze a cheaper competitor.' }, negCase: { title: 'Local utility setup', desc: 'No reactive counterparty.' }, aiRule: 'Note the most plausible counter-move when a counterparty exists.' }, states: [{ key: 'rebound', tone: 'mid', zh: { label: '二阶反噬', caption: '对手盘不是静止靶子，动作落地后可能触发反向策略。' }, en: { label: 'Counter-Move', caption: 'Counterparties may adapt against your move.' } }] },
        { id: 'incentives', group: 'bias', stages: ['pre'], tone: 'red', zh: { name: '激励与委托代理', source: 'Jensen & Meckling (1976) · Skin in the Game', one: '看给你建议或合作的人，做错时他自己要不要承担代价', lead: '若做成他分红、做砸全由你兜底，行动前必须看清双方代价是否对齐。', triggers: ['外包委托、付费咨询/买课、合作分成或采纳利益相关方建议'], exclusions: ['完全由自己独立操作的账单不触发'], posCase: { title: '交固定服务费外包承诺包起量的代运营', desc: '对方稳拿服务费，起不起量风险全在你身上。' }, negCase: { title: '自己重新规划家庭每周采购清单', desc: '无第三方代理关系。' }, aiRule: '涉及第三方代办或建议采纳时，点明对方是否分担做错代价。' }, en: { name: 'Incentives & Skin in the Game', source: 'Jensen & Meckling (1976) · Taleb', one: 'Does the advisor or partner share the downside if wrong?', lead: 'Check whether the person advising or executing bears any failure cost.', triggers: ['Outsourcing, paid advice, agencies, or interested recommendations'], exclusions: ['Solo actions'], posCase: { title: 'Flat retainer agency promising viral growth', desc: 'They keep fees while you bear all failure risk.' }, negCase: { title: 'Reorganizing weekly household groceries', desc: 'No third-party agent.' }, aiRule: 'Highlight downside misalignment when relying on third parties.' }, states: [{ key: 'misaligned', tone: 'red', zh: { label: '激励错位', caption: '对方收益与你的风险未绑定，做错代价主要由你独自承担。' }, en: { label: 'Misaligned', caption: 'You absorb the downside while they keep upfront fees.' } }] },
        { id: 'bayesian-updating', group: 'learn', stages: ['post'], tone: 'green', zh: { name: '贝叶斯更新', source: '托马斯·贝叶斯 (1763) · 概率论与理性信念修正法则', one: '拿到现实新证据后，诚实改写旧判断的概率，而不是为旧想法找借口', lead: '理性的标志不是从不看错，而是现实证据一出现，就按证据力度更新自己对世界的心智模型。', triggers: ['结账时现实反馈明显支持或推翻了当初预判，带来了清晰的认知修正'], exclusions: ['挂账事前不触发'], posCase: { title: '3 次游泳未缓肩痛却显著改善深睡，果断放弃办年卡并更新为助眠工具', desc: '用现实新证据诚实修正旧判断。' }, negCase: { title: '连投 10 份简历无面试却以理顺思路自判成功', desc: '用副产品遮蔽相反证据，未更新旧判断。' }, aiRule: '结账复盘阶段触发，区分认知更新与固守旧判。' }, en: { name: 'Bayesian Updating', source: 'Thomas Bayes (1763)', one: 'Revise prior beliefs in proportion to real new evidence.', lead: 'Update your mental model cleanly as soon as reality provides new evidence.', triggers: ['Settlement evidence clearly confirms or overturns the prior claim'], exclusions: ['Pre-action stage'], posCase: { title: '3 evening swims improved sleep but not shoulder pain—updated use case', desc: 'Clean revision from real evidence.' }, negCase: { title: '10 resumes yielded 1 interview yet marked a win for clarity', desc: 'Goalposts shifted instead of updating.' }, aiRule: 'Post-settlement only: tag updated vs anchored.' }, states: [{ key: 'updated', tone: 'green', zh: { label: '认知更新', caption: '直面现实新证据，诚实修正了旧判断。' }, en: { label: 'Belief Updated', caption: 'Honest revision from real evidence.' } }, { key: 'anchored', tone: 'amber', zh: { label: '固守旧判', caption: '面对相反证据仍换口径维持原判。' }, en: { label: 'Prior Anchored', caption: 'Goalposts shifted despite contrary evidence.' } }] },
        { id: 'path-dependence', group: 'risk', stages: ['pre', 'post'], tone: 'amber', zh: { name: '路径依赖', source: '保罗·戴维 (1985) · 布莱恩·阿瑟 (1989)', one: '早期的一次选择是否会锁死后续的可选空间', lead: '早期绑定封闭生态、长期合约或赛道后，切换路线的成本会随时间滚雪球放大。', triggers: ['涉及长期生态绑定或高迁出成本的选型'], exclusions: ['随时可导出或退出的开放工具不触发'], posCase: { title: '把五年历史记录迁入不支持导出的封闭软件', desc: '后期迁出成本极高。' }, negCase: { title: '周末试用本地纯文本编辑器', desc: '零切换成本。' }, aiRule: '涉及长期锁定与高迁出成本时触发。' }, en: { name: 'Path Dependence', source: 'Paul David (1985) · W. Brian Arthur (1989)', one: 'Does an early choice lock out better options later?', lead: 'Early commitments compound switching costs over time.', triggers: ['High-switching-cost lock-in'], exclusions: ['Open portable trials'], posCase: { title: 'Moving 5 years of records into a closed tool', desc: 'Costly to escape later.' }, negCase: { title: 'Trying a local Markdown editor', desc: 'Zero lock-in.' }, aiRule: 'Trigger on lasting switching costs.' }, states: [{ key: 'locked-in', tone: 'amber', zh: { label: '路径锁死', caption: '后续切换成本会随时间放大。' }, en: { label: 'Locked In', caption: 'Switching costs compound over time.' } }, { key: 'flexible', tone: 'green', zh: { label: '路线灵活', caption: '退路保持开放，随时可切换。' }, en: { label: 'Flexible', caption: 'Exit paths stay open.' } }] },
        { id: 'learning-curve', group: 'learn', stages: ['post'], tone: 'green', zh: { name: '学习曲线', source: '西奥多·赖特 (1936) · 经验曲线定律', one: '累计做得越多，单位时间与精力成本是否真的在下降', lead: '区分沉淀出可复用能力的经验复利，和下回仍需从头硬扛的原地重复。', triggers: ['结账后沉淀出可复用流程、脚本、模板或肌肉记忆'], exclusions: ['挂账事前或纯一次性消费不触发'], posCase: { title: '把每月手工核对做成自动模板，后续只需 5 分钟', desc: '单位成本大幅下降。' }, negCase: { title: '通宵手工复制粘贴未留模板', desc: '下次仍需同样耗时。' }, aiRule: '结账复盘阶段区分经验复利与原地重复。' }, en: { name: 'Learning Curve', source: 'Theodore Wright (1936)', one: 'Does unit effort truly drop as you repeat this action?', lead: 'Separates compounding leverage from one-off brute force.', triggers: ['Reusable skill or tooling lowers future unit cost'], exclusions: ['Pre-action or one-off purchases'], posCase: { title: 'Automated monthly check cutting 3 hours to 5 minutes', desc: 'Unit effort drops steeply.' }, negCase: { title: 'Manual all-nighter with nothing saved', desc: 'Future effort stays flat.' }, aiRule: 'Post-settlement: tag compounding vs flat.' }, states: [{ key: 'compounding', tone: 'green', zh: { label: '经验复利', caption: '沉淀出可复用能力或基建，下次单位成本明显下降。' }, en: { label: 'Compounding', caption: 'Reusable leverage lowers future unit cost.' } }, { key: 'flat', tone: 'mid', zh: { label: '原地重复', caption: '单次硬扛完成，未降低下次同类耗时。' }, en: { label: 'Flat Effort', caption: 'No reduction in future unit effort.' } }] },
        { id: 'base-rate', group: 'env', stages: ['pre'], tone: 'amber', zh: { name: '基准率忽略', source: '卡尼曼 & 特沃斯基 (1973)', one: '只盯着自己这单的内部故事，忽略同类事情在现实里的历史成功率', lead: '做预判时别跳过同类历史成功率这一外部视角。', triggers: ['低成功率领域给出极高预期'], exclusions: ['已有个人历史基准的常规事'], posCase: { title: '零粉丝首篇长文预期一周带来 20 个付费咨询', desc: '忽略冷启动基准率。' }, negCase: { title: '按历史转化率定测试目标', desc: '锚定外部视角。' }, aiRule: '挂账事前忽略同类成功率基准时触发。' }, en: { name: 'Base Rate Neglect', source: 'Kahneman & Tversky (1973)', one: 'Ignoring historical odds in favor of your inside story.', lead: 'Check the outside view before locking expectations.', triggers: ['High confidence in low-base-rate arenas'], exclusions: ['Routine tasks with personal data'], posCase: { title: 'Expecting 20 paid leads from first cold post', desc: 'Ignores base rates.' }, negCase: { title: 'Using past conversion rate to set target', desc: 'Outside view.' }, aiRule: 'Trigger pre-action when base rates are ignored.' }, states: [{ key: 'ignored', tone: 'amber', zh: { label: '忽略基准', caption: '偏重自身内部叙事，未用同类现实成功率校准预期。' }, en: { label: 'Base Ignored', caption: 'Leans on inside story over base rates.' } }] },
        { id: 'naval-leverage', group: 'cost', stages: ['pre', 'post'], tone: 'green', zh: { name: '纳瓦尔杠杆', source: '纳瓦尔·拉维坎特 (2018)', one: '看投入与产出是否脱钩：线性换工时，还是借代码/媒体实现零边际复制', lead: '区分线性工时交换与无需许可的零边际复制杠杆。', triggers: ['把人工交付沉淀为可复用代码、工具或公开内容'], exclusions: ['普通日常琐事不触发'], posCase: { title: '把报价流程做成公开网页工具复用', desc: '产出与工时脱钩。' }, negCase: { title: '纯手工排版私活做完清零', desc: '线性换时。' }, aiRule: '涉及线性工时 vs 零边际复制放大时触发。' }, en: { name: 'Naval Leverage', source: 'Naval Ravikant (2018)', one: 'Whether output decouples from hours via code/media.', lead: 'Separates linear time trades from permissionless leverage.', triggers: ['Turning manual work into reusable code or media'], exclusions: ['Routine errands'], posCase: { title: 'Turning recurring manual work into a script', desc: 'Zero marginal replication.' }, negCase: { title: 'One-off manual formatting', desc: 'Linear time.' }, aiRule: 'Trigger when linear vs permissionless leverage is salient.' }, states: [{ key: 'permissionless', tone: 'green', zh: { label: '无许可杠杆', caption: '借代码、媒体或可复用系统让产出与工时脱钩。' }, en: { label: 'Code/Media', caption: 'Output decouples from hours.' } }, { key: 'linear', tone: 'mid', zh: { label: '线性换时', caption: '产出直接绑定单次工时。' }, en: { label: 'Linear Time', caption: 'Output coupled to hours spent.' } }] },
        { id: 'outcome-bias', group: 'learn', stages: ['post'], tone: 'amber', zh: { name: '结果偏误', source: 'Baron & Hershey (1988) · 安妮·杜克 (2018)', one: '结账时把单次运气当成决策水平：好结果掩盖烂决策，或坏运气否定好方法', lead: '把决策过程质量与单次结果运气拆开看。', triggers: ['靠运气蒙对却归功于眼光，或因意外否定好纪律'], exclusions: ['挂账事前不触发'], posCase: { title: '未做尽调跟风赚钱自评眼光精准', desc: '以成败论。' }, negCase: { title: '严格小预算测试未成仍保留方法换标的', desc: '区分运气。' }, aiRule: '结账复盘区分以成败论与区分运气。' }, en: { name: 'Outcome Bias', source: 'Baron & Hershey (1988) · Annie Duke', one: 'Equating single-run luck with decision quality.', lead: 'Separate decision quality from luck at settlement.', triggers: ['Crediting lucky windfalls to skill'], exclusions: ['Pre-action stage'], posCase: { title: 'Lucky unresearched bet rated as skill', desc: 'Resulting.' }, negCase: { title: 'Kept sound process after a capped miss', desc: 'Luck split.' }, aiRule: 'Post-settlement: tag resulting vs separated.' }, states: [{ key: 'resulting', tone: 'amber', zh: { label: '以成败论', caption: '把单次运气直接等同于决策质量。' }, en: { label: 'Resulting', caption: 'Equates single outcome with decision quality.' } }, { key: 'separated', tone: 'green', zh: { label: '区分运气', caption: '把决策质量与单次运气拆开看。' }, en: { label: 'Luck Split', caption: 'Separates process quality from luck.' } }] },
        { id: 'map-territory', group: 'other', stages: ['pre', 'post'], tone: 'amber', zh: { name: '地图不是疆域', source: '阿尔弗雷德·柯日布斯基 (1931)', one: '别把语言里的逻辑自洽、计划书或他人评价，当成真实世界本身', lead: '地图与疆域撞车时，该改的是地图而不是抱怨现实。', triggers: ['靠纸面自洽断言现实成立，或事后怪市场不懂'], exclusions: ['已直面一线真实反馈的实验不触发'], posCase: { title: '闭门写 30 页计划书未访谈真实买家，无人问津怪市场', desc: '以图代境。' }, negCase: { title: '发极简原型收冷淡反馈后立刻砍功能', desc: '以境校图。' }, aiRule: '把纸面推演当现实或护着旧理论否定一线反馈时触发。' }, en: { name: 'Map vs. Territory', source: 'Alfred Korzybski (1931)', one: 'Never mistake a coherent plan for reality itself.', lead: 'When map and reality collide, update the map.', triggers: ['Paper logic substituted for real feedback'], exclusions: ['Direct real-world trials'], posCase: { title: '30-page plan without talking to buyers', desc: 'Map trap.' }, negCase: { title: 'Cut features after 5 cold user replies', desc: 'Territory check.' }, aiRule: 'Trigger when verbal coherence substitutes for reality.' }, states: [{ key: 'map-trap', tone: 'amber', zh: { label: '以图代境', caption: '把纸面逻辑当成现实本身，或拿旧地图否定真实反馈。' }, en: { label: 'Map Trap', caption: 'Mistakes verbal coherence for reality.' } }] },
        { id: 'speech-act', group: 'other', stages: ['pre', 'post'], tone: 'amber', zh: { name: '言语行为', source: 'J.L. 奥斯汀 (1962) · 概念偷换与移动球门', one: '拆穿两种语言伪装：事前把表态当行动，事后靠偷换定义移动球门', lead: '语言立下契约，事前防宣誓代行，事后防改口自判成功。', triggers: ['事前停留在立 flag，或事后偷换原定标准自判成功'], exclusions: ['动作具体且前后标准一致不触发'], posCase: { title: '预判卖 10 份只卖 1 份却自评收获思考算对了', desc: '移动球门。' }, negCase: { title: '未达 10 份干脆判错并记录定价问题', desc: '契约一致。' }, aiRule: '事前标表态代行，事后标移动球门。' }, en: { name: 'Speech Act & Goalposts', source: 'J.L. Austin (1962)', one: 'Mistaking vows for action or shifting definitions after a miss.', lead: 'Keep verbal contracts concrete before and honest after.', triggers: ['Vague vows pre-action or redefined success post-action'], exclusions: ['Concrete consistent criteria'], posCase: { title: 'Predicted 10 sales, got 1, claimed win for clarity', desc: 'Moved goalposts.' }, negCase: { title: 'Missed 10 sales, marked miss honestly', desc: 'Consistent contract.' }, aiRule: 'Pre: vow-as-action; post: moved-goalposts.' }, states: [{ key: 'vow-as-action', tone: 'amber', zh: { label: '表态代行', caption: '把宣誓或立 flag 当成了真实行动。' }, en: { label: 'Vow as Act', caption: 'Treats declarations as execution.' } }, { key: 'moved-goalposts', tone: 'amber', zh: { label: '移动球门', caption: '事后偷换原定标准把未达标改口成成功。' }, en: { label: 'Goalpost Shift', caption: 'Redefines success to mask a miss.' } }] },
      ],
    }
    let liveModelsCatalog = FALLBACK_MODELS

    const modelStateLabel = (m, lang = 'zh') => {
      if (!m) return ''
      const pool = (liveModelsCatalog && liveModelsCatalog.models) || FALLBACK_MODELS.models || []
      const def = pool.find(x => x.id === m.id) || (FALLBACK_MODELS.models || []).find(x => x.id === m.id)
      const st = def && (def.states || []).find(s => s.key === m.state)
      if (st) {
        const loc = lang === 'en' ? (st.en && st.en.label) : (st.zh && st.zh.label)
        if (loc) return loc
      }
      return lang === 'en' ? (m.labelEn || m.labelZh || m.id) : (m.labelZh || m.id)
    }

    const billsForModel = (bills, modelId) => {
      const list = (bills || []).filter(b => b.status !== 'void' && b.status !== 'draft' && ((b.evaluation && b.evaluation.evalStatus === 'valid') || b.reconcile))
      if (modelId === 'decision-quad') return list
      return list.filter(b => {
        const ev = b.evaluation || {}
        const rc = b.reconcile || {}
        const hitRc = Array.isArray(rc.models) && rc.models.some(x => x && x.id === modelId)
        if (hitRc) return true
        if (Array.isArray(ev.models)) return ev.models.some(x => x && x.id === modelId)
        if (modelId === 'fragility') return Boolean(ev.fragility)
        if (modelId === 'fat-tail') return Boolean(ev.domain && ev.domain !== '薄尾')
        return false
      })
    }

    const matchStageGroup = (m, gKey) => {
      if (Array.isArray(m.stages) && (gKey === 'pre' || gKey === 'post')) return m.stages.includes(gKey)
      return m.group === gKey
    }

    function ModelsScreen({ catalog, bills, lang, activeGroup, onGroupChange, onOpenModel }) {
      const en = lang === 'en'
      const groups = catalog.groups || []
      const bases = Array.isArray(catalog.bases) && catalog.bases.length ? catalog.bases : (catalog.base ? [catalog.base] : [])
      const models = catalog.models || []
      const totalCnt = bases.length + models.length
      const groupsToShow = activeGroup === 'all' ? groups : groups.filter(g => g.key === activeGroup)
      const chev = h('svg', { width: 13, height: 13, viewBox: '0 0 16 16', fill: 'none', style: { color: 'var(--dim)' } },
        h('path', { d: 'M6 3.5L10.5 8L6 12.5', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round', strokeLinejoin: 'round' }))

      return h('div', null,
        h('div', { className: 'cb-mdl-pills' },
          h('button', {
            type: 'button',
            className: 'cb-mdl-pill' + (activeGroup === 'all' ? ' on' : ''),
            onClick: () => onGroupChange('all'),
          }, `${tr(lang, 'modelsAll')} ${totalCnt}`),
          groups.map(g => {
            const cnt = models.filter(m => matchStageGroup(m, g.key)).length
            return h('button', {
              key: g.key,
              type: 'button',
              className: 'cb-mdl-pill' + (activeGroup === g.key ? ' on' : ''),
              onClick: () => onGroupChange(g.key),
            }, `${en ? g.en : g.zh} ${cnt}`)
          })),

        activeGroup === 'all' && bases.length ? h(React.Fragment, null,
          h('div', { className: 'cb-mdl-sec' },
            h('span', null, tr(lang, 'baseModelSec')),
            h('span', { className: 'cb-mono' }, String(bases.length))),
          bases.map((bItem, bIdx) => {
            const bText = bItem && (bItem[lang] || bItem.zh)
            if (!bText) return null
            const defaultState = 'cu'
            return h('button', {
              key: bItem.id,
              type: 'button',
              className: 'cb-mdl-base',
              style: bIdx < bases.length - 1 ? { marginBottom: '10px' } : undefined,
              onClick: () => onOpenModel(bItem.id),
            },
              h('div', { className: 'cb-mdl-base-ico' }, h(ModelGlyph, { id: bItem.id, stateKey: defaultState, tone: 'green' })),
              h('div', { className: 'cb-mdl-base-main' },
                h('div', { className: 'cb-mdl-base-top' },
                  h('span', { className: 'cb-mdl-base-name' }, bText.name),
                  bText.tag ? h('span', { className: 'cb-mdl-base-tag' }, bText.tag) : null),
                h('div', { className: 'cb-mdl-base-desc' }, bText.one)))
          })) : null,

        groupsToShow.map(g => {
          const items = models.filter(m => matchStageGroup(m, g.key))
          if (!items.length) return null
          return h('div', { key: g.key, className: 'cb-mdl-grp' },
            h('div', { className: 'cb-mdl-sec' },
              h('span', null, en ? g.en : g.zh),
              h('span', { className: 'cb-mono' }, items.length)),
            h('div', { className: 'cb-mdl-list' },
              items.map(m => {
                const txt = m[lang] || m.zh
                const hits = billsForModel(bills, m.id).length
                const st0 = (m.states && m.states[0]) || {}
                return h('button', {
                  key: `${g.key}-${m.id}`,
                  type: 'button',
                  className: 'cb-mdl-row',
                  onClick: () => onOpenModel(m.id),
                },
                  h('span', { className: 'cb-mdl-ico' }, h(ModelGlyph, { id: m.id, stateKey: st0.key, tone: m.tone })),
                  h('span', { className: 'cb-mdl-main' },
                    h('div', { className: 'cb-mdl-name' }, txt.name),
                    h('div', { className: 'cb-mdl-one' }, txt.one)),
                  h('span', { className: 'cb-mdl-r' },
                    hits > 0 ? h('span', { className: 'cb-mdl-hit cb-mono' }, hits) : null,
                    chev))
              })))
        }))
    }

    function ModelDetailScreen({ catalog, modelId, bills, lang, backLabel, onBack, onOpenBill }) {
      const en = lang === 'en'
      const bases = Array.isArray(catalog.bases) && catalog.bases.length ? catalog.bases : (catalog.base ? [catalog.base] : [])
      const baseHit = bases.find(b => b && b.id === modelId) || null
      const isBase = Boolean(baseHit)
      const item = baseHit || (catalog.models || []).find(m => m.id === modelId)
      const [stIdx, setStIdx] = useState(0)
      const [showRule, setShowRule] = useState(false)

      useEffect(() => { setStIdx(0); setShowRule(false) }, [modelId])

      if (!item) return null
      const txt = item[lang] || item.zh
      const states = Array.isArray(item.states) ? item.states : []
      const st = states[stIdx] || states[0] || { key: '', tone: item.tone || 'ink', zh: { label: txt.name, caption: '' }, en: { label: txt.name, caption: '' } }
      const stTxt = st[lang] || st.zh || {}
      const grp = (catalog.groups || []).find(g => g.key === item.group)
      const grpLabel = isBase
        ? tr(lang, 'baseModelSec')
        : (grp ? (en ? grp.en : grp.zh) : '')
      const stgs = Array.isArray(item.stages) ? item.stages : []
      const stageBadge = isBase
        ? tr(lang, 'stageBothShort')
        : (stgs.includes('pre') && stgs.includes('post')
          ? tr(lang, 'stageBothShort')
          : stgs.includes('post')
            ? tr(lang, 'stagePostShort')
            : stgs.includes('pre')
              ? tr(lang, 'stagePreShort')
              : '')
      const matched = billsForModel(bills, item.id).slice(0, 12)

      const hitStateOf = b => {
        const rc = b.reconcile || {}
        const ev = b.evaluation || {}
        if (item.id === 'decision-quad') {
          const coord = typeof rc.inputControllable === 'boolean'
            ? { inputControllable: rc.inputControllable, resultPredictable: rc.resultPredictable === true }
            : ev
          if (typeof coord.inputControllable !== 'boolean') return null
          const q = quadMetaOf(coord)
          const qSt = (item.states || []).find(x => x.key === q.key)
          const lbl = qSt ? ((qSt[lang] || qSt.zh || {}).label || '') : ''
          return lbl ? { label: lbl, tone: qSt.tone || 'ink' } : null
        }
        const fromRc = Array.isArray(rc.models) ? rc.models.find(x => x && x.id === item.id) : null
        const fromEv = Array.isArray(ev.models) ? ev.models.find(x => x && x.id === item.id) : null
        const hit = fromRc || fromEv
        if (hit) return { label: modelStateLabel(hit, lang), tone: hit.tone || 'ink' }
        if (item.id === 'fragility' && ev.fragility) {
          const t = ev.fragility === '反脆弱' ? 'green' : ev.fragility === '脆弱' ? 'red' : 'ink'
          return { label: fragLabel(lang, ev.fragility), tone: t }
        }
        if (item.id === 'fat-tail' && ev.domain) {
          const t = ev.domain === '右肥尾' ? 'green' : (ev.domain === '左肥尾' || ev.domain === '双侧肥尾') ? 'red' : 'ink'
          return { label: domainLabel(lang, ev.domain), tone: t }
        }
        return null
      }

      const stTag = b => {
        if (b.status === 'open') return [tr(lang, 'open'), 'var(--amberBg)', 'var(--amberInk)']
        if (b.status === 'skipped') return [tr(lang, 'skipped'), 'var(--fill2)', 'var(--mid)']
        if (b.verdict === 'win') return [tr(lang, 'win'), 'var(--greenBg)', 'var(--green)']
        return [tr(lang, 'lose'), 'var(--redBg)', 'var(--red)']
      }

      return h('div', null,
        h('div', { style: { marginBottom: '12px' } },
          h('button', { type: 'button', className: 'cb-back', onClick: onBack }, backLabel || tr(lang, 'backModels'))),
        h('article', { className: 'cb-mdl-card' },
          h('div', { className: 'cb-mdl-stage' },
            h('div', { className: 'cb-mdl-stage-top' },
              h('span', { className: 'cb-mdl-bk' }, tr(lang, 'stageLbl')),
              states.length > 1 ? h('div', { className: 'cb-mdl-seg' },
                states.map((s, i) => h('button', {
                  key: s.key,
                  type: 'button',
                  className: 'cb-mdl-segb' + (i === stIdx ? ' on' : ''),
                  onClick: () => setStIdx(i),
                }, ((s[lang] || s.zh) || {}).label))) : null),
            h('div', { className: 'cb-mdl-vis' },
              h(ModelStageArt, { id: item.id, stateKey: st.key, tone: st.tone }),
              h('div', { className: 'cb-mdl-chip', style: { color: toneVar(st.tone) } },
                h(ModelGlyph, { id: item.id, stateKey: st.key, tone: st.tone }),
                h('span', null, stTxt.label)),
              stTxt.caption ? h('div', { className: 'cb-mdl-cap' }, stTxt.caption) : null)),

          h('div', { className: 'cb-mdl-body' },
            h('div', null,
              h('div', { className: 'cb-mdl-meta' },
                grpLabel ? h('span', { className: 'cb-mdl-mtag' }, grpLabel) : null,
                stageBadge ? h('span', { className: 'cb-mdl-mtag' }, stageBadge) : null,
                txt.source ? h('span', null, txt.source) : null),
              h('h1', { className: 'cb-mdl-title' }, txt.name),
              h('p', { className: 'cb-mdl-lead' }, txt.lead)),

            Array.isArray(txt.triggers) && txt.triggers.length ? h('div', { className: 'cb-mdl-box' },
              h('div', { className: 'cb-mdl-bk' }, h('span', { className: 'cb-mdl-dot g' }), tr(lang, 'whenTrigger')),
              h('ul', { className: 'cb-mdl-ul' }, txt.triggers.map((s, i) => h('li', { key: i }, s)))) : null,

            Array.isArray(txt.exclusions) && txt.exclusions.length ? h('div', { className: 'cb-mdl-box alt' },
              h('div', { className: 'cb-mdl-bk' }, h('span', { className: 'cb-mdl-dot r' }), tr(lang, 'whenExclude')),
              h('ul', { className: 'cb-mdl-ul' }, txt.exclusions.map((s, i) => h('li', { key: i }, s)))) : null,

            (txt.posCase || txt.negCase) ? h('div', { style: { display: 'flex', flexDirection: 'column', gap: '8px' } },
              h('div', { className: 'cb-mdl-bk' }, tr(lang, 'casesSec')),
              txt.posCase ? h('div', { className: 'cb-mdl-case' },
                h('span', { className: 'cb-mdl-ctag pos' }, tr(lang, 'posCaseTag')),
                h('div', { className: 'cb-mdl-cq' }, txt.posCase.title),
                h('div', { className: 'cb-mdl-ca' }, txt.posCase.desc)) : null,
              txt.negCase ? h('div', { className: 'cb-mdl-case' },
                h('span', { className: 'cb-mdl-ctag neg' }, tr(lang, 'negCaseTag')),
                h('div', { className: 'cb-mdl-cq' }, txt.negCase.title),
                h('div', { className: 'cb-mdl-ca' }, txt.negCase.desc)) : null) : null,

            h('div', { style: { display: 'flex', flexDirection: 'column', gap: '6px' } },
              h('div', { className: 'cb-mdl-bk' }, `${tr(lang, 'matchedBills')} (${matched.length})`),
              matched.length ? matched.map(b => {
                const [lbl, bgc, col] = stTag(b)
                const hs = hitStateOf(b)
                return h('button', {
                  key: b.id,
                  type: 'button',
                  className: 'cb-mdl-brow',
                  onClick: () => onOpenBill(b.id),
                },
                  h('span', { className: 'cb-mdl-brow-l' },
                    h('span', { className: 'cb-mono', style: { fontSize: '11px', color: 'var(--dim)', flex: 'none' } }, '#BG-' + codeOf(b)),
                    h('span', { className: 'cb-mdl-btxt' }, b.claim)),
                  h('span', { style: { display: 'inline-flex', alignItems: 'center', gap: '6px', flex: 'none' } },
                    hs ? h('span', { style: { fontSize: '11px', fontWeight: 500, color: toneVar(hs.tone) } }, hs.label) : null,
                    h('span', { style: { fontSize: '11px', padding: '1px 8px', borderRadius: '9999px', background: bgc, color: col } }, lbl)))
              }) : h('div', { style: { fontSize: '12px', color: 'var(--dim)', padding: '6px 2px' } }, tr(lang, 'emptyMatched'))),

            txt.aiRule ? h('div', null,
              h('button', {
                type: 'button',
                className: 'cb-mdl-fold',
                onClick: () => setShowRule(v => !v),
              },
                h('span', null, tr(lang, 'aiRuleToggle')),
                h('span', null, showRule ? tr(lang, 'collapse') : tr(lang, 'expand'))),
              showRule ? h('div', { className: 'cb-mdl-fold-body' }, txt.aiRule) : null) : null)))
    }

    /* =========================================================================
       12. 主应用容器
       ========================================================================= */
    function Engine() {
      const initRef = useRef(null)
      if (!initRef.current) initRef.current = loadInit()
      const [db, setDb] = useState(initRef.current.db)
      const [prefs, setPrefs] = useState(loadPrefs)
      const [sysDark, setSysDark] = useState(() => {
        try { return Boolean(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) } catch { return true }
      })
      const [view, setView] = useState({ k: 'list' })
      const [sortMode, setSortMode] = useState('status')
      const [reviewFilter, setReviewFilter] = useState(null)
      const [modelsCatalog, setModelsCatalog] = useState(FALLBACK_MODELS)
      const [modelGroup, setModelGroup] = useState('all')
      const [formKey, setFormKey] = useState(0)
      const [editDraftId, setEditDraftId] = useState(null)
      const [drawerOpen, setDrawerOpen] = useState(false)
      const [tick, setTick] = useState(0)
      const saveTimer = useRef(null)
      const hydratedRef = useRef(false)
      const bootAt = useRef(Date.now())
      const touchStart = useRef(null)
      const rootRef = useRef(null)
      const fileInputRef = useRef(null)
      const filePickCbRef = useRef(null)

      const pickFiles = useCallback(cb => {
        filePickCbRef.current = cb
        if (fileInputRef.current) fileInputRef.current.click()
      }, [])

      useEffect(() => {
        if (!window.matchMedia) return
        const mq = window.matchMedia('(prefers-color-scheme: dark)')
        const onChange = e => setSysDark(Boolean(e.matches))
        if (mq.addEventListener) mq.addEventListener('change', onChange)
        else if (mq.addListener) mq.addListener(onChange)
        return () => {
          if (mq.removeEventListener) mq.removeEventListener('change', onChange)
          else if (mq.removeListener) mq.removeListener(onChange)
        }
      }, [])

      const theme = prefs.themeMode === 'system' ? (sysDark ? 'dark' : 'light') : prefs.themeMode
      const lang = prefs.lang || 'zh'
      const t = T[theme]

      useEffect(() => {
        try { localStorage.setItem(THEME_KEY, theme) } catch {}
      }, [theme])

      const updatePrefs = useCallback(patch => {
        setPrefs(cur => {
          const next = { ...cur, ...patch }
          savePrefs(next)
          return next
        })
      }, [])

      const backup = useCallback((next, opts = {}) => {
        if (!hydratedRef.current && !opts.immediate) return
        if (saveTimer.current) clearTimeout(saveTimer.current)
        const run = () => {
          api('/cognitive-bill-api/save', {
            bills: next.bills,
            allowEmpty: Boolean(opts.allowEmpty),
          }).catch(() => {})
        }
        if (opts.immediate) {
          run()
        } else {
          saveTimer.current = setTimeout(run, 900)
        }
      }, [])

      // 启动时从本机 bills.jsonl 恢复数据，避免换端口或清缓存导致账本归零
      useEffect(() => {
        let alive = true
        apiGet('/cognitive-bill-api/load').then(r => {
          if (!alive) return
          if (r && r.ok && r.exists && Array.isArray(r.bills) && r.bills.length > 0) {
            setDb(cur => {
              const diskIds = new Set(r.bills.map(b => b.id))
              const needRestore = !initRef.current.hasLocalRecord
                || cur.bills.length === 0
                || (r.bills.length > cur.bills.length && cur.bills.every(b => diskIds.has(b.id)))
              if (!needRestore) return cur
              const maxNo = r.bills.reduce((m, b) => Math.max(m, Number(b.no) || 0), cur.meta.seq || 0)
              const next = {
                ...cur,
                bills: r.bills,
                meta: { ...cur.meta, seq: maxNo, migratedV2Clean: true },
              }
              save(next)
              return next
            })
          }
          hydratedRef.current = true
          if (initRef.current && initRef.current.migrated && initRef.current.db.bills.length > 0) {
            backup(initRef.current.db, { immediate: true })
          }
        }).catch(() => {
          if (alive) hydratedRef.current = true
        })
        return () => { alive = false }
      }, [backup])

      // 启动时拉取单一真相决策模型库（skills/models.json），未重启后端时无缝保留本地兜底
      useEffect(() => {
        let alive = true
        apiGet('/cognitive-bill-api/models').then(r => {
          if (alive && r && r.ok && Array.isArray(r.models) && r.models.length > 0) {
            const nextCat = {
              version: r.version || 1,
              groups: r.groups || FALLBACK_MODELS.groups,
              base: r.base || FALLBACK_MODELS.base,
              bases: Array.isArray(r.bases) && r.bases.length ? r.bases : (r.base ? [r.base] : [FALLBACK_MODELS.base]),
              models: r.models,
            }
            liveModelsCatalog = nextCat
            setModelsCatalog(nextCat)
          }
        }).catch(() => {})
        return () => { alive = false }
      }, [])

      // 切换视图时滚动回顶部
      useEffect(() => {
        if (rootRef.current) rootRef.current.scrollTop = 0
      }, [view.k, view.id])

      const patchBill = useCallback((billId, patch) => {
        setDb(cur => {
          const bills = cur.bills.map(b => (b.id === billId
            ? { ...b, ...(typeof patch === 'function' ? patch(b) : patch) }
            : b))
          const next = { ...cur, bills }
          save(next)
          backup(next)
          return next
        })
      }, [backup])

      const deleteBill = useCallback((billId, from) => {
        setDb(cur => {
          const bills = cur.bills.filter(b => b.id !== billId)
          const next = { ...cur, bills }
          save(next)
          backup(next, { immediate: true, allowEmpty: bills.length === 0 })
          return next
        })
        api('/cognitive-bill-api/delete-files', { billId }).catch(() => {})
        setView({ k: from === 'review' ? 'review' : from === 'model' ? 'models' : 'list' })
      }, [backup])

      const requestAudit = useCallback((b, initialPatch) => {
        patchBill(b.id, {
          ...(initialPatch || {}),
          auditPending: true, auditFailed: false, auditError: '',
          auditDraft: '', auditPhase: 'read', pendingAt: Date.now(),
        })
        const st = b.settle || {}
        const payload = {
          billId: b.id,
          claim: b.claim,
          stake: b.stake,
          evaluation: b.evaluation || null,
          verdict: b.verdict || null,
          lang,
          includeEvidence: prefs.evidenceImages === true,
          settle: { text: st.text || '', links: st.links || [], files: st.files || [] },
        }
        let draft = ''
        let lastFlush = 0
        let finished = false
        const flush = force => {
          const now = Date.now()
          if (!force && now - lastFlush < 80) return
          lastFlush = now
          patchBill(b.id, { auditDraft: draft })
        }
        const ok = reconcile => {
          if (finished) return
          finished = true
          patchBill(b.id, {
            reconcile, auditPending: false, auditFailed: false,
            auditError: '', auditDraft: '', auditPhase: '',
          })
        }
        const fail = msg => {
          if (finished) return
          finished = true
          patchBill(b.id, {
            auditPending: false, auditFailed: true,
            auditError: String(msg || ''), auditDraft: '', auditPhase: '',
          })
        }
        const plain = () => {
          api('/cognitive-bill-api/skill-b', payload).then(r => {
            if (r && r.ok && r.reconcile) ok(r.reconcile)
            else fail((r && r.error) || '')
          }).catch(e => fail(String((e && e.message) || e)))
        }
        let gotDelta = false
        apiStream('/cognitive-bill-api/skill-b', payload, (ev, p) => {
          if (ev === 'phase') patchBill(b.id, { auditPhase: p.phase || '' })
          else if (ev === 'delta') {
            gotDelta = true
            draft += String(p.text || '')
            flush(false)
          } else if (ev === 'done' && p.reconcile) {
            draft = ''
            ok(p.reconcile)
          } else if (ev === 'error') {
            fail(p.error || '')
          }
        }).catch(() => {
          // 流式不可用且尚未产生任何增量时，退回一次性请求
          if (!finished && !gotDelta) plain()
          else if (!finished) fail('stream-interrupted')
        }).then(() => {
          // 流正常结束但没收到 done（例如后端返回了普通 JSON）
          if (finished) return
          if (!gotDelta) plain()
          else fail('stream-incomplete')
        })
      }, [patchBill, lang])

      // 识别统计：按天累计门禁结论（v 通过 / i 要素残缺 / o 非行动预判 / d 自动删除）
      // 识别统计：既存本地，也落盘 stats.json（换设备 / 清缓存不丢）
      const gateSyncRef = useRef(null)
      const pushGateStats = useCallback(gate => {
        if (gateSyncRef.current) clearTimeout(gateSyncRef.current)
        gateSyncRef.current = setTimeout(() => {
          api('/cognitive-bill-api/stats', { gate }).catch(() => {})
        }, 1200)
      }, [])

      const bumpGate = useCallback(kind => {
        const key = yymmdd(Date.now())
        setDb(cur => {
          const gate = { ...(cur.meta.gate || {}) }
          const day = { v: 0, i: 0, o: 0, d: 0, ...(gate[key] || {}) }
          day[kind] = (day[kind] || 0) + 1
          gate[key] = day
          const next = { ...cur, meta: { ...cur.meta, gate } }
          save(next)
          backup(next)
          pushGateStats(gate)
          return next
        })
      }, [backup, pushGateStats])

      // 启动时把磁盘上的统计并回本地（按天取较大值，计数器只增不减）
      useEffect(() => {
        let alive = true
        apiGet('/cognitive-bill-api/stats').then(r => {
          if (!alive || !r || !r.ok || !r.gate) return
          const disk = r.gate
          if (!Object.keys(disk).length) return
          setDb(cur => {
            const gate = { ...(cur.meta.gate || {}) }
            Object.keys(disk).forEach(k => {
              const a = { v: 0, i: 0, o: 0, d: 0, ...(gate[k] || {}) }
              const b = { v: 0, i: 0, o: 0, d: 0, ...(disk[k] || {}) }
              gate[k] = { v: Math.max(a.v, b.v), i: Math.max(a.i, b.i), o: Math.max(a.o, b.o), d: Math.max(a.d, b.d) }
            })
            const next = { ...cur, meta: { ...cur.meta, gate } }
            save(next)
            return next
          })
        }).catch(() => {})
        return () => { alive = false }
      }, [])

      /* 挂账洞察通道：草稿与历史账单共用。
         请求由 App 层持有、只按 bill.id 回写，所以切换任何页面都不会中断或丢结果。 */
      const runAnchor = useCallback((bill, opts = {}) => {
        if (!bill || !bill.id) return
        const isDraft = bill.status === 'draft'
        const isReeval = opts.reeval === true
        patchBill(bill.id, {
          anchorPending: true, anchorFailed: false, anchorError: '',
          anchorDraft: '', anchorPhase: 'gate', pendingAt: Date.now(),
          expireAt: null,
        })
        const payload = {
          claim: bill.claim,
          stake: bill.stake,
          frontControllable: stakesJudge(bill.stake).ok,
          lang,
          reeval: isReeval,
        }
        let draft = ''
        let lastFlush = 0
        let finished = false
        const flush = force => {
          const now = Date.now()
          if (!force && now - lastFlush < 80) return
          lastFlush = now
          patchBill(bill.id, { anchorDraft: draft })
        }
        const done = ev => {
          if (finished) return
          finished = true
          if (ev && ev.evalStatus === 'valid') {
            const finalCtrl = Boolean(ev.inputControllable)
            const normalized = { ...ev, inputControllable: finalCtrl }
            // 过门禁即入账
            patchBill(bill.id, {
              evaluation: normalized, anchorPending: false, anchorFailed: false,
              anchorError: '', anchorDraft: '', anchorPhase: '',
              expireAt: null,
              ...(isDraft ? { status: 'open' } : {}),
            })
            if (!isReeval) bumpGate('v')
          } else if (isDraft) {
            // 草稿没过门禁：内容保留在草稿区里，等用户改写入账或放弃
            patchBill(bill.id, {
              evaluation: ev || null, anchorPending: false, anchorFailed: false,
              anchorError: '', anchorDraft: '', anchorPhase: '',
              expireAt: Date.now() + AUTO_DEL_MS,
            })
            if (!isReeval) bumpGate(ev && ev.evalStatus === 'out_of_scope' ? 'o' : 'i')
          } else {
            patchBill(bill.id, {
              evaluation: ev || null, anchorPending: false, anchorFailed: true,
              anchorError: 'gate-blocked', anchorDraft: '', anchorPhase: '',
            })
          }
        }
        const fail = msg => {
          if (finished) return
          finished = true
          patchBill(bill.id, {
            anchorPending: false, anchorFailed: true,
            anchorError: String(msg || ''), anchorDraft: '', anchorPhase: '',
          })
        }
        const plain = () => {
          api('/cognitive-bill-api/skill-a', payload).then(r => {
            if (r && r.ok && r.evaluation) done(r.evaluation)
            else fail((r && r.error) || 'unparsed')
          }).catch(e => fail(String((e && e.message) || e)))
        }
        let gotDelta = false
        apiStream('/cognitive-bill-api/skill-a', payload, (ev, p) => {
          if (ev === 'phase') patchBill(bill.id, { anchorPhase: p.phase || '' })
          else if (ev === 'delta') {
            gotDelta = true
            draft += String(p.text || '')
            flush(false)
          } else if (ev === 'done' && p.evaluation) {
            draft = ''
            done(p.evaluation)
          } else if (ev === 'error') {
            fail(p.error || '')
          }
        }).catch(() => {
          if (!finished && !gotDelta) plain()
          else if (!finished) fail('stream-interrupted')
        }).then(() => {
          if (finished) return
          if (!gotDelta) plain()
          else fail('stream-incomplete')
        })
      }, [patchBill, lang, bumpGate])

      const reInsightBill = useCallback((bill, opts) => {
        if (!bill) return
        if (opts && opts.anchor) runAnchor(bill, { reeval: true })
        if (opts && opts.audit && bill.settle) requestAudit(bill)
      }, [runAnchor, requestAudit])

      const commitBill = useCallback((d, ev, opts = {}) => {
        const now = Date.now()
        const billId = id()
        const asDraft = opts.draft === true
        const timeEstimated = Boolean(d.stake && d.stake.timeMode === 'locked')
        const dueAt = endOfDayAfter(now, timeEstimated ? d.stake.days : FALLBACK_DAYS)
        setDb(cur => {
          const nextNo = (cur.meta.seq || 0) + 1
          const code = nextDayCode(now, cur.bills)
          const bill = {
            id: billId,
            no: nextNo,
            code,
            claim: d.claim,
            stake: d.stake,
            evaluation: ev || null,
            anchor: null,
            status: asDraft ? 'draft' : 'open',
            createdAt: now,
            dueAt,
            timeEstimated,
            settle: null, reconcile: null, verdict: null,
            ...(asDraft ? {
              anchorPending: true, anchorFailed: false, anchorError: '',
              anchorDraft: '', anchorPhase: 'gate', pendingAt: now,
            } : {}),
          }
          const next = { ...cur, bills: [bill, ...cur.bills], meta: { ...cur.meta, seq: nextNo } }
          save(next)
          backup(next, { immediate: true })
          return next
        })
        return billId
      }, [backup])

      const aiEnabled = prefs.aiEnabled !== false

      /* 提交：先把填好的内容立刻落盘成账单（草稿态），AI 洞察在后台补。
         用户提交完就能离开，切页、刷新、开别的账单都不会再丢内容。 */
      const submitBill = d => {
        setFormKey(k => k + 1)
        if (!aiEnabled) {
          const billId = commitBill(d, null)
          setEditDraftId(null)
          setView({ k: 'bill', id: billId, from: 'list' })
          return
        }
        const editingId = editDraftId
        if (editingId) {
          // 改写已有草稿：原地更新同一张单，不新增编号
          const timeEstimated = Boolean(d.stake && d.stake.timeMode === 'locked')
          const dueAt = endOfDayAfter(Date.now(), timeEstimated ? d.stake.days : FALLBACK_DAYS)
          patchBill(editingId, {
            claim: d.claim, stake: d.stake, dueAt, timeEstimated,
            evaluation: null, anchorFailed: false, anchorError: '', expireAt: null,
          })
          setEditDraftId(null)
          setView({ k: 'bill', id: editingId, from: 'list' })
          runAnchor({ id: editingId, claim: d.claim, stake: d.stake, status: 'draft' })
          return
        }
        const billId = commitBill(d, null, { draft: true })
        setView({ k: 'bill', id: billId, from: 'list' })
        runAnchor({ id: billId, claim: d.claim, stake: d.stake, status: 'draft' })
      }

      // 改写入账：带着草稿内容回表单，提交时原地更新这张草稿
      const editDraft = bill => {
        if (!bill) return
        setEditDraftId(bill.id)
        setFormKey(k => k + 1)
        setView({ k: 'new' })
      }

      const settleBill = (bill, payload) => {
        const settleData = { text: payload.text, links: payload.links, files: payload.files, at: payload.at }
        const settledPatch = {
          status: 'settled',
          settledAt: Date.now(),
          settle: settleData,
          verdict: payload.verdict,
        }
        if (!aiEnabled) {
          patchBill(bill.id, settledPatch)
        } else {
          requestAudit({ ...bill, settle: settleData, verdict: payload.verdict }, settledPatch)
        }
        setView(cur => ({ k: 'bill', id: bill.id, from: cur.from || 'list' }))
      }

      const openNewBill = () => {
        setEditDraftId(null)
        setFormKey(k => k + 1)
        setView({ k: 'new' })
      }

      // 门禁未过的草稿到点自动删除（不跳转、不打断当前页面，除非正看着这张单）
      const dropDraft = useCallback(billId => {
        setDb(cur => {
          const bills = cur.bills.filter(b => b.id !== billId)
          const next = { ...cur, bills }
          save(next)
          backup(next, { immediate: true, allowEmpty: bills.length === 0 })
          return next
        })
        api('/cognitive-bill-api/delete-files', { billId }).catch(() => {})
        setView(cur => (cur.k === 'bill' && cur.id === billId ? { k: 'list' } : cur))
        bumpGate('d')
      }, [backup, bumpGate])

      // 上一次会话遗留的 pending 一定是断掉的请求（刷新/重启/切走插件都会中断流）：
      // 草稿自动续跑（用户不需要看到"失败"），其余账单收成失败态并保留重试入口；
      // 本会话内启动的请求（pendingAt > bootAt）不动。
      useEffect(() => {
        const boot = bootAt.current
        db.bills.forEach(b => {
          // 历史无期限单：按开单日 + 3 天补封账日（否则永远不结账）
          if (b.status === 'open' && !b.dueAt) {
            patchBill(b.id, { dueAt: endOfDayAfter(b.createdAt || Date.now(), FALLBACK_DAYS), timeEstimated: false })
            return
          }
          // 门禁未过的草稿：补齐自动删除时间戳（老草稿按当前时刻起算）
          if (b.status === 'draft' && b.evaluation && b.evaluation.evalStatus !== 'valid' && !b.expireAt && !b.anchorPending) {
            patchBill(b.id, { expireAt: Date.now() + AUTO_DEL_MS })
            return
          }
          if (!(b.anchorPending || b.auditPending)) return
          if ((b.pendingAt || 0) > boot) return
          // 草稿期被中断：直接续跑一次，不落到失败态
          if (b.status === 'draft' && b.anchorPending && !b.auditPending) {
            runAnchor(b, { reeval: false })
            return
          }
          const patch = {}
          if (b.anchorPending) {
            patch.anchorPending = false
            patch.anchorFailed = true
            patch.anchorError = b.anchorError || 'stream-interrupted'
            patch.anchorDraft = ''
            patch.anchorPhase = ''
          }
          if (b.auditPending) {
            patch.auditPending = false
            patch.auditFailed = true
            patch.auditError = b.auditError || 'stream-interrupted'
          }
          patch.auditDraft = ''
          patch.auditPhase = ''
          patchBill(b.id, patch)
        })
      }, [db.bills, patchBill, runAnchor])

      // 到点自动删除门禁未过的草稿（只在存在带倒计时的草稿时跑秒表）
      useEffect(() => {
        if (!db.bills.some(b => b.status === 'draft' && b.expireAt)) return undefined
        const timer = setInterval(() => {
          const now = Date.now()
          db.bills.forEach(b => {
            if (b.status !== 'draft' || !b.expireAt || now < b.expireAt) return
            dropDraft(b.id)
          })
        }, 1000)
        return () => clearInterval(timer)
      }, [db.bills, dropDraft])

      // 定时轻扫，确保页面长期打开跨过 23:59 也能自动判逃单
      useEffect(() => {
        const timer = setInterval(() => setTick(n => n + 1), 60000)
        return () => clearInterval(timer)
      }, [])

      // 到期日 23:59:59 结束后自动判逃单，不存在逾期状态
      useEffect(() => {
        const now = Date.now()
        db.bills.forEach(b => {
          if (b.status !== 'open' || !b.dueAt || now <= b.dueAt) return
          patchBill(b.id, { status: 'skipped', skippedAt: now })
        })
      }, [db.bills, tick, patchBill])

      const activeBillsCount = db.bills.filter(b => b.status !== 'void' && b.status !== 'draft').length

      const current = (view.k === 'bill' || view.k === 'settle')
        ? db.bills.find(b => b.id === view.id)
        : null

      const activeTab = view.k === 'review' ? 'review'
        : (view.k === 'models' || view.k === 'model') ? 'models'
        : view.k === 'settings' ? 'settings'
        : 'list'

      const allBases = Array.isArray(modelsCatalog.bases) && modelsCatalog.bases.length
        ? modelsCatalog.bases
        : (modelsCatalog.base ? [modelsCatalog.base] : [])
      const totalModelsCount = allBases.length + (modelsCatalog.models || []).length

      const currentModelItem = view.k === 'model'
        ? (allBases.find(b => b && b.id === view.id) || (modelsCatalog.models || []).find(m => m.id === view.id))
        : null

      const mobTitle = view.k === 'review' ? tr(lang, 'review')
        : view.k === 'models' ? tr(lang, 'models')
        : view.k === 'model' ? ((currentModelItem && (currentModelItem[lang] || currentModelItem.zh) && (currentModelItem[lang] || currentModelItem.zh).name) || tr(lang, 'models'))
        : view.k === 'settings' ? tr(lang, 'settings')
        : view.k === 'new' ? tr(lang, 'newBillTitle')
        : view.k === 'settle' ? tr(lang, 'settleTitle')
        : tr(lang, 'bills')

      const menuIcon = h('svg', { width: 15, height: 15, viewBox: '0 0 16 16', fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round' },
        h('line', { x1: 2.5, y1: 5.5, x2: 13.5, y2: 5.5 }),
        h('line', { x1: 2.5, y1: 10.5, x2: 10, y2: 10.5 }))
      const gearIcon = h('svg', { width: 16, height: 16, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' },
        h('circle', { cx: 12, cy: 12, r: 3 }),
        h('path', { d: 'M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.01a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h.01a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.01a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z' }))

      const head = h('div', { className: 'cb-bar' },
        h('div', { className: 'cb-bar-in' },
          h('div', { className: 'cb-bar-l' },
            h('button', { type: 'button', className: 'cb-mbtn', 'aria-label': tr(lang, 'menu'), onClick: () => setDrawerOpen(true) }, menuIcon),
            h('div', { className: 'cb-brand cb-brand-pc' }, tr(lang, 'app'))),
          h('div', { className: 'cb-bar-c' },
            h('div', { className: 'cb-brand-mob' }, mobTitle),
            h('div', { className: 'cb-tabs' },
              ['list', 'review'].map(k => h('button', {
                key: k, type: 'button',
                className: 'cb-tab' + (activeTab === k ? ' on' : ''),
                onClick: () => setView({ k }),
              }, k === 'list' ? `${tr(lang, 'bills')} ${activeBillsCount}` : tr(lang, 'review'))))),
          h('div', { className: 'cb-bar-r' },
            h('button', {
              type: 'button',
              className: 'cb-gear' + (view.k === 'settings' ? ' on' : ''),
              'aria-label': tr(lang, 'settings'),
              title: tr(lang, 'settings'),
              onClick: () => {
                setDrawerOpen(false)
                setView(cur => (cur.k === 'settings' ? { k: 'list' } : { k: 'settings' }))
              },
            }, gearIcon))))

      const drawer = h(React.Fragment, null,
        h('div', { className: 'cb-drawer-mask' + (drawerOpen ? ' open' : ''), onClick: () => setDrawerOpen(false) }),
        h('aside', { className: 'cb-drawer' + (drawerOpen ? ' open' : '') },
          h('div', { className: 'cb-drawer-head' },
            h('div', { className: 'cb-brand' }, tr(lang, 'app'))),
          h('nav', { className: 'cb-drawer-nav' },
            h('button', {
              type: 'button', className: 'cb-drawer-item' + (activeTab === 'list' && view.k !== 'new' && view.k !== 'settings' ? ' on' : ''),
              onClick: () => { setDrawerOpen(false); setView({ k: 'list' }) },
            }, h('span', null, tr(lang, 'bills')), h('span', { className: 'cb-mono', style: { fontSize: '12px', color: 'var(--dim)' } }, activeBillsCount)),
            h('button', {
              type: 'button', className: 'cb-drawer-item' + (activeTab === 'review' ? ' on' : ''),
              onClick: () => { setDrawerOpen(false); setView({ k: 'review' }) },
            }, h('span', null, tr(lang, 'review'))),
            h('button', {
              type: 'button', className: 'cb-drawer-item' + (activeTab === 'models' ? ' on' : ''),
              onClick: () => { setDrawerOpen(false); setView({ k: 'models' }) },
            }, h('span', null, tr(lang, 'models')), h('span', { className: 'cb-mono', style: { fontSize: '12px', color: 'var(--dim)' } }, totalModelsCount))),
          h('div', { className: 'cb-drawer-foot' },
            h('span', null, tr(lang, 'app')),
            h('span', { className: 'cb-mono' }, 'v' + VERSION))))

      const handleTouchStart = e => {
        const pt = e.touches && e.touches[0]
        if (pt) touchStart.current = { x: pt.clientX, y: pt.clientY }
      }
      const handleTouchEnd = e => {
        const st = touchStart.current
        touchStart.current = null
        const pt = e.changedTouches && e.changedTouches[0]
        if (!st || !pt) return
        const dx = pt.clientX - st.x
        const dy = Math.abs(pt.clientY - st.y)
        if (dy > 60) return
        if (!drawerOpen && st.x <= 40 && dx > 55) setDrawerOpen(true)
        else if (drawerOpen && dx < -55) setDrawerOpen(false)
      }

      let body
      if (view.k === 'settings') {
        body = h(SettingsScreen, {
          prefs,
          onUpdatePrefs: updatePrefs,
          onBack: () => setView({ k: 'list' }),
        })
      } else if (view.k === 'new') {
        const editing = editDraftId ? db.bills.find(b => b.id === editDraftId) || null : null
        const initial = editing
        body = h(NewBill, {
          key: formKey,
          initial,
          lang,
          aiEnabled,
          onCancel: () => {
            const backTo = editDraftId
            setEditDraftId(null)
            if (backTo) setView({ k: 'bill', id: backTo, from: 'list' })
            else setView({ k: 'list' })
          },
          onCreate: submitBill,
        })
      } else if (view.k === 'bill' && current) {
        const fromReview = view.from === 'review'
        const fromModel = view.from === 'model' && view.modelId
        body = h(BillScreen, {
          key: current.id,
          bill: current,
          theme,
          lang,
          aiEnabled,
          exportOpts: {
            evidence: prefs.exportEvidence || 'thumb',
            showAi: prefs.exportAi !== false,
            showFooter: prefs.exportFooter !== false,
            author: prefs.exportAuthor || '',
          },
          backLabel: fromModel ? tr(lang, 'backModels') : (fromReview ? tr(lang, 'backReview') : tr(lang, 'backBills')),
          onBack: () => setView(fromModel ? { k: 'model', id: view.modelId } : { k: fromReview ? 'review' : 'list' }),
          onOpenSettle: () => setView({ k: 'settle', id: current.id, from: view.from || 'list', modelId: view.modelId }),
          onDelete: billId => deleteBill(billId, view.from || 'list'),
          onReInsight: opts => {
            const b = db.bills.find(x => x.id === current.id) || current
            reInsightBill(b, opts)
          },
          onRetry: kind => {
            const b = db.bills.find(x => x.id === current.id) || current
            if (kind === 'anchor') runAnchor(b, { reeval: b.status !== 'draft' })
            if (kind === 'audit') requestAudit(b)
          },
          onEditDraft: () => editDraft(current),
          onOpenModel: mid => setView({ k: 'model', id: mid, from: 'bill', billId: current.id, billFrom: view.from || 'list' }),
        })
      } else if (view.k === 'settle' && current) {
        body = h(SettleScreen, {
          key: current.id,
          bill: current,
          lang,
          onPickFiles: pickFiles,
          onBack: () => setView({ k: 'bill', id: current.id, from: view.from || 'list', modelId: view.modelId }),
          onDone: payload => settleBill(current, payload),
        })
      } else if (view.k === 'models') {
        body = h(ModelsScreen, {
          catalog: modelsCatalog,
          bills: db.bills,
          lang,
          activeGroup: modelGroup,
          onGroupChange: setModelGroup,
          onOpenModel: mid => setView({ k: 'model', id: mid }),
        })
      } else if (view.k === 'model' && currentModelItem) {
        const fromBill = view.from === 'bill' && view.billId
        const fromReview = view.from === 'review'
        body = h(ModelDetailScreen, {
          catalog: modelsCatalog,
          modelId: currentModelItem.id,
          bills: db.bills,
          lang,
          backLabel: fromBill ? tr(lang, 'backBill') : (fromReview ? tr(lang, 'backReview') : tr(lang, 'backModels')),
          onBack: () => setView(fromBill ? { k: 'bill', id: view.billId, from: view.billFrom || 'list' } : (fromReview ? { k: 'review' } : { k: 'models' })),
          onOpenBill: billId => setView({ k: 'bill', id: billId, from: 'model', modelId: currentModelItem.id }),
        })
      } else if (view.k === 'review') {
        body = h(Dashboard, {
          db,
          prefs,
          catalog: modelsCatalog,
          filterKey: reviewFilter,
          onFilterChange: setReviewFilter,
          onOpen: billId => setView({ k: 'bill', id: billId, from: 'review' }),
          onOpenModel: mid => setView({ k: 'model', id: mid, from: 'review' }),
        })
      } else {
        body = h(Ledger, {
          db,
          sortMode,
          prefs,
          onSortChange: setSortMode,
          onNew: openNewBill,
          onOpen: billId => setView({ k: 'bill', id: billId, from: 'list' }),
        })
      }

      return h('div', {
        className: 'cb-root',
        onTouchStart: handleTouchStart,
        onTouchEnd: handleTouchEnd,
        style: {
          '--bg': t.bg, '--card': t.card, '--fill2': t.fill2, '--paper': t.paper, '--stub': t.stub,
          '--line': t.line, '--lineStub': t.lineStub, '--lineStrong': t.lineStrong, '--dash': t.dash,
          '--ink': t.ink, '--mid': t.mid, '--dim': t.dim, '--fill': t.fill,
          '--red': t.red, '--redBg': t.redBg, '--redLine': t.redLine, '--redBanner': t.redBanner,
          '--green': t.green, '--greenBg': t.greenBg, '--greenLine': t.greenLine, '--greenBanner': t.greenBanner,
          '--amberInk': t.amberInk, '--amberBg': t.amberBg, '--amberLine': t.amberLine,
          '--blue': t.blue, '--blueBg': t.blueBg, '--blueLine': t.blueLine,
          '--inkBanner': t.inkBanner, '--shadow': t.shadow, '--paperShadow': t.paperShadow,
          paddingTop: 'var(--dsh-frame-top-clearance, 48px)',
          boxSizing: 'border-box',
          height: '100%',
        },
      },
      h('style', { dangerouslySetInnerHTML: { __html: CSS } }),
      h('input', {
        ref: fileInputRef, type: 'file', accept: 'image/*', multiple: true, style: { display: 'none' },
        onChange: async e => {
          const cb = filePickCbRef.current
          if (cb && e.target.files && e.target.files.length) await cb(e.target.files)
          if (fileInputRef.current) fileInputRef.current.value = ''
        },
      }),
      head,
      drawer,
      h('div', { ref: rootRef, className: 'cb-scroll' },
        h('div', { className: 'cb-wrap' }, body)))
    }

    function Page() { return h(Engine, {}) }

    function PanelIcon() {
      const star = h('svg', {
        width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor',
        strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round',
        style: { display: 'block', flexShrink: 0 },
      }, h('path', { d: 'M12 3.2l2.62 5.9 6.38.62-4.79 4.29 1.36 6.29L12 17.1l-5.57 3.2 1.36-6.29L3 9.72l6.38-.62z' }))
      return h('span', { title: '认知账单', style: { display: 'inline-flex', alignItems: 'center', justifyContent: 'center', lineHeight: 0 } }, star)
    }

    return {
      inject: ['slots'],
      apply(ctx) {
        ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({ name: 'sidebar.panellist', id: 'cognitive-bill', order: 20, label: '认知账单' }, PanelIcon))
        ctx.slots.inject('main', () => ctx.slots.register({ name: 'main', key: 'cognitive-bill' }, Page))
      },
    }
  },
})
