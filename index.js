import { existsSync } from 'node:fs'
import { mkdir, writeFile, readFile, rename, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

/**
 * 认知账单 · 后台
 * 职责只有三件：三个 AI 解读端点、附件落盘、账本读写持久化。
 * 不裁决、不劝退、不给建议。
 */
export const name = 'cognitive-bill'
export const inject = ['webServer', 'llm', 'agentDefaultModel']

const HERE = path.dirname(fileURLToPath(import.meta.url))
const SKILLS_DIR = path.join(HERE, 'skills')
const LEGACY_ROOT_DIR = path.join(os.homedir(), 'Desktop', '个人哲学史', '认知账单')
const DEFAULT_ROOT_DIR = path.join(os.homedir(), '.dsh', 'cognitive-bill')
const ROOT_DIR = existsSync(LEGACY_ROOT_DIR) ? LEGACY_ROOT_DIR : DEFAULT_ROOT_DIR
const ATTACH_DIR = path.join(ROOT_DIR, 'attachments')
const SETTINGS_FILE = path.join(ROOT_DIR, 'settings.json')
const BILLS_FILE = path.join(ROOT_DIR, 'bills.jsonl')
const MAX_BODY = 12 * 1024 * 1024
const MAX_CLAIM = 480

const DEFAULT_SETTINGS = {
  modelMode: 'dsh-default', // 'dsh-default' | 'dsh-selected' | 'custom'
  provider: '',
  model: '',
  customBaseUrl: '',
  customApiKey: '',
  customModel: '',
}

const maskApiKey = k => {
  const s = String(k || '').trim()
  if (!s) return ''
  if (s.length <= 8) return '••••' + s.slice(-2)
  return s.slice(0, 3) + '••••••••••••' + s.slice(-4)
}

const loadSettings = async () => {
  try {
    const raw = await readFile(SETTINGS_FILE, 'utf8')
    const o = JSON.parse(raw)
    if (!o || typeof o !== 'object') return { ...DEFAULT_SETTINGS }
    return {
      modelMode: ['dsh-default', 'dsh-selected', 'custom'].includes(o.modelMode) ? o.modelMode : 'dsh-default',
      provider: String(o.provider || '').trim().slice(0, 120),
      model: String(o.model || '').trim().slice(0, 160),
      customBaseUrl: String(o.customBaseUrl || '').trim().slice(0, 300),
      customApiKey: String(o.customApiKey || '').trim().slice(0, 300),
      customModel: String(o.customModel || '').trim().slice(0, 160),
    }
  } catch {
    return { ...DEFAULT_SETTINGS }
  }
}

const saveSettings = async next => {
  await mkdir(ROOT_DIR, { recursive: true })
  await writeFile(SETTINGS_FILE, JSON.stringify(next, null, 2), { encoding: 'utf8', mode: 0o600 })
}

/* ---------------------------------------------------------------- 基础 */

const send = (res, status, obj) => {
  const body = JSON.stringify(obj)
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'content-length': Buffer.byteLength(body),
    'cache-control': 'no-store',
  })
  res.end(body)
}

const readBody = async req => {
  const chunks = []
  let size = 0
  for await (const c of req) {
    size += c.length
    if (size > MAX_BODY) throw new Error('too-large')
    chunks.push(c)
  }
  const raw = Buffer.concat(chunks).toString('utf8')
  return raw ? JSON.parse(raw) : {}
}

const jsonBlock = raw => {
  const s = String(raw || '').trim()
  if (!s) return null
  // 优先剥离 markdown 代码块并直接解析
  const fenced = s.match(/```(?:json)?\s*([\s\S]*?)```/i)
  const candidates = fenced ? [fenced[1].trim(), s] : [s]
  for (const text of candidates) {
    try {
      const parsed = JSON.parse(text)
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed
    } catch {}
    // 平衡花括号扫描，跳过字符串内部引号与转义
    let depth = 0
    let start = -1
    let inStr = false
    let esc = false
    for (let i = 0; i < text.length; i++) {
      const ch = text[i]
      if (inStr) {
        if (esc) { esc = false; continue }
        if (ch === '\\') { esc = true; continue }
        if (ch === '"') inStr = false
        continue
      }
      if (ch === '"') { inStr = true; continue }
      if (ch === '{') {
        if (depth === 0) start = i
        depth++
      } else if (ch === '}') {
        if (depth > 0) depth--
        if (depth === 0 && start !== -1) {
          try {
            const parsed = JSON.parse(text.slice(start, i + 1))
            if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed
          } catch {}
          start = -1
        }
      }
    }
  }
  return null
}

/** 每次请求都重新读，改 md 立即生效，不用重启 */
const loadSkill = async (file, fallback) => {
  try {
    const t = await readFile(path.join(SKILLS_DIR, file), 'utf8')
    return t.trim() || fallback
  } catch {
    return fallback
  }
}

const callCustomOpenAI = async ({ baseUrl, apiKey, model }, system, user, timeout = 60000) => {
  const base = String(baseUrl || '').trim().replace(/\/+$/, '')
  if (!base) throw new Error('missing-base-url')
  if (!model) throw new Error('missing-model')
  const endpoint = /\/chat\/completions$/i.test(base) ? base : `${base}/chat/completions`
  const headers = { 'content-type': 'application/json' }
  if (apiKey) headers.authorization = `Bearer ${apiKey}`
  const resp = await fetch(endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model,
      messages: [
        ...(system ? [{ role: 'system', content: system }] : []),
        { role: 'user', content: user },
      ],
      stream: false,
    }),
    signal: AbortSignal.timeout(timeout),
  })
  const text = await resp.text()
  if (!resp.ok) {
    let detail = text.slice(0, 200)
    try {
      const errObj = JSON.parse(text)
      detail = (errObj && errObj.error && errObj.error.message) || (errObj && errObj.message) || detail
    } catch {}
    throw new Error(`HTTP ${resp.status}: ${String(detail).slice(0, 200)}`)
  }
  let data = null
  try { data = JSON.parse(text) } catch { throw new Error('invalid-json-response') }
  const content = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content
  if (typeof content === 'string' && content.trim()) return content
  if (Array.isArray(content)) {
    const joined = content.map(p => (p && typeof p.text === 'string' ? p.text : '')).join('')
    if (joined.trim()) return joined
  }
  throw new Error('empty-response')
}

const streamViaDsh = async (ctx, provider, model, system, user, timeout = 60000) => {
  const parts = []
  for await (const c of ctx.llm.stream({
    provider,
    model,
    system,
    messages: [{ role: 'user', content: [{ type: 'text', text: user }] }],
    signal: AbortSignal.timeout(timeout),
  })) {
    if (c && c.type === 'text-delta') parts.push(c.text)
    if (c && c.type === 'finish' && c.reason && c.reason.kind === 'error') {
      throw new Error((c.reason.failure && c.reason.failure.message) || 'llm-stream-error')
    }
  }
  return parts.join('')
}

const streamText = async (ctx, system, user, timeout = 60000, overrideCfg = null) => {
  const cfg = overrideCfg || await loadSettings()
  if (cfg.modelMode === 'custom') {
    return callCustomOpenAI({
      baseUrl: cfg.customBaseUrl,
      apiKey: cfg.customApiKey,
      model: cfg.customModel,
    }, system, user, timeout)
  }
  if (cfg.modelMode === 'dsh-selected' && cfg.provider && cfg.model) {
    return streamViaDsh(ctx, cfg.provider, cfg.model, system, user, timeout)
  }
  const sel = ctx.agentDefaultModel.currentSelection()
  return streamViaDsh(ctx, sel.provider, sel.model, system, user, timeout)
}

const langHint = lang => lang === 'en'
  ? '\n\n[Language Note] UI language is English. Keep JSON keys and enum values (valid/incomplete/out_of_scope, 薄尾/右肥尾/左肥尾/双侧肥尾, 脆弱/强韧/反脆弱) exact as specified, and write all human-readable string values (checks, gate_message, domainReason, advice, reconcilePrediction, reconcileStructure, reasons[].text) in concise, natural plain English.'
  : ''

/* ---------------------------------------------------------------- 提示词 */

const stakeLine = s => {
  const x = s || {}
  const money = x.moneyMode || (Number(x.cashPct) > 0 ? 'locked' : (x.cashPct === 0 ? 'none' : 'uncertain'))
  const time = x.timeMode || (Number(x.days) > 0 ? 'locked' : 'uncertain')
  const otherM = x.otherMode || (String(x.other || '').trim() ? 'locked' : 'uncertain')
  const pct = Number(x.cashPct) || 0
  const days = Number(x.days) || 0
  const moneyText = money === 'uncertain' ? '未设定上限（不确定）'
    : money === 'none' ? '无需现金'
    : `${pct}%${x.cashAmount ? `（约 ${x.cashAmount} 元）` : ''}`
  const timeText = time === 'uncertain' ? '未设定上限（不确定）' : `${days} 天`
  const otherText = otherM === 'uncertain' ? '未设定（不确定）'
    : otherM === 'none' ? '无额外隐性消耗'
    : (String(x.other || '').trim() || '未填写')
  return [
    `金钱：${moneyText}`,
    `时间：${timeText}`,
    `其他投入资源：${otherText}`,
  ].join('\n')
}

const SKILL_A_SYS = [
  '你在对一笔认知账单做事前结构评估。先做范围校验（action/structure/verifiable），再结合实际场景判投入可控、领域分布（薄尾/右肥尾/左肥尾/双侧肥尾）、结果可预测与脆弱性（脆弱/强韧/反脆弱）。',
  '仅输出 JSON，不要 Markdown 代码块。',
  '{"eval_status":"valid|incomplete|out_of_scope","missing":[],"gate_message":"","inputControllable":true,"resultPredictable":false,"domain":"薄尾|右肥尾|左肥尾|双侧肥尾","domainReason":"25字以内","fragility":"脆弱|强韧|反脆弱","advice":"2-3句自然连贯的话"}',
].join('\n')

const SKILL_B_SYS = [
  '你在给一张结账的认知账单写两段复盘：reconcilePrediction（核对现实结果带来的认知更新）和 reconcileStructure（核对投入边界与结构判断是否看错）。',
  '只输出 JSON：{"reconcilePrediction":"...","reconcileStructure":"..."}',
].join('\n')

const SKILL_C_SYS = [
  '一张账单过了到期日 23:59 还没结账，已经封账为「已逃单」。结合这句预判要做的行为和当初设的投入，找出人最可能卡住的 1–2 个具体环节。',
  '不要做心理分析，不评价人，不给说教建议，只输出 JSON：',
  '{"reasons":[{"text":"一句说清最可能卡在哪"}]}',
].join('\n')

/* ---------------------------------------------------------------- 解析 */

const DOMAINS = ['薄尾', '右肥尾', '左肥尾', '双侧肥尾']

/** 清洗挂账评估：尊重 AI 结合实际场景判出的投入可控性，并按结构公式保持脆弱性标签一致。 */
const pickEvaluation = (raw, frontControllable) => {
  const o = jsonBlock(raw)
  if (!o) return null
  const status = ['valid', 'incomplete', 'out_of_scope'].includes(o.eval_status) ? o.eval_status : 'incomplete'
  const MISSING = ['action', 'structure', 'verifiable']
  const missing = Array.isArray(o.missing) ? o.missing.filter(x => MISSING.includes(x)) : []
  const rawChecks = (o.checks && typeof o.checks === 'object') ? o.checks : {}
  const checks = {
    action: String(rawChecks.action || '').trim().slice(0, 140),
    structure: String(rawChecks.structure || '').trim().slice(0, 140),
    verifiable: String(rawChecks.verifiable || '').trim().slice(0, 140),
  }
  const ev = {
    evalStatus: status,
    missing,
    checks,
    gateMessage: String(o.gate_message || '').trim().slice(0, 280),
  }
  if (status !== 'valid') return ev
  const aiCtl = typeof o.inputControllable === 'boolean' ? o.inputControllable : null
  const ctl = aiCtl !== null ? aiCtl : (frontControllable !== false)
  const domain = DOMAINS.includes(o.domain) ? o.domain : null
  if (!domain) return null
  // 结构公式一致兜底：不可控或含左/双侧肥尾一律「脆弱」；可控+右肥尾=「反脆弱」；可控+薄尾=「强韧」
  const fragility = (!ctl || domain === '左肥尾' || domain === '双侧肥尾')
    ? '脆弱'
    : domain === '右肥尾' ? '反脆弱' : '强韧'
  return {
    ...ev,
    missing: [],
    inputControllable: ctl,
    overrodeFront: frontControllable !== false && aiCtl === false,
    resultPredictable: o.resultPredictable === true,
    domain,
    domainReason: String(o.domainReason || '').trim().slice(0, 160),
    fragility,
    advice: String(o.advice || '').trim().slice(0, 900),
  }
}

const pickReconcile = raw => {
  const o = jsonBlock(raw)
  if (!o) return null
  const prediction = String(o.reconcilePrediction || '').trim().slice(0, 900)
  const structure = String(o.reconcileStructure || '').trim().slice(0, 900)
  if (!prediction && !structure) return null
  return { prediction, structure }
}

const pickReasons = (raw) => {
  const o = jsonBlock(raw)
  if (!o) return null
  const list = (Array.isArray(o.reasons) ? o.reasons : [])
    .filter(r => r && typeof r.text === 'string' && r.text.trim())
    .slice(0, 3)
    .map(r => ({ text: String(r.text).trim().slice(0, 160), quote: String(r.quote || '').trim().slice(0, 80) }))
  if (!list.length) return null
  return { reasons: list }
}

/* ---------------------------------------------------------------- 附件 */

const safeId = s => String(s || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 40)
const safeName = s => path.basename(String(s || '')).replace(/[^A-Za-z0-9._-]/g, '').slice(0, 80)

const MIME = {
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.webp': 'image/webp', '.gif': 'image/gif', '.avif': 'image/avif',
  '.pdf': 'application/pdf',
}

export function apply(ctx) {
  const reg = (p, handler) => ctx.webServer.register({ kind: 'exact', path: p, handler })

  /* -------- Skill A：事前预判识别与结构评估 -------- */
  reg('/cognitive-bill-api/skill-a', async (req, res) => {
    try {
      if (req.method !== 'POST') return send(res, 405, { ok: false, error: 'method' })
      const body = await readBody(req)
      const claim = String(body.claim || '').trim().slice(0, MAX_CLAIM)
      if (!claim) return send(res, 400, { ok: false, error: 'empty-claim' })
      const front = body.frontControllable !== false

      const user = [
        `预判：${claim}`,
        '',
        '投入：',
        stakeLine(body.stake),
        '',
        `三项投入上限是否均已锁定：${front ? '是' : '否（含未设上限项，请结合场景判断是否真有失控风险）'}`,
      ].join('\n')

      const sys = await loadSkill('脆弱性评估.md', SKILL_A_SYS)
      const raw = await streamText(ctx, sys, user + langHint(body.lang), 45000)
      const evaluation = pickEvaluation(raw, front)
      if (!evaluation) return send(res, 200, { ok: false, error: 'unparsed' })
      return send(res, 200, { ok: true, evaluation })
    } catch (e) {
      return send(res, 500, { ok: false, error: String((e && e.message) || e) })
    }
  })

  reg('/cognitive-bill-api/skill-b', async (req, res) => {
    try {
      if (req.method !== 'POST') return send(res, 405, { ok: false, error: 'method' })
      const body = await readBody(req)
      const claim = String(body.claim || '').trim().slice(0, MAX_CLAIM)
      if (!claim) return send(res, 400, { ok: false, error: 'empty-claim' })

      const settle = body.settle || {}
      const ev = body.evaluation || {}
      const files = Array.isArray(settle.files) ? settle.files : []
      const links = Array.isArray(settle.links) ? settle.links : []

      const verdictTxt = body.verdict === 'win' ? '预判成功' : body.verdict === 'lose' ? '预判失败' : '未提供'

      const user = [
        `当初的预判：${claim}`,
        '',
        '当初的投入：',
        stakeLine(body.stake),
        '',
        '事前评估：',
        `投入可控：${typeof ev.inputControllable === 'boolean' ? (ev.inputControllable ? '是' : '否') : '未判'}`,
        `结果可预测：${typeof ev.resultPredictable === 'boolean' ? (ev.resultPredictable ? '是' : '否') : '未判'}`,
        `领域：${ev.domain || '未判'}`,
        `脆弱性：${ev.fragility || '未判'}`,
        `事前认知评估：${ev.advice || '无'}`,
        '',
        `用户自判结果：${verdictTxt}`,
        `实际发生了什么：${String(settle.text || '').trim() || '未填'}`,
        `证据链接：${links.length ? links.join(' / ') : '无'}`,
        `证据图片：${files.length ? `已附 ${files.length} 张截图（仅本地存档，模型不可见）` : '无'}`,
      ].join('\n')

      const sys = await loadSkill('对账.md', SKILL_B_SYS)
      const raw = await streamText(ctx, sys, user + langHint(body.lang), 45000)
      const reconcile = pickReconcile(raw)
      if (!reconcile) return send(res, 200, { ok: false, error: 'unparsed' })
      return send(res, 200, { ok: true, reconcile })
    } catch (e) {
      return send(res, 500, { ok: false, error: String((e && e.message) || e) })
    }
  })

  reg('/cognitive-bill-api/skill-c', async (req, res) => {
    try {
      if (req.method !== 'POST') return send(res, 405, { ok: false, error: 'method' })
      const body = await readBody(req)
      const claim = String(body.claim || '').trim().slice(0, MAX_CLAIM)
      if (!claim) return send(res, 400, { ok: false, error: 'empty-claim' })

      const ev = body.evaluation || {}
      const days = Math.max(1, Number(body.days) || 0)
      const user = [
        `预判：${claim}`,
        '',
        '投入：',
        stakeLine(body.stake),
        ev.domain ? `领域：${ev.domain}` : '',
        ev.fragility ? `脆弱性：${ev.fragility}` : '',
        `原定期限 ${days} 天，到期日 23:59 前未结账。`,
      ].filter(Boolean).join('\n')

      const sys = await loadSkill('逃单研判.md', SKILL_C_SYS)
      const raw = await streamText(ctx, sys, user + langHint(body.lang), 45000)
      const skip = pickReasons(raw)
      if (!skip) return send(res, 200, { ok: false, error: 'unparsed' })
      return send(res, 200, { ok: true, skipAudit: skip })
    } catch (e) {
      return send(res, 500, { ok: false, error: String((e && e.message) || e) })
    }
  })

  /* -------- 插件设置（模型配置与 DSH 已配模型列表） -------- */
  reg('/cognitive-bill-api/settings', async (req, res) => {
    try {
      if (req.method === 'GET') {
        const cfg = await loadSettings()
        let defaultSelection = null
        try { defaultSelection = ctx.agentDefaultModel.currentSelection() } catch {}
        const providers = []
        try {
          const list = ctx.llm.listProviders ? ctx.llm.listProviders() : []
          for (const p of list || []) {
            let models = []
            try {
              const ms = await ctx.llm.listModels(p.id)
              models = (ms || []).map(m => ({ id: m.id, name: m.name || m.id }))
            } catch {}
            providers.push({ id: p.id, name: p.name || p.id, models })
          }
        } catch {}
        return send(res, 200, {
          ok: true,
          settings: {
            modelMode: cfg.modelMode,
            provider: cfg.provider,
            model: cfg.model,
            customBaseUrl: cfg.customBaseUrl,
            customModel: cfg.customModel,
            hasApiKey: Boolean(cfg.customApiKey),
            apiKeyMask: maskApiKey(cfg.customApiKey),
          },
          defaultSelection,
          providers,
          dataDir: ROOT_DIR,
        })
      }
      if (req.method === 'POST') {
        const body = await readBody(req)
        const cur = await loadSettings()
        const modelMode = ['dsh-default', 'dsh-selected', 'custom'].includes(body.modelMode) ? body.modelMode : cur.modelMode
        const nextApiKey = body.clearApiKey === true
          ? ''
          : (typeof body.customApiKey === 'string' && body.customApiKey.trim() ? body.customApiKey.trim().slice(0, 300) : cur.customApiKey)
        const next = {
          modelMode,
          provider: typeof body.provider === 'string' ? body.provider.trim().slice(0, 120) : cur.provider,
          model: typeof body.model === 'string' ? body.model.trim().slice(0, 160) : cur.model,
          customBaseUrl: typeof body.customBaseUrl === 'string' ? body.customBaseUrl.trim().slice(0, 300) : cur.customBaseUrl,
          customApiKey: nextApiKey,
          customModel: typeof body.customModel === 'string' ? body.customModel.trim().slice(0, 160) : cur.customModel,
        }
        await saveSettings(next)
        return send(res, 200, {
          ok: true,
          settings: {
            modelMode: next.modelMode,
            provider: next.provider,
            model: next.model,
            customBaseUrl: next.customBaseUrl,
            customModel: next.customModel,
            hasApiKey: Boolean(next.customApiKey),
            apiKeyMask: maskApiKey(next.customApiKey),
          },
        })
      }
      return send(res, 405, { ok: false, error: 'method' })
    } catch (e) {
      return send(res, 500, { ok: false, error: String((e && e.message) || e) })
    }
  })

  /* -------- 测试模型连接 -------- */
  reg('/cognitive-bill-api/test-model', async (req, res) => {
    try {
      if (req.method !== 'POST') return send(res, 405, { ok: false, error: 'method' })
      const body = await readBody(req)
      const cur = await loadSettings()
      const modelMode = ['dsh-default', 'dsh-selected', 'custom'].includes(body.modelMode) ? body.modelMode : cur.modelMode
      const draft = {
        modelMode,
        provider: typeof body.provider === 'string' ? body.provider.trim() : cur.provider,
        model: typeof body.model === 'string' ? body.model.trim() : cur.model,
        customBaseUrl: typeof body.customBaseUrl === 'string' ? body.customBaseUrl.trim() : cur.customBaseUrl,
        customApiKey: (typeof body.customApiKey === 'string' && body.customApiKey.trim()) ? body.customApiKey.trim() : cur.customApiKey,
        customModel: typeof body.customModel === 'string' ? body.customModel.trim() : cur.customModel,
      }
      const t0 = Date.now()
      const reply = await streamText(ctx, 'Reply with a single word: OK.', 'Ping', 20000, draft)
      return send(res, 200, { ok: true, latencyMs: Date.now() - t0, reply: String(reply || '').trim().slice(0, 40) })
    } catch (e) {
      return send(res, 200, { ok: false, error: String((e && e.message) || e).slice(0, 200) })
    }
  })

  /* -------- 附件上传 -------- */
  reg('/cognitive-bill-api/upload', async (req, res) => {
    try {
      if (req.method !== 'POST') return send(res, 405, { ok: false, error: 'method' })
      const body = await readBody(req)
      const billId = safeId(body.billId)
      if (!billId) return send(res, 400, { ok: false, error: 'bad-bill' })

      const m = String(body.dataUrl || '').match(/^data:([^;]+);base64,([A-Za-z0-9+/=\s]+)$/)
      if (!m) return send(res, 400, { ok: false, error: 'bad-data' })

      const mime = m[1].toLowerCase()
      const ext = Object.keys(MIME).find(k => MIME[k] === mime)
      if (!ext) return send(res, 400, { ok: false, error: 'bad-type' })
      const buf = Buffer.from(m[2].replace(/\s/g, ''), 'base64')
      if (!buf.length || buf.length > 8 * 1024 * 1024) return send(res, 400, { ok: false, error: 'bad-size' })

      const rand = Math.random().toString(36).slice(2, 6)
      const name = `${Date.now().toString(36)}-${rand}${ext}`
      const dir = path.join(ATTACH_DIR, billId)
      await mkdir(dir, { recursive: true })
      await writeFile(path.join(dir, name), buf)

      return send(res, 200, { ok: true, file: name, size: buf.length })
    } catch (e) {
      return send(res, 500, { ok: false, error: String((e && e.message) || e) })
    }
  })

  /* -------- 附件读取 -------- */
  reg('/cognitive-bill-api/file', async (req, res) => {
    try {
      if (req.method !== 'GET') return send(res, 405, { ok: false, error: 'method' })
      const u = new URL(req.url, 'http://127.0.0.1')
      const billId = safeId(u.searchParams.get('billId'))
      const file = safeName(u.searchParams.get('file'))
      if (!billId || !file) return send(res, 400, { ok: false, error: 'bad-params' })

      const buf = await readFile(path.join(ATTACH_DIR, billId, file))
      const type = MIME[path.extname(file).toLowerCase()] || 'application/octet-stream'
      res.writeHead(200, { 'content-type': type, 'content-length': buf.length, 'cache-control': 'no-store' })
      res.end(buf)
    } catch {
      send(res, 404, { ok: false, error: 'not-found' })
    }
  })

  /* -------- 删除单张账单的附件目录 -------- */
  reg('/cognitive-bill-api/delete-files', async (req, res) => {
    try {
      if (req.method !== 'POST') return send(res, 405, { ok: false, error: 'method' })
      const body = await readBody(req)
      const billId = safeId(body.billId)
      if (!billId) return send(res, 400, { ok: false, error: 'bad-bill' })
      const base = path.resolve(ATTACH_DIR)
      const target = path.resolve(base, billId)
      if (!target.startsWith(base + path.sep)) return send(res, 400, { ok: false, error: 'bad-path' })
      await rm(target, { recursive: true, force: true })
      return send(res, 200, { ok: true })
    } catch (e) {
      return send(res, 500, { ok: false, error: String((e && e.message) || e) })
    }
  })

  /* -------- 账本读取（本地 bills.jsonl 持久化恢复） -------- */
  reg('/cognitive-bill-api/load', async (req, res) => {
    try {
      if (req.method !== 'GET') return send(res, 405, { ok: false, error: 'method' })
      if (!existsSync(BILLS_FILE)) {
        return send(res, 200, { ok: true, exists: false, bills: [], dir: ROOT_DIR })
      }
      const raw = await readFile(BILLS_FILE, 'utf8')
      const bills = []
      for (const line of raw.split(/\r?\n/)) {
        const s = line.trim()
        if (!s) continue
        try {
          const obj = JSON.parse(s)
          if (obj && typeof obj === 'object' && obj.id) bills.push(obj)
        } catch {}
      }
      return send(res, 200, { ok: true, exists: true, bills, dir: ROOT_DIR })
    } catch (e) {
      return send(res, 500, { ok: false, error: String((e && e.message) || e) })
    }
  })

  /* -------- 账本写入（原子落盘 + 防空覆盖保护） -------- */
  reg('/cognitive-bill-api/save', async (req, res) => {
    try {
      if (req.method !== 'POST') return send(res, 405, { ok: false, error: 'method' })
      const body = await readBody(req)
      await mkdir(ROOT_DIR, { recursive: true })
      const bills = Array.isArray(body.bills) ? body.bills : []
      if (bills.length === 0 && body.allowEmpty !== true && existsSync(BILLS_FILE)) {
        try {
          const cur = (await readFile(BILLS_FILE, 'utf8')).trim()
          if (cur.length > 0) {
            return send(res, 200, { ok: false, error: 'refuse-empty-overwrite' })
          }
        } catch {}
      }
      const tmp = `${BILLS_FILE}.${Date.now().toString(36)}.tmp`
      await writeFile(tmp, bills.map(b => JSON.stringify(b)).join('\n'), 'utf8')
      await rename(tmp, BILLS_FILE)
      return send(res, 200, { ok: true, dir: ROOT_DIR, count: bills.length })
    } catch (e) {
      return send(res, 500, { ok: false, error: String((e && e.message) || e) })
    }
  })

  console.log('[cognitive-bill] routes ready at', ROOT_DIR)
}
