import { existsSync } from 'node:fs'
import { mkdir, writeFile, readFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

/**
 * 认知账单 · 后台
 * 职责只有三件：三个 AI 解读端点、附件落盘、账本备份。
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
const MAX_BODY = 12 * 1024 * 1024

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

const norm = s => String(s || '')
  .replace(/[\s\u3000]/g, '')
  .replace(/[，。、；：？！“”‘’（）《》〈〉…—·,.;:?!"'()\[\]{}<>/\\|~`@#$%^&*+=-]/g, '')

/** 引用必须在原文里找得到。找不到就说明模型编了。 */
const quoteOk = (claim, quote) => {
  const q = String(quote || '').trim()
  if (!q) return false
  if (String(claim || '').includes(q)) return true
  const nq = norm(q)
  return nq.length >= 6 && norm(claim).includes(nq)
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

const streamText = async (ctx, system, user, timeout = 60000) => {
  const sel = ctx.agentDefaultModel.currentSelection()
  const parts = []
  for await (const c of ctx.llm.stream({
    provider: sel.provider,
    model: sel.model,
    system,
    messages: [{ role: 'user', content: [{ type: 'text', text: user }] }],
    signal: AbortSignal.timeout(timeout),
  })) {
    if (c && c.type === 'text-delta') parts.push(c.text)
  }
  return parts.join('')
}

/* ---------------------------------------------------------------- 提示词 */

const stakeLine = s => {
  const x = s || {}
  const money = x.moneyMode || (Number(x.cashPct) > 0 ? 'locked' : (x.cashPct === 0 ? 'none' : 'uncertain'))
  const time = x.timeMode || (Number(x.days) > 0 ? 'locked' : 'uncertain')
  const otherM = x.otherMode || (String(x.other || '').trim() ? 'locked' : 'uncertain')
  const pct = Number(x.cashPct) || 0
  const days = Number(x.days) || 0
  const moneyTier = money !== 'locked' ? '' : pct <= 2 ? '（微投入）' : pct <= 10 ? '（中度投入）' : pct <= 30 ? '（重度投入）' : '（高风险投入）'
  const timeTier = time !== 'locked' ? '' : days <= 3 ? '（快反馈周期）' : days <= 15 ? '（中反馈周期）' : days <= 30 ? '（慢反馈周期）' : '（超慢反馈周期）'
  const moneyText = money === 'uncertain' ? '不确定（没锁上限）'
    : money === 'none' ? '无需现金'
    : `${pct}%${x.cashAmount ? `（约 ${x.cashAmount} 元）` : ''}${moneyTier}`
  const timeText = time === 'uncertain' ? '不确定（没锁上限）' : `${days} 天${timeTier}`
  const otherText = otherM === 'uncertain' ? '不确定'
    : otherM === 'none' ? '无额外隐性消耗'
    : (String(x.other || '').trim() || '未填写')
  return [
    `金钱：${moneyText}`,
    `时间：${timeText}`,
    `其他投入资源：${otherText}`,
  ].join('\n')
}

const SKILL_A_SYS = [
  '你在对一笔认知账单做事前结构评估。先做范围校验（action/structure/verifiable），再判投入可控、领域分布（薄尾/右肥尾/左肥尾/双侧肥尾）、结果可预测与脆弱性（脆弱/强韧/反脆弱）。',
  '规则：前端判投入不可控时必须保持 false；仅输出 JSON，不要 Markdown 代码块。',
  '{"eval_status":"valid|incomplete|out_of_scope","missing":[],"gate_message":"","inputControllable":true,"resultPredictable":false,"domain":"薄尾|右肥尾|左肥尾|双侧肥尾","domainReason":"25字以内","fragility":"脆弱|强韧|反脆弱","advice":"60字以内"}',
].join('\n')

const SKILL_B_SYS = [
  '你在给一张结账的认知账单写两段复盘，各 45-85 字：reconcilePrediction（按当初领域核对结构是否成立）和 reconcileStructure（比对当初筹码与实际投入、核对分布是否看错）。',
  '只输出 JSON：{"reconcilePrediction":"...","reconcileStructure":"..."}',
].join('\n')

const SKILL_C_SYS = [
  '你在一张已经过期的认知账单上，判断「按这句预判的写法，人最可能卡在哪一步」。',
  '',
  '不要做心理分析。从预判的文字里找最难动手的地方：要接触陌生人、要先攒一份名单、要先开口报价、要做出一个完整作品、要等很久才有反馈……',
  '',
  '输出 JSON：',
  '{"reasons":[{"text":"一句，不超过 30 字","quote":"预判原文里的片段，逐字"}]}',
  '',
  '规则：',
  '1. 2–3 条，按可能性排序。',
  '2. 每条必须带 quote，且逐字来自预判。找不到就少给。',
  '3. 不说「你应该」，不评价人，不猜性格。',
  '4. 只输出 JSON。',
].join('\n')

/* ---------------------------------------------------------------- 解析 */

const DOMAINS = ['薄尾', '右肥尾', '左肥尾', '双侧肥尾']

/** 清洗挂账评估。核心纪律：AI 不许把前端判死的「不可控」洗白，且按硬规则强制对齐脆弱性。 */
const pickEvaluation = (raw, frontControllable) => {
  const o = jsonBlock(raw)
  if (!o) return null
  const status = ['valid', 'incomplete', 'out_of_scope'].includes(o.eval_status) ? o.eval_status : 'incomplete'
  const MISSING = ['action', 'structure', 'verifiable']
  const missing = Array.isArray(o.missing) ? o.missing.filter(x => MISSING.includes(x)) : []
  const rawChecks = (o.checks && typeof o.checks === 'object') ? o.checks : {}
  const checks = {
    action: String(rawChecks.action || '').trim().slice(0, 48),
    structure: String(rawChecks.structure || '').trim().slice(0, 48),
    verifiable: String(rawChecks.verifiable || '').trim().slice(0, 48),
  }
  const ev = {
    evalStatus: status,
    missing,
    checks,
    gateMessage: String(o.gate_message || '').trim().slice(0, 120),
  }
  if (status !== 'valid') return ev
  const aiCtl = typeof o.inputControllable === 'boolean' ? o.inputControllable : null
  let ctl = frontControllable === false ? false : aiCtl
  if (ctl === null) ctl = frontControllable !== false
  const domain = DOMAINS.includes(o.domain) ? o.domain : null
  if (!domain) return null
  // 硬规则一致兜底：不可控或含左/双侧肥尾一律「脆弱」；可控+右肥尾=「反脆弱」；可控+薄尾=「强韧」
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
    domainReason: String(o.domainReason || '').trim().slice(0, 60),
    fragility,
    advice: String(o.advice || '').trim().slice(0, 260),
  }
}

const pickReconcile = raw => {
  const o = jsonBlock(raw)
  if (!o) return null
  const prediction = String(o.reconcilePrediction || '').trim().slice(0, 320)
  const structure = String(o.reconcileStructure || '').trim().slice(0, 320)
  if (!prediction && !structure) return null
  return { prediction, structure }
}

const pickReasons = (raw, claim) => {
  const o = jsonBlock(raw)
  if (!o) return null
  const list = (Array.isArray(o.reasons) ? o.reasons : [])
    .filter(r => r && typeof r.text === 'string' && quoteOk(claim, r.quote))
    .slice(0, 3)
    .map(r => ({ text: String(r.text).trim().slice(0, 60), quote: String(r.quote).trim() }))
  if (!list.length) return null
  return { reasons: list }
}

/* ---------------------------------------------------------------- 附件 */

const safeId = s => String(s || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 40)
const safeName = s => path.basename(String(s || '')).replace(/[^A-Za-z0-9._-]/g, '').slice(0, 80)

const MIME = {
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.webp': 'image/webp', '.gif': 'image/gif', '.pdf': 'application/pdf',
}

export function apply(ctx) {
  const reg = (p, handler) => ctx.webServer.register({ kind: 'exact', path: p, handler })

  /* -------- Skill A：这笔账押的是什么 -------- */
  reg('/cognitive-bill-api/skill-a', async (req, res) => {
    try {
      if (req.method !== 'POST') return send(res, 405, { ok: false, error: 'method' })
      const body = await readBody(req)
      const claim = String(body.claim || '').trim().slice(0, 400)
      if (!claim) return send(res, 400, { ok: false, error: 'empty-claim' })
      const front = body.frontControllable !== false

      const user = [
        `预判：${claim}`,
        '',
        '筹码：',
        stakeLine(body.stake),
        '',
        `前端判定投入可控：${front ? 'true' : 'false'}`,
      ].join('\n')

      const sys = await loadSkill('脆弱性评估.md', SKILL_A_SYS)
      const raw = await streamText(ctx, sys, user, 45000)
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
      const claim = String(body.claim || '').trim().slice(0, 400)
      if (!claim) return send(res, 400, { ok: false, error: 'empty-claim' })

      const settle = body.settle || {}
      const ev = body.evaluation || {}
      const files = Array.isArray(settle.files) ? settle.files : []
      const links = Array.isArray(settle.links) ? settle.links : []

      const verdictTxt = body.verdict === 'win' ? '预判成功' : body.verdict === 'lose' ? '预判失败' : '未提供'

      const user = [
        `当初的预判：${claim}`,
        '',
        '当初的筹码：',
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
      const raw = await streamText(ctx, sys, user, 45000)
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
      const claim = String(body.claim || '').trim().slice(0, 400)
      if (!claim) return send(res, 400, { ok: false, error: 'empty-claim' })

      const ev = body.evaluation || {}
      const days = Math.max(1, Number(body.days) || 0)
      const user = [
        `预判：${claim}`,
        '',
        '筹码：',
        stakeLine(body.stake),
        ev.domain ? `领域：${ev.domain}` : '',
        ev.fragility ? `脆弱性：${ev.fragility}` : '',
        `原定期限 ${days} 天，到期日 23:59 前未结账。`,
      ].filter(Boolean).join('\n')

      const sys = await loadSkill('逃单研判.md', SKILL_C_SYS)
      const raw = await streamText(ctx, sys, user, 45000)
      const skip = pickReasons(raw, claim)
      if (!skip) return send(res, 200, { ok: false, error: 'unparsed' })
      return send(res, 200, { ok: true, skipAudit: skip })
    } catch (e) {
      return send(res, 500, { ok: false, error: String((e && e.message) || e) })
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

      const mime = m[1]
      const ext = Object.keys(MIME).find(k => MIME[k] === mime) || '.bin'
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

  /* -------- 账本备份（jsonl） -------- */
  reg('/cognitive-bill-api/save', async (req, res) => {
    try {
      if (req.method !== 'POST') return send(res, 405, { ok: false, error: 'method' })
      const body = await readBody(req)
      await mkdir(ROOT_DIR, { recursive: true })
      const bills = Array.isArray(body.bills) ? body.bills : []
      await writeFile(
        path.join(ROOT_DIR, 'bills.jsonl'),
        bills.map(b => JSON.stringify(b)).join('\n'),
        'utf8',
      )
      return send(res, 200, { ok: true, dir: ROOT_DIR, count: bills.length })
    } catch (e) {
      return send(res, 500, { ok: false, error: String((e && e.message) || e) })
    }
  })

  console.log('[cognitive-bill] routes ready at', ROOT_DIR)
}
