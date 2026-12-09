window.__ModuleLoader__.load({
  id: 'dsh-cognitive-bill',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useState, useEffect, useRef, useCallback } = React

    const KEY = 'cognitive-bill-v1'
    const THEME_KEY = 'cognitive-bill-theme'
    const VERSION = '1.0.0'
    const EMPTY = () => ({ v: 1, bills: [], meta: { seq: 0, capCash: 0, capHours: 0 } })
    const ORIGIN = (typeof window !== 'undefined' && window.location && window.location.origin) || ''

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
        const o = JSON.parse(localStorage.getItem(KEY) || 'null')
        if (!o || o.v !== 1) return { db: EMPTY(), migrated: false }
        const base = { ...EMPTY(), ...o, meta: { ...EMPTY().meta, ...(o.meta || {}) } }
        if (base.meta.migratedV2Clean) return { db: base, migrated: false }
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
        return { db: next, migrated: true }
      } catch { return { db: EMPTY(), migrated: false } }
    }
    const save = db => { try { localStorage.setItem(KEY, JSON.stringify(db)) } catch {} }

    /* =========================================================================
       1. 双主题视觉变量（纸质账本风 v2）
       ========================================================================= */
    const T = {
      light: {
        bg: '#F6F6F3', card: '#FFFFFF', fill2: '#FAFAF8', paper: '#FDFBF7', stub: '#F5F2EA',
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
        bg: '#141413', card: '#1B1B19', fill2: '#201E1B', paper: '#22211E', stub: '#2A2824',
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

/* 顶栏 */
.cb-bar{flex:none;z-index:20;background:var(--bg);border-bottom:1px solid var(--line);}
.cb-scroll{flex:1;min-height:0;overflow:auto;}
.cb-bar-in{max-width:640px;margin:0 auto;padding:0 18px;height:54px;display:flex;align-items:center;justify-content:space-between;gap:12px;}
.cb-brand{display:flex;align-items:center;gap:8px;font-size:14px;font-weight:600;letter-spacing:.02em;}
.cb-dot{width:7px;height:7px;border-radius:9999px;background:var(--ink);flex:none;}
.cb-tabs{display:inline-flex;background:var(--fill);padding:2px;border-radius:9px;border:1px solid var(--line);gap:2px;}
.cb-tab{height:28px;padding:0 13px;border:none;background:transparent;color:var(--mid);font-size:12.5px;font-weight:500;border-radius:7px;cursor:pointer;font-family:inherit;transition:all .14s ease;}
.cb-tab:hover{color:var(--ink);}
.cb-tab.on{background:var(--card);color:var(--ink);box-shadow:0 1px 2px rgba(0,0,0,.06);}
.cb-theme{height:28px;padding:0 11px;border-radius:7px;border:1px solid var(--line);background:var(--card);color:var(--mid);font-size:12px;cursor:pointer;font-family:inherit;}
.cb-theme:hover{color:var(--ink);border-color:var(--lineStrong);}

/* 窄屏（<640px）左上角两横圆钮 + 侧滑抽屉 */
.cb-mbtn{display:none;width:34px;height:34px;border-radius:9999px;border:1px solid var(--line);background:var(--card);color:var(--ink);align-items:center;justify-content:center;cursor:pointer;flex:none;padding:0;transition:border-color .14s ease;}
.cb-mbtn:hover{border-color:var(--lineStrong);}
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
  .cb-tabs,.cb-theme{display:none;}
  .cb-mbtn{display:inline-flex;}
  .cb-bar-in{padding:0 14px;}
  .cb-wrap{padding:16px 12px 64px;}
}

/* 单栏主体 */
.cb-wrap{max-width:580px;margin:0 auto;padding:24px 18px 80px;}
.cb-stage{max-width:440px;margin:0 auto;}
.cb-subbar{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:14px;flex-wrap:wrap;}
.cb-back{border:none;background:transparent;color:var(--mid);font-size:12.5px;padding:4px 0;cursor:pointer;font-family:inherit;display:inline-flex;align-items:center;gap:5px;}
.cb-back:hover{color:var(--ink);}

/* 卡片与表单 */
.cb-card{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:22px;box-shadow:var(--shadow);}
.cb-step-head{display:flex;align-items:center;gap:9px;margin-bottom:12px;}
.cb-stepno{font-size:10.5px;font-weight:600;letter-spacing:.08em;background:var(--ink);color:var(--card);padding:2.5px 7px;border-radius:5px;}
.cb-steptitle{font-size:13.5px;font-weight:600;color:var(--ink);}
.cb-hint{font-size:11.5px;color:var(--dim);margin-left:auto;}
.cb-hr{border:none;border-top:1px solid var(--line);margin:20px 0;}
.cb-ta{width:100%;min-height:106px;background:var(--fill2);border:1px solid var(--line);border-radius:12px;color:var(--ink);font-size:13.5px;line-height:1.75;padding:12px 14px;font-family:inherit;resize:vertical;outline:none;transition:border-color .14s ease,background-color .14s ease;}
.cb-ta::placeholder{color:var(--dim);}
.cb-ta:focus{border-color:var(--mid);background:var(--card);}
.cb-in{width:100%;height:36px;background:var(--card);border:1px solid var(--line);border-radius:9px;color:var(--ink);font-size:12.5px;padding:0 11px;font-family:inherit;outline:none;}
.cb-in::placeholder{color:var(--dim);}
.cb-in:focus{border-color:var(--mid);}
.cb-in.sm{width:112px;height:28px;font-size:12px;padding:0 9px;}

/* 筹码控件与 28px 触控热区丝滑滑块 */
.cb-fieldrow{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:12px;}
.cb-fieldrow .name{font-size:13px;font-weight:500;color:var(--ink);}
.cb-seg{display:inline-flex;background:var(--fill);border:1px solid var(--line);border-radius:9px;padding:2px;gap:2px;}
.cb-seg button{height:26px;padding:0 11px;border:none;background:transparent;color:var(--mid);font-size:12px;border-radius:6px;cursor:pointer;font-family:inherit;transition:all .12s ease;}
.cb-seg button:hover{color:var(--ink);}
.cb-seg button.on{background:var(--card);color:var(--ink);font-weight:500;box-shadow:0 1px 2px rgba(0,0,0,.06);}
.cb-panel{background:var(--fill2);border:1px solid var(--line);border-radius:12px;padding:14px;margin-bottom:16px;}
.cb-slider-top{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:10px;flex-wrap:wrap;}
.cb-tier{display:inline-flex;align-items:center;font-size:11px;font-weight:500;padding:2.5px 8px;border-radius:6px;border:1px solid transparent;}
.cb-tier.micro{background:var(--greenBg);color:var(--green);border-color:var(--greenLine);}
.cb-tier.mid{background:var(--fill);color:var(--ink);border-color:var(--line);}
.cb-tier.heavy{background:var(--amberBg);color:var(--amberInk);border-color:var(--amberLine);}
.cb-tier.high{background:var(--redBg);color:var(--red);border-color:var(--redLine);}
.cb-stepper{display:inline-flex;align-items:center;background:var(--card);border:1px solid var(--line);border-radius:8px;overflow:hidden;}
.cb-stepper button{width:26px;height:26px;border:none;background:transparent;color:var(--mid);font-size:14px;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;font-family:inherit;}
.cb-stepper button:hover{background:var(--fill);color:var(--ink);}
.cb-stepper input{width:40px;height:26px;border:none;border-left:1px solid var(--line);border-right:1px solid var(--line);background:transparent;color:var(--ink);font-size:12.5px;font-weight:600;text-align:center;outline:none;font-family:inherit;-moz-appearance:textfield;}
.cb-stepper input::-webkit-outer-spin-button,.cb-stepper input::-webkit-inner-spin-button{-webkit-appearance:none;margin:0;}
.cb-unit{font-size:12px;color:var(--mid);margin-left:6px;}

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
.cb-qpill{height:24px;padding:0 9px;border-radius:6px;border:1px solid var(--line);background:var(--card);color:var(--mid);font-size:11px;cursor:pointer;font-family:inherit;transition:all .12s ease;}
.cb-qpill:hover{border-color:var(--mid);color:var(--ink);}
.cb-qpill.on{background:var(--ink);color:var(--card);border-color:var(--ink);}
.cb-pfoot{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:12px;padding-top:10px;border-top:1px dashed var(--dash);font-size:11.5px;color:var(--mid);}

/* 状态条与按钮 */
.cb-status{display:flex;align-items:center;gap:8px;border-radius:11px;padding:10px 13px;font-size:12px;font-weight:500;margin:14px 0 18px;border:1px solid transparent;}
.cb-status .d{width:7px;height:7px;border-radius:9999px;flex:none;}
.cb-status.ok{background:var(--greenBg);border-color:var(--greenLine);color:var(--green);}
.cb-status.ok .d{background:var(--green);}
.cb-status.warn{background:var(--amberBg);border-color:var(--amberLine);color:var(--amberInk);}
.cb-status.warn .d{background:var(--amberInk);}
.cb-status.bad{background:var(--redBg);border-color:var(--redLine);color:var(--red);}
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

/* 热敏小票 v2：顶部横幅 + 双微图 + 图形化筹码 + 极简双行 */
.cb-receipt{background:var(--paper);border:1px solid var(--line);border-radius:16px;color:var(--ink);box-shadow:var(--paperShadow);position:relative;overflow:hidden;}
.cb-receipt.warn-border{border-color:var(--red);}
.cb-banner{position:relative;padding:22px 26px 20px;background:var(--inkBanner);}
.cb-banner.antifragile{background:var(--greenBanner);}
.cb-banner.fragile{background:var(--redBanner);}
.cb-banner.robust{background:var(--inkBanner);}
.cb-r-pad{padding:24px 26px 22px;}

.cb-stamp{position:absolute;right:22px;top:20px;transform:rotate(-6deg);font-size:10.5px;letter-spacing:.14em;font-weight:700;padding:3.5px 8px;border-radius:4px;z-index:2;}
.cb-stamp.open{color:var(--red);border:1.5px solid var(--red);background:transparent;}
.cb-stamp.end{color:var(--card);background:var(--ink);border:1.5px solid var(--ink);}

.cb-r-sec{font-size:11px;letter-spacing:.12em;color:var(--dim);margin-bottom:8px;font-weight:600;}
.cb-r-gap{margin-top:22px;}
.cb-r-rule-soft{border-top:1px solid var(--line);margin:20px 0;}
.cb-r-claim{font-size:15.5px;line-height:1.75;font-weight:500;color:var(--ink);white-space:pre-wrap;word-break:break-word;}
.cb-r-sm{font-size:13px;line-height:1.72;color:var(--ink);white-space:pre-wrap;word-break:break-word;}
.cb-r-mid{font-size:12.5px;line-height:1.7;color:var(--mid);margin-top:7px;white-space:pre-wrap;word-break:break-word;}
.cb-r-kv{display:flex;justify-content:space-between;align-items:baseline;gap:12px;font-size:12.5px;padding:3.5px 0;}
.cb-r-kv .k{color:var(--mid);}
.cb-r-kv .v{color:var(--ink);text-align:right;word-break:break-all;}

.cb-ai-top{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:10px;padding-right:76px;}
.cb-ai-big{font-size:22px;font-weight:700;letter-spacing:.02em;line-height:1.15;}
.cb-ai-big.fragile{color:var(--red);}
.cb-ai-big.antifragile{color:var(--green);}
.cb-ai-big.robust{color:var(--ink);}
.cb-frag-glyph{display:inline-flex;align-items:center;flex:none;}
.cb-frag-glyph svg{display:block;}
.cb-ai-advice{font-size:13.5px;line-height:1.7;color:var(--ink);font-weight:500;}
.cb-ai-reason{font-size:12px;line-height:1.62;color:var(--mid);margin-top:5px;}

.cb-glyph-row{margin-top:16px;display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;}
.cb-glyph-unit{display:inline-flex;align-items:center;gap:8px;}
.cb-mquad{width:22px;height:22px;display:grid;grid-template-columns:1fr 1fr;grid-template-rows:1fr 1fr;gap:2.5px;flex:none;}
.cb-mq{border-radius:2px;background:rgba(128,125,118,.22);}
.cb-mq.on-ink{background:var(--ink);}
.cb-mq.on-green{background:var(--green);}
.cb-mq.on-amber{background:var(--amberInk);}
.cb-mq.on-red{background:var(--red);}
.cb-dim-txt{font-size:12px;font-weight:600;letter-spacing:.01em;}
.cb-dim-sep{color:var(--dim);margin:0 3px;font-weight:400;}
.cb-dim-pos{color:var(--ink);}
.cb-dim-pos.green{color:var(--green);}
.cb-dim-neg{color:var(--amberInk);}
.cb-dim-neg.red{color:var(--red);}

.cb-tail-glyph{display:inline-flex;align-items:center;gap:6px;}
.cb-tail-glyph svg{display:block;flex:none;}
.cb-tail-lbl{font-size:12px;font-weight:600;letter-spacing:.02em;}
.cb-tail-lbl.thin{color:var(--mid);}
.cb-tail-lbl.right{color:var(--green);}
.cb-tail-lbl.left,.cb-tail-lbl.double{color:var(--red);}

/* 筹码图形化 */
.cb-stake-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px;}
.cb-stake-cell{background:var(--stub);border-radius:10px;padding:10px 12px;display:flex;flex-direction:column;gap:6px;}
.cb-stake-top{display:flex;align-items:center;justify-content:space-between;gap:6px;}
.cb-stake-k{font-size:11px;color:var(--mid);}
.cb-bars{display:inline-flex;align-items:center;gap:3px;}
.cb-bar-item{width:11px;height:4px;border-radius:2px;background:rgba(128,125,118,.22);}
.cb-bar-item.on-green{background:var(--green);}
.cb-bar-item.on-ink{background:var(--ink);}
.cb-bar-item.on-amber{background:var(--amberInk);}
.cb-bar-item.on-red{background:var(--red);}
.cb-bar-item.uncertain{background:transparent;border:1px dashed var(--amberInk);height:5px;}
.cb-stake-val{font-size:13px;font-weight:600;color:var(--ink);line-height:1.3;}
.cb-stake-val.warn{color:var(--amberInk);}
.cb-stake-val.muted{color:var(--mid);font-weight:500;}
.cb-other-row{margin-top:8px;background:var(--stub);border-radius:10px;padding:9px 12px;display:flex;align-items:center;justify-content:space-between;gap:10px;}
.cb-other-v{display:inline-flex;align-items:center;gap:6px;font-size:12.5px;font-weight:500;color:var(--ink);text-align:right;}
.cb-other-v.warn{color:var(--amberInk);}
.cb-other-v.muted{color:var(--mid);}
.cb-odot{width:6px;height:6px;border-radius:9999px;flex:none;}
.cb-odot.locked{background:var(--ink);}
.cb-odot.none{background:var(--green);}
.cb-odot.uncertain{background:transparent;border:1.5px dashed var(--amberInk);width:7px;height:7px;}

/* 结账复盘竖条与底栏极简双行 */
.cb-rec-box{border-left:2px solid var(--lineStrong);padding-left:12px;}
.cb-rec-box.win{border-left-color:var(--green);}
.cb-rec-box.lose{border-left-color:var(--mid);}
.cb-foot{margin-top:22px;padding-top:14px;border-top:1px solid var(--line);display:flex;flex-direction:column;gap:6px;}
.cb-foot-row{display:flex;align-items:baseline;justify-content:space-between;gap:12px;flex-wrap:wrap;}
.cb-foot-meta{font-size:11px;color:var(--mid);}
.cb-foot-due{font-size:11.5px;font-weight:600;color:var(--ink);}
.cb-foot-due.warn{color:var(--amberInk);}
.cb-brand-cn{font-size:12px;font-weight:700;letter-spacing:.08em;color:var(--ink);}
.cb-brand-en{font-size:9.5px;letter-spacing:.16em;color:var(--dim);text-transform:uppercase;}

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
.cb-gate-lbl{flex:none;min-width:56px;font-weight:600;color:var(--ink);}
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
       3. 工具函数、筹码分区与可控性判定（v2 规则）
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

    const moneyTier = pct => {
      const v = Number(pct) || 1
      if (v <= 2) return { label: '微投入 · ≤2%', cls: 'micro', level: 1, tone: 'green' }
      if (v <= 10) return { label: '中度投入 · 3%–10%', cls: 'mid', level: 2, tone: 'ink' }
      if (v <= 30) return { label: '重度投入 · 11%–30%', cls: 'heavy', level: 3, tone: 'amber' }
      return { label: '高风险投入 · >30%', cls: 'high', level: 4, tone: 'red' }
    }

    const timeTier = days => {
      const v = Number(days) || 1
      if (v <= 3) return { label: '快反馈周期 · 1–3 天', cls: 'micro', level: 1, tone: 'green' }
      if (v <= 15) return { label: '中反馈周期 · 4–15 天', cls: 'mid', level: 2, tone: 'ink' }
      if (v <= 30) return { label: '慢反馈周期 · 16–30 天', cls: 'heavy', level: 3, tone: 'amber' }
      return { label: '超慢反馈周期 · 30 天以上', cls: 'high', level: 4, tone: 'red' }
    }

    const modesOf = st => {
      const x = st || {}
      return {
        money: x.moneyMode || (Number(x.cashPct) > 0 ? 'locked' : (x.cashPct === 0 ? 'none' : 'uncertain')),
        time: x.timeMode || (Number(x.days) > 0 ? 'locked' : 'uncertain'),
        other: x.otherMode || (String(x.other || '').trim() ? 'locked' : 'uncertain'),
      }
    }

    /** v2 筹码可控规则：删除 25% 现金硬上限，三项均明确设定即判定为投入可控 */
    const stakesJudge = st => {
      const x = st || {}
      const m = modesOf(x)
      if (m.money === 'uncertain' || m.time === 'uncertain' || m.other === 'uncertain') {
        return { ok: false, reason: '仍有未设定的不确定项' }
      }
      if (m.other === 'locked' && !String(x.other || '').trim()) {
        return { ok: false, reason: '请补充写明其他投入' }
      }
      return { ok: true, reason: '三项筹码均已设定' }
    }

    const evalOf = b => {
      const e = b && b.evaluation
      if (e && typeof e.inputControllable === 'boolean') {
        return { controllable: e.inputControllable, predictable: e.resultPredictable === true }
      }
      const q = String((b && b.quadrant) || '')
      return { controllable: stakesJudge(b && b.stake).ok, predictable: q === 'cc' || q === 'uc' }
    }

    const moneyText = st => {
      const m = modesOf(st)
      if (m.money === 'uncertain') return '不确定'
      if (m.money === 'none') return '无需现金'
      const pct = `${Number(st.cashPct) || 0}%`
      return st.cashAmount ? `${pct}（约 ${st.cashAmount} 元）` : pct
    }
    const timeText = st => (modesOf(st).time === 'locked' ? `${Number(st.days) || 0} 天` : '不确定')
    const otherText = st => {
      const m = modesOf(st)
      if (m.other === 'uncertain') return '不确定'
      if (m.other === 'none') return '无额外隐性消耗'
      return String(st.other || '').trim() || '不确定'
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
      return { key: 'uu', label: '高危敞口' }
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

    function TailGlyph({ domain }) {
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
        h('span', { className: 'cb-tail-lbl ' + cls }, domain))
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

    const GATE_LABEL = {
      action: '做什么',
      structure: '预期变化',
      verifiable: '怎么算成',
    }
    const GATE_FALLBACK_MISS = {
      action: '没写明你打算做的具体动作',
      structure: '没写明期待带来什么变化',
      verifiable: '没写明到期怎么判断成没成',
    }
    function GateList({ missing, checks }) {
      const m = Array.isArray(missing) ? missing : []
      const c = (checks && typeof checks === 'object') ? checks : {}
      return h('div', { className: 'cb-gate' }, ['action', 'structure', 'verifiable'].map((k, idx) => {
        const miss = m.includes(k)
        const delay = (idx * 110) + 'ms'
        const detail = String(c[k] || '').trim() || (miss ? GATE_FALLBACK_MISS[k] : '已写明')
        return h('div', { key: k, className: 'cb-gate-row' + (miss ? ' miss' : ''), style: { animationDelay: delay } },
          h('span', { className: 'cb-gate-dot', style: { animationDelay: delay } }),
          h('span', { className: 'cb-gate-lbl' }, GATE_LABEL[k]),
          h('span', { className: 'cb-gate-msg' }, detail))
      }))
    }

    /* =========================================================================
       5. 热敏小票组件（定版：顶部横幅 + 双微图 + 图形化筹码 + 极简双行）
       ========================================================================= */
    function Paper({ bill, warnBorder, noStamp, onRetry, onZoomImg }) {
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
          ? h('span', { className: 'cb-stamp end' }, '已 结 束')
          : h('span', { className: 'cb-stamp open' }, '挂 账 中')
      )

      const verdictPill = bill.status === 'settled'
        ? h('span', { className: 'cb-pill ' + (bill.verdict === 'win' ? 'win' : 'lose') }, bill.verdict === 'win' ? '预判成功' : '预判失败')
        : bill.status === 'skipped'
          ? h('span', { className: 'cb-pill skip' }, '已逃单')
          : null

      // 顶部 AI 评估横幅内容
      let bannerInner
      if (!ev && !legacy && bill.anchorPending) {
        bannerInner = h('div', { className: 'cb-load' }, h('span', { className: 'cb-spin' }), '内容生成中')
      } else if (!ev && !legacy && bill.anchorFailed) {
        bannerInner = h('div', { className: 'cb-fail' },
          h('span', null, '生成失败'),
          onRetry ? h('button', { className: 'cb-retry', onClick: () => onRetry('anchor') }, '重试') : null)
      } else if (ev && ev.evalStatus === 'valid') {
        bannerInner = h(React.Fragment, null,
          h('div', { className: 'cb-ai-top' },
            h('span', { className: 'cb-ai-big ' + fragCls }, ev.fragility || '—'),
            h(FragilityGlyph, { fragility: ev.fragility }),
            verdictPill),
          ev.advice ? h('div', { className: 'cb-ai-advice' }, ev.advice) : null,
          ev.domainReason ? h('div', { className: 'cb-ai-reason' }, ev.domainReason) : null,
          h('div', { className: 'cb-glyph-row' },
            h('div', { className: 'cb-glyph-unit' },
              h(MiniQuad, { ev }),
              h('div', { className: 'cb-dim-txt' },
                h('span', { className: ev.inputControllable ? 'cb-dim-pos' : 'cb-dim-neg red' }, ev.inputControllable ? '投入可控' : '投入不可控'),
                h('span', { className: 'cb-dim-sep' }, '·'),
                h('span', { className: ev.resultPredictable ? 'cb-dim-pos' : (ev.inputControllable ? 'cb-dim-pos green' : 'cb-dim-neg') }, ev.resultPredictable ? '结果可预测' : '结果不可预测'))),
            h(TailGlyph, { domain: ev.domain })))
      } else if (legacy) {
        bannerInner = h(React.Fragment, null,
          h('div', { className: 'cb-ai-top' },
            h('span', { className: 'cb-ai-big ' + fragCls }, ANCHOR[legacy.anchorType] || '—'),
            verdictPill),
          legacy.quote ? h('div', { className: 'cb-ai-advice' }, '「' + legacy.quote + '」') : null,
          legacy.why ? h('div', { className: 'cb-ai-reason' }, legacy.why) : null)
      } else {
        bannerInner = h('div', { className: 'cb-ai-reason' }, '暂无评估')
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
            h('div', { className: 'cb-r-sec' }, '实际发生'),
            h('div', { className: 'cb-r-sm' }, bill.settle.text || ''),
            links.length ? h('div', { className: 'cb-r-kv', style: { marginTop: '6px' } },
              h('span', { className: 'k' }, '链接'),
              h('span', { className: 'v cb-mono', style: { fontSize: '11.5px' } }, links.join(' / '))) : null,
            files.length ? h('div', { className: 'cb-evgrid' },
              files.map(f => {
                const src = fileUrl(bill.id, f)
                return h('div', { key: f, className: 'cb-evthumb', onClick: () => onZoomImg && onZoomImg(src) },
                  h('img', { src, alt: '实证' }))
              })) : null))
        }

        const rc = bill.reconcile || null
        if (bill.settle && !rc && bill.auditPending) {
          postBlocks.push(h('div', { key: 'rc-ld', className: 'cb-r-gap' },
            h('div', { className: 'cb-r-sec' }, '结账复盘'),
            h('div', { className: 'cb-load' }, h('span', { className: 'cb-spin' }), '内容生成中')))
        } else if (bill.settle && !rc && bill.auditFailed) {
          postBlocks.push(h('div', { key: 'rc-fl', className: 'cb-r-gap' },
            h('div', { className: 'cb-r-sec' }, '结账复盘'),
            h('div', { className: 'cb-fail' },
              h('span', null, '生成失败'),
              onRetry ? h('button', { className: 'cb-retry', onClick: () => onRetry('audit') }, '重试') : null)))
        } else if (rc) {
          postBlocks.push(h('div', { key: 'rc', className: 'cb-r-gap' },
            h('div', { className: 'cb-r-sec' }, '结账复盘'),
            h('div', { className: 'cb-rec-box ' + (bill.verdict === 'win' ? 'win' : 'lose') },
              rc.prediction ? h('div', { className: 'cb-r-sm' }, rc.prediction) : null,
              rc.structure ? h('div', { className: 'cb-r-mid' }, rc.structure) : null)))
        } else if (bill.audit && bill.audit.checks) {
          postBlocks.push(h('div', { key: 'au', className: 'cb-r-gap' },
            h('div', { className: 'cb-r-sec' }, '对账'),
            bill.audit.checks.map((c, i) => h('div', { key: i, className: 'cb-r-kv' },
              h('span', { className: 'k' }, c.point),
              h('span', { className: 'v', style: c.hit === 'miss' ? { color: 'var(--amberInk)' } : null },
                (c.hit === 'hit' ? '✓ ' : c.hit === 'miss' ? '✗ ' : '? ') + c.found)))))
        }

        if (bill.status === 'skipped') {
          if (bill.skipPending) {
            postBlocks.push(h('div', { key: 'sk-ld', className: bill.settle ? 'cb-r-gap' : '' },
              h('div', { className: 'cb-r-sec' }, '逃单研判'),
              h('div', { className: 'cb-load' }, h('span', { className: 'cb-spin' }), '内容生成中')))
          } else if (bill.skipFailed) {
            postBlocks.push(h('div', { key: 'sk-fl', className: bill.settle ? 'cb-r-gap' : '' },
              h('div', { className: 'cb-r-sec' }, '逃单研判'),
              h('div', { className: 'cb-fail' },
                h('span', null, '生成失败'),
                onRetry ? h('button', { className: 'cb-retry', onClick: () => onRetry('skip') }, '重试') : null)))
          } else if (bill.skipAudit && (bill.skipAudit.reasons || []).length) {
            postBlocks.push(h('div', { key: 'sk', className: bill.settle ? 'cb-r-gap' : '' },
              h('div', { className: 'cb-r-sec' }, '逃单研判'),
              bill.skipAudit.reasons.map((r, i) => h('div', { key: i, className: 'cb-r-sm', style: { color: 'var(--mid)', padding: '2px 0' } }, '· ' + r.text))))
          }
        }
      }

      const dueTxt = !bill.dueAt ? '未锁定' : mmdd(bill.dueAt)
      const dueCls = !bill.dueAt ? 'warn' : ''

      return h('div', { className: 'cb-receipt' + (warnBorder ? ' warn-border' : '') },
        h('div', { className: 'cb-banner ' + fragCls },
          stampNode,
          h('div', { className: 'cb-r-sec', style: { marginBottom: '6px' } }, 'AI 评估 · 行动结构'),
          bannerInner),
        h('div', { className: 'cb-r-pad' },
          h('div', null,
            h('div', { className: 'cb-r-sec' }, '预判'),
            h('div', { className: 'cb-r-claim' }, bill.claim || '')),
          h('div', { className: 'cb-r-gap' },
            h('div', { className: 'cb-r-sec' }, '筹码'),
            h('div', { className: 'cb-stake-grid' },
              h('div', { className: 'cb-stake-cell' },
                h('div', { className: 'cb-stake-top' },
                  h('span', { className: 'cb-stake-k' }, '金钱'),
                  h(MeterBars, { level: sv.money.level, tone: sv.money.tone })),
                h('div', { className: 'cb-stake-val cb-mono ' + sv.money.valCls }, moneyText(s))),
              h('div', { className: 'cb-stake-cell' },
                h('div', { className: 'cb-stake-top' },
                  h('span', { className: 'cb-stake-k' }, '时间'),
                  h(MeterBars, { level: sv.time.level, tone: sv.time.tone })),
                h('div', { className: 'cb-stake-val cb-mono ' + sv.time.valCls }, timeText(s)))),
            h('div', { className: 'cb-other-row' },
              h('span', { className: 'cb-stake-k' }, '其他投入'),
              h('span', { className: 'cb-other-v ' + (sv.otherState === 'uncertain' ? 'warn' : sv.otherState === 'none' ? 'muted' : '') },
                h('span', { className: 'cb-odot ' + sv.otherState }),
                h('span', null, otherText(s))))),
          postBlocks,
          h('div', { className: 'cb-foot' },
            h('div', { className: 'cb-foot-row' },
              h('span', { className: 'cb-foot-meta cb-mono' }, '#BG-' + noStr(bill.no) + ' · ' + stamped(bill.createdAt || Date.now())),
              h('span', { className: 'cb-foot-due cb-mono ' + dueCls }, '到期 ' + dueTxt)),
            h('div', { className: 'cb-foot-row' },
              h('span', { className: 'cb-brand-cn' }, '★ 认知账单'),
              h('span', { className: 'cb-brand-en cb-mono' }, 'COGNITIVE BILL')))))
    }

    /* =========================================================================
       6. 390pt × 3 (1170px) 手机高清 PNG 导出（与定版视觉 1:1 对齐）
       ========================================================================= */
    const wrapText = (ctx, text, maxW) => {
      const out = []
      let cur = ''
      for (const ch of String(text || '')) {
        if (ch === '\n') { out.push(cur); cur = ''; continue }
        const t = cur + ch
        if (ctx.measureText(t).width > maxW && cur) { out.push(cur); cur = ch } else cur = t
      }
      if (cur) out.push(cur)
      return out.length ? out : ['']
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

    const drawCanvasBars = (ctx, x, y, level, tone, C) => {
      const cmap = { green: C.green, ink: C.ink, amber: C.amber, red: C.red, muted: C.dim }
      for (let i = 1; i <= 4; i++) {
        const bx = x + (i - 1) * 14
        ctx.save()
        if (level === -1) {
          ctx.strokeStyle = C.amber; ctx.lineWidth = 1; ctx.setLineDash([2, 1.5])
          ctx.strokeRect(bx, y, 11, 5)
        } else {
          ctx.fillStyle = i <= level ? (cmap[tone] || C.ink) : 'rgba(28,27,25,0.12)'
          roundRect(ctx, bx, y + 0.5, 11, 4, 2)
          ctx.fill()
        }
        ctx.restore()
      }
    }

    const exportPng = async bill => {
      const SCALE = 3
      const W = 390
      const PAD = 26
      const CW = W - PAD * 2
      const s = bill.stake || {}
      const sv = stakeVisualOf(s)
      const ev = bill.evaluation && bill.evaluation.evalStatus === 'valid' ? bill.evaluation : null
      const legacy = !ev && bill.anchor ? bill.anchor : null
      const files = (bill.settle && bill.settle.files) || []
      const links = (bill.settle && bill.settle.links) || []
      const imgs = await Promise.all(files.map(f => loadImage(fileUrl(bill.id, f))))

      const F = (size, weight) => `${weight || 400} ${size}px "PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif`
      const MO = (size, weight) => `${weight || 400} ${size}px "SF Mono",Menlo,Monaco,Consolas,monospace`
      const frag = ev ? ev.fragility : (legacy ? (ANCHOR[legacy.anchorType] || '—') : '')
      const dom = ev ? ev.domain : ''
      const C = {
        paper: '#FDFBF7', stub: '#F5F2EA', line: '#E7E5E0',
        ink: '#1C1B19', mid: '#78716C', dim: '#A8A29E',
        red: '#C0524A', green: '#4A7C59', amber: '#B45309',
        banner: frag === '脆弱' ? '#FBF0EF' : frag === '反脆弱' ? '#EEF5F0' : '#F2F1EC',
        fragColor: frag === '脆弱' ? '#C0524A' : frag === '反脆弱' ? '#4A7C59' : '#1C1B19',
        tailColor: dom === '右肥尾' ? '#4A7C59' : (dom === '左肥尾' || dom === '双侧肥尾') ? '#C0524A' : '#78716C',
      }

      const canvas = document.createElement('canvas')
      const ctx = canvas.getContext('2d')
      let y = 0
      let bannerEndY = 0
      let drawing = false

      const text = (str, x, yy, font, color, align) => {
        ctx.font = font
        if (!drawing) return
        ctx.fillStyle = color
        ctx.textAlign = align || 'left'
        ctx.fillText(str, x, yy)
      }
      const para = (str, font, color, lh, maxW, startX) => {
        ctx.font = font
        wrapText(ctx, str, maxW || CW).forEach(line => {
          if (drawing) { ctx.fillStyle = color; ctx.textAlign = 'left'; ctx.fillText(line, startX || PAD, y) }
          y += lh
        })
      }
      const softRule = () => {
        if (drawing) {
          ctx.strokeStyle = C.line; ctx.lineWidth = 1
          ctx.beginPath(); ctx.moveTo(PAD, y); ctx.lineTo(W - PAD, y); ctx.stroke()
        }
        y += 18
      }

      const layout = () => {
        y = 0
        if (drawing && bannerEndY > 0) {
          ctx.fillStyle = C.banner
          ctx.fillRect(0, 0, W, bannerEndY)
        }
        y += 24
        text('AI 评估 · 行动结构', PAD, y, F(10.5, 600), C.dim)
        if (ev || legacy) {
          y += 28
          ctx.font = F(21, 700)
          const fragW = ctx.measureText(frag).width
          text(frag, PAD, y, F(21, 700), C.fragColor)
          if (drawing && ev) drawCanvasFragility(ctx, frag, PAD + fragW + 10, y - 14, C.fragColor)
          const badgeX = PAD + fragW + (ev ? 42 : 12)
          if (bill.status === 'settled') {
            const vTxt = bill.verdict === 'win' ? '预判成功' : '预判失败'
            text(vTxt, badgeX, y - 2, F(11, 600), bill.verdict === 'win' ? C.green : C.red)
          } else if (bill.status === 'skipped') {
            text('已逃单', badgeX, y - 2, F(11, 600), C.mid)
          }
        } else {
          y += 22
          text('暂无评估', PAD, y, F(12), C.mid)
        }

        if (ev) {
          y += 24
          if (ev.advice) para(ev.advice, F(13, 500), C.ink, 20.5)
          if (ev.domainReason) { y += 2; para(ev.domainReason, F(11.5), C.mid, 18) }
          y += 14
          const q = quadMetaOf(ev)
          if (drawing) {
            const cMap = { cc: C.ink, cu: C.green, uc: C.amber, uu: C.red }
            ;[['cc', 0, 0], ['cu', 11, 0], ['uc', 0, 11], ['uu', 11, 11]].forEach(([k, dx, dy]) => {
              ctx.fillStyle = q.key === k ? cMap[k] : 'rgba(28,27,25,0.14)'
              roundRect(ctx, PAD + dx, y + dy, 9, 9, 2); ctx.fill()
            })
          }
          const dimStr = `${ev.inputControllable ? '投入可控' : '投入不可控'} · ${ev.resultPredictable ? '结果可预测' : '结果不可预测'}`
          text(dimStr, PAD + 28, y + 14.5, F(11.5, 600), ev.inputControllable ? C.ink : C.red)
          if (dom) {
            ctx.font = F(11.5, 600)
            const dW = ctx.measureText(dom).width
            text(dom, W - PAD, y + 14.5, F(11.5, 600), C.tailColor, 'right')
            if (drawing) drawCanvasTail(ctx, dom, W - PAD - dW - 34, y + 4.5, C.tailColor)
          }
          y += 38
        } else if (legacy) {
          y += 22
          if (legacy.quote) para('「' + legacy.quote + '」', F(12.5, 500), C.ink, 19)
          if (legacy.why) para(legacy.why, F(11.5), C.mid, 18)
          y += 14
        } else {
          y += 18
        }
        bannerEndY = y

        if (drawing) {
          ctx.save()
          ctx.translate(W - PAD - 34, 28)
          ctx.rotate(-6 * Math.PI / 180)
          if (bill.status === 'open') {
            ctx.strokeStyle = C.red; ctx.lineWidth = 1.5
            roundRect(ctx, -34, -11, 68, 22, 4); ctx.stroke()
            ctx.fillStyle = C.red; ctx.font = F(10, 700); ctx.textAlign = 'center'
            ctx.fillText('挂 账 中', 0, 3.5)
          } else {
            ctx.fillStyle = C.ink
            roundRect(ctx, -34, -11, 68, 22, 4); ctx.fill()
            ctx.fillStyle = '#fff'; ctx.font = F(10, 700); ctx.textAlign = 'center'
            ctx.fillText('已 结 束', 0, 3.5)
          }
          ctx.restore()
        }

        // 预判
        y += 24
        text('预判', PAD, y, F(10.5, 600), C.dim)
        y += 20
        para(bill.claim || '', F(14.5, 500), C.ink, 24)

        // 筹码图形化（自动换行防溢出）
        y += 14
        text('筹码', PAD, y, F(10.5, 600), C.dim)
        y += 12
        const colW = (CW - 10) / 2
        const cellInnerW = colW - 24
        ctx.font = MO(12.5, 600)
        const moneyLines = wrapText(ctx, moneyText(s), cellInnerW)
        const timeLines = wrapText(ctx, timeText(s), cellInnerW)
        const maxStakeLines = Math.max(moneyLines.length, timeLines.length)
        const cardH = Math.max(54, 34 + maxStakeLines * 17)
        if (drawing) {
          ctx.fillStyle = C.stub
          roundRect(ctx, PAD, y, colW, cardH, 9); ctx.fill()
          roundRect(ctx, PAD + colW + 10, y, colW, cardH, 9); ctx.fill()
        }
        text('金钱', PAD + 12, y + 19, F(10.5), C.mid)
        if (drawing) drawCanvasBars(ctx, PAD + colW - 64, y + 13, sv.money.level, sv.money.tone, C)
        const mColor = sv.money.valCls === 'warn' ? C.amber : sv.money.valCls === 'muted' ? C.mid : C.ink
        moneyLines.forEach((ln, idx) => text(ln, PAD + 12, y + 40 + idx * 17, MO(12.5, 600), mColor))

        const col2X = PAD + colW + 10
        text('时间', col2X + 12, y + 19, F(10.5), C.mid)
        if (drawing) drawCanvasBars(ctx, col2X + colW - 64, y + 13, sv.time.level, sv.time.tone, C)
        const tColor = sv.time.valCls === 'warn' ? C.amber : C.ink
        timeLines.forEach((ln, idx) => text(ln, col2X + 12, y + 40 + idx * 17, MO(12.5, 600), tColor))
        y += cardH + 8

        const oTxt = otherText(s)
        const oColor = sv.otherState === 'uncertain' ? C.amber : sv.otherState === 'none' ? C.mid : C.ink
        ctx.font = F(12, 500)
        const oInlineW = CW - 84
        const oSingle = ctx.measureText(oTxt).width <= oInlineW && !oTxt.includes('\n')
        const oLines = oSingle ? [oTxt] : wrapText(ctx, oTxt, CW - 24)
        const otherH = oSingle ? 36 : (36 + oLines.length * 18)
        if (drawing) {
          ctx.fillStyle = C.stub
          roundRect(ctx, PAD, y, CW, otherH, 9); ctx.fill()
        }
        text('其他投入', PAD + 12, y + 22, F(10.5), C.mid)
        if (oSingle) {
          text(oTxt, W - PAD - 12, y + 22, F(12, 500), oColor, 'right')
        } else {
          oLines.forEach((ln, idx) => text(ln, PAD + 12, y + 42 + idx * 18, F(12, 500), oColor))
        }
        y += otherH

        // 事后区
        const rc = bill.reconcile || null
        const hasAuditChecks = !!(bill.audit && Array.isArray(bill.audit.checks) && bill.audit.checks.length)
        if (bill.settle || rc || hasAuditChecks || (bill.status === 'skipped' && bill.skipAudit && (bill.skipAudit.reasons || []).length)) {
          y += 18
          softRule()
          if (bill.settle) {
            text('实际发生', PAD, y, F(10.5, 600), C.dim)
            y += 19
            para(bill.settle.text || '', F(12.5), C.ink, 20)
            if (links.length) {
              y += 4
              text('链接', PAD, y, F(10.5), C.mid)
              y += 16
              links.forEach(l => para(l, MO(10), C.mid, 15, CW, PAD))
            }
            imgs.forEach(img => {
              if (img && img.width && img.height) {
                const ratio = Math.min(CW / img.width, 360 / img.height)
                const iw = Math.round(img.width * ratio)
                const ih = Math.round(img.height * ratio)
                const ix = PAD + Math.round((CW - iw) / 2)
                if (drawing) ctx.drawImage(img, ix, y, iw, ih)
                y += ih + 10
              }
            })
            const bad = imgs.filter(x => !x).length
            if (bad) { text(`▣ 图片实证 · ${bad} 张`, PAD, y + 10, F(10.5), C.mid); y += 18 }
          }
          if (rc) {
            y += 12
            text('结账复盘', PAD, y, F(10.5, 600), C.dim)
            y += 18
            const recStartY = y - 12
            if (rc.prediction) para(rc.prediction, F(12.5), C.ink, 20, CW - 12, PAD + 12)
            if (rc.structure) { y += 4; para(rc.structure, F(12), C.mid, 19, CW - 12, PAD + 12) }
            if (drawing) {
              ctx.fillStyle = bill.verdict === 'win' ? C.green : C.mid
              ctx.fillRect(PAD, recStartY, 2, Math.max(12, y - recStartY - 4))
            }
          } else if (hasAuditChecks) {
            y += 12
            text('对账', PAD, y, F(10.5, 600), C.dim)
            y += 18
            bill.audit.checks.forEach(c => {
              const mark = c.hit === 'hit' ? '✓ ' : c.hit === 'miss' ? '✗ ' : '? '
              para(`${c.point}：${mark}${c.found || ''}`, F(11.5), c.hit === 'miss' ? C.amber : C.mid, 18)
            })
          }
          if (bill.status === 'skipped' && bill.skipAudit && (bill.skipAudit.reasons || []).length) {
            if (bill.settle) y += 12
            text('逃单研判', PAD, y, F(10.5, 600), C.dim)
            y += 18
            bill.skipAudit.reasons.forEach(r => para('· ' + r.text, F(12), C.mid, 19))
          }
        }

        // 极简双行底栏
        const dueTxt = !bill.dueAt ? '未锁定' : mmdd(bill.dueAt)
        const dueClr = !bill.dueAt ? C.amber : C.ink
        y += 18
        softRule()
        text(`#BG-${noStr(bill.no)} · ${stamped(bill.createdAt || Date.now())}`, PAD, y, MO(10.5), C.mid)
        text(`到期 ${dueTxt}`, W - PAD, y, MO(11, 600), dueClr, 'right')
        y += 22
        text('★ 认知账单', PAD, y, F(12, 700), C.ink)
        text('COGNITIVE BILL', W - PAD, y, MO(9.5), C.dim, 'right')
        y += 22
      }

      layout()
      const H = Math.ceil(y)
      canvas.width = W * SCALE
      canvas.height = H * SCALE
      ctx.scale(SCALE, SCALE)
      ctx.fillStyle = C.paper
      ctx.fillRect(0, 0, W, H)
      drawing = true
      layout()

      const link = document.createElement('a')
      link.download = `认知账单_${noStr(bill.no)}.png`
      link.href = canvas.toDataURL('image/png')
      link.click()
    }

    /* =========================================================================
       7. 视图一：开一张（580px 单栏居中 + 丝滑滑块 + v2 筹码规则）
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
        h('button', { type: 'button', onClick: () => onChange(clamp(value - 1)) }, '−'),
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
        }),
        h('button', { type: 'button', onClick: () => onChange(clamp(value + 1)) }, '+'))
    }

    function NewBill({ initial, onCancel, onCreate }) {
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
      const judge = stakesJudge(stake)
      const previewDueAt = timeMode === 'locked' ? endOfDayAfter(Date.now(), days) : null
      const mt = moneyTier(cashPct)
      const tt = timeTier(days)
      const canSubmit = claim.trim().length > 0

      const seg = (val, setter, opts) => h('div', { className: 'cb-seg' },
        opts.map(o => h('button', {
          key: o.v, type: 'button', className: val === o.v ? 'on' : '', onClick: () => setter(o.v),
        }, o.label)))

      const submit = () => {
        if (!canSubmit) return
        onCreate({ claim: claim.trim(), stake })
      }

      return h('div', null,
        h('div', { className: 'cb-subbar' },
          h('button', { type: 'button', className: 'cb-back', onClick: onCancel }, '← 返回账单')),
        h('div', { className: 'cb-card' },
          h('div', { className: 'cb-step-head' },
            h('span', { className: 'cb-stepno cb-mono' }, 'STEP 01'),
            h('span', { className: 'cb-steptitle' }, '输入预判')),
          h('textarea', {
            className: 'cb-ta', rows: 4, value: claim,
            placeholder: '写下你打算做什么，以及你预判会出现什么变化……',
            onChange: e => setClaim(e.target.value),
          }),

          h('hr', { className: 'cb-hr' }),

          h('div', { className: 'cb-step-head' },
            h('span', { className: 'cb-stepno cb-mono' }, 'STEP 02'),
            h('span', { className: 'cb-steptitle' }, '提供筹码')),

          // 金钱
          h('div', { className: 'cb-fieldrow' },
            h('span', { className: 'name' }, '金钱'),
            seg(moneyMode, setMoneyMode, [
              { v: 'uncertain', label: '不确定' },
              { v: 'none', label: '无需现金' },
              { v: 'locked', label: '锁定上限' },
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
              h('span', null, '折合金额（选填）'),
              h('div', { style: { display: 'flex', alignItems: 'center', gap: '6px' } },
                h('input', {
                  className: 'cb-in sm cb-mono', value: cashAmount, placeholder: '输入金额',
                  onChange: e => {
                    const cleaned = e.target.value.replace(/[^\d.]/g, '')
                    const firstDot = cleaned.indexOf('.')
                    setCashAmount(firstDot === -1 ? cleaned : cleaned.slice(0, firstDot + 1) + cleaned.slice(firstDot + 1).replace(/\./g, ''))
                  },
                }),
                h('span', null, '元')))) : null,

          // 时间
          h('div', { className: 'cb-fieldrow' },
            h('span', { className: 'name' }, '时间'),
            seg(timeMode, setTimeMode, [
              { v: 'uncertain', label: '不确定' },
              { v: 'locked', label: '预估期限' },
            ])),
          timeMode === 'locked' ? h('div', { className: 'cb-panel' },
            h('div', { className: 'cb-slider-top' },
              h('span', { className: 'cb-tier ' + tt.cls }, tt.label),
              h('div', { style: { display: 'flex', alignItems: 'center' } },
                h(StepInput, { value: days, min: 1, max: 90, onChange: setDays }),
                h('span', { className: 'cb-unit' }, '天'))),
            h('div', { className: 'cb-silky-wrap' },
              h('div', { className: 'cb-silky-track' },
                h('div', { className: 'cb-silky-fill', style: { width: (((days - 1) / 89) * 100) + '%' } })),
              h('input', { className: 'cb-silky-in', type: 'range', min: 1, max: 90, value: days, onChange: e => setDays(Number(e.target.value)) })),
            h('div', { className: 'cb-qpills' },
              [1, 3, 7, 14, 30, 60].map(v => h('button', {
                key: v, type: 'button', className: 'cb-qpill cb-mono' + (days === v ? ' on' : ''), onClick: () => setDays(v),
              }, v + ' 天'))),
            h('div', { className: 'cb-pfoot' },
              h('span', null, '预计到期'),
              h('span', { className: 'cb-mono', style: { color: 'var(--ink)', fontWeight: 600 } }, mmdd(previewDueAt) + ' 23:59'))) : null,

          // 其他投入资源
          h('div', { className: 'cb-fieldrow' },
            h('span', { className: 'name' }, '其他投入资源'),
            seg(otherMode, setOtherMode, [
              { v: 'uncertain', label: '不确定' },
              { v: 'none', label: '无额外隐性消耗' },
              { v: 'locked', label: '写明投入' },
            ])),
          otherMode === 'locked' ? h('div', { className: 'cb-panel' },
            h('input', {
              className: 'cb-in', value: other,
              placeholder: '例如：精力 4 小时 / 最多改稿 2 次 / 仅用测试小号发布',
              onChange: e => setOther(e.target.value),
            })) : null,

          h('div', { className: 'cb-status ' + (judge.ok ? 'ok' : 'warn') },
            h('span', { className: 'd' }),
            h('span', null, (judge.ok ? '投入可控 · ' : '投入不可控 · ') + judge.reason)),

          h('button', {
            type: 'button', className: 'cb-btn cb-btn-main cb-btn-block', disabled: !canSubmit, onClick: submit,
          }, '挂账并生成 AI 评估')))
    }

    /* =========================================================================
       8. 视图二：事前评估与拦截页（单栏）
       ========================================================================= */
    function Evaluate({ draft, state, meta, onBack, onApplyRewrite, onForce, onRetry }) {
      const ev = state && state.status === 'ok' ? state.evaluation : null
      const loading = !state || state.status === 'loading'
      const failed = state && state.status === 'failed'
      const gated = ev && ev.evalStatus !== 'valid'
      const fragile = ev && ev.evalStatus === 'valid' && ev.fragility === '脆弱'

      if (loading) {
        return h('div', { className: 'cb-card' },
          h('div', { className: 'cb-step-head' },
            h('span', { className: 'cb-stepno cb-mono' }, 'EVAL'),
            h('span', { className: 'cb-steptitle' }, '事前评估')),
          h('div', { className: 'cb-load' }, h('span', { className: 'cb-spin' }), '内容生成中'))
      }

      if (failed) {
        return h('div', { className: 'cb-card' },
          h('div', { className: 'cb-status bad', style: { marginTop: 0 } }, h('span', { className: 'd' }), h('span', null, '生成失败')),
          h('div', { className: 'cb-exp' },
            h('button', { type: 'button', className: 'cb-btn cb-btn-main', onClick: onRetry }, '重试'),
            h('button', { type: 'button', className: 'cb-btn', onClick: onBack }, '返回修改')))
      }

      if (gated) {
        const hasRewrite = Boolean(ev.gateMessage && ev.gateMessage.trim())
        return h('div', null,
          h('div', { className: 'cb-subbar' },
            h('button', { type: 'button', className: 'cb-back', onClick: onBack }, '← 返回修改'),
            h('span', { className: 'cb-mono', style: { fontSize: '11.5px', color: 'var(--mid)' } }, '事前校验')),
          h('div', { className: 'cb-card' },
            h('div', { className: 'cb-status warn', style: { marginTop: 0 } },
              h('span', { className: 'd' }),
              h('span', null, ev.evalStatus === 'out_of_scope' ? '超出评估范围' : '要素残缺')),
            h(GateList, { missing: ev.missing, checks: ev.checks }),
            hasRewrite ? h('div', { className: 'cb-rewrite' },
              h('div', { className: 'cb-r-sec', style: { marginBottom: '4px' } }, '参考改写'),
              h('div', null, ev.gateMessage)) : null,
            h('div', { className: 'cb-exp' },
              hasRewrite ? h('button', { type: 'button', className: 'cb-btn cb-btn-main', onClick: () => onApplyRewrite(ev.gateMessage) }, '采用改写并修改') : null,
              h('button', { type: 'button', className: 'cb-btn' + (hasRewrite ? '' : ' cb-btn-main'), onClick: onBack }, '返回修改'))))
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
            h('button', { type: 'button', className: 'cb-back', onClick: onBack }, '← 回去改筹码'),
            h('span', { className: 'cb-mono', style: { fontSize: '11.5px', color: 'var(--red)' } }, '脆弱拦截')),
          h(Paper, { bill: previewBill, warnBorder: true, noStamp: true }),
          h('div', { className: 'cb-exp' },
            h('button', { type: 'button', className: 'cb-btn', onClick: onBack }, '回去改筹码'),
            h('button', { type: 'button', className: 'cb-btn cb-btn-danger', onClick: onForce }, '已知风险，仍要挂账')))
      }

      return null
    }

    /* =========================================================================
       9. 视图三：挂账单 / 结账单详情页（440px 居中舞台 + 顶部返回）
       ========================================================================= */
    function BillScreen({ bill, backLabel, onBack, onOpenSettle, onRetry }) {
      const [zoomSrc, setZoomSrc] = useState(null)

      return h('div', { className: 'cb-stage' },
        h('div', { className: 'cb-subbar' },
          h('button', { type: 'button', className: 'cb-back', onClick: onBack }, backLabel || '← 返回账单'),
          h('span', { className: 'cb-mono', style: { fontSize: '11.5px', color: 'var(--dim)' } }, '#BG-' + noStr(bill.no))),
        h(Paper, { bill, onRetry, onZoomImg: setZoomSrc }),
        h('div', { className: 'cb-exp' },
          bill.status === 'open'
            ? h('button', { type: 'button', className: 'cb-btn cb-btn-main', onClick: onOpenSettle }, '去结账')
            : null,
          h('button', { type: 'button', className: 'cb-btn', onClick: () => { exportPng(bill).catch(() => {}) } }, '保存图片')),
        zoomSrc ? h('div', { className: 'cb-lightbox', onClick: () => setZoomSrc(null) },
          h('img', { src: zoomSrc, alt: '实证原图' })) : null)
    }

    /* =========================================================================
       10. 视图四：独立结账页（点击选图 / 拖拽上传，支持多图与缩略图放大）
       ========================================================================= */
    function SettleScreen({ bill, onBack, onDone }) {
      const [text, setText] = useState('')
      const [link, setLink] = useState('')
      const [files, setFiles] = useState([])
      const [verdict, setVerdict] = useState(null) // 默认未选，防误触
      const [drag, setDrag] = useState(false)
      const [uploading, setUploading] = useState(false)
      const [uploadErr, setUploadErr] = useState('')
      const [zoomSrc, setZoomSrc] = useState(null)
      const fileRef = useRef(null)

      const uploadFiles = async fileList => {
        const list = Array.from(fileList || []).filter(Boolean)
        if (!list.length) return
        setUploadErr('')
        setUploading(true)
        let lastErr = ''
        for (const file of list) {
          if (!file.type || !file.type.startsWith('image/')) {
            lastErr = '仅支持图片格式'
            continue
          }
          if (file.size > 8 * 1024 * 1024) {
            lastErr = '图片超过 8MB'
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
            } else {
              lastErr = (r && r.error === 'bad-size') ? '图片超过 8MB' : '上传失败'
            }
          } catch {
            lastErr = '上传失败'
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
          h('button', { type: 'button', className: 'cb-back', onClick: onBack }, '← 返回账单'),
          h('span', { className: 'cb-mono', style: { fontSize: '12px', color: 'var(--mid)' } }, '结账 · #BG-' + noStr(bill.no))),

        // 原账单速览
        h('div', { className: 'cb-orig' },
          h('div', { className: 'cb-orig-top' },
            h('span', { className: 'cb-r-sec', style: { margin: 0 } }, '原账单'),
            dom ? h('span', { className: 'cb-pill domain' }, dom) : null),
          h('div', { className: 'cb-r-sm' }, bill.claim || ''),
          h('div', { className: 'cb-orig-stakes cb-mono' },
            h('span', null, '金钱 ' + moneyText(s)),
            h('span', null, '时间 ' + timeText(s)),
            h('span', null, '其他 ' + otherText(s)))),

        // 3 块极简输入
        h('div', { className: 'cb-card' },
          h('div', { className: 'cb-field' },
            h('div', { className: 'lbl' }, '实际发生'),
            h('textarea', {
              className: 'cb-ta', rows: 4, value: text,
              placeholder: '写明实际结果与花费情况',
              onChange: e => setText(e.target.value),
            })),

          h('div', { className: 'cb-field' },
            h('div', { className: 'lbl' }, '实证材料（选填）'),
            h('input', {
              className: 'cb-in', style: { marginBottom: '10px' }, value: link,
              placeholder: '链接',
              onChange: e => setLink(e.target.value),
            }),
            h('input', {
              ref: fileRef, type: 'file', accept: 'image/*', multiple: true, style: { display: 'none' },
              onChange: async e => {
                if (e.target.files && e.target.files.length) await uploadFiles(e.target.files)
                if (fileRef.current) fileRef.current.value = ''
              },
            }),
            h('div', {
              className: 'cb-upload' + (drag ? ' drag' : ''),
              onClick: () => fileRef.current && fileRef.current.click(),
              onDragOver: e => { e.preventDefault(); setDrag(true) },
              onDragLeave: () => setDrag(false),
              onDrop: handleDrop,
            }, uploading ? '上传中…' : '点击选图 / 拖拽图片'),
            uploadErr ? h('div', { className: 'cb-upload-err' }, uploadErr) : null,
            files.length ? h('div', { className: 'cb-evgrid' },
              files.map((f, idx) => {
                const src = fileUrl(bill.id, f)
                return h('div', { key: f + idx, className: 'cb-evthumb', onClick: () => setZoomSrc(src) },
                  h('img', { src, alt: '实证' }),
                  h('button', {
                    type: 'button', className: 'cb-evdel',
                    onClick: e => { e.stopPropagation(); setFiles(list => list.filter((_, i) => i !== idx)) },
                  }, '×'))
              })) : null),

          h('div', { className: 'cb-field', style: { marginBottom: '20px' } },
            h('div', { className: 'lbl' }, '结果判定'),
            h('div', { className: 'cb-vgrid' },
              h('button', { type: 'button', className: 'cb-vcard' + (verdict === 'win' ? ' on-win' : ''), onClick: () => setVerdict('win') }, '预判成功'),
              h('button', { type: 'button', className: 'cb-vcard' + (verdict === 'lose' ? ' on-lose' : ''), onClick: () => setVerdict('lose') }, '预判失败'))),

          h('button', {
            type: 'button', className: 'cb-btn cb-btn-main cb-btn-block', disabled: !canSubmit, onClick: submit,
          }, '结账')),
        zoomSrc ? h('div', { className: 'cb-lightbox', onClick: () => setZoomSrc(null) },
          h('img', { src: zoomSrc, alt: '实证原图' })) : null)
    }

    /* =========================================================================
       11. 视图五：账单列表（方案 A+B：分组 + 排序切换）& 视图六：复盘看板
       ========================================================================= */
    const byCreatedDesc = (a, b) => (b.createdAt || 0) - (a.createdAt || 0)
    const byDueAsc = (a, b) => {
      const da = a.dueAt || Number.MAX_SAFE_INTEGER
      const db = b.dueAt || Number.MAX_SAFE_INTEGER
      return da !== db ? da - db : byCreatedDesc(a, b)
    }

    function BillRow({ bill, onOpen }) {
      const ev = bill.evaluation || {}
      const frag = ev.fragility || (bill.anchor ? ANCHOR[bill.anchor.anchorType] : null)
      const fragCls = frag === '脆弱' ? 'fragile' : frag === '反脆弱' ? 'antifragile' : 'robust'

      let statusNode
      if (bill.status === 'open') {
        statusNode = h('span', { className: 'cb-pill open' }, '挂账中')
      } else if (bill.status === 'settled') {
        statusNode = h('span', { className: 'cb-pill ' + (bill.verdict === 'win' ? 'win' : 'lose') }, bill.verdict === 'win' ? '预判成功' : '预判失败')
      } else {
        statusNode = h('span', { className: 'cb-pill skip' }, '已逃单')
      }

      return h('div', { className: 'cb-item', onClick: () => onOpen(bill.id) },
        h('span', { className: 'no cb-mono' }, '#' + noStr(bill.no)),
        h('div', { className: 'main' },
          h('div', { className: 'claim' }, bill.claim || ''),
          h('div', { className: 'meta' },
            h('span', { className: 'cb-mono' }, bill.dueAt ? '到期 ' + mmdd(bill.dueAt) : '到期 未锁定'),
            frag ? h('span', { className: 'cb-pill ' + fragCls, style: { padding: '0 6px', fontSize: '10px' } }, frag) : null,
            ev.domain ? h('span', { className: 'cb-pill domain', style: { padding: '0 6px', fontSize: '10px' } }, ev.domain) : null)),
        statusNode)
    }

    function Ledger({ db, sortMode, onSortChange, onNew, onOpen }) {
      const active = db.bills.filter(b => b.status !== 'void')
      const openList = active.filter(b => b.status === 'open').sort(byDueAsc)
      const doneList = active.filter(b => b.status !== 'open').sort(byCreatedDesc)
      const timeList = [...active].sort(byCreatedDesc)

      let listNode
      if (!active.length) {
        listNode = h('div', { className: 'cb-empty' }, '共 0 笔账单')
      } else if (sortMode === 'time') {
        listNode = h('div', { className: 'cb-list' }, timeList.map(b => h(BillRow, { key: b.id, bill: b, onOpen })))
      } else {
        listNode = h(React.Fragment, null,
          openList.length ? h(React.Fragment, null,
            h('div', { className: 'cb-grp-head' },
              h('span', { className: 'cb-grp-title' }, h('span', { className: 'cb-grp-dot' }), '挂账中 · ' + openList.length),
              h('span', { className: 'cb-grp-meta' }, '到期日升序')),
            h('div', { className: 'cb-list' }, openList.map(b => h(BillRow, { key: b.id, bill: b, onOpen })))) : null,
          doneList.length ? h(React.Fragment, null,
            h('div', { className: 'cb-grp-head' + (openList.length ? ' second' : '') },
              h('span', { className: 'cb-grp-title' }, h('span', { className: 'cb-grp-dot done' }), '已结束 · ' + doneList.length),
              h('span', { className: 'cb-grp-meta' }, '开单倒序')),
            h('div', { className: 'cb-list' }, doneList.map(b => h(BillRow, { key: b.id, bill: b, onOpen })))) : null)
      }

      return h('div', { className: 'cb-card' },
        h('div', { className: 'cb-ledger-head' },
          h('button', { type: 'button', className: 'cb-new-btn', onClick: onNew }, '+ 开一张'),
          h('div', { className: 'cb-sort-seg' },
            h('button', {
              type: 'button', className: 'cb-sort-btn' + (sortMode === 'status' ? ' on' : ''),
              onClick: () => onSortChange('status'),
            }, '按状态'),
            h('button', {
              type: 'button', className: 'cb-sort-btn' + (sortMode === 'time' ? ' on' : ''),
              onClick: () => onSortChange('time'),
            }, '按时间'))),
        listNode)
    }

    function Dashboard({ db, filterKey, onFilterChange, onOpen }) {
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
        ['cc', '投入可控 · 结果可预测', '稳健执行', ''],
        ['cu', '投入可控 · 结果不可预测', '小成本试错', 'green'],
        ['uc', '投入不可控 · 结果可预测', '边界缺失', 'amber'],
        ['uu', '投入不可控 · 结果不可预测', '高危敞口', 'red'],
      ]

      const uncontrolled = pct(groups.uc.length + groups.uu.length)
      const safe = pct(groups.cc.length)
      const explore = pct(groups.cu.length)
      let insight
      if (!total) insight = '共 0 笔账单。'
      else if (uncontrolled >= 40) insight = `近期「投入不可控」占 ${uncontrolled}%，多数账单未补齐三项筹码设定。`
      else if (safe >= 75) insight = `近期 ${safe}% 在「稳健执行」区，可留 20%–30% 筹码做「小成本试错」。`
      else if (explore >= 20 && uncontrolled <= 35) insight = `结构均衡：守住投入底线，并保留了 ${explore}% 的小成本试错。`
      else insight = '分布均衡。'

      const filtered = filterKey ? [...groups[filterKey]].sort(byCreatedDesc) : null

      return h('div', { className: 'cb-card' },
        h('div', { className: 'cb-summary' },
          h('div', { className: 'cb-sum-grp' },
            h('span', { className: 'cb-sum-item' }, '挂账中', h('strong', { className: 'cb-mono' }, openCnt)),
            h('span', { className: 'cb-sum-item' }, '已结清', h('strong', { className: 'cb-mono' }, settledCnt)),
            h('span', { className: 'cb-sum-item' }, '已逃单', h('strong', { className: 'cb-mono' }, skipCnt))),
          h('div', { className: 'cb-sum-grp' },
            h('span', { className: 'cb-sum-item' }, '反脆弱', h('strong', { className: 'cb-mono', style: { color: 'var(--green)' } }, antiCnt)),
            h('span', { className: 'cb-sum-item' }, '强韧', h('strong', { className: 'cb-mono' }, robCnt)),
            h('span', { className: 'cb-sum-item' }, '脆弱', h('strong', { className: 'cb-mono', style: { color: 'var(--red)' } }, fragCnt)))),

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
            h('div', { className: 'c cb-mono' }, groups[k].length + ' 笔'))))),

        h('div', { className: 'cb-insight' }, h('b', null, '近期体检：'), insight),

        filtered ? h('div', { style: { marginTop: '18px' } },
          h('div', { className: 'cb-step-head', style: { marginBottom: '8px' } },
            h('span', { className: 'cb-steptitle', style: { fontSize: '12.5px' } }, '筛选结果 · ' + filtered.length + ' 笔'),
            h('button', { type: 'button', className: 'cb-back', style: { marginLeft: 'auto', fontSize: '11.5px' }, onClick: () => onFilterChange(null) }, '清除筛选')),
          filtered.length
            ? h('div', { className: 'cb-list' }, filtered.map(b => h(BillRow, { key: b.id, bill: b, onOpen })))
            : h('div', { className: 'cb-empty' }, '共 0 笔账单')) : null)
    }

    /* =========================================================================
       12. 主应用容器
       ========================================================================= */
    function Engine() {
      const initRef = useRef(null)
      if (!initRef.current) initRef.current = loadInit()
      const [db, setDb] = useState(initRef.current.db)
      const [theme, setTheme] = useState(() => {
        try { return localStorage.getItem(THEME_KEY) === 'light' ? 'light' : 'dark' } catch { return 'dark' }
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
      const evalReqId = useRef(0)
      const touchStart = useRef(null)
      const rootRef = useRef(null)
      const t = T[theme]

      const backup = useCallback(next => {
        if (saveTimer.current) clearTimeout(saveTimer.current)
        saveTimer.current = setTimeout(() => {
          api('/cognitive-bill-api/save', { bills: next.bills }).catch(() => {})
        }, 900)
      }, [])

      // 若首次加载触发了旧数据清理迁移，立刻同步落盘到 bills.jsonl
      useEffect(() => {
        if (initRef.current && initRef.current.migrated) {
          backup(initRef.current.db)
        }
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

      const requestAudit = useCallback((b, initialPatch) => {
        patchBill(b.id, { ...(initialPatch || {}), auditPending: true, auditFailed: false, pendingAt: Date.now() })
        const st = b.settle || {}
        api('/cognitive-bill-api/skill-b', {
          claim: b.claim,
          stake: b.stake,
          evaluation: b.evaluation || null,
          verdict: b.verdict || null,
          settle: { text: st.text || '', links: st.links || [], files: st.files || [] },
        }).then(r => {
          if (r && r.ok && r.reconcile) patchBill(b.id, { reconcile: r.reconcile, auditPending: false, auditFailed: false })
          else patchBill(b.id, { auditPending: false, auditFailed: true })
        }).catch(() => patchBill(b.id, { auditPending: false, auditFailed: true }))
      }, [patchBill])

      const runSkip = useCallback(bill => {
        patchBill(bill.id, {
          status: 'skipped', skipPending: true, skipFailed: false, pendingAt: Date.now(),
          skipAudit: { reasons: [], at: Date.now() },
        })
        const plannedDays = (bill.stake && Number(bill.stake.days))
          || Math.max(1, Math.round(((bill.dueAt || Date.now()) - (bill.createdAt || Date.now())) / 86400000))
        api('/cognitive-bill-api/skill-c', {
          claim: bill.claim,
          stake: bill.stake,
          evaluation: bill.evaluation || null,
          days: plannedDays,
        }).then(r => {
          patchBill(bill.id, r && r.ok && r.skipAudit
            ? { skipAudit: { ...r.skipAudit, at: Date.now() }, skipPending: false, skipFailed: false }
            : { skipPending: false, skipFailed: true })
        }).catch(() => patchBill(bill.id, { skipPending: false, skipFailed: true }))
      }, [patchBill])

      const retryAnchor = useCallback(bill => {
        patchBill(bill.id, { anchorPending: true, anchorFailed: false, pendingAt: Date.now() })
        api('/cognitive-bill-api/skill-a', {
          claim: bill.claim, stake: bill.stake, frontControllable: stakesJudge(bill.stake).ok,
        }).then(r => {
          if (r && r.ok && r.evaluation) patchBill(bill.id, { evaluation: r.evaluation, anchorPending: false, anchorFailed: false })
          else patchBill(bill.id, { anchorPending: false, anchorFailed: true })
        }).catch(() => patchBill(bill.id, { anchorPending: false, anchorFailed: true }))
      }, [patchBill])

      const toggleTheme = () => {
        const next = theme === 'dark' ? 'light' : 'dark'
        setTheme(next)
        try { localStorage.setItem(THEME_KEY, next) } catch {}
      }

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
          backup(next)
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
          claim: d.claim, stake: d.stake, frontControllable: frontOk,
        }).then(r => {
          if (evalReqId.current !== reqId) return
          if (!r || !r.ok || !r.evaluation) { setEvalState({ status: 'failed' }); return }
          const raw = r.evaluation
          // 强制覆盖保护：前端 false 绝不允许洗白为 true；左/双侧肥尾强制脆弱
          const finalCtrl = frontOk ? Boolean(raw.inputControllable) : false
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
        }).catch(() => {
          if (evalReqId.current !== reqId) return
          setEvalState({ status: 'failed' })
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

      const activeTab = view.k === 'review' ? 'review' : 'list'

      const menuIcon = h('svg', { width: 15, height: 15, viewBox: '0 0 16 16', fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round' },
        h('line', { x1: 2.5, y1: 5.5, x2: 13.5, y2: 5.5 }),
        h('line', { x1: 2.5, y1: 10.5, x2: 10, y2: 10.5 }))
      const plusIcon = h('svg', { width: 15, height: 15, viewBox: '0 0 16 16', fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round' },
        h('line', { x1: 8, y1: 3, x2: 8, y2: 13 }),
        h('line', { x1: 3, y1: 8, x2: 13, y2: 8 }))

      const head = h('div', { className: 'cb-bar' },
        h('div', { className: 'cb-bar-in' },
          h('button', { type: 'button', className: 'cb-mbtn', 'aria-label': '菜单', onClick: () => setDrawerOpen(true) }, menuIcon),
          h('div', { className: 'cb-brand' }, h('span', { className: 'cb-dot' }), '认知账单'),
          h('div', { className: 'cb-tabs' },
            ['list', 'review'].map(k => h('button', {
              key: k, type: 'button',
              className: 'cb-tab' + (activeTab === k ? ' on' : ''),
              onClick: () => { cancelEval(); setView({ k }) },
            }, k === 'list' ? '账单 ' + activeBillsCount : '复盘'))),
          h('button', { type: 'button', className: 'cb-theme', onClick: toggleTheme }, theme === 'dark' ? '浅色' : '深色'),
          h('button', { type: 'button', className: 'cb-mbtn', 'aria-label': '开一张', onClick: () => { setDrawerOpen(false); openNewBill() } }, plusIcon)))

      const drawer = h(React.Fragment, null,
        h('div', { className: 'cb-drawer-mask' + (drawerOpen ? ' open' : ''), onClick: () => setDrawerOpen(false) }),
        h('aside', { className: 'cb-drawer' + (drawerOpen ? ' open' : '') },
          h('div', { className: 'cb-drawer-head' },
            h('div', { className: 'cb-brand' }, h('span', { className: 'cb-dot' }), '认知账单')),
          h('nav', { className: 'cb-drawer-nav' },
            h('button', {
              type: 'button', className: 'cb-drawer-item' + (activeTab === 'list' && view.k !== 'new' ? ' on' : ''),
              onClick: () => { cancelEval(); setDrawerOpen(false); setView({ k: 'list' }) },
            }, h('span', null, '账单'), h('span', { className: 'cb-mono', style: { fontSize: '12px', color: 'var(--dim)' } }, activeBillsCount)),
            h('button', {
              type: 'button', className: 'cb-drawer-item' + (activeTab === 'review' ? ' on' : ''),
              onClick: () => { cancelEval(); setDrawerOpen(false); setView({ k: 'review' }) },
            }, h('span', null, '复盘')),
            h('button', {
              type: 'button', className: 'cb-drawer-item' + (view.k === 'new' ? ' on' : ''),
              onClick: () => { setDrawerOpen(false); openNewBill() },
            }, h('span', null, '+ 开一张'))),
          h('div', { className: 'cb-drawer-foot' },
            h('button', {
              type: 'button', className: 'cb-btn', style: { height: '28px', padding: '0 10px', fontSize: '12px' },
              onClick: toggleTheme,
            }, theme === 'dark' ? '浅色' : '深色'),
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
      if (view.k === 'new') {
        body = h(NewBill, {
          key: formKey,
          initial: draft,
          onCancel: () => { cancelEval(); setView({ k: 'list' }) },
          onCreate: startEvaluate,
        })
      } else if (view.k === 'evaluate' && draft) {
        body = h(Evaluate, {
          draft, state: evalState, meta: db.meta,
          onBack: () => { cancelEval(); setEvalState(null); setFormKey(k => k + 1); setView({ k: 'new' }) },
          onApplyRewrite: msg => { cancelEval(); setDraft({ ...draft, claim: msg }); setEvalState(null); setFormKey(k => k + 1); setView({ k: 'new' }) },
          onForce: forceCommit,
          onRetry: () => startEvaluate(draft),
        })
      } else if (view.k === 'bill' && current) {
        const fromReview = view.from === 'review'
        body = h(BillScreen, {
          key: current.id,
          bill: current,
          backLabel: fromReview ? '← 返回复盘' : '← 返回账单',
          onBack: () => setView({ k: fromReview ? 'review' : 'list' }),
          onOpenSettle: () => setView({ k: 'settle', id: current.id, from: view.from || 'list' }),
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
          onBack: () => setView({ k: 'bill', id: current.id, from: view.from || 'list' }),
          onDone: payload => settleBill(current, payload),
        })
      } else if (view.k === 'review') {
        body = h(Dashboard, {
          db,
          filterKey: reviewFilter,
          onFilterChange: setReviewFilter,
          onOpen: billId => setView({ k: 'bill', id: billId, from: 'review' }),
        })
      } else {
        body = h(Ledger, {
          db,
          sortMode,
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