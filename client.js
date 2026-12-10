window.__ModuleLoader__.load({
  id: 'dsh-cognitive-bill',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useState, useEffect, useRef, useCallback } = React

    const KEY = 'cognitive-bill-v1'
    const THEME_KEY = 'cognitive-bill-theme'
    const PREFS_KEY = 'cognitive-bill-prefs-v1'
    const VERSION = '0.2.0'
    const MAX_CLAIM = 480
    const EMPTY = () => ({ v: 1, bills: [], meta: { seq: 0, capCash: 0, capHours: 0 } })
    const ORIGIN = (typeof window !== 'undefined' && window.location && window.location.origin) || ''

    const DEFAULT_PREFS = {
      themeMode: 'dark',       // 'light' | 'dark' | 'system'
      lang: 'zh',              // 'zh' | 'en'
      density: 'standard',     // 'standard' | 'minimal'
      openSort: 'due-asc',     // 'due-asc' | 'due-desc' | 'created-desc'
      closedSort: 'created-desc', // 'created-desc' | 'created-asc'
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
        }
      } catch { return { ...DEFAULT_PREFS } }
    }
    const savePrefs = p => { try { localStorage.setItem(PREFS_KEY, JSON.stringify(p)) } catch {} }

    const I18N = {
      zh: {
        app: '认知账单', bills: '账单', review: '复盘', settings: '设置', menu: '菜单',
        newBill: '+ 开一张', newBillTitle: '开一张', settleTitle: '结账', evalTitle: '预判识别', billTitle: '账单',
        backBills: '← 返回账单', backReview: '← 返回复盘', backModify: '← 返回修改', backBill: '← 返回账单', backStake: '← 回去改投入',
        byStatus: '按状态', byTime: '按时间', openGrp: '挂账中', doneGrp: '已结束',
        dueAsc: '到期升序', dueDesc: '到期降序', createdDesc: '开单倒序', createdAsc: '开单升序',
        open: '挂账中', win: '预判成功', lose: '预判失败', skipped: '已逃单',
        due: '到期', dueToday: '今日 23:59 截止', unlocked: '未锁定', emptyBills: '共 0 笔账单',
        general: '通用', appearance: '外观', light: '浅色', dark: '深色', system: '跟随系统',
        language: '语言', aiModel: 'AI 模型', modelSource: '模型来源',
        modeDefault: '跟随 DSH', modeSelected: '指定已配', modeCustom: '自定义 API',
        currentDefault: '当前默认', provider: '厂商', model: '模型', noModels: '未检测到可用模型',
        baseUrl: 'Base URL', apiKey: 'API Key', modelName: '模型名称',
        apiKeyPh: '输入 API Key', apiKeyKeep: '已存本机，留空保持不变',
        testConn: '测试连接', testing: '测试中…', save: '保存', saved: '已保存', saving: '保存中…',
        testOk: '连接正常', testFail: '连接失败', clearKey: '清除 Key',
        listSection: '账单列表', density: '展示密度', standard: '标准', minimal: '极简',
        openSortLbl: '挂账中排序', closedSortLbl: '已结束 / 按时间',
        dataDir: '数据目录',
        pred: '预判', stake: '投入', money: '金钱', time: '时间', otherRes: '其他投入资源', otherShort: '其他投入', otherTag: '其他',
        uncertain: '不确定', noCash: '无需现金', lockCap: '锁定上限', estTerm: '预估期限',
        noHidden: '无额外隐性消耗', writeStake: '写明投入',
        equivAmt: '折合金额（选填）', amtPh: '输入金额', amtUnit: '元', dayUnit: '天', estDue: '预计到期',
        submitEval: '挂账并生成 AI 评估',
        claimPh: '打算做什么、预估会带来什么可观察的变化（更推荐连带原委和理由一并写入）……',
        otherPh: '例：高强度精神损耗 / 动用个人人情 / 某种信任成本',
        toSettle: '去结账', saveImg: '保存图片',
        loadingModel: '加载模型列表中…', backendUnavailable: '未连接后台设置接口（请完全重启 DSH 后生效）',
        // 评估、小票与结账
        aiEval: 'AI 评估', noEval: '暂无评估', stampOpen: '挂 账 中', stampEnd: '已 结 束',
        generating: '内容生成中', genFailed: '生成失败', retry: '重试', editBack: '返回修改',
        outOfScope: '超出评估范围', incomplete: '要素残缺',
        gateAction: '行为', gateStructure: '预期', gateVerifiable: '证伪',
        gateMissAction: '没写明具体行为', gateMissStructure: '没写明预期变化', gateMissVerifiable: '不可证伪', gateOk: '已写明',
        refRewrite: '参考改写', applyRewrite: '采用改写并修改',
        fragileGate: '脆弱拦截', adjustInput: '回去改投入', forceCommit: '已知风险，仍要挂账',
        inCtrl: '投入可控', inUnctrl: '投入不可控', resPred: '结果可预测', resUnpred: '结果不可预测',
        actual: '实际发生', linksLbl: '链接', reconcile: '结账复盘', auditLbl: '对账', skipAudit: '逃单研判',
        origBill: '原账单', actualPh: '写明实际结果与花费情况', evidenceOpt: '实证材料（选填）',
        uploading: '上传中…', uploadHint: '点击选图 / 拖拽图片',
        errImgOnly: '仅支持图片格式', errImgSize: '图片超过 8MB', errImgType: '不支持该图片格式', errUpload: '上传失败',
        verdictLbl: '结果判定', settleBtn: '结账', evidenceAlt: '实证',
        // 删除确认
        delBtn: '删除', delTitle: '删除这张账单？',
        delDesc: '删除后该账单及关联的实证图片会立即消失，无法复原。',
        cancel: '取消', confirmDel: '确认删除',
        // 复盘看板
        settledCnt: '已结清',
        qCcTitle: '投入可控 · 结果可预测', qCcSub: '稳健执行',
        qCuTitle: '投入可控 · 结果不可预测', qCuSub: '小成本试错',
        qUcTitle: '投入不可控 · 结果可预测', qUcSub: '边界缺失',
        qUuTitle: '投入不可控 · 结果不可预测', qUuSub: '高风险失控',
        unitBill: '笔', healthLbl: '近期体检：',
        filterRes: '筛选结果', clearFilter: '清除筛选',
        // 错误细节
        errUnparsed: '模型返回格式异常（非有效 JSON）',
        errNoUrl: '未填写 Base URL', errNoModel: '未填写模型名称',
        errEmpty: '模型返回空内容', errTimeout: '请求超时',
      },
      en: {
        app: 'Cognitive Bill', bills: 'Bills', review: 'Review', settings: 'Settings', menu: 'Menu',
        newBill: '+ New Bill', newBillTitle: 'New Bill', settleTitle: 'Settle', evalTitle: 'Check', billTitle: 'Bill',
        backBills: '← Bills', backReview: '← Review', backModify: '← Edit', backBill: '← Bill', backStake: '← Adjust Input',
        byStatus: 'Status', byTime: 'Time', openGrp: 'Open', doneGrp: 'Closed',
        dueAsc: 'Due Earliest', dueDesc: 'Due Latest', createdDesc: 'Newest First', createdAsc: 'Oldest First',
        open: 'Open', win: 'Hit', lose: 'Miss', skipped: 'Skipped',
        due: 'Due', dueToday: 'Due today 23:59', unlocked: 'Uncapped', emptyBills: '0 bills',
        general: 'General', appearance: 'Appearance', light: 'Light', dark: 'Dark', system: 'System',
        language: 'Language', aiModel: 'AI Model', modelSource: 'Source',
        modeDefault: 'DSH Default', modeSelected: 'DSH Model', modeCustom: 'Custom API',
        currentDefault: 'Active Default', provider: 'Provider', model: 'Model', noModels: 'No models detected',
        baseUrl: 'Base URL', apiKey: 'API Key', modelName: 'Model ID',
        apiKeyPh: 'Enter API Key', apiKeyKeep: 'Saved locally, leave blank to keep',
        testConn: 'Test', testing: 'Testing…', save: 'Save', saved: 'Saved', saving: 'Saving…',
        testOk: 'Connected', testFail: 'Failed', clearKey: 'Clear Key',
        listSection: 'Bill List', density: 'Density', standard: 'Standard', minimal: 'Minimal',
        openSortLbl: 'Open Sort', closedSortLbl: 'Closed / Time',
        dataDir: 'Data Dir',
        pred: 'Prediction', stake: 'Input', money: 'Money', time: 'Time', otherRes: 'Other Input', otherShort: 'Other Input', otherTag: 'Other',
        uncertain: 'Uncertain', noCash: 'No Cash', lockCap: 'Set Cap', estTerm: 'Timeline',
        noHidden: 'No Hidden Cost', writeStake: 'Specify',
        equivAmt: 'Approx. Amount (optional)', amtPh: 'Amount', amtUnit: '', dayUnit: 'd', estDue: 'Due',
        submitEval: 'Create & Evaluate',
        claimPh: 'What action will you take, and what observable change do you predict (context & reasoning welcome)...',
        otherPh: 'e.g., High mental load / Personal favor / Reputation risk',
        toSettle: 'Settle', saveImg: 'Save Image',
        loadingModel: 'Loading models…', backendUnavailable: 'Settings API unavailable (restart DSH to load backend)',
        // Eval, receipt, settle
        aiEval: 'AI EVALUATION', noEval: 'No evaluation', stampOpen: 'OPEN', stampEnd: 'CLOSED',
        generating: 'Generating…', genFailed: 'Generation failed', retry: 'Retry', editBack: 'Edit',
        outOfScope: 'Out of scope', incomplete: 'Incomplete prediction',
        gateAction: 'Action', gateStructure: 'Expected', gateVerifiable: 'Falsifiable',
        gateMissAction: 'No concrete action specified', gateMissStructure: 'No expected outcome specified', gateMissVerifiable: 'Not falsifiable', gateOk: 'Specified',
        refRewrite: 'Suggested rewrite', applyRewrite: 'Use & Edit',
        fragileGate: 'Fragile Warning', adjustInput: 'Adjust Input', forceCommit: 'Commit Anyway',
        inCtrl: 'Capped', inUnctrl: 'Uncapped', resPred: 'Predictable', resUnpred: 'Unpredictable',
        actual: 'Actual Outcome', linksLbl: 'Links', reconcile: 'Reconciliation', auditLbl: 'Audit', skipAudit: 'Skip Analysis',
        origBill: 'Original Bill', actualPh: 'Describe what actually happened and the actual cost', evidenceOpt: 'Evidence (optional)',
        uploading: 'Uploading…', uploadHint: 'Click or drag images here',
        errImgOnly: 'Images only', errImgSize: 'Image exceeds 8MB', errImgType: 'Unsupported image format', errUpload: 'Upload failed',
        verdictLbl: 'Verdict', settleBtn: 'Settle Bill', evidenceAlt: 'Evidence',
        // Delete confirmation
        delBtn: 'Delete', delTitle: 'Delete this bill?',
        delDesc: 'This bill and its attached images will be permanently removed and cannot be recovered.',
        cancel: 'Cancel', confirmDel: 'Delete Permanently',
        // Review dashboard
        settledCnt: 'Settled',
        qCcTitle: 'Capped · Predictable', qCcSub: 'Steady',
        qCuTitle: 'Capped · Unpredictable', qCuSub: 'Low-Cost Trial',
        qUcTitle: 'Uncapped · Predictable', qUcSub: 'Missing Cap',
        qUuTitle: 'Uncapped · Unpredictable', qUuSub: 'High Risk',
        unitBill: '', healthLbl: 'Summary: ',
        filterRes: 'Filtered', clearFilter: 'Clear filter',
        // Error details
        errUnparsed: 'Invalid JSON response from model',
        errNoUrl: 'Missing Base URL', errNoModel: 'Missing Model ID',
        errEmpty: 'Empty model response', errTimeout: 'Request timed out',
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
      if (/aborted|timeout/i.test(s)) return tr(lang, 'errTimeout')
      return s.slice(0, 120)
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
          .filter(b => b && b.evaluation && b.evaluation.evalStatus)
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
        line: '#E7E5E0', lineStrong: '#D6D3CB', dash: '#D8D3C7',
        ink: '#1C1B19', mid: '#78716C', dim: '#A8A29E', fill: '#F2F2EF',
        red: '#C0524A', redBg: 'rgba(192,82,74,.08)', redLine: 'rgba(192,82,74,.26)', redBanner: '#FBF0EF',
        green: '#4A7C59', greenBg: 'rgba(74,124,89,.09)', greenLine: 'rgba(74,124,89,.25)', greenBanner: '#EEF5F0',
        amberInk: '#B45309', amberBg: '#FFFBEB', amberLine: '#F1E0BC',
        inkBanner: '#F2F1EC',
        shadow: '0 1px 2px rgba(28,27,25,.05), 0 1px 3px rgba(28,27,25,.04)',
        paperShadow: '0 6px 24px -8px rgba(28,27,25,.10), 0 1px 3px rgba(28,27,25,.05)',
      },
      dark: {
        bg: '#141413', card: '#1B1B19', fill2: '#23211E', paper: '#22211E', stub: '#2A2824',
        line: '#2B2925', lineStrong: '#3E3B35', dash: '#3A3833',
        ink: '#F2F0EA', mid: '#A8A29E', dim: '#78716C', fill: '#26241F',
        red: '#E0827A', redBg: 'rgba(224,130,122,.13)', redLine: 'rgba(224,130,122,.32)', redBanner: '#2E2120',
        green: '#7FAE8B', greenBg: 'rgba(127,174,139,.13)', greenLine: 'rgba(127,174,139,.30)', greenBanner: '#1F2922',
        amberInk: '#E0A76A', amberBg: 'rgba(180,83,9,.15)', amberLine: '#4A3624',
        inkBanner: '#282723',
        shadow: '0 1px 3px rgba(0,0,0,.32)',
        paperShadow: '0 8px 28px -8px rgba(0,0,0,.50)',
      },
    }

    /* =========================================================================
       2. 组件样式表（单栏 580px / 小票舞台 440px / 丝滑滑块 / 微图 / 独立结账）
       ========================================================================= */
    const CSS = `
.cb-root{background:var(--bg);color:var(--ink);height:100%;display:flex;flex-direction:column;overflow:hidden;font-family:-apple-system,BlinkMacSystemFont,"Inter","PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif;-webkit-font-smoothing:antialiased;}
.cb-root *{box-sizing:border-box;}
.cb-mono{font-family:ui-monospace,"SF Mono",Menlo,Monaco,Consolas,monospace;font-variant-numeric:tabular-nums;}

/* 顶栏（与主体 580px 精准左右对齐，三列网格保证中间严格居中） */
.cb-bar{flex:none;z-index:20;background:var(--bg);border-bottom:1px solid var(--line);}
.cb-scroll{flex:1;min-height:0;overflow:auto;}
.cb-bar-in{max-width:580px;margin:0 auto;padding:0 18px;height:54px;display:grid;grid-template-columns:1fr auto 1fr;align-items:center;gap:12px;}
.cb-bar-l{display:flex;align-items:center;justify-content:flex-start;min-width:0;}
.cb-bar-c{display:flex;align-items:center;justify-content:center;min-width:0;}
.cb-bar-r{display:flex;align-items:center;justify-content:flex-end;min-width:0;}
.cb-brand{display:flex;align-items:center;font-size:14px;font-weight:600;letter-spacing:.02em;color:var(--ink);white-space:nowrap;}
.cb-brand-mob{display:none;font-size:14px;font-weight:600;letter-spacing:.02em;color:var(--ink);white-space:nowrap;}
.cb-tabs{display:inline-flex;background:var(--fill);padding:2px;border-radius:9px;gap:2px;}
.cb-tab{height:28px;padding:0 13px;border:none;background:transparent;color:var(--mid);font-size:12.5px;font-weight:500;border-radius:7px;cursor:pointer;font-family:inherit;transition:all .14s ease;}
.cb-tab:hover{color:var(--ink);}
.cb-tab.on{background:var(--card);color:var(--ink);box-shadow:0 1px 2px rgba(0,0,0,.06);}
.cb-gear{width:32px;height:32px;border-radius:8px;border:1px solid transparent;background:transparent;color:var(--mid);display:inline-flex;align-items:center;justify-content:center;cursor:pointer;flex:none;padding:0;transition:all .14s ease;}
.cb-gear:hover{color:var(--ink);background:var(--fill);}
.cb-gear.on{background:var(--card);color:var(--ink);border-color:var(--line);box-shadow:0 1px 2px rgba(0,0,0,.06);}

/* 窄屏（<640px）左上角两横圆钮 + 动态标题 + 右上设置 + 侧滑抽屉 */
.cb-mbtn{display:none;width:32px;height:32px;border-radius:8px;border:1px solid transparent;background:transparent;color:var(--ink);align-items:center;justify-content:center;cursor:pointer;flex:none;padding:0;transition:background-color .14s ease;}
.cb-mbtn:hover{background:var(--fill);}
.cb-drawer-mask{position:fixed;inset:0;z-index:60;background:rgba(20,20,19,.36);opacity:0;pointer-events:none;transition:opacity .2s ease;}
.cb-drawer-mask.open{opacity:1;pointer-events:auto;}
.cb-drawer{position:fixed;top:0;left:0;bottom:0;z-index:61;width:264px;max-width:78vw;background:var(--card);border-right:1px solid var(--line);display:flex;flex-direction:column;padding:calc(var(--dsh-frame-top-clearance, 48px) + 16px) 16px 20px;transform:translateX(-100%);transition:transform .22s cubic-bezier(.22,1,.36,1);box-shadow:0 12px 32px rgba(0,0,0,.18);}
.cb-drawer.open{transform:translateX(0);}
.cb-drawer-head{display:flex;align-items:center;justify-content:space-between;padding:4px 8px 16px;border-bottom:1px solid var(--line);margin-bottom:10px;}
.cb-drawer-nav{display:flex;flex-direction:column;gap:4px;flex:1;}
.cb-drawer-item{height:40px;padding:0 12px;border:none;border-radius:10px;background:transparent;color:var(--mid);font-size:13.5px;font-weight:500;cursor:pointer;font-family:inherit;display:flex;align-items:center;justify-content:space-between;text-align:left;transition:background-color .12s ease,color .12s ease;}
.cb-drawer-item:hover{background:var(--fill2);color:var(--ink);}
.cb-drawer-item.on{background:var(--fill);color:var(--ink);font-weight:600;}
.cb-drawer-foot{display:flex;align-items:center;justify-content:space-between;padding-top:12px;border-top:1px solid var(--line);font-size:11.5px;color:var(--dim);}
@media (max-width:639px){
  .cb-tabs,.cb-brand-pc{display:none;}
  .cb-mbtn,.cb-brand-mob{display:inline-flex;}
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
.cb-btn-danger{background:var(--red);color:#fff;border-color:var(--red);}
.cb-btn-danger:hover:not(:disabled){opacity:.92;}
.cb-btn-block{width:100%;height:44px;font-size:13.5px;border-radius:12px;}
.cb-btn:disabled{opacity:.36;cursor:not-allowed;}
.cb-exp{display:flex;gap:10px;margin-top:14px;}
.cb-exp .cb-btn{flex:1;}

/* 热敏小票 v2：4 级字阶 (20/15/13/11) + 3 档净空 (8/16/28) */
.cb-receipt{background:var(--paper);border:1px solid var(--line);border-radius:16px;color:var(--ink);box-shadow:var(--paperShadow);position:relative;overflow:hidden;}
.cb-receipt.warn-border{border-color:var(--red);}
.cb-banner{position:relative;padding:24px 24px 20px;background:var(--inkBanner);border-bottom:1px solid var(--line);}
.cb-banner.antifragile{background:var(--greenBanner);}
.cb-banner.fragile{background:var(--redBanner);}
.cb-banner.robust{background:var(--inkBanner);}
.cb-r-pad{padding:28px 24px 22px;}

.cb-stamp{position:absolute;right:22px;top:20px;transform:rotate(-6deg);font-size:10px;letter-spacing:.14em;font-weight:600;padding:3.5px 8px;border-radius:4px;z-index:2;}
.cb-stamp.open{color:var(--red);border:1.3px solid var(--red);background:transparent;}
.cb-stamp.end{color:var(--card);background:var(--ink);border:1.3px solid var(--ink);}

.cb-r-sec{font-size:11px;letter-spacing:.08em;color:var(--dim);margin-bottom:8px;font-weight:400;}
.cb-r-gap{margin-top:28px;}
.cb-r-rule-soft{border-top:1px solid var(--line);margin:24px 0;}
.cb-r-claim{font-size:15px;line-height:1.68;font-weight:500;color:var(--ink);white-space:pre-wrap;word-break:break-word;}
.cb-r-sm{font-size:13px;line-height:1.65;color:var(--ink);white-space:pre-wrap;word-break:break-word;}
.cb-r-mid{font-size:13px;line-height:1.65;color:var(--mid);margin-top:8px;white-space:pre-wrap;word-break:break-word;}
.cb-r-kv{display:flex;justify-content:space-between;align-items:baseline;gap:12px;font-size:13px;padding:4px 0;}
.cb-r-kv .k{color:var(--mid);}
.cb-r-kv .v{color:var(--ink);text-align:right;word-break:break-all;}

.cb-ai-top{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:14px;padding-right:76px;}
.cb-ai-big{font-size:20px;font-weight:700;letter-spacing:.02em;line-height:1.2;}
.cb-ai-big.fragile{color:var(--red);}
.cb-ai-big.antifragile{color:var(--green);}
.cb-ai-big.robust{color:var(--ink);}
.cb-frag-glyph{display:inline-flex;align-items:center;flex:none;}
.cb-frag-glyph svg{display:block;}
.cb-ai-advice{font-size:13px;line-height:1.65;color:var(--ink);font-weight:400;}
.cb-ai-reason{font-size:11px;line-height:1.55;color:var(--mid);margin-top:8px;}

.cb-glyph-row{margin-top:16px;display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;}
.cb-glyph-unit{display:inline-flex;align-items:center;gap:8px;}
.cb-mquad{width:17px;height:17px;display:grid;grid-template-columns:1fr 1fr;grid-template-rows:1fr 1fr;gap:2px;flex:none;}
.cb-mq{border-radius:2px;background:rgba(128,125,118,.22);}
.cb-mq.on-ink{background:var(--ink);}
.cb-mq.on-green{background:var(--green);}
.cb-mq.on-amber{background:var(--amberInk);}
.cb-mq.on-red{background:var(--red);}
.cb-dim-txt{font-size:11px;font-weight:500;letter-spacing:.01em;color:var(--mid);}
.cb-dim-sep{color:var(--dim);margin:0 3px;font-weight:400;}
.cb-dim-pos{color:var(--mid);}
.cb-dim-pos.green{color:var(--green);}
.cb-dim-neg{color:var(--amberInk);}
.cb-dim-neg.red{color:var(--red);}

.cb-tail-glyph{display:inline-flex;align-items:center;gap:6px;}
.cb-tail-glyph svg{display:block;flex:none;}
.cb-tail-lbl{font-size:11px;font-weight:500;letter-spacing:.02em;}
.cb-tail-lbl.thin{color:var(--mid);}
.cb-tail-lbl.right{color:var(--green);}
.cb-tail-lbl.left,.cb-tail-lbl.double{color:var(--red);}

/* 投入图形化（三格统一无衬线 13px/500 + 左对齐双行） */
.cb-stake-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px;}
.cb-stake-cell{background:var(--stub);border-radius:10px;padding:12px 14px;display:flex;flex-direction:column;gap:8px;}
.cb-stake-top{display:flex;align-items:center;justify-content:space-between;gap:6px;}
.cb-stake-k{font-size:11px;font-weight:400;color:var(--dim);}
.cb-bars{display:inline-flex;align-items:center;gap:3px;}
.cb-bar-item{width:9px;height:4px;border-radius:2px;background:rgba(128,125,118,.22);}
.cb-bar-item.on-green{background:var(--green);}
.cb-bar-item.on-ink{background:var(--ink);}
.cb-bar-item.on-amber{background:var(--amberInk);}
.cb-bar-item.on-red{background:var(--red);}
.cb-bar-item.uncertain{background:transparent;border:1px dashed var(--amberInk);height:5px;}
.cb-stake-val{font-size:13px;font-weight:500;color:var(--ink);line-height:1.35;font-variant-numeric:tabular-nums;}
.cb-stake-val.warn{color:var(--amberInk);}
.cb-stake-val.muted{color:var(--mid);}
.cb-other-row{margin-top:10px;background:var(--stub);border-radius:10px;padding:12px 14px;display:flex;flex-direction:column;align-items:flex-start;gap:8px;}
.cb-other-v{display:inline-flex;align-items:center;gap:6px;font-size:13px;font-weight:500;color:var(--ink);line-height:1.45;font-variant-numeric:tabular-nums;text-align:left;}
.cb-other-v.warn{color:var(--amberInk);}
.cb-other-v.muted{color:var(--mid);}
.cb-odot{width:6px;height:6px;border-radius:9999px;flex:none;}
.cb-odot.locked{background:var(--ink);}
.cb-odot.none{background:var(--green);}
.cb-odot.uncertain{background:transparent;border:1.5px dashed var(--amberInk);width:7px;height:7px;}

/* 结账复盘竖条与底栏单行元信息 */
.cb-rec-box{border-left:2px solid var(--lineStrong);padding-left:12px;}
.cb-rec-box.win{border-left-color:var(--green);}
.cb-rec-box.lose{border-left-color:var(--mid);}
.cb-foot{margin-top:24px;padding-top:16px;border-top:1px solid var(--line);}
.cb-foot-row{display:flex;align-items:baseline;justify-content:space-between;gap:12px;flex-wrap:wrap;}
.cb-foot-meta{font-size:11px;font-weight:400;color:var(--mid);}
.cb-foot-due{font-size:11px;font-weight:400;color:var(--mid);}
.cb-foot-due.warn{color:var(--amberInk);}

/* 徽章与加载/失败 */
.cb-pill{display:inline-flex;align-items:center;justify-content:center;font-size:11px;font-weight:500;line-height:1.5;padding:2px 8px;border-radius:9999px;white-space:nowrap;border:1px solid transparent;}
.cb-pill.domain{background:var(--card);border-color:var(--line);color:var(--mid);}
.cb-pill.win{background:var(--greenBg);color:var(--green);}
.cb-pill.lose{background:var(--redBg);color:var(--red);}
.cb-pill.skip{background:var(--fill);color:var(--mid);border-color:var(--line);}
.cb-pill.open{background:var(--amberBg);color:var(--amberInk);border-color:var(--amberLine);}
.cb-pill.fragile{background:var(--redBg);color:var(--red);}
.cb-pill.antifragile{background:var(--greenBg);color:var(--green);}
.cb-pill.robust{background:var(--fill);color:var(--ink);}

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

/* 删单按钮与二次确认弹层 */
.cb-subbar-r{display:inline-flex;align-items:center;gap:12px;}
.cb-del-link{border:none;background:transparent;color:var(--dim);font-size:11.5px;padding:3px 6px;border-radius:6px;cursor:pointer;font-family:inherit;transition:color .14s ease,background-color .14s ease;}
.cb-del-link:hover{color:var(--red);background:var(--redBg);}
.cb-modal-mask{position:fixed;inset:0;z-index:90;background:rgba(20,20,19,.48);display:flex;align-items:center;justify-content:center;padding:20px;}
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

.cb-summary{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:11px 14px;border-radius:12px;background:var(--fill2);border:1px solid var(--line);font-size:12px;margin-bottom:14px;}
.cb-sum-grp{display:flex;align-items:center;gap:12px;flex-wrap:wrap;}
.cb-sum-item{color:var(--mid);}
.cb-sum-item strong{color:var(--ink);font-weight:600;margin-left:3px;}
.cb-qgrid{display:grid;grid-template-columns:1fr 1fr;gap:10px;}
@media (max-width:520px){.cb-qgrid{grid-template-columns:1fr;}}
.cb-qcard{text-align:left;border:1px solid var(--line);background:var(--card);border-radius:12px;padding:14px 16px;display:flex;align-items:center;justify-content:space-between;gap:10px;cursor:pointer;font-family:inherit;transition:all .14s ease;}
.cb-qcard:hover{border-color:var(--mid);}
.cb-qcard.active{border-color:var(--ink);box-shadow:0 0 0 1px var(--ink);}
.cb-qcard .t{font-size:12.5px;font-weight:600;color:var(--ink);}
.cb-qcard .s{font-size:11px;color:var(--mid);margin-top:3px;}
.cb-qcard .n{font-size:18px;font-weight:700;text-align:right;color:var(--ink);}
.cb-qcard .c{font-size:11px;color:var(--dim);text-align:right;margin-top:2px;}
.cb-qcard.green{background:var(--greenBg);border-color:var(--greenLine);}
.cb-qcard.amber{background:var(--amberBg);border-color:var(--amberLine);}
.cb-qcard.red{background:var(--redBg);border-color:var(--redLine);}
.cb-insight{margin-top:14px;border:1px solid var(--line);background:var(--fill2);border-radius:12px;padding:11px 14px;font-size:12px;line-height:1.75;color:var(--mid);}
.cb-insight b{color:var(--ink);font-weight:600;}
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
    const fileUrl = (billId, file) =>
      `${ORIGIN}/cognitive-bill-api/file?billId=${encodeURIComponent(billId)}&file=${encodeURIComponent(file)}`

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

    const moneyText = (st, lang = 'zh') => {
      const m = modesOf(st)
      const en = lang === 'en'
      if (m.money === 'uncertain') return en ? 'Uncertain' : '不确定'
      if (m.money === 'none') return en ? 'No cash' : '无需现金'
      const pct = `${Number(st.cashPct) || 0}%`
      return st.cashAmount ? (en ? `${pct} (~${st.cashAmount})` : `${pct}（约 ${st.cashAmount} 元）`) : pct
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
          h('svg', { width: 26, height: 16, viewBox: '0 0 26 16', fill: 'none', 'aria-hidden': 'true' },
            h('line', { x1: 2, y1: 12.5, x2: 24, y2: 12.5, stroke: 'currentColor', strokeOpacity: 0.22, strokeWidth: 1, strokeDasharray: '2 2' }),
            h('path', { d: 'M 10 12.5 C 16 12.5, 19.5 9.2, 24 2.5 L 24 12.5 Z', fill: 'currentColor', fillOpacity: 0.18 }),
            h('path', { d: 'M 2 12.5 L 10 12.5 C 16 12.5, 19.5 9.2, 24 2.5', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' })))
      }
      if (fragility === '脆弱') {
        return h('span', { className: 'cb-frag-glyph', style: { color: 'var(--red)' } },
          h('svg', { width: 26, height: 16, viewBox: '0 0 26 16', fill: 'none', 'aria-hidden': 'true' },
            h('line', { x1: 2, y1: 3.5, x2: 24, y2: 3.5, stroke: 'currentColor', strokeOpacity: 0.22, strokeWidth: 1, strokeDasharray: '2 2' }),
            h('path', { d: 'M 10 3.5 C 16 3.5, 19.5 6.8, 24 13.5 L 24 3.5 Z', fill: 'currentColor', fillOpacity: 0.18 }),
            h('path', { d: 'M 2 3.5 L 10 3.5 C 16 3.5, 19.5 6.8, 24 13.5', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' })))
      }
      return h('span', { className: 'cb-frag-glyph', style: { color: 'var(--ink)' } },
        h('svg', { width: 26, height: 16, viewBox: '0 0 26 16', fill: 'none', 'aria-hidden': 'true' },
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
        h('svg', { width: 30, height: 14, viewBox: '0 0 32 15', fill: 'none', 'aria-hidden': 'true' },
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
    function Paper({ bill, lang = 'zh', warnBorder, noStamp, onRetry, onZoomImg }) {
      const s = bill.stake || {}
      const sv = stakeVisualOf(s)
      const ev = (bill.evaluation && bill.evaluation.evalStatus) ? bill.evaluation : null
      const legacy = !ev && bill.anchor ? bill.anchor : null

      const fragCls = ev && ev.evalStatus === 'valid'
        ? (ev.fragility === '脆弱' ? 'fragile' : ev.fragility === '反脆弱' ? 'antifragile' : 'robust')
        : (legacy
          ? (legacy.anchorType === 'antifragile' ? 'antifragile' : legacy.anchorType === 'robust' ? 'robust' : 'fragile')
          : 'robust')

      const stampNode = noStamp ? null : (
        bill.status === 'settled' || bill.status === 'skipped'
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

      // 顶部 AI 评估横幅内容
      let bannerInner
      if (!ev && !legacy && bill.anchorPending) {
        bannerInner = h('div', { className: 'cb-load' }, h('span', { className: 'cb-spin' }), tr(lang, 'generating'))
      } else if (!ev && !legacy && bill.anchorFailed) {
        bannerInner = failRow(bill.anchorError, 'anchor')
      } else if (ev && ev.evalStatus === 'valid') {
        bannerInner = h(React.Fragment, null,
          h('div', { className: 'cb-ai-top' },
            h('span', { className: 'cb-ai-big ' + fragCls }, fragLabel(lang, ev.fragility)),
            h(FragilityGlyph, { fragility: ev.fragility }),
            verdictPill),
          ev.advice ? h('div', { className: 'cb-ai-advice' }, ev.advice) : null,
          ev.domainReason ? h('div', { className: 'cb-ai-reason' }, ev.domainReason) : null,
          h('div', { className: 'cb-glyph-row' },
            h('div', { className: 'cb-glyph-unit' },
              h(MiniQuad, { ev }),
              h('div', { className: 'cb-dim-txt' },
                h('span', { className: ev.inputControllable ? 'cb-dim-pos' : 'cb-dim-neg red' }, ev.inputControllable ? tr(lang, 'inCtrl') : tr(lang, 'inUnctrl')),
                h('span', { className: 'cb-dim-sep' }, '·'),
                h('span', { className: ev.resultPredictable ? 'cb-dim-pos' : (ev.inputControllable ? 'cb-dim-pos green' : 'cb-dim-neg') }, ev.resultPredictable ? tr(lang, 'resPred') : tr(lang, 'resUnpred')))),
            h(TailGlyph, { domain: ev.domain, lang })))
      } else if (legacy) {
        bannerInner = h(React.Fragment, null,
          h('div', { className: 'cb-ai-top' },
            h('span', { className: 'cb-ai-big ' + fragCls }, fragLabel(lang, ANCHOR[legacy.anchorType])),
            verdictPill),
          legacy.quote ? h('div', { className: 'cb-ai-advice' }, '「' + legacy.quote + '」') : null,
          legacy.why ? h('div', { className: 'cb-ai-reason' }, legacy.why) : null)
      } else {
        bannerInner = h('div', { className: 'cb-ai-reason' }, tr(lang, 'noEval'))
      }

      // 事后区（实际发生 + 结账复盘 / 逃单研判）
      const postBlocks = []
      const hasPost = !!(bill.settle || bill.reconcile || bill.auditPending || bill.auditFailed || (bill.audit && bill.audit.checks) || bill.status === 'skipped')
      if (hasPost) {
        postBlocks.push(h('div', { key: 'hr', className: 'cb-r-rule-soft' }))

        if (bill.settle) {
          const links = bill.settle.links || []
          const files = bill.settle.files || []
          postBlocks.push(h('div', { key: 'st' },
            h('div', { className: 'cb-r-sec' }, tr(lang, 'actual')),
            h('div', { className: 'cb-r-sm' }, bill.settle.text || ''),
            links.length ? h('div', { className: 'cb-r-kv', style: { marginTop: '6px' } },
              h('span', { className: 'k' }, tr(lang, 'linksLbl')),
              h('span', { className: 'v cb-mono', style: { fontSize: '11.5px' } }, links.join(' / '))) : null,
            files.length ? h('div', { className: 'cb-evgrid' },
              files.map(f => {
                const src = fileUrl(bill.id, f)
                return h('div', { key: f, className: 'cb-evthumb', onClick: () => onZoomImg && onZoomImg(src) },
                  h('img', { src, alt: tr(lang, 'evidenceAlt') }))
              })) : null))
        }

        const rc = bill.reconcile || null
        if (bill.settle && !rc && bill.auditPending) {
          postBlocks.push(h('div', { key: 'rc-ld', className: 'cb-r-gap' },
            h('div', { className: 'cb-r-sec' }, tr(lang, 'reconcile')),
            h('div', { className: 'cb-load' }, h('span', { className: 'cb-spin' }), tr(lang, 'generating'))))
        } else if (bill.settle && !rc && bill.auditFailed) {
          postBlocks.push(h('div', { key: 'rc-fl', className: 'cb-r-gap' },
            h('div', { className: 'cb-r-sec' }, tr(lang, 'reconcile')),
            failRow(bill.auditError, 'audit')))
        } else if (rc) {
          postBlocks.push(h('div', { key: 'rc', className: 'cb-r-gap' },
            h('div', { className: 'cb-r-sec' }, tr(lang, 'reconcile')),
            h('div', { className: 'cb-rec-box ' + (bill.verdict === 'win' ? 'win' : 'lose') },
              rc.prediction ? h('div', { className: 'cb-r-sm' }, rc.prediction) : null,
              rc.structure ? h('div', { className: 'cb-r-mid' }, rc.structure) : null)))
        } else if (bill.audit && bill.audit.checks) {
          postBlocks.push(h('div', { key: 'au', className: 'cb-r-gap' },
            h('div', { className: 'cb-r-sec' }, tr(lang, 'auditLbl')),
            bill.audit.checks.map((c, i) => h('div', { key: i, className: 'cb-r-kv' },
              h('span', { className: 'k' }, c.point),
              h('span', { className: 'v', style: c.hit === 'miss' ? { color: 'var(--amberInk)' } : null },
                (c.hit === 'hit' ? '✓ ' : c.hit === 'miss' ? '✗ ' : '? ') + c.found)))))
        }

        if (bill.status === 'skipped') {
          if (bill.skipPending) {
            postBlocks.push(h('div', { key: 'sk-ld', className: bill.settle ? 'cb-r-gap' : '' },
              h('div', { className: 'cb-r-sec' }, tr(lang, 'skipAudit')),
              h('div', { className: 'cb-load' }, h('span', { className: 'cb-spin' }), tr(lang, 'generating'))))
          } else if (bill.skipFailed) {
            postBlocks.push(h('div', { key: 'sk-fl', className: bill.settle ? 'cb-r-gap' : '' },
              h('div', { className: 'cb-r-sec' }, tr(lang, 'skipAudit')),
              failRow(bill.skipError, 'skip')))
          } else if (bill.skipAudit && (bill.skipAudit.reasons || []).length) {
            postBlocks.push(h('div', { key: 'sk', className: bill.settle ? 'cb-r-gap' : '' },
              h('div', { className: 'cb-r-sec' }, tr(lang, 'skipAudit')),
              bill.skipAudit.reasons.map((r, i) => h('div', { key: i, className: 'cb-r-sm', style: { color: 'var(--mid)', padding: '2px 0' } }, '· ' + r.text))))
          }
        }
      }

      const todayDue = bill.status === 'open' && isDueToday(bill.dueAt)
      const dueStr = !bill.dueAt
        ? `${tr(lang, 'due')} ${tr(lang, 'unlocked')}`
        : todayDue
          ? tr(lang, 'dueToday')
          : `${tr(lang, 'due')} ${mmdd(bill.dueAt)}`
      const dueCls = (!bill.dueAt || todayDue) ? 'warn' : ''

      return h('div', { className: 'cb-receipt' + (warnBorder ? ' warn-border' : '') },
        h('div', { className: 'cb-banner ' + fragCls },
          stampNode,
          h('div', { className: 'cb-r-sec', style: { marginBottom: '6px' } }, tr(lang, 'aiEval')),
          bannerInner),
        h('div', { className: 'cb-r-pad' },
          h('div', null,
            h('div', { className: 'cb-r-sec' }, tr(lang, 'pred')),
            h('div', { className: 'cb-r-claim' }, bill.claim || '')),
          h('div', { className: 'cb-r-gap' },
            h('div', { className: 'cb-r-sec' }, tr(lang, 'stake')),
            h('div', { className: 'cb-stake-grid' },
              h('div', { className: 'cb-stake-cell' },
                h('div', { className: 'cb-stake-top' },
                  h('span', { className: 'cb-stake-k' }, tr(lang, 'money')),
                  h(MeterBars, { level: sv.money.level, tone: sv.money.tone })),
                h('div', { className: 'cb-stake-val ' + sv.money.valCls }, moneyText(s, lang))),
              h('div', { className: 'cb-stake-cell' },
                h('div', { className: 'cb-stake-top' },
                  h('span', { className: 'cb-stake-k' }, tr(lang, 'time')),
                  h(MeterBars, { level: sv.time.level, tone: sv.time.tone })),
                h('div', { className: 'cb-stake-val ' + sv.time.valCls }, timeText(s, lang)))),
            h('div', { className: 'cb-other-row' },
              h('span', { className: 'cb-stake-k' }, tr(lang, 'otherShort')),
              h('span', { className: 'cb-other-v ' + (sv.otherState === 'uncertain' ? 'warn' : sv.otherState === 'none' ? 'muted' : '') },
                h('span', { className: 'cb-odot ' + sv.otherState }),
                h('span', null, otherText(s, lang))))),
          postBlocks,
          h('div', { className: 'cb-foot' },
            h('div', { className: 'cb-foot-row' },
              h('span', { className: 'cb-foot-meta cb-mono' }, '#BG-' + noStr(bill.no) + ' · ' + stamped(bill.createdAt || Date.now())),
              h('span', { className: 'cb-foot-due cb-mono ' + dueCls }, dueStr)))))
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

    const exportPng = async (bill, themeOverride, lang = 'zh') => {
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
      const files = (bill.settle && bill.settle.files) || []
      const links = (bill.settle && bill.settle.links) || []
      const imgs = await Promise.all(files.map(f => loadImage(fileUrl(bill.id, f))))

      const F = (size, weight) => `${weight || 400} ${size}px "PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif`
      const MO = (size, weight) => `${weight || 400} ${size}px "SF Mono",Menlo,Monaco,Consolas,monospace`
      const fragRaw = ev ? ev.fragility : (legacy ? (ANCHOR[legacy.anchorType] || '—') : '')
      const fragText = fragLabel(lang, fragRaw)
      const domRaw = ev ? ev.domain : ''
      const domText = domainLabel(lang, domRaw)
      const C = isDark ? {
        outer: '#141413',
        paper: '#22211E', stub: '#2A2824', line: '#2E2C28',
        ink: '#F2F0EA', mid: '#A8A29E', dim: '#78716C',
        footMuted: '#857F78', footSub: '#68635D',
        mutedTrack: 'rgba(242,240,234,0.14)',
        cardBorder: 'rgba(242,240,234,0.08)',
        cardShadow: 'rgba(0,0,0,0.42)',
        stampFill: '#F2F0EA', stampInk: '#141413',
        red: '#E0827A', green: '#7FAE8B', amber: '#E0A76A',
        banner: fragRaw === '脆弱' ? '#2E2120' : fragRaw === '反脆弱' ? '#1F2922' : '#282723',
        fragColor: fragRaw === '脆弱' ? '#E0827A' : fragRaw === '反脆弱' ? '#7FAE8B' : '#F2F0EA',
        tailColor: domRaw === '右肥尾' ? '#7FAE8B' : (domRaw === '左肥尾' || domRaw === '双侧肥尾') ? '#E0827A' : '#A8A29E',
      } : {
        outer: '#EFECE6',
        paper: '#FDFBF7', stub: '#F5F2EA', line: '#E7E5E0',
        ink: '#1C1B19', mid: '#78716C', dim: '#A8A29E',
        footMuted: '#8B847C', footSub: '#9E978F',
        mutedTrack: 'rgba(28,27,25,0.12)',
        cardBorder: 'rgba(28,27,25,0.08)',
        cardShadow: 'rgba(28,27,25,0.065)',
        stampFill: '#1C1B19', stampInk: '#FFFFFF',
        red: '#C0524A', green: '#4A7C59', amber: '#B45309',
        banner: fragRaw === '脆弱' ? '#FBF0EF' : fragRaw === '反脆弱' ? '#EEF5F0' : '#F2F1EC',
        fragColor: fragRaw === '脆弱' ? '#C0524A' : fragRaw === '反脆弱' ? '#4A7C59' : '#1C1B19',
        tailColor: domRaw === '右肥尾' ? '#4A7C59' : (domRaw === '左肥尾' || domRaw === '双侧肥尾') ? '#C0524A' : '#78716C',
      }

      const canvas = document.createElement('canvas')
      const ctx = canvas.getContext('2d')
      let y = 0
      let bannerEndY = 0
      let cardEndY = 0
      let drawing = false

      // 4 级字阶（20 / 15 / 13 / 11）+ 3 档净空（8 / 16 / 28），全 top 基线精确净空
      const T1 = F(20, 700)
      const T2 = F(15, 500)
      const T3 = F(13, 400)
      const T3B = F(13, 500)
      const T4 = F(11, 400)
      const T4B = F(11, 500)
      const T4M = MO(11, 400)
      const S_TIGHT = 8
      const S_MID = 16
      const S_WIDE = 28

      const text = (str, x, yy, font, color, align) => {
        ctx.font = font
        if (!drawing) return
        ctx.textBaseline = 'top'
        ctx.fillStyle = color
        ctx.textAlign = align || 'left'
        ctx.fillText(str, x, yy)
      }
      const para = (str, font, color, lh, maxW, startX, maxLines) => {
        ctx.font = font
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
      const softRule = () => {
        if (drawing) {
          ctx.strokeStyle = C.line; ctx.lineWidth = 1
          ctx.beginPath(); ctx.moveTo(CX, y); ctx.lineTo(CR, y); ctx.stroke()
        }
        y += S_MID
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

          if (bannerEndY > OUTER_TOP) {
            ctx.fillStyle = C.banner
            ctx.fillRect(CARD_X, OUTER_TOP, CARD_W, bannerEndY - OUTER_TOP)
            ctx.strokeStyle = C.line; ctx.lineWidth = 1
            ctx.beginPath(); ctx.moveTo(CARD_X, bannerEndY); ctx.lineTo(CARD_X + CARD_W, bannerEndY); ctx.stroke()
          }
        }

        // 区块一：AI 评估横幅
        y += 22
        text(tr(lang, 'aiEval'), CX, y, T4, C.dim)
        y += 14 + S_TIGHT
        if (ev || legacy) {
          ctx.font = T1
          const fragW = ctx.measureText(fragText).width
          text(fragText, CX, y, T1, C.fragColor)
          if (drawing && ev) drawCanvasFragility(ctx, fragRaw, CX + fragW + 10, y + 4, C.fragColor)
          const badgeX = CX + fragW + (ev ? 42 : 12)
          if (bill.status === 'settled') {
            const vTxt = tr(lang, bill.verdict === 'win' ? 'win' : 'lose')
            text(vTxt, badgeX, y + 5, T4B, bill.verdict === 'win' ? C.green : C.red)
          } else if (bill.status === 'skipped') {
            text(tr(lang, 'skipped'), badgeX, y + 5, T4B, C.mid)
          }
          y += 24
        } else {
          text(tr(lang, 'noEval'), CX, y, T3, C.mid)
          y += 18
        }

        if (ev) {
          y += S_MID - 2
          if (ev.advice) para(ev.advice, T3, C.ink, 21, CW, CX, 2)
          if (ev.domainReason) { y += S_TIGHT + 2; para(ev.domainReason, T4, C.mid, 17) }
          y += S_MID
          const q = quadMetaOf(ev)
          if (drawing) {
            const cMap = { cc: C.ink, cu: C.green, uc: C.amber, uu: C.red }
            ;[['cc', 0, 0], ['cu', 9, 0], ['uc', 0, 9], ['uu', 9, 9]].forEach(([k, dx, dy]) => {
              ctx.fillStyle = q.key === k ? cMap[k] : C.mutedTrack
              roundRect(ctx, CX + dx, y + dy, 7.5, 7.5, 2); ctx.fill()
            })
          }
          const dimStr = `${ev.inputControllable ? tr(lang, 'inCtrl') : tr(lang, 'inUnctrl')} · ${ev.resultPredictable ? tr(lang, 'resPred') : tr(lang, 'resUnpred')}`
          text(dimStr, CX + 23, y + 2, T4B, ev.inputControllable ? C.mid : C.red)
          if (domRaw) {
            ctx.font = T4B
            const dW = ctx.measureText(domText).width
            text(domText, CR, y + 2, T4B, C.tailColor, 'right')
            if (drawing) drawCanvasTail(ctx, domRaw, CR - dW - 32, y + 1.5, C.tailColor)
          }
          y += 17 + 20
        } else if (legacy) {
          y += S_MID - 2
          if (legacy.quote) para('「' + legacy.quote + '」', T3B, C.ink, 21)
          if (legacy.why) { y += S_TIGHT; para(legacy.why, T4, C.mid, 17) }
          y += 20
        } else {
          y += 20
        }
        bannerEndY = y

        if (drawing) {
          ctx.save()
          ctx.translate(CR - 32, OUTER_TOP + 34)
          ctx.rotate(-6 * Math.PI / 180)
          ctx.textBaseline = 'middle'
          if (bill.status === 'open') {
            ctx.strokeStyle = C.red; ctx.lineWidth = 1.3
            roundRect(ctx, -30, -10.5, 60, 21, 4); ctx.stroke()
            ctx.fillStyle = C.red; ctx.font = F(10, 600); ctx.textAlign = 'center'
            ctx.fillText(tr(lang, 'stampOpen'), 0, 0.5)
          } else {
            ctx.fillStyle = C.stampFill
            roundRect(ctx, -30, -10.5, 60, 21, 4); ctx.fill()
            ctx.fillStyle = C.stampInk; ctx.font = F(10, 600); ctx.textAlign = 'center'
            ctx.fillText(tr(lang, 'stampEnd'), 0, 0.5)
          }
          ctx.restore()
        }

        // 区块二：预判（主角 T2）
        y += S_WIDE
        text(tr(lang, 'pred'), CX, y, T4, C.dim)
        y += 14 + S_TIGHT
        para(bill.claim || '', T2, C.ink, 25)

        // 区块三：投入（三格统一 T3B 无衬线 13px/500 + 左对齐双行）
        y += S_WIDE
        text(tr(lang, 'stake'), CX, y, T4, C.dim)
        y += 14 + S_TIGHT + 2
        const colW = (CW - 10) / 2
        const cellInnerW = colW - 28
        ctx.font = T3B
        const moneyLines = wrapText(ctx, moneyText(s, lang), cellInnerW)
        const timeLines = wrapText(ctx, timeText(s, lang), cellInnerW)
        const maxStakeLines = Math.max(moneyLines.length, timeLines.length)
        const cardH = Math.max(60, 38 + maxStakeLines * 18)
        if (drawing) {
          ctx.fillStyle = C.stub
          roundRect(ctx, CX, y, colW, cardH, 10); ctx.fill()
          roundRect(ctx, CX + colW + 10, y, colW, cardH, 10); ctx.fill()
        }
        text(tr(lang, 'money'), CX + 14, y + 12, T4, C.dim)
        if (drawing) drawCanvasBars(ctx, CX + colW - 58, y + 16, sv.money.level, sv.money.tone, C)
        const mColor = sv.money.valCls === 'warn' ? C.amber : sv.money.valCls === 'muted' ? C.mid : C.ink
        moneyLines.forEach((ln, idx) => text(ln, CX + 14, y + 32 + idx * 18, T3B, mColor))

        const col2X = CX + colW + 10
        text(tr(lang, 'time'), col2X + 14, y + 12, T4, C.dim)
        if (drawing) drawCanvasBars(ctx, col2X + colW - 58, y + 16, sv.time.level, sv.time.tone, C)
        const tColor = sv.time.valCls === 'warn' ? C.amber : C.ink
        timeLines.forEach((ln, idx) => text(ln, col2X + 14, y + 32 + idx * 18, T3B, tColor))
        y += cardH + 10

        const oTxt = otherText(s, lang)
        const oColor = sv.otherState === 'uncertain' ? C.amber : sv.otherState === 'none' ? C.mid : C.ink
        const oDotColor = sv.otherState === 'uncertain' ? C.amber : sv.otherState === 'none' ? C.green : C.ink
        ctx.font = T3B
        const oLines = wrapText(ctx, oTxt, CW - 40)
        const otherH = Math.max(58, 38 + oLines.length * 18)
        if (drawing) {
          ctx.fillStyle = C.stub
          roundRect(ctx, CX, y, CW, otherH, 10); ctx.fill()
        }
        text(tr(lang, 'otherShort'), CX + 14, y + 12, T4, C.dim)
        if (drawing) {
          ctx.fillStyle = oDotColor
          ctx.beginPath(); ctx.arc(CX + 17, y + 39, 2.8, 0, Math.PI * 2); ctx.fill()
        }
        oLines.forEach((ln, idx) => text(ln, CX + 25, y + 32 + idx * 18, T3B, oColor))
        y += otherH

        // 区块四：事后区
        const rc = bill.reconcile || null
        const hasAuditChecks = !!(bill.audit && Array.isArray(bill.audit.checks) && bill.audit.checks.length)
        if (bill.settle || rc || hasAuditChecks || (bill.status === 'skipped' && bill.skipAudit && (bill.skipAudit.reasons || []).length)) {
          y += 24
          softRule()
          if (bill.settle) {
            text(tr(lang, 'actual'), CX, y, T4, C.dim)
            y += 14 + S_TIGHT
            para(bill.settle.text || '', T3, C.ink, 21)
            if (links.length) {
              y += S_TIGHT
              text(tr(lang, 'linksLbl'), CX, y, T4, C.dim)
              y += 14 + 4
              links.forEach(l => para(l, T4M, C.mid, 16, CW, CX))
            }
            if (imgs.some(img => img && img.width && img.height)) y += S_TIGHT
            imgs.forEach(img => {
              if (img && img.width && img.height) {
                const ratio = Math.min(CW / img.width, 360 / img.height)
                const iw = Math.round(img.width * ratio)
                const ih = Math.round(img.height * ratio)
                const ix = CX + Math.round((CW - iw) / 2)
                if (drawing) ctx.drawImage(img, ix, y, iw, ih)
                y += ih + 10
              }
            })
            const bad = imgs.filter(x => !x).length
            if (bad) { text(en ? `▣ ${bad} image(s) attached` : `▣ 图片实证 · ${bad} 张`, CX, y + 4, T4, C.mid); y += 20 }
          }
          if (rc) {
            y += S_MID
            text(tr(lang, 'reconcile'), CX, y, T4, C.dim)
            y += 14 + S_TIGHT
            const recStartY = y + 2
            if (rc.prediction) para(rc.prediction, T3, C.ink, 21, CW - 12, CX + 12)
            if (rc.structure) { y += S_TIGHT; para(rc.structure, T3, C.mid, 21, CW - 12, CX + 12) }
            if (drawing) {
              ctx.fillStyle = bill.verdict === 'win' ? C.green : C.mid
              ctx.fillRect(CX, recStartY, 2, Math.max(14, y - recStartY - 2))
            }
          } else if (hasAuditChecks) {
            y += S_MID
            text(tr(lang, 'auditLbl'), CX, y, T4, C.dim)
            y += 14 + S_TIGHT
            bill.audit.checks.forEach(c => {
              const mark = c.hit === 'hit' ? '✓ ' : c.hit === 'miss' ? '✗ ' : '? '
              para(`${c.point}：${mark}${c.found || ''}`, T4, c.hit === 'miss' ? C.amber : C.mid, 18)
            })
          }
          if (bill.status === 'skipped' && bill.skipAudit && (bill.skipAudit.reasons || []).length) {
            if (bill.settle) y += S_MID
            text(tr(lang, 'skipAudit'), CX, y, T4, C.dim)
            y += 14 + S_TIGHT
            bill.skipAudit.reasons.forEach(r => { para('· ' + r.text, T3, C.mid, 21); y += 2 })
          }
        }

        // 卡片内部底栏（单行统一弱色元信息）
        const todayDue = bill.status === 'open' && isDueToday(bill.dueAt)
        const dueStr = !bill.dueAt
          ? `${tr(lang, 'due')} ${tr(lang, 'unlocked')}`
          : todayDue
            ? tr(lang, 'dueToday')
            : `${tr(lang, 'due')} ${mmdd(bill.dueAt)}`
        const dueClr = (!bill.dueAt || todayDue) ? C.amber : C.mid
        y += 24
        softRule()
        text(`#BG-${noStr(bill.no)} · ${stamped(bill.createdAt || Date.now())}`, CX, y, T4M, C.mid)
        text(dueStr, CR, y, T4M, dueClr, 'right')
        y += 14 + 20
        cardEndY = y

        if (drawing) {
          ctx.restore()
          ctx.strokeStyle = C.cardBorder
          ctx.lineWidth = 1
          roundRect(ctx, CARD_X + 0.5, OUTER_TOP + 0.5, CARD_W - 1, cardEndY - OUTER_TOP - 1, CARD_R - 0.5)
          ctx.stroke()
        }

        // 卡片外底栏（光学内收 6pt 贴合 16pt 圆角重心，低调融底）
        y += S_MID + 2
        const qrSize = 46
        const optInset = 6
        text(tr(lang, 'app'), CARD_X + optInset, y + 8, F(12, 500), C.footMuted)
        text('xusulabs.com/cognitive-bill', CARD_X + optInset, y + 26, MO(10, 400), C.footSub)
        if (drawing) drawCanvasQr(ctx, CARD_X + CARD_W - qrSize - optInset, y, qrSize, C.footMuted)
        y += qrSize + OUTER_BOT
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

      const link = document.createElement('a')
      link.download = `${en ? 'CognitiveBill' : '认知账单'}_${noStr(bill.no)}.png`
      link.href = canvas.toDataURL('image/png')
      link.click()
    }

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

    function NewBill({ initial, lang = 'zh', onCancel, onCreate }) {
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
                  onChange: e => {
                    const cleaned = e.target.value.replace(/[^\d.]/g, '')
                    const firstDot = cleaned.indexOf('.')
                    setCashAmount(firstDot === -1 ? cleaned : cleaned.slice(0, firstDot + 1) + cleaned.slice(firstDot + 1).replace(/\./g, ''))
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
              className: 'cb-in', value: other,
              placeholder: tr(lang, 'otherPh'),
              onChange: e => setOther(e.target.value),
            })) : null,

          h('div', { className: 'cb-status ' + (judge.ok ? 'ok' : 'warn') },
            h('span', { className: 'd' }),
            h('span', null, judge.reason)),

          h('button', {
            type: 'button', className: 'cb-btn cb-btn-main cb-btn-block', disabled: !canSubmit, onClick: submit,
          }, tr(lang, 'submitEval'))))
    }

    /* =========================================================================
       8. 视图二：事前评估与拦截页（单栏）
       ========================================================================= */
    function Evaluate({ draft, state, meta, lang = 'zh', onBack, onApplyRewrite, onForce, onRetry }) {
      const ev = state && state.status === 'ok' ? state.evaluation : null
      const loading = !state || state.status === 'loading'
      const failed = state && state.status === 'failed'
      const gated = ev && ev.evalStatus !== 'valid'
      const fragile = ev && ev.evalStatus === 'valid' && ev.fragility === '脆弱'

      if (loading) {
        return h('div', { className: 'cb-card' },
          h('div', { className: 'cb-step-head' },
            h('span', { className: 'cb-steptitle' }, tr(lang, 'evalTitle'))),
          h('div', { className: 'cb-load' }, h('span', { className: 'cb-spin' }), tr(lang, 'generating')))
      }

      if (failed) {
        const detail = fmtErr(state.error, lang)
        return h('div', { className: 'cb-card' },
          h('div', { className: 'cb-status bad', style: { marginTop: 0 } },
            h('span', { className: 'd' }),
            h('span', null, tr(lang, 'genFailed'))),
          detail ? h('div', { className: 'cb-fail-detail cb-mono', style: { marginBottom: '12px' } }, detail) : null,
          h('div', { className: 'cb-exp' },
            h('button', { type: 'button', className: 'cb-btn cb-btn-main', onClick: onRetry }, tr(lang, 'retry')),
            h('button', { type: 'button', className: 'cb-btn', onClick: onBack }, tr(lang, 'editBack'))))
      }

      if (gated) {
        const hasRewrite = Boolean(ev.gateMessage && ev.gateMessage.trim())
        return h('div', null,
          h('div', { className: 'cb-subbar' },
            h('button', { type: 'button', className: 'cb-back', onClick: onBack }, tr(lang, 'backModify')),
            h('span', { className: 'cb-mono', style: { fontSize: '11.5px', color: 'var(--mid)' } }, tr(lang, 'evalTitle'))),
          h('div', { className: 'cb-card' },
            h('div', { className: 'cb-status warn', style: { marginTop: 0 } },
              h('span', { className: 'd' }),
              h('span', null, ev.evalStatus === 'out_of_scope' ? tr(lang, 'outOfScope') : tr(lang, 'incomplete'))),
            h(GateList, { missing: ev.missing, checks: ev.checks, lang }),
            hasRewrite ? h('div', { className: 'cb-rewrite' },
              h('div', { className: 'cb-r-sec', style: { marginBottom: '4px' } }, tr(lang, 'refRewrite')),
              h('div', null, ev.gateMessage)) : null,
            h('div', { className: 'cb-exp' },
              hasRewrite ? h('button', { type: 'button', className: 'cb-btn cb-btn-main', onClick: () => onApplyRewrite(ev.gateMessage) }, tr(lang, 'applyRewrite')) : null,
              h('button', { type: 'button', className: 'cb-btn' + (hasRewrite ? '' : ' cb-btn-main'), onClick: onBack }, tr(lang, 'editBack')))))
      }

      if (fragile) {
        const previewDueAt = draft.stake && draft.stake.timeMode === 'locked'
          ? endOfDayAfter(Date.now(), draft.stake.days)
          : null
        const previewBill = {
          ...draft, id: 'eval', no: (meta.seq || 0) + 1, createdAt: Date.now(), dueAt: previewDueAt, status: 'open', evaluation: ev,
        }
        return h('div', { className: 'cb-stage' },
          h('div', { className: 'cb-subbar' },
            h('button', { type: 'button', className: 'cb-back', onClick: onBack }, tr(lang, 'backStake')),
            h('span', { className: 'cb-mono', style: { fontSize: '11.5px', color: 'var(--red)' } }, tr(lang, 'fragileGate'))),
          h(Paper, { bill: previewBill, lang, warnBorder: true, noStamp: true }),
          h('div', { className: 'cb-exp' },
            h('button', { type: 'button', className: 'cb-btn', onClick: onBack }, tr(lang, 'adjustInput')),
            h('button', { type: 'button', className: 'cb-btn cb-btn-danger', onClick: onForce }, tr(lang, 'forceCommit'))))
      }

      return null
    }

    /* =========================================================================
       9. 视图三：挂账单 / 结账单详情页（440px 居中舞台 + 顶部返回与删单确认）
       ========================================================================= */
    function BillScreen({ bill, theme = 'dark', lang = 'zh', backLabel, onBack, onOpenSettle, onDelete, onRetry }) {
      const [zoomSrc, setZoomSrc] = useState(null)
      const [confirmDel, setConfirmDel] = useState(false)

      return h('div', { className: 'cb-stage' },
        h('div', { className: 'cb-subbar' },
          h('button', { type: 'button', className: 'cb-back', onClick: onBack }, backLabel || tr(lang, 'backBills')),
          h('div', { className: 'cb-subbar-r' },
            h('span', { className: 'cb-mono', style: { fontSize: '11.5px', color: 'var(--dim)' } }, '#BG-' + noStr(bill.no)),
            onDelete ? h('button', {
              type: 'button', className: 'cb-del-link', onClick: () => setConfirmDel(true),
            }, tr(lang, 'delBtn')) : null)),
        h(Paper, { bill, lang, onRetry, onZoomImg: setZoomSrc }),
        h('div', { className: 'cb-exp' },
          bill.status === 'open'
            ? h('button', { type: 'button', className: 'cb-btn cb-btn-main', onClick: onOpenSettle }, tr(lang, 'toSettle'))
            : null,
          h('button', { type: 'button', className: 'cb-btn', onClick: () => { exportPng(bill, theme, lang).catch(() => {}) } }, tr(lang, 'saveImg'))),
        zoomSrc ? h('div', { className: 'cb-lightbox', onClick: () => setZoomSrc(null) },
          h('img', { src: zoomSrc, alt: tr(lang, 'evidenceAlt') })) : null,
        confirmDel ? h('div', { className: 'cb-modal-mask', onClick: () => setConfirmDel(false) },
          h('div', { className: 'cb-modal', onClick: e => e.stopPropagation() },
            h('div', { className: 'cb-modal-t' }, `${tr(lang, 'delTitle')} · #BG-${noStr(bill.no)}`),
            h('div', { className: 'cb-modal-d' }, tr(lang, 'delDesc')),
            h('div', { className: 'cb-modal-act' },
              h('button', { type: 'button', className: 'cb-btn', onClick: () => setConfirmDel(false) }, tr(lang, 'cancel')),
              h('button', {
                type: 'button', className: 'cb-btn cb-btn-danger',
                onClick: () => { setConfirmDel(false); onDelete(bill.id) },
              }, tr(lang, 'confirmDel'))))) : null)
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
        setUploading(true)
        let lastErr = ''
        for (const file of list) {
          if (!file.type || !file.type.startsWith('image/')) {
            lastErr = tr(lang, 'errImgOnly')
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

      const canSubmit = text.trim().length > 0 && verdict !== null && !uploading
      const s = bill.stake || {}
      const dom = bill.evaluation && bill.evaluation.domain

      const submit = () => {
        if (!canSubmit) return
        onDone({
          text: text.trim(),
          links: link.split(/[\s,，]+/).map(x => x.trim()).filter(Boolean),
          files,
          verdict,
          at: Date.now(),
        })
      }

      return h('div', null,
        h('div', { className: 'cb-subbar' },
          h('button', { type: 'button', className: 'cb-back', onClick: onBack }, tr(lang, 'backBill')),
          h('span', { className: 'cb-mono', style: { fontSize: '12px', color: 'var(--mid)' } }, `${tr(lang, 'settleTitle')} · #BG-${noStr(bill.no)}`)),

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
            h('div', { className: 'lbl' }, tr(lang, 'actual')),
            h('textarea', {
              className: 'cb-ta', rows: 4, value: text,
              placeholder: tr(lang, 'actualPh'),
              onChange: e => setText(e.target.value),
            })),

          h('div', { className: 'cb-field' },
            h('div', { className: 'lbl' }, tr(lang, 'evidenceOpt')),
            h('input', {
              className: 'cb-in', style: { marginBottom: '10px' }, value: link,
              placeholder: tr(lang, 'linksLbl'),
              onChange: e => setLink(e.target.value),
            }),
            h('div', {
              className: 'cb-upload' + (drag ? ' drag' : ''),
              onClick: () => onPickFiles && onPickFiles(uploadFiles),
              onDragOver: e => { e.preventDefault(); setDrag(true) },
              onDragLeave: () => setDrag(false),
              onDrop: handleDrop,
            }, uploading ? tr(lang, 'uploading') : tr(lang, 'uploadHint')),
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

    function BillRow({ bill, density, lang, onOpen }) {
      const ev = bill.evaluation || {}
      const frag = ev.fragility || (bill.anchor ? ANCHOR[bill.anchor.anchorType] : null)
      const fragCls = frag === '脆弱' ? 'fragile' : frag === '反脆弱' ? 'antifragile' : 'robust'
      const minimal = density === 'minimal'
      const todayDue = bill.status === 'open' && isDueToday(bill.dueAt)
      const dueStr = !bill.dueAt
        ? `${tr(lang, 'due')} ${tr(lang, 'unlocked')}`
        : todayDue
          ? tr(lang, 'dueToday')
          : `${tr(lang, 'due')} ${mmdd(bill.dueAt)}`

      let statusNode
      if (bill.status === 'open') {
        statusNode = h('span', { className: 'cb-pill open' }, tr(lang, 'open'))
      } else if (bill.status === 'settled') {
        statusNode = h('span', { className: 'cb-pill ' + (bill.verdict === 'win' ? 'win' : 'lose') }, tr(lang, bill.verdict === 'win' ? 'win' : 'lose'))
      } else {
        statusNode = h('span', { className: 'cb-pill skip' }, tr(lang, 'skipped'))
      }

      return h('div', { className: 'cb-item' + (minimal ? ' min' : ''), onClick: () => onOpen(bill.id) },
        h('span', { className: 'no cb-mono' }, '#' + noStr(bill.no)),
        h('div', { className: 'main' },
          h('div', { className: 'claim' }, bill.claim || ''),
          minimal ? null : h('div', { className: 'meta' },
            h('span', { className: 'cb-mono' + (todayDue ? ' cb-due-today' : '') }, dueStr),
            frag ? h('span', { className: 'cb-pill ' + fragCls, style: { padding: '0 6px', fontSize: '10px' } }, fragLabel(lang, frag)) : null,
            ev.domain ? h('span', { className: 'cb-pill domain', style: { padding: '0 6px', fontSize: '10px' } }, domainLabel(lang, ev.domain)) : null)),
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

      const active = db.bills.filter(b => b.status !== 'void')
      const openList = active.filter(b => b.status === 'open').sort(openCmp)
      const doneList = active.filter(b => b.status !== 'open').sort(closedCmp)
      const timeList = [...active].sort(closedCmp)

      let listNode
      if (!active.length) {
        listNode = h('div', { className: 'cb-empty' }, tr(lang, 'emptyBills'))
      } else if (sortMode === 'time') {
        listNode = h('div', { className: 'cb-list' }, timeList.map(b => h(BillRow, { key: b.id, bill: b, density, lang, onOpen })))
      } else {
        listNode = h(React.Fragment, null,
          openList.length ? h(React.Fragment, null,
            h('div', { className: 'cb-grp-head' },
              h('span', { className: 'cb-grp-title' }, h('span', { className: 'cb-grp-dot' }), tr(lang, 'openGrp') + ' · ' + openList.length),
              h('span', { className: 'cb-grp-meta' }, openMetaLbl)),
            h('div', { className: 'cb-list' }, openList.map(b => h(BillRow, { key: b.id, bill: b, density, lang, onOpen })))) : null,
          doneList.length ? h(React.Fragment, null,
            h('div', { className: 'cb-grp-head' + (openList.length ? ' second' : '') },
              h('span', { className: 'cb-grp-title' }, h('span', { className: 'cb-grp-dot done' }), tr(lang, 'doneGrp') + ' · ' + doneList.length),
              h('span', { className: 'cb-grp-meta' }, closedMetaLbl)),
            h('div', { className: 'cb-list' }, doneList.map(b => h(BillRow, { key: b.id, bill: b, density, lang, onOpen })))) : null)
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

      useEffect(() => {
        let alive = true
        apiGet('/cognitive-bill-api/settings').then(r => {
          if (!alive) return
          setLoading(false)
          if (!r || !r.ok) { setApiErr(true); return }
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
                  h('button', { type: 'button', className: 'cb-btn-xs pri', disabled: saving || !customBaseUrl.trim() || !customModel.trim(), onClick: () => saveModelCfg() }, saving ? tr(lang, 'saving') : tr(lang, 'save'))))),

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

          h('div', { className: 'cb-set-foot cb-mono' },
            h('span', null, dataDir ? `${tr(lang, 'dataDir')} ${dataDir}` : ''),
            h('span', null, 'v' + VERSION))))
    }

    function Dashboard({ db, prefs, filterKey, onFilterChange, onOpen }) {
      const lang = (prefs && prefs.lang) || 'zh'
      const en = lang === 'en'
      const density = (prefs && prefs.density) || 'standard'
      const bills = db.bills.filter(b => b.status !== 'void')
      const total = bills.length

      const fragOf = b => (b.evaluation && b.evaluation.fragility) || (b.anchor ? ANCHOR[b.anchor.anchorType] : null)
      const openCnt = bills.filter(b => b.status === 'open').length
      const settledCnt = bills.filter(b => b.status === 'settled').length
      const skipCnt = bills.filter(b => b.status === 'skipped').length
      const antiCnt = bills.filter(b => fragOf(b) === '反脆弱').length
      const robCnt = bills.filter(b => fragOf(b) === '强韧').length
      const fragCnt = bills.filter(b => fragOf(b) === '脆弱').length

      const groups = { cc: [], cu: [], uc: [], uu: [] }
      bills.forEach(b => {
        const e = evalOf(b)
        const k = (e.controllable ? 'c' : 'u') + (e.predictable ? 'c' : 'u')
        groups[k].push(b)
      })
      const pct = n => (total ? Math.round((n / total) * 100) : 0)

      const cells = [
        ['cc', tr(lang, 'qCcTitle'), tr(lang, 'qCcSub'), ''],
        ['cu', tr(lang, 'qCuTitle'), tr(lang, 'qCuSub'), 'green'],
        ['uc', tr(lang, 'qUcTitle'), tr(lang, 'qUcSub'), 'amber'],
        ['uu', tr(lang, 'qUuTitle'), tr(lang, 'qUuSub'), 'red'],
      ]

      const uncontrolled = pct(groups.uc.length + groups.uu.length)
      const safe = pct(groups.cc.length)
      const explore = pct(groups.cu.length)
      let insight
      if (!total) {
        insight = en ? '0 bills recorded.' : '共 0 笔账单。'
      } else if (uncontrolled >= 40) {
        insight = en
          ? `${uncontrolled}% of bills have uncapped inputs — consider setting caps for high-cost actions.`
          : `近期「投入不可控」占 ${uncontrolled}%，注意给高耗动作补齐投入上限。`
      } else if (safe >= 75) {
        insight = en
          ? `${safe}% are in Steady execution — consider reserving 20%–30% for Low-Cost Trials.`
          : `近期 ${safe}% 在「稳健执行」区，可留 20%–30% 投入做「小成本试错」。`
      } else if (explore >= 20 && uncontrolled <= 35) {
        insight = en
          ? `Balanced structure: downside capped with ${explore}% in Low-Cost Trials.`
          : `结构均衡：守住投入底线，并保留了 ${explore}% 的小成本试错。`
      } else {
        insight = en ? 'Balanced distribution.' : '分布均衡。'
      }

      const filtered = filterKey ? [...groups[filterKey]].sort(byCreatedDesc) : null
      const cntTxt = n => (en ? `${n}` : `${n} 笔`)

      return h('div', { className: 'cb-card' },
        h('div', { className: 'cb-summary' },
          h('div', { className: 'cb-sum-grp' },
            h('span', { className: 'cb-sum-item' }, tr(lang, 'open'), h('strong', { className: 'cb-mono' }, openCnt)),
            h('span', { className: 'cb-sum-item' }, tr(lang, 'settledCnt'), h('strong', { className: 'cb-mono' }, settledCnt)),
            h('span', { className: 'cb-sum-item' }, tr(lang, 'skipped'), h('strong', { className: 'cb-mono' }, skipCnt))),
          h('div', { className: 'cb-sum-grp' },
            h('span', { className: 'cb-sum-item' }, fragLabel(lang, '反脆弱'), h('strong', { className: 'cb-mono', style: { color: 'var(--green)' } }, antiCnt)),
            h('span', { className: 'cb-sum-item' }, fragLabel(lang, '强韧'), h('strong', { className: 'cb-mono' }, robCnt)),
            h('span', { className: 'cb-sum-item' }, fragLabel(lang, '脆弱'), h('strong', { className: 'cb-mono', style: { color: 'var(--red)' } }, fragCnt)))),

        h('div', { className: 'cb-qgrid' }, cells.map(([k, title, sub, tone]) =>
          h('button', {
            key: k, type: 'button',
            className: 'cb-qcard ' + tone + (filterKey === k ? ' active' : ''),
            onClick: () => onFilterChange(filterKey === k ? null : k),
          },
          h('div', null,
            h('div', { className: 't' }, title),
            h('div', { className: 's' }, sub)),
          h('div', null,
            h('div', { className: 'n cb-mono' }, pct(groups[k].length) + '%'),
            h('div', { className: 'c cb-mono' }, cntTxt(groups[k].length)))))),

        h('div', { className: 'cb-insight' }, h('b', null, tr(lang, 'healthLbl')), insight),

        filtered ? h('div', { style: { marginTop: '18px' } },
          h('div', { className: 'cb-step-head', style: { marginBottom: '8px' } },
            h('span', { className: 'cb-steptitle', style: { fontSize: '12.5px' } }, `${tr(lang, 'filterRes')} · ${cntTxt(filtered.length)}`),
            h('button', { type: 'button', className: 'cb-back', style: { marginLeft: 'auto', fontSize: '11.5px' }, onClick: () => onFilterChange(null) }, tr(lang, 'clearFilter'))),
          filtered.length
            ? h('div', { className: 'cb-list' }, filtered.map(b => h(BillRow, { key: b.id, bill: b, density, lang, onOpen })))
            : h('div', { className: 'cb-empty' }, tr(lang, 'emptyBills'))) : null)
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
      const [formKey, setFormKey] = useState(0)
      const [draft, setDraft] = useState(null)
      const [evalState, setEvalState] = useState(null)
      const [drawerOpen, setDrawerOpen] = useState(false)
      const [tick, setTick] = useState(0)
      const skipTried = useRef(new Set())
      const saveTimer = useRef(null)
      const hydratedRef = useRef(false)
      const evalReqId = useRef(0)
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
        setView({ k: from === 'review' ? 'review' : 'list' })
      }, [backup])

      const requestAudit = useCallback((b, initialPatch) => {
        patchBill(b.id, { ...(initialPatch || {}), auditPending: true, auditFailed: false, auditError: '', pendingAt: Date.now() })
        const st = b.settle || {}
        api('/cognitive-bill-api/skill-b', {
          claim: b.claim,
          stake: b.stake,
          evaluation: b.evaluation || null,
          verdict: b.verdict || null,
          lang,
          settle: { text: st.text || '', links: st.links || [], files: st.files || [] },
        }).then(r => {
          if (r && r.ok && r.reconcile) patchBill(b.id, { reconcile: r.reconcile, auditPending: false, auditFailed: false, auditError: '' })
          else patchBill(b.id, { auditPending: false, auditFailed: true, auditError: (r && r.error) || '' })
        }).catch(e => patchBill(b.id, { auditPending: false, auditFailed: true, auditError: String((e && e.message) || e) }))
      }, [patchBill, lang])

      const runSkip = useCallback(bill => {
        patchBill(bill.id, {
          status: 'skipped', skipPending: true, skipFailed: false, skipError: '', pendingAt: Date.now(),
          skipAudit: { reasons: [], at: Date.now() },
        })
        const plannedDays = (bill.stake && Number(bill.stake.days))
          || Math.max(1, Math.round(((bill.dueAt || Date.now()) - (bill.createdAt || Date.now())) / 86400000))
        api('/cognitive-bill-api/skill-c', {
          claim: bill.claim,
          stake: bill.stake,
          evaluation: bill.evaluation || null,
          days: plannedDays,
          lang,
        }).then(r => {
          patchBill(bill.id, r && r.ok && r.skipAudit
            ? { skipAudit: { ...r.skipAudit, at: Date.now() }, skipPending: false, skipFailed: false, skipError: '' }
            : { skipPending: false, skipFailed: true, skipError: (r && r.error) || '' })
        }).catch(e => patchBill(bill.id, { skipPending: false, skipFailed: true, skipError: String((e && e.message) || e) }))
      }, [patchBill, lang])

      const retryAnchor = useCallback(bill => {
        patchBill(bill.id, { anchorPending: true, anchorFailed: false, anchorError: '', pendingAt: Date.now() })
        api('/cognitive-bill-api/skill-a', {
          claim: bill.claim, stake: bill.stake, frontControllable: stakesJudge(bill.stake).ok, lang,
        }).then(r => {
          if (r && r.ok && r.evaluation) patchBill(bill.id, { evaluation: r.evaluation, anchorPending: false, anchorFailed: false, anchorError: '' })
          else patchBill(bill.id, { anchorPending: false, anchorFailed: true, anchorError: (r && r.error) || '' })
        }).catch(e => patchBill(bill.id, { anchorPending: false, anchorFailed: true, anchorError: String((e && e.message) || e) }))
      }, [patchBill, lang])

      const commitBill = useCallback((d, ev) => {
        const now = Date.now()
        const billId = id()
        const dueAt = d.stake && d.stake.timeMode === 'locked'
          ? endOfDayAfter(now, d.stake.days)
          : null
        setDb(cur => {
          const nextNo = (cur.meta.seq || 0) + 1
          const bill = {
            id: billId,
            no: nextNo,
            claim: d.claim,
            stake: d.stake,
            evaluation: ev || null,
            anchor: null,
            status: 'open',
            createdAt: now,
            dueAt,
            settle: null, reconcile: null, skipAudit: null, verdict: null,
          }
          const next = { ...cur, bills: [bill, ...cur.bills], meta: { ...cur.meta, seq: nextNo } }
          save(next)
          backup(next, { immediate: true })
          return next
        })
        return billId
      }, [backup])

      const cancelEval = useCallback(() => {
        evalReqId.current += 1
      }, [])

      const startEvaluate = d => {
        const reqId = ++evalReqId.current
        setDraft(d)
        setEvalState({ status: 'loading' })
        setView({ k: 'evaluate' })
        const frontOk = stakesJudge(d.stake).ok
        api('/cognitive-bill-api/skill-a', {
          claim: d.claim, stake: d.stake, frontControllable: frontOk, lang,
        }).then(r => {
          if (evalReqId.current !== reqId) return
          if (!r || !r.ok || !r.evaluation) {
            setEvalState({ status: 'failed', error: (r && r.error) || '' })
            return
          }
          const raw = r.evaluation
          // 尊重后台已结合场景清洗的 inputControllable，仅做结构公式一致兜底
          const finalCtrl = Boolean(raw.inputControllable)
          const forcedFrag = (!finalCtrl || raw.domain === '左肥尾' || raw.domain === '双侧肥尾')
            ? '脆弱'
            : (raw.fragility || (raw.domain === '右肥尾' ? '反脆弱' : '强韧'))
          const ev = raw.evalStatus === 'valid'
            ? { ...raw, inputControllable: finalCtrl, fragility: forcedFrag }
            : raw
          setEvalState({ status: 'ok', evaluation: ev })
          if (ev.evalStatus === 'valid' && ev.fragility !== '脆弱') {
            const billId = commitBill(d, ev)
            setDraft(null)
            setEvalState(null)
            setView({ k: 'bill', id: billId, from: 'list' })
          }
        }).catch(e => {
          if (evalReqId.current !== reqId) return
          setEvalState({ status: 'failed', error: String((e && e.message) || e) })
        })
      }

      const forceCommit = () => {
        if (!draft || !evalState || evalState.status !== 'ok') return
        const billId = commitBill(draft, evalState.evaluation)
        setDraft(null)
        setEvalState(null)
        setView({ k: 'bill', id: billId, from: 'list' })
      }

      const settleBill = (bill, payload) => {
        const settleData = { text: payload.text, links: payload.links, files: payload.files, at: payload.at }
        requestAudit(
          { ...bill, settle: settleData, verdict: payload.verdict },
          {
            status: 'settled',
            settledAt: Date.now(),
            settle: settleData,
            verdict: payload.verdict,
            skipPending: false,
            skipFailed: false,
          },
        )
        setView(cur => ({ k: 'bill', id: bill.id, from: cur.from || 'list' }))
      }

      const openNewBill = () => {
        cancelEval()
        setDraft(null)
        setEvalState(null)
        setFormKey(k => k + 1)
        setView({ k: 'new' })
      }

      // 应用重启后，超过 60 秒还挂着的 pending 收掉并置 Failed 以保留重试入口
      useEffect(() => {
        const now = Date.now()
        db.bills.forEach(b => {
          if (!(b.anchorPending || b.auditPending || b.skipPending)) return
          if (now - (b.pendingAt || 0) <= 60000) return
          const patch = {}
          if (b.anchorPending) { patch.anchorPending = false; patch.anchorFailed = true }
          if (b.auditPending) { patch.auditPending = false; patch.auditFailed = true }
          if (b.skipPending) { patch.skipPending = false; patch.skipFailed = true }
          patchBill(b.id, patch)
        })
      }, [])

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
          if (b.skipAudit || skipTried.current.has(b.id)) return
          skipTried.current.add(b.id)
          runSkip(b)
        })
      }, [db.bills, tick, runSkip])

      const activeBillsCount = db.bills.filter(b => b.status !== 'void').length

      const current = (view.k === 'bill' || view.k === 'settle')
        ? db.bills.find(b => b.id === view.id)
        : null

      const activeTab = view.k === 'review' ? 'review' : view.k === 'settings' ? 'settings' : 'list'

      const mobTitle = view.k === 'review' ? tr(lang, 'review')
        : view.k === 'settings' ? tr(lang, 'settings')
        : view.k === 'new' ? tr(lang, 'newBillTitle')
        : view.k === 'evaluate' ? tr(lang, 'evalTitle')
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
                onClick: () => { cancelEval(); setView({ k }) },
              }, k === 'list' ? `${tr(lang, 'bills')} ${activeBillsCount}` : tr(lang, 'review'))))),
          h('div', { className: 'cb-bar-r' },
            h('button', {
              type: 'button',
              className: 'cb-gear' + (view.k === 'settings' ? ' on' : ''),
              'aria-label': tr(lang, 'settings'),
              title: tr(lang, 'settings'),
              onClick: () => {
                cancelEval()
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
              onClick: () => { cancelEval(); setDrawerOpen(false); setView({ k: 'list' }) },
            }, h('span', null, tr(lang, 'bills')), h('span', { className: 'cb-mono', style: { fontSize: '12px', color: 'var(--dim)' } }, activeBillsCount)),
            h('button', {
              type: 'button', className: 'cb-drawer-item' + (activeTab === 'review' ? ' on' : ''),
              onClick: () => { cancelEval(); setDrawerOpen(false); setView({ k: 'review' }) },
            }, h('span', null, tr(lang, 'review')))),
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
        body = h(NewBill, {
          key: formKey,
          initial: draft,
          lang,
          onCancel: () => { cancelEval(); setView({ k: 'list' }) },
          onCreate: startEvaluate,
        })
      } else if (view.k === 'evaluate' && draft) {
        body = h(Evaluate, {
          draft, state: evalState, meta: db.meta, lang,
          onBack: () => { cancelEval(); setEvalState(null); setFormKey(k => k + 1); setView({ k: 'new' }) },
          onApplyRewrite: msg => { cancelEval(); setDraft({ ...draft, claim: String(msg || '').slice(0, MAX_CLAIM) }); setEvalState(null); setFormKey(k => k + 1); setView({ k: 'new' }) },
          onForce: forceCommit,
          onRetry: () => startEvaluate(draft),
        })
      } else if (view.k === 'bill' && current) {
        const fromReview = view.from === 'review'
        body = h(BillScreen, {
          key: current.id,
          bill: current,
          theme,
          lang,
          backLabel: fromReview ? tr(lang, 'backReview') : tr(lang, 'backBills'),
          onBack: () => setView({ k: fromReview ? 'review' : 'list' }),
          onOpenSettle: () => setView({ k: 'settle', id: current.id, from: view.from || 'list' }),
          onDelete: billId => deleteBill(billId, view.from || 'list'),
          onRetry: kind => {
            const b = db.bills.find(x => x.id === current.id) || current
            if (kind === 'anchor') retryAnchor(b)
            if (kind === 'audit') requestAudit(b)
            if (kind === 'skip') runSkip(b)
          },
        })
      } else if (view.k === 'settle' && current) {
        body = h(SettleScreen, {
          key: current.id,
          bill: current,
          lang,
          onPickFiles: pickFiles,
          onBack: () => setView({ k: 'bill', id: current.id, from: view.from || 'list' }),
          onDone: payload => settleBill(current, payload),
        })
      } else if (view.k === 'review') {
        body = h(Dashboard, {
          db,
          prefs,
          filterKey: reviewFilter,
          onFilterChange: setReviewFilter,
          onOpen: billId => setView({ k: 'bill', id: billId, from: 'review' }),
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
          '--line': t.line, '--lineStrong': t.lineStrong, '--dash': t.dash,
          '--ink': t.ink, '--mid': t.mid, '--dim': t.dim, '--fill': t.fill,
          '--red': t.red, '--redBg': t.redBg, '--redLine': t.redLine, '--redBanner': t.redBanner,
          '--green': t.green, '--greenBg': t.greenBg, '--greenLine': t.greenLine, '--greenBanner': t.greenBanner,
          '--amberInk': t.amberInk, '--amberBg': t.amberBg, '--amberLine': t.amberLine,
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