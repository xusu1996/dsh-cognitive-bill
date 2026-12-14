import { existsSync } from 'node:fs'
import { mkdir, writeFile, readFile, rename, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

/**
 * 认知账单 · 后台
 * 职责只有三件：两个 AI 洞察端点（挂账 / 结账）、附件落盘、账本读写持久化。
 * 不裁决、不劝退。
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
const STATS_FILE = path.join(ROOT_DIR, 'stats.json')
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

/* ---------------------------------------------------------------- 可选云端同步（个人本机私有配置）
 *
 * 公开插件默认只读写本机 bills.jsonl / attachments。
 * 仅当本机存在 ~/.dsh/cognitive-bill/sync.json（0600，绝不在插件包里）且 enabled 不为 false 时，
 * 账本 / 附件接口才转给已配置的 Worker；AI / settings / models 仍走本机 DSH。
 * 配置存在但无效时不静默回退本机账本（避免悄悄分成两本）：返回 503，让问题可见。
 */
const SYNC_CONFIG_FILE = process.env.COGNITIVE_BILL_SYNC_CONFIG
  ? path.resolve(String(process.env.COGNITIVE_BILL_SYNC_CONFIG))
  : path.join(os.homedir(), '.dsh', 'cognitive-bill', 'sync.json')

const validSyncBaseUrl = s => {
  try {
    const u = new URL(String(s || ''))
    if (u.protocol === 'https:') return true
    return u.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(u.hostname)
  } catch { return false }
}

const loadSyncConfig = async () => {
  let raw = null
  try {
    raw = await readFile(SYNC_CONFIG_FILE, 'utf8')
  } catch (e) {
    if (e && e.code === 'ENOENT') return { mode: 'local' }
    return { mode: 'error', error: 'sync-config-unreadable' }
  }
  let cfg = null
  try { cfg = JSON.parse(raw) } catch { return { mode: 'error', error: 'sync-config-invalid-json' } }
  if (!cfg || typeof cfg !== 'object') return { mode: 'error', error: 'sync-config-invalid' }
  if (cfg.enabled === false) return { mode: 'local' }
  const baseUrl = String(cfg.baseUrl || '').trim().replace(/\/+$/, '')
  const clientId = String(cfg.accessClientId || '').trim()
  const clientSecret = String(cfg.accessClientSecret || '').trim()
  if (!validSyncBaseUrl(baseUrl) || !clientId || !clientSecret) return { mode: 'error', error: 'sync-config-incomplete' }
  return { mode: 'cloud', baseUrl, clientId, clientSecret }
}

const readRawBody = async req => {
  const chunks = []
  let size = 0
  for await (const c of req) {
    size += c.length
    if (size > MAX_BODY) throw new Error('too-large')
    chunks.push(c)
  }
  return Buffer.concat(chunks)
}

/** 把本机同源请求原样转给云端账本（带 Access Service Token），响应原样回传。 */
const proxySync = async (req, res, cfg, sub) => {
  try {
    const rawUrl = String(req.url || '')
    const qi = rawUrl.indexOf('?')
    const qs = qi >= 0 ? rawUrl.slice(qi) : ''
    const hasBody = !['GET', 'HEAD'].includes(String(req.method || '').toUpperCase())
    const body = hasBody ? await readRawBody(req) : undefined
    const headers = {
      'CF-Access-Client-Id': cfg.clientId,
      'CF-Access-Client-Secret': cfg.clientSecret,
      accept: req.headers.accept || '*/*',
    }
    if (body !== undefined) headers['content-type'] = req.headers['content-type'] || 'application/json'
    const resp = await fetch(`${cfg.baseUrl}/cognitive-bill-api/v2${sub}${qs}`, {
      method: req.method,
      headers,
      body: hasBody ? body : undefined,
      redirect: 'manual',
      signal: AbortSignal.timeout(60000),
    })
    const buf = Buffer.from(await resp.arrayBuffer())
    const ct = resp.headers.get('content-type') || 'application/json; charset=utf-8'
    res.writeHead(resp.status, {
      'content-type': ct,
      'content-length': buf.length,
      'cache-control': 'no-store',
      ...(resp.headers.get('content-disposition') ? { 'content-disposition': resp.headers.get('content-disposition') } : {}),
    })
    res.end(buf)
  } catch (e) {
    send(res, 502, { ok: false, error: 'sync-unavailable', detail: String((e && e.message) || e).slice(0, 120) })
  }
}

/** 返回 true = 已处理（云端代理或配置错误响应）；false = 继续走本机路径。 */
const cloudSync = async (req, res, sub) => {
  const cfg = await loadSyncConfig()
  if (cfg.mode === 'error') {
    send(res, 503, { ok: false, error: 'sync-config-invalid', detail: cfg.error })
    return true
  }
  if (cfg.mode !== 'cloud') return false
  await proxySync(req, res, cfg, sub)
  return true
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

/** 每次请求都重新读，改 md 立即生效，不用重启；`>` 开头的维护注释不发给模型 */
const stripMetaNotes = text => String(text || '')
  .split(/\r?\n/)
  .filter(line => !/^\s*>/.test(line))
  .join('\n')

const loadSkill = async (file, fallback) => {
  try {
    const t = stripMetaNotes(await readFile(path.join(SKILLS_DIR, file), 'utf8')).trim()
    return t || fallback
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

const streamViaDsh = async (ctx, provider, model, system, user, timeout = 60000, onDelta = null, images = null) => {
  const parts = []
  const content = [{ type: 'text', text: user }]
  if (Array.isArray(images)) {
    for (const ref of images) {
      if (ref) content.push({ type: 'image', attachment: ref })
    }
  }
  for await (const c of ctx.llm.stream({
    provider,
    model,
    system,
    messages: [{ role: 'user', content }],
    signal: AbortSignal.timeout(timeout),
  })) {
    if (c && c.type === 'text-delta') {
      parts.push(c.text)
      if (onDelta && c.text) {
        try { onDelta(c.text) } catch {}
      }
    }
    if (c && c.type === 'finish' && c.reason && c.reason.kind === 'error') {
      throw new Error((c.reason.failure && c.reason.failure.message) || 'llm-stream-error')
    }
  }
  return parts.join('')
}

const streamText = async (ctx, system, user, timeout = 60000, overrideCfg = null, onDelta = null, images = null) => {
  const cfg = overrideCfg || await loadSettings()
  if (cfg.modelMode === 'custom') {
    const text = await callCustomOpenAI({
      baseUrl: cfg.customBaseUrl,
      apiKey: cfg.customApiKey,
      model: cfg.customModel,
    }, system, user, timeout)
    if (onDelta && text) {
      try { onDelta(text) } catch {}
    }
    return text
  }
  if (cfg.modelMode === 'dsh-selected' && cfg.provider && cfg.model) {
    return streamViaDsh(ctx, cfg.provider, cfg.model, system, user, timeout, onDelta, images)
  }
  const sel = ctx.agentDefaultModel.currentSelection()
  return streamViaDsh(ctx, sel.provider, sel.model, system, user, timeout, onDelta, images)
}

/** 当前生效模型是否支持图像输入（自定义 API 走纯文本，不参与判定） */
const resolveVisionSupport = async ctx => {
  try {
    const cfg = await loadSettings()
    if (cfg.modelMode === 'custom') return false
    const target = (cfg.modelMode === 'dsh-selected' && cfg.provider && cfg.model)
      ? { provider: cfg.provider, model: cfg.model }
      : ctx.agentDefaultModel.currentSelection()
    const info = await ctx.llm.resolveModelInfo(target.provider, target.model)
    const mods = info && info.inputModalities
    return Array.isArray(mods) && mods.includes('image')
  } catch { return false }
}

const IMAGE_MEDIA = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
}

/** 把账单实证图片登记为可发送的附件引用；任何一步失败都返回空数组（退回纯文本） */
const loadEvidenceImages = async (ctx, billId, files) => {
  try {
    const att = typeof ctx.get === 'function' ? ctx.get('attachments') : null
    if (!att || typeof att.saveImages !== 'function') return []
    const dir = path.join(ATTACH_DIR, safeId(billId))
    const inputs = []
    for (const name of files.slice(0, 9)) {
      const safe = safeName(name)
      const mediaType = IMAGE_MEDIA[path.extname(safe).toLowerCase()]
      if (!mediaType) continue
      try {
        const buf = await readFile(path.join(dir, safe))
        inputs.push({ data: new Uint8Array(buf), mediaType, name: safe })
      } catch {}
    }
    if (!inputs.length) return []
    return await att.saveImages(inputs)
  } catch { return [] }
}

const langHint = lang => lang === 'en'
  ? '\n\n[Language Note] UI language is English. Keep JSON keys, model ids/states (models[].id, models[].state), circuit states (ok/fail/idle), and enum values (valid/incomplete/out_of_scope, 薄尾/右肥尾/左肥尾/双侧肥尾, 脆弱/强韧/反脆弱) exact as specified; keep exec_slots.*.quote as literal substrings from the user claim, and write all human-readable string values (checks, gate_message, domainReason, exec_defects.*, circuit.*.label, metrics.*) in concise, natural plain English.'
  : ''

const loadModelsCatalog = async () => {
  try {
    const raw = await readFile(path.join(SKILLS_DIR, 'models.json'), 'utf8')
    const data = JSON.parse(raw)
    return data && Array.isArray(data.models) ? data : null
  } catch { return null }
}

const buildModelsIndex = (catalog, stage = 'pre') => {
  if (!catalog || !Array.isArray(catalog.models) || !catalog.models.length) return ''
  const stageName = stage === 'post' ? '复盘阶段' : '挂账阶段'
  const filtered = catalog.models.filter(m => !Array.isArray(m.stages) || m.stages.includes(stage))
  if (!filtered.length) return ''
  const grpMap = new Map((catalog.groups || []).map(g => [g.key, g.zh || g.key]))
  const lines = [
    '',
    `## 可调用巨人经验轻索引 · ${stageName}（来源：skills/models.json 单一真相，仅可挑选 1–2 个最命中的条目，且同一分类最多选 1 条）`,
    '格式：`id | 分类 | 名称 | 可选 state(key=标签) | 触发信号 | 排除项 | 判据`',
  ]
  for (const m of filtered) {
    const zh = m.zh || {}
    const gName = grpMap.get(m.group) || m.group || '其他'
    const sts = (m.states || []).map(s => `${s.key}=${(s.zh && s.zh.label) || s.key}`).join(', ')
    const trig = Array.isArray(zh.triggers) ? zh.triggers.join('；') : ''
    const excl = Array.isArray(zh.exclusions) ? zh.exclusions.join('；') : ''
    const rule = String(zh.aiRule || '').trim()
    lines.push(`- ${m.id} | ${gName} | ${zh.name || m.id} | [${sts}] | 触发：${trig} | 排除：${excl}${rule ? ` | 判据：${rule}` : ''}`)
  }
  return lines.join('\n')
}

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
  '你在对一笔认知账单做事前行为识别与可执行性语义传感，只输出结构化 JSON，严禁计算分数或写散文。',
  '仅输出 JSON，不要 Markdown 代码块。',
  '{"eval_status":"valid|incomplete|out_of_scope","missing":[],"checks":{"action":"","structure":"","verifiable":""},"gate_message":"","inputControllable":true,"resultPredictable":false,"downside":{"uncapped":false,"irreversible":false,"reason":""},"models":[{"id":"","state":""}],"domain":"薄尾|右肥尾|左肥尾|双侧肥尾","domainReason":"","exec_slots":{"logicCause":{"hit":false,"quote":""},"logicBase":{"hit":false,"quote":""},"actionVerb":{"hit":true,"quote":""},"actionScope":{"hit":false,"quote":""},"verifyObs":{"hit":true,"quote":""},"verifyThresh":{"hit":false,"quote":""},"boundStop":{"hit":false,"quote":""},"boundDep":{"hit":false,"quote":""}},"exec_defects":{"logic":"","action":"","verify":"","boundary":""}}',
].join('\n')

const SKILL_B_SYS = [
  '你在给一张已结账的认知账单做确定性核算与五节点回路实测回放，只输出结构化结果，不写复盘散文。',
  '只输出 JSON：{"metrics":{"moneyActual":"","moneyDelta":"","otherActual":"","otherDelta":"","extraGain":""},"inputControllable":true,"resultPredictable":false,"models":[{"id":"","state":"","inherited":false}],"circuit":{"logic":{"state":"ok|fail|idle","label":""},"action":{"state":"ok|fail|idle","label":""},"cost":{"state":"ok|fail|idle","label":""},"verify":{"state":"ok|fail|idle","label":""},"boundary":{"state":"ok|fail|idle","label":""}}}',
].join('\n')

/* ---------------------------------------------------------------- 解析 */

const DOMAINS = ['薄尾', '右肥尾', '左肥尾', '双侧肥尾']

const pickModels = (rawModels, catalog, allowInherited = false) => {
  if (!Array.isArray(rawModels) || !catalog || !Array.isArray(catalog.models)) return []
  const byId = new Map(catalog.models.map(m => [m.id, m]))
  const seen = new Set()
  const seenGroups = new Set()
  const out = []
  for (const item of rawModels) {
    if (!item || typeof item !== 'object') continue
    const mid = String(item.id || '').trim()
    if (!mid || seen.has(mid)) continue
    const def = byId.get(mid)
    if (!def) continue
    // 同分类去重兜底：每单同一分类最多保留 1 条，避免同视角重复贴标
    if (def.group && seenGroups.has(def.group)) continue
    const states = Array.isArray(def.states) ? def.states : []
    const reqSt = String(item.state || '').trim()
    // 没给 state → 取条目首个 state；给了但不合法 → 丢弃该条（绝不静默降级成"最安全"的那个）
    const st = reqSt ? states.find(s => s.key === reqSt) : states[0]
    if (!st) continue
    seen.add(mid)
    if (def.group) seenGroups.add(def.group)
    const entry = {
      id: def.id,
      state: st.key,
      tone: st.tone || def.tone || 'ink',
      labelZh: (st.zh && st.zh.label) || (def.zh && def.zh.name) || def.id,
      labelEn: (st.en && st.en.label) || (def.en && def.en.name) || def.id,
    }
    if (allowInherited && item.inherited === true) entry.inherited = true
    out.push(entry)
    if (out.length >= 2) break
  }
  return out
}

/* -------- 可执行性传导模型（0.0–10.0 确定性代数计分内核） -------- */
const EXEC_QUAD_WEIGHTS = {
  cc: [2.0, 3.0, 2.5, 1.5, 1.0], // Q1 常规执行（可控·可预测）
  cu: [2.0, 2.5, 2.5, 1.5, 1.5], // Q2 小额探路（可控·不可预测）
  uc: [2.5, 2.0, 2.5, 1.5, 1.5], // Q3 杠杆押注（不可控·可预测）
  uu: [2.0, 2.0, 2.5, 1.5, 2.0], // Q4 高危涉险（不可控·不可预测）
}

const normChars = s => String(s || '')
  .toLowerCase()
  .replace(/[\s\p{P}\p{S}]+/gu, '')

const isQuoteGrounded = (claim, quote) => {
  const cq = normChars(quote)
  if (cq.length < 2) return false
  const cc = normChars(claim)
  if (!cc) return false
  if (cc.includes(cq)) return true
  let hit = 0
  for (const ch of cq) {
    if (cc.includes(ch)) hit++
  }
  return (hit / cq.length) >= 0.75
}

const computeExecutability = ({ claim, stake, inputControllable, resultPredictable, rawSlots, rawDefects, lang }) => {
  const en = lang === 'en'
  const rs = (rawSlots && typeof rawSlots === 'object') ? rawSlots : {}
  const rd = (rawDefects && typeof rawDefects === 'object') ? rawDefects : {}
  const pickSlot = (key, forceGatePass = false) => {
    const item = (rs[key] && typeof rs[key] === 'object') ? rs[key] : {}
    const q = String(item.quote || '').trim().slice(0, 32)
    if (forceGatePass) return { hit: true, quote: q }
    const grounded = item.hit === true && isQuoteGrounded(claim, q)
    return { hit: grounded, quote: grounded ? q : '' }
  }

  const l1 = pickSlot('logicCause')
  const l2 = pickSlot('logicBase')
  const a1 = pickSlot('actionVerb', true)
  const a2Raw = pickSlot('actionScope')
  const a2 = { hit: a1.hit && a2Raw.hit, quote: (a1.hit && a2Raw.hit) ? a2Raw.quote : '' }
  const v1 = pickSlot('verifyObs', true)
  const v2Raw = pickSlot('verifyThresh')
  const v2 = { hit: v1.hit && v2Raw.hit, quote: (v1.hit && v2Raw.hit) ? v2Raw.quote : '' }
  const b1 = pickSlot('boundStop')
  const b2 = pickSlot('boundDep')

  const s = stake || {}
  const moneyMode = s.moneyMode || (Number(s.cashPct) > 0 ? 'locked' : (s.cashPct === 0 ? 'none' : 'uncertain'))
  const timeMode = s.timeMode || (Number(s.days) > 0 ? 'locked' : 'uncertain')
  const otherMode = s.otherMode || (String(s.other || '').trim() ? 'locked' : 'uncertain')
  const c1Hit = timeMode === 'locked'
  const c2Hit = moneyMode !== 'uncertain' && otherMode !== 'uncertain'

  const quadKey = inputControllable
    ? (resultPredictable ? 'cc' : 'cu')
    : (resultPredictable ? 'uc' : 'uu')
  const w = EXEC_QUAD_WEIGHTS[quadKey] || EXEC_QUAD_WEIGHTS.cu
  const gate = (a1.hit && v1.hit) ? 1 : 0

  const u = [
    (l1.hit ? 0.6 : 0) + (l2.hit ? 0.4 : 0),
    (a1.hit ? 0.6 : 0) + (a2.hit ? 0.4 : 0),
    (c1Hit ? 0.6 : 0) + (c2Hit ? 0.4 : 0),
    (v1.hit ? 0.6 : 0) + (v2.hit ? 0.4 : 0),
    (b1.hit ? 0.6 : 0) + (b2.hit ? 0.4 : 0),
  ]
  const stateOf = uVal => (uVal >= 0.999 ? 'full' : uVal > 0 ? 'half' : 'break')
  const ptsOf = (wi, ui) => Math.round(gate * wi * ui * 10) / 10

  const costDefect = (c1Hit && c2Hit) ? ''
    : (!c1Hit && !c2Hit)
      ? (en ? 'Time, money & hidden inputs uncapped' : '金钱 / 时间 / 其他投入均未封顶')
      : (!c1Hit)
        ? (en ? 'Timeline unlocked (3-day fallback)' : '未锁明确期限（按 3 天兜底）')
        : (en ? 'Cash or hidden resource cap unlocked' : '金钱或隐性资源敞口未封顶')

  const fallbackDefects = {
    logic: (!l1.hit && !l2.hit)
      ? (en ? 'No causal mechanism or baseline cited' : '无因果作用机制，无事实或经验基准')
      : (!l1.hit ? (en ? 'Missing causal mechanism' : '缺因果作用机制推演') : (en ? 'Missing baseline or reference' : '缺过往基线或现成参照')),
    action: !a2.hit ? (en ? 'Action stated, batch/scope unbounded' : '已有具体动作，未圈定批次或作用范围') : '',
    verify: !v2.hit ? (en ? 'Observable signal only, no pass threshold' : '有观测方向，未设量化过线阈值') : '',
    boundary: (!b1.hit && !b2.hit)
      ? (en ? 'No stop-loss line or dependency check' : '无止损退出线，未列外部依赖或排他')
      : (!b1.hit ? (en ? 'Confounders noted, missing stop/revert line' : '已识别依赖排他，缺止损退出线') : (en ? 'Stop line set, dependencies unstated' : '已设止损线，未列外部依赖')),
  }

  const defs = [
    { key: 'logic', h1: l1, h2: l2, rawDef: rd.logic },
    { key: 'action', h1: a1, h2: a2, rawDef: rd.action },
    { key: 'cost', h1: { hit: c1Hit, quote: '' }, h2: { hit: c2Hit, quote: '' }, rawDef: costDefect, isCode: true },
    { key: 'verify', h1: v1, h2: v2, rawDef: rd.verify },
    { key: 'boundary', h1: b1, h2: b2, rawDef: rd.boundary },
  ]

  const nodes = defs.map((d, idx) => {
    const st = stateOf(u[idx])
    const pts = ptsOf(w[idx], u[idx])
    const defect = st === 'full' ? ''
      : d.isCode ? costDefect
        : (String(d.rawDef || '').trim().slice(0, 48) || fallbackDefects[d.key] || '')
    return {
      key: d.key,
      state: st,
      points: pts,
      maxPoints: w[idx],
      hit1: d.h1.hit,
      hit2: d.h2.hit,
      quote1: d.h1.quote || '',
      quote2: d.h2.quote || '',
      defect,
    }
  })

  const score = Math.round(nodes.reduce((acc, n) => acc + n.points, 0) * 10) / 10
  const breaks = nodes.filter(n => n.state === 'break').length
  const halfs = nodes.filter(n => n.state === 'half').length
  return {
    engineId: 'executability-v2',
    quadKey,
    gated: gate === 1,
    score,
    breaks,
    halfs,
    nodes,
  }
}

/** 清洗挂账洞察：1 地基（决策四象限）+ 0~2 动态决策模型 + 可执行性传导模型，并保留兼容字段。 */
const pickEvaluation = (raw, frontControllable, isReeval = false, catalog = null, meta = {}) => {
  const o = jsonBlock(raw)
  if (!o) return null
  let status = ['valid', 'incomplete', 'out_of_scope'].includes(o.eval_status) ? o.eval_status : 'incomplete'
  const models = pickModels(o.models, catalog)
  if (isReeval && status !== 'valid' && (DOMAINS.includes(o.domain) || models.length > 0 || String(o.advice || '').trim())) {
    status = 'valid'
  }
  const MISSING = ['action', 'structure', 'verifiable']
  let missing = Array.isArray(o.missing) ? o.missing.filter(x => MISSING.includes(x)) : []
  const rawChecks = (o.checks && typeof o.checks === 'object') ? o.checks : {}
  const checks = {
    action: String(rawChecks.action || '').trim().slice(0, 140),
    structure: String(rawChecks.structure || '').trim().slice(0, 140),
    verifiable: String(rawChecks.verifiable || '').trim().slice(0, 140),
  }
  /* 结论与缺失项互锁（冲突取更严的一侧）：
     · 说通过却报缺项 → 按缺项判，避免半张单入账
     · out_of_scope 只留三项全缺；缺 1–2 项一律回到 incomplete
     · 重新洞察已显式跳过门禁，不参与互锁 */
  if (isReeval) {
    missing = []
  } else {
    if (status === 'valid' && missing.length > 0) status = 'incomplete'
    if (status === 'out_of_scope' && missing.length > 0 && missing.length < 3) status = 'incomplete'
    if (status === 'incomplete' && missing.length === 0) {
      // 缺项没报，但三项诊断里有否定结论时按否定补齐
      const neg = /(没写|没有|未写|缺失|不可证伪|无预期)/
      const inferred = ['action', 'structure', 'verifiable'].filter(k => neg.test(checks[k] || ''))
      if (inferred.length) missing = inferred
    }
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
  // domain 兼容推导：优先读显式 domain，否则从动态命中的 fat-tail 模型映射，再兜底薄尾
  let domain = DOMAINS.includes(o.domain) ? o.domain : null
  if (!domain) {
    const tailHit = models.find(m => m.id === 'fat-tail')
    if (tailHit && tailHit.state === 'right-tail') domain = '右肥尾'
    else if (tailHit && tailHit.state === 'left-tail') domain = '左肥尾'
    else domain = '薄尾'
  }
  if (!domain) return null
  const hasAntifragileModel = models.some(m => m.id === 'fragility' && m.state === 'antifragile')

  /* 下行风险（downside）：两个必答字段，独立于四象限与标签名额。
     uncapped     投入没封顶（后果是超支）
     irreversible 损失较大且不可逆（后果是清零，红边 + 停下确认）
     缺省：uncapped 回退前端三项是否锁定；irreversible 按 false（宁可少拦）。 */
  const dsRaw = (o.downside && typeof o.downside === 'object') ? o.downside : {}
  const uncapped = typeof dsRaw.uncapped === 'boolean' ? dsRaw.uncapped : (frontControllable === false)
  const irreversible = typeof dsRaw.irreversible === 'boolean' ? dsRaw.irreversible : false
  const downsideReason = irreversible ? String(dsRaw.reason || '').trim().slice(0, 60) : ''
  const needsConfirm = irreversible
  // 展示用派生字段（导出微标 / 巨人经验命中读取）
  const fragility = irreversible
    ? '脆弱'
    : (domain === '右肥尾' || hasAntifragileModel) ? '反脆弱' : '强韧'
  const resultPredictable = o.resultPredictable === true
  const exec = computeExecutability({
    claim: meta.claim || '',
    stake: meta.stake || {},
    inputControllable: ctl,
    resultPredictable,
    rawSlots: o.exec_slots,
    rawDefects: o.exec_defects,
    lang: meta.lang,
  })
  return {
    ...ev,
    missing: [],
    inputControllable: ctl,
    overrodeFront: frontControllable !== false && aiCtl === false,
    resultPredictable,
    domain,
    domainReason: String(o.domainReason || '').trim().slice(0, 160),
    downside: { uncapped, irreversible, reason: downsideReason },
    needsConfirm,
    fragility,
    models,
    exec,
    advice: String(o.advice || '').trim().slice(0, 900),
  }
}

/** 结账确定性核算与五节点回路回放清洗 */
const pickReconcileCore = (raw, catalog = null, prevEval = null, verdict = null, lang = 'zh') => {
  const o = jsonBlock(raw)
  if (!o) return null
  const en = lang === 'en'
  const rawM = (o.metrics && typeof o.metrics === 'object') ? o.metrics : {}
  const metrics = {
    moneyActual: String(rawM.moneyActual || '').trim().slice(0, 40),
    moneyDelta: String(rawM.moneyDelta || '').trim().slice(0, 24),
    otherActual: String(rawM.otherActual || '').trim().slice(0, 40),
    otherDelta: String(rawM.otherDelta || '').trim().slice(0, 24),
    extraGain: String(rawM.extraGain || '').trim().slice(0, 40),
  }
  const models = pickModels(o.models, catalog, true)
  const hasCoord = typeof o.inputControllable === 'boolean'
    || typeof o.resultPredictable === 'boolean'
    || models.length > 0
  if (!hasCoord) return null
  const inputControllable = typeof o.inputControllable === 'boolean'
    ? o.inputControllable
    : (prevEval && typeof prevEval.inputControllable === 'boolean' ? prevEval.inputControllable : null)
  const resultPredictable = typeof o.resultPredictable === 'boolean'
    ? o.resultPredictable
    : (prevEval && typeof prevEval.resultPredictable === 'boolean' ? prevEval.resultPredictable : null)

  const rcRaw = (o.circuit && typeof o.circuit === 'object') ? o.circuit : {}
  const isWin = verdict === 'win'
  const isOverMoney = /^\s*\+\d/.test(metrics.moneyDelta || '')
  const fallbackCircuit = {
    logic: { state: isWin ? 'ok' : 'fail', label: isWin ? (en ? 'Verified' : '已印证') : (en ? 'Falsified' : '假设证伪') },
    action: { state: 'ok', label: en ? 'Executed' : '已执行' },
    cost: { state: isOverMoney ? 'fail' : 'ok', label: isOverMoney ? (en ? 'Overrun' : '已超支') : (en ? 'In Cap' : '额度内') },
    verify: { state: isWin ? 'ok' : 'fail', label: isWin ? (en ? 'Passed' : '已达标') : (en ? 'Missed' : '未达标') },
    boundary: { state: 'idle', label: en ? 'Untriggered' : '未触发' },
  }
  const VALID_ST = ['ok', 'fail', 'idle']
  const circuit = {}
  for (const k of ['logic', 'action', 'cost', 'verify', 'boundary']) {
    const item = (rcRaw[k] && typeof rcRaw[k] === 'object') ? rcRaw[k] : {}
    const fb = fallbackCircuit[k]
    let st = VALID_ST.includes(item.state) ? item.state : fb.state
    let lbl = String(item.label || '').trim().slice(0, 14) || fb.label
    if (k === 'cost' && isOverMoney) {
      st = 'fail'
      lbl = en ? 'Overrun' : '已超支'
    }
    circuit[k] = { state: st, label: lbl }
  }
  return { metrics, inputControllable, resultPredictable, models, circuit }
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
  // 路由注册必须交给 ctx.effect 托管：webServer.register 只返回 disposer，不会自动
  // 随插件 fiber 清理。不托管的话，卸载后旧路由留在内存，下一次激活会撞上
  // webserver 的重复路由检查，导致插件更新/重载失败。
  // 路径带 /v2：旧版 0.4.x 卸载时漏掉的路由仍会留在内存，新路径避免首次升级时碰撞。
  const reg = (p, handler) => ctx.effect(() => ctx.webServer.register({ kind: 'exact', path: p, handler }))

  /* -------- Skill A：事前预判识别与结构评估 -------- */
  reg('/cognitive-bill-api/v2/skill-a', async (req, res) => {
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

      const isReeval = body.reeval === true
      const useSse = body.stream === true
      if (useSse) {
        res.writeHead(200, {
          'content-type': 'text/event-stream; charset=utf-8',
          'cache-control': 'no-cache, no-transform',
          connection: 'keep-alive',
          'x-accel-buffering': 'no',
        })
        if (typeof res.flushHeaders === 'function') res.flushHeaders()
      }
      let closed = false
      res.on('close', () => { closed = true })
      const sse = (event, data) => {
        if (!useSse || closed) return
        try { res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`) } catch {}
      }
      sse('phase', { phase: 'gate' })
      const catalog = await loadModelsCatalog()
      const coreSys = (await loadSkill('挂账单·行为识别.md', SKILL_A_SYS)) + buildModelsIndex(catalog, 'pre')
      const reevalNote = isReeval
        ? '\n\n【重新洞察模式覆盖】当前为已入账历史账单的重新洞察：请跳过要素残缺或超出范围的门禁拦截，直接基于已有预判与投入给出客观的常用地基定性（inputControllable / resultPredictable）、最命中的 1–2 个巨人经验（models）以及完整的可执行性语义传感槽位（exec_slots / exec_defects），且 eval_status 必须输出 "valid"。'
        : ''
      const coreRaw = await streamText(ctx, coreSys + reevalNote, user + langHint(body.lang), 45000)
      const core = pickEvaluation(coreRaw, front, isReeval, catalog, {
        claim,
        stake: body.stake,
        lang: body.lang,
      })
      if (!core) {
        if (useSse) { sse('error', { error: 'unparsed' }); try { res.end() } catch {}; return }
        return send(res, 200, { ok: false, error: 'unparsed' })
      }
      if (useSse) {
        sse('done', { evaluation: core })
        try { res.end() } catch {}
        return
      }
      return send(res, 200, { ok: true, evaluation: core })
    } catch (e) {
      const msg = String((e && e.message) || e)
      if (res.headersSent) {
        try {
          res.write(`event: error\ndata: ${JSON.stringify({ error: msg })}\n\n`)
          res.end()
        } catch {}
        return
      }
      return send(res, 500, { ok: false, error: msg })
    }
  })

  reg('/cognitive-bill-api/v2/skill-b', async (req, res) => {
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

      const hasNewModels = Array.isArray(ev.models) && ev.models.length > 0
      const hitModelsTxt = hasNewModels
        ? ev.models.map(m => `${m.labelZh || m.id}（${m.id}:${m.state}）`).join('、')
        : '无'
      const settleText = String(settle.text || '').trim() || '未填'
      const stakeTxt = stakeLine(body.stake)

      // 第一轮：确定性核算（金额 / 坐标 / 标签），窄任务 + JSON
      const coreUser = [
        `当初的预判：${claim}`,
        '',
        '当初的投入：',
        stakeTxt,
        '',
        '事前挂账标识（供参考或继承）：',
        `投入可控：${typeof ev.inputControllable === 'boolean' ? (ev.inputControllable ? '是' : '否') : '未判'}`,
        `结果可预测：${typeof ev.resultPredictable === 'boolean' ? (ev.resultPredictable ? '是' : '否') : '未判'}`,
        `事前命中巨人经验：${hitModelsTxt}`,
        ...(!hasNewModels && (ev.domain || ev.fragility) ? [`旧单参考：${ev.domain || '未判'} / ${ev.fragility || '未判'}`] : []),
        '',
        `用户自判结果：${verdictTxt}`,
        `实际发生了什么：${settleText}`,
        `证据链接：${links.length ? links.join(' / ') : '无'}`,
        `证据图片：${files.length ? `已附 ${files.length} 张截图（仅本地存档，模型不可见）` : '无'}`,
      ].join('\n')

      // 客户端可用 SSE 接收进度与流式文字（body.stream === true）
      const useSse = body.stream === true
      if (useSse) {
        res.writeHead(200, {
          'content-type': 'text/event-stream; charset=utf-8',
          'cache-control': 'no-cache, no-transform',
          connection: 'keep-alive',
          'x-accel-buffering': 'no',
        })
        if (typeof res.flushHeaders === 'function') res.flushHeaders()
      }
      let closed = false
      res.on('close', () => { closed = true })
      const sse = (event, data) => {
        if (!useSse || closed) return
        try { res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`) } catch {}
      }

      sse('phase', { phase: 'read' })
      let evidenceImages = []
      if (body.includeEvidence === true && files.length && await resolveVisionSupport(ctx)) {
        evidenceImages = await loadEvidenceImages(ctx, body.billId, files)
        if (evidenceImages.length) sse('phase', { phase: 'vision' })
      }
      const catalog = await loadModelsCatalog()
      const coreSys = (await loadSkill('结账单·行为识别.md', SKILL_B_SYS)) + buildModelsIndex(catalog, 'post')
      const coreRaw = await streamText(
        ctx,
        coreSys,
        coreUser + langHint(body.lang),
        45000,
        null,
        null,
        evidenceImages.length ? evidenceImages : null,
      )
      const core = pickReconcileCore(coreRaw, catalog, ev, body.verdict, body.lang)
      if (!core) {
        if (useSse) {
          sse('error', { error: 'unparsed' })
          try { res.end() } catch {}
          return
        }
        return send(res, 200, { ok: false, error: 'unparsed' })
      }

      const reconcile = {
        summary: '',
        prediction: '',
        structure: '',
        metrics: core.metrics,
        inputControllable: core.inputControllable,
        resultPredictable: core.resultPredictable,
        models: core.models,
        circuit: core.circuit,
      }
      if (useSse) {
        sse('done', { reconcile })
        try { res.end() } catch {}
        return
      }
      return send(res, 200, { ok: true, reconcile })
    } catch (e) {
      const msg = String((e && e.message) || e)
      if (res.headersSent) {
        try {
          res.write(`event: error\ndata: ${JSON.stringify({ error: msg })}\n\n`)
          res.end()
        } catch {}
        return
      }
      return send(res, 500, { ok: false, error: msg })
    }
  })

  /* -------- 决策模型库（单一真相：skills/models.json，实时读取） -------- */
  reg('/cognitive-bill-api/v2/models', async (req, res) => {
    try {
      if (req.method !== 'GET') return send(res, 405, { ok: false, error: 'method' })
      const raw = await readFile(path.join(SKILLS_DIR, 'models.json'), 'utf8')
      const data = JSON.parse(raw)
      return send(res, 200, { ok: true, ...data })
    } catch (e) {
      return send(res, 500, { ok: false, error: String((e && e.message) || e) })
    }
  })

  /* -------- 插件设置（模型配置与 DSH 已配模型列表） -------- */
  reg('/cognitive-bill-api/v2/settings', async (req, res) => {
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
        const visionSupported = await resolveVisionSupport(ctx)
        const sync = await loadSyncConfig()
        return send(res, 200, {
          ok: true,
          host: 'plugin',
          managedAiKey: false,
          sync: { mode: sync.mode },
          visionSupported,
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
          dataDir: sync.mode === 'cloud' ? 'Cloudflare D1' : ROOT_DIR,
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
          host: 'plugin',
          managedAiKey: false,
          sync: { mode: (await loadSyncConfig()).mode },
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
  reg('/cognitive-bill-api/v2/test-model', async (req, res) => {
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
  reg('/cognitive-bill-api/v2/upload', async (req, res) => {
    try {
      if (req.method !== 'POST') return send(res, 405, { ok: false, error: 'method' })
      if (await cloudSync(req, res, '/upload')) return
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
  reg('/cognitive-bill-api/v2/file', async (req, res) => {
    try {
      if (req.method !== 'GET') return send(res, 405, { ok: false, error: 'method' })
      if (await cloudSync(req, res, '/file')) return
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
  reg('/cognitive-bill-api/v2/delete-files', async (req, res) => {
    try {
      if (req.method !== 'POST') return send(res, 405, { ok: false, error: 'method' })
      if (await cloudSync(req, res, '/delete-files')) return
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
  reg('/cognitive-bill-api/v2/load', async (req, res) => {
    try {
      if (req.method !== 'GET') return send(res, 405, { ok: false, error: 'method' })
      if (await cloudSync(req, res, '/load')) return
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

  /* -------- 轻量版本号（云端同步开启时转 Worker /rev；本机模式返回 null，不轮询） -------- */
  reg('/cognitive-bill-api/v2/rev', async (req, res) => {
    try {
      if (req.method !== 'GET') return send(res, 405, { ok: false, error: 'method' })
      if (await cloudSync(req, res, '/rev')) return
      return send(res, 200, { ok: true, rev: null, local: true })
    } catch (e) {
      return send(res, 500, { ok: false, error: String((e && e.message) || e) })
    }
  })

  /* -------- 识别统计落盘（按天累计的门禁结论，独立于账单文件） -------- */
  reg('/cognitive-bill-api/v2/stats', async (req, res) => {
    try {
      if (req.method === 'GET') {
        if (await cloudSync(req, res, '/stats')) return
        try {
          const raw = await readFile(STATS_FILE, 'utf8')
          const o = JSON.parse(raw)
          return send(res, 200, { ok: true, gate: (o && o.gate) || {} })
        } catch {
          return send(res, 200, { ok: true, gate: {} })
        }
      }
      if (req.method === 'POST') {
        if (await cloudSync(req, res, '/stats')) return
        const body = await readBody(req)
        const gate = (body && typeof body.gate === 'object' && body.gate) || {}
        await mkdir(ROOT_DIR, { recursive: true })
        const tmp = `${STATS_FILE}.${Date.now().toString(36)}.tmp`
        await writeFile(tmp, JSON.stringify({ gate }), 'utf8')
        await rename(tmp, STATS_FILE)
        return send(res, 200, { ok: true })
      }
      return send(res, 405, { ok: false, error: 'method' })
    } catch (e) {
      return send(res, 500, { ok: false, error: String((e && e.message) || e) })
    }
  })

  /* -------- 账本写入（原子落盘 + 防空覆盖保护） -------- */
  reg('/cognitive-bill-api/v2/save', async (req, res) => {
    try {
      if (req.method !== 'POST') return send(res, 405, { ok: false, error: 'method' })
      if (await cloudSync(req, res, '/save')) return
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

  loadSyncConfig().then(s => console.log('[cognitive-bill] routes ready at', ROOT_DIR, '· sync:', s.mode)).catch(() => {})
}
