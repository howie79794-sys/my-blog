// Variables used by Scriptable.
// icon-color: deep-green; icon-glyph: heartbeat;
//
// 健康看板小组件 v4 — Howie（纸感配色 · 自适应宽度版）
// 数据源: https://my-blog-howie79.vercel.app/assets/widget.json
// 布局规则：所有元素宽度由 WW 常量统一推导，不写死超界像素
// v4（2026-12-23）：只看身体状态——恢复（睡眠 / 静息心率 / HRV）+ 体成分 + 步数；
//                 去掉摄入、缺口、蛋白、减脂进度。体成分不设目标线，只显示上次记录与趋势。

const URL_DATA = 'https://my-blog-howie79.vercel.app/assets/widget.json'
const URL_SITE = 'https://my-blog-howie79.vercel.app/health/'

const PAPER = '#F6F4ED', INK = '#1C1C1A', MUTED = '#6F6D63', FAINT = '#8A887E',
      BAR_BG = '#E6E3D6', AMBER_C = '#C99B55',
      GREEN = '#2B8A3E', RED = '#D9480F', AMBER = '#E8590C'

const fam = config.widgetFamily
// 可用内容宽度（pt）：small ~141，medium/large ~316（组件宽度减去左右 padding）
const WW = fam === 'small' ? 141 : 316
const COLW = Math.floor((WW - 16) / 2)   // 双栏时每栏宽

// ── 拉数据（失败回退缓存）──
let d = null, stale = false
try {
  const req = new Request(URL_DATA)
  req.timeoutInterval = 15
  d = await req.loadJSON()
  if (d) {
    const fm = FileManager.local()
    fm.writeString(fm.joinPath(fm.documentsDirectory(), 'health_widget.json'), JSON.stringify(d))
  }
} catch (e) {}
if (!d) {
  try {
    const fm = FileManager.local()
    d = JSON.parse(fm.readString(fm.joinPath(fm.documentsDirectory(), 'health_widget.json')))
    stale = true
  } catch (e) {}
}
if (!d) { fail('拉不到数据\n挂 VPN 后在 Scriptable 里点运行') }

// ── 派生值：每个指标 = {v, base, pct(相对基线%), tone}，tone: good|warn|bad|na ──
const fmt = n => (n == null ? '—' : Math.round(n).toLocaleString('en-US'))
function metric(v, base, goodDir) {
  // goodDir: +1 越高越好（HRV），-1 越低越好（静息心率）
  if (v == null || !base) return { v, base, pct: null, tone: 'na' }
  const pct = Math.round((v - base) / base * 100)
  const rel = pct * goodDir          // 正 = 比基线好
  let tone = 'good'
  if (rel <= -15) tone = 'bad'       // 偏离基线 ≥15% 且方向不利 → 红
  else if (rel < 0) tone = 'warn'    // 轻微不利 → 琥珀
  return { v, base, pct, tone }
}
const toneColor = t => t === 'good' ? GREEN : (t === 'bad' ? RED : (t === 'warn' ? AMBER : MUTED))
const hrv = metric(d.hrv, d.hrv_base, +1)
const rhr = metric(d.rhr, d.rhr_base, -1)
const sleepTone = d.sleep_h == null ? 'na' : (d.sleep_h >= 7 ? 'good' : (d.sleep_h >= 5.5 ? 'warn' : 'bad'))
const verdictColor = d.verdict === '恢复良好' ? GREEN : (d.verdict === '恢复亏欠' ? RED : AMBER)
const arrow = pct => pct == null ? '' : (pct === 0 ? '持平' : (pct > 0 ? '↑' + Math.abs(pct) + '%' : '↓' + Math.abs(pct) + '%'))

// ── 工具 ──
function txt(stack, s, { size = 12, color = INK, bold = false, line = 1 } = {}) {
  const t = stack.addText(String(s))
  t.font = bold ? Font.boldSystemFont(size) : Font.systemFont(size)
  t.textColor = new Color(color)
  t.lineLimit = line
  t.minimumScaleFactor = 0.62
  return t
}
function hrow(w) {
  const r = w.addStack()
  r.layoutHorizontally()
  return r
}
function vcol(parent) {
  const c = parent.addStack()
  c.layoutVertically()
  return c
}
function addImg(stack, image, w, h) {
  if (!image) return
  const i = stack.addImage(image)
  i.imageSize = new Size(w, h)
  return i
}

// DrawContext 真圆角进度条
function drawBar(pct, colorHex, w, h) {
  const ctx = new DrawContext()
  ctx.size = new Size(w, h)
  ctx.opaque = false
  ctx.respectsScreenScale = true
  let p = new Path()
  p.addRoundedRect(new Rect(0, 0, w, h), h / 2, h / 2)
  ctx.setFillColor(new Color(BAR_BG))
  ctx.addPath(p); ctx.fillPath()
  const fw = Math.max(h, Math.max(0, Math.min(1, pct)) * w)
  if (fw > 0) {
    p = new Path()
    p.addRoundedRect(new Rect(0, 0, fw, h), h / 2, h / 2)
    ctx.setFillColor(new Color(colorHex))
    ctx.addPath(p); ctx.fillPath()
  }
  return ctx.getImage()
}
// 通用折线：vals 可含 null（跳过），ref 画一条虚线参考线（基线）
function drawLine(vals, w, h, colorHex, ref) {
  const idx = vals.map((v, i) => v == null ? null : i).filter(i => i != null)
  if (idx.length < 2) return null
  const vs = idx.map(i => vals[i])
  const all = ref != null ? vs.concat([ref]) : vs
  const lo = Math.min(...all), hi = Math.max(...all)
  const span = (hi - lo) || 1
  const X = i => 3 + i * (w - 6) / (vals.length - 1)
  const Y = v => h - 3 - (v - lo) * (h - 6) / span
  const ctx = new DrawContext()
  ctx.size = new Size(w, h)
  ctx.opaque = false
  ctx.respectsScreenScale = true
  if (ref != null) {
    // Scriptable DrawContext 不支持 setLineDash（会 ReferenceError），参考线用细实线
    ctx.setLineWidth(0.8)
    ctx.setStrokeColor(new Color(FAINT))
    let p = new Path()
    p.addLine(new Point(0, Y(ref)), new Point(w, Y(ref)))
    ctx.addPath(p); ctx.strokePath()
  }
  ctx.setLineWidth(1.8)
  ctx.setStrokeColor(new Color(colorHex))
  let p = new Path()
  p.move(new Point(X(idx[0]), Y(vals[idx[0]])))
  for (let k = 1; k < idx.length; k++) p.addLine(new Point(X(idx[k]), Y(vals[idx[k]])))
  ctx.addPath(p); ctx.strokePath()
  ctx.setFillColor(new Color(colorHex))
  p = new Path()
  p.addEllipse(new Rect(X(idx[idx.length - 1]) - 2.5, Y(vals[idx[idx.length - 1]]) - 2.5, 5, 5))
  ctx.addPath(p); ctx.fillPath()
  return ctx.getImage()
}

// 一个「指标格」：标签 / 大数 / 进度条（相对基线 100%）/ 与基线对比
function metricCell(parent, label, m, unit, barPct) {
  const c = vcol(parent)
  txt(c, label, { size: 10.5, color: MUTED })
  c.addSpacer(2)
  const rv = hrow(c)
  rv.spacing = 3
  txt(rv, m.v == null ? '—' : String(m.v), { size: 24, bold: true, color: m.v == null ? MUTED : INK })
  txt(rv, unit, { size: 10.5, color: MUTED })
  c.addSpacer(4)
  addImg(c, drawBar(barPct, toneColor(m.tone), COLW, 8), COLW, 8)
  c.addSpacer(3)
  txt(c, m.base ? `基线 ${m.base} · ${arrow(m.pct)}` : '基线 —',
      { size: 11, bold: true, color: toneColor(m.tone) })
  return c
}

// ── 组装 ──
const w = new ListWidget()
w.backgroundColor = new Color(PAPER)
w.setPadding(12, 12, 10, 12)
w.url = URL_SITE

// 头部（全尺寸通用）
const head = hrow(w)
txt(head, '健康看板', { size: 13.5, bold: true })
head.addSpacer(5)
txt(head, '昨日 ' + (d.data_date || ''), { size: 11, color: MUTED })
head.addSpacer()
txt(head, (stale ? '⚠ ' : '') + (d.verdict || ''), { size: 11, bold: true, color: verdictColor })
w.addSpacer(7)
addImg(w, drawBar(0, PAPER, WW, 1), WW, 1)   // 分隔线
w.addSpacer(8)

// 体成分一行字（不设目标，只报上次记录）
const bodyLine = () => {
  const parts = []
  if (d.weight != null) parts.push('体重 ' + d.weight + ' kg')
  if (d.fat != null) parts.push('体脂 ' + d.fat + '%')
  if (d.bmi != null) parts.push('BMI ' + d.bmi)
  const when = d.weight_date || d.fat_date || ''
  return parts.length ? parts.join(' · ') + (when ? '（' + when + '）' : '') : '体成分待称重'
}

if (fam === 'small') {
  // 小号：HRV 当主角，其余两行
  txt(w, 'HRV', { size: 10.5, color: MUTED })
  w.addSpacer(1)
  const big = hrow(w)
  big.spacing = 4
  txt(big, hrv.v == null ? '—' : String(hrv.v), { size: 28, bold: true, color: hrv.v == null ? MUTED : INK })
  txt(big, 'ms', { size: 11, color: MUTED })
  big.addSpacer()
  txt(big, arrow(hrv.pct), { size: 12, bold: true, color: toneColor(hrv.tone) })
  w.addSpacer(4)
  addImg(w, drawBar(hrv.base ? Math.min(1, hrv.v / hrv.base) : 0, toneColor(hrv.tone), WW, 7), WW, 7)
  w.addSpacer(3)
  txt(w, hrv.base ? '基线 ' + hrv.base + ' ms' : '基线 —', { size: 10, color: MUTED })
  w.addSpacer(7)
  txt(w, '静息 ' + (rhr.v ?? '—') + ' ' + arrow(rhr.pct), { size: 11.5, bold: true, color: toneColor(rhr.tone) })
  w.addSpacer(3)
  txt(w, '睡 ' + (d.sleep_h ?? '—') + 'h' + (d.sleep_date ? '（' + d.sleep_date + '醒）' : ''), { size: 11.5, bold: true, color: toneColor(sleepTone) })
  w.addSpacer(6)
  txt(w, bodyLine(), { size: 9.5, color: MUTED, line: 2 })
} else {
  // ── 双栏：HRV | 静息心率 ──
  const cols = w.addStack()
  cols.layoutHorizontally()
  cols.spacing = 16
  metricCell(cols, 'HRV', hrv, 'ms', hrv.base ? Math.min(1, hrv.v / hrv.base) : 0)
  metricCell(cols, '静息心率', rhr, 'bpm', rhr.base && rhr.v ? Math.min(1, (2 * rhr.base - rhr.v) / rhr.base) : 0)

  // ── 第二排：睡眠 | 体重 · 体脂 ──
  w.addSpacer(10)
  const row2 = w.addStack()
  row2.layoutHorizontally()
  row2.spacing = 16
  const sl = vcol(row2)
  txt(sl, '睡眠' + (d.sleep_date ? ' · ' + d.sleep_date + '醒' : ''), { size: 10.5, color: MUTED })
  sl.addSpacer(2)
  const sv = hrow(sl)
  sv.spacing = 3
  txt(sv, d.sleep_h == null ? '—' : String(d.sleep_h), { size: 20, bold: true, color: d.sleep_h == null ? MUTED : INK })
  txt(sv, 'h', { size: 10.5, color: MUTED })
  sl.addSpacer(3)
  txt(sl, d.sleep_h == null ? '未记录' : (d.sleep_h >= 7 ? '充足' : (d.sleep_h >= 5.5 ? '略短' : '亏欠')), { size: 11, bold: true, color: toneColor(sleepTone) })
  const bd = vcol(row2)
  txt(bd, '身体', { size: 10.5, color: MUTED })
  bd.addSpacer(2)
  const bv = hrow(bd)
  bv.spacing = 3
  txt(bv, d.weight == null ? '—' : String(d.weight), { size: 20, bold: true, color: d.weight == null ? MUTED : INK })
  txt(bv, d.weight == null ? '' : 'kg', { size: 10.5, color: MUTED })
  bv.addSpacer(4)
  txt(bv, d.fat == null ? '' : '体脂 ' + d.fat + '%', { size: 11, bold: true, color: AMBER_C })
  bd.addSpacer(3)
  txt(bd, d.weight_date ? '上次 ' + d.weight_date + (d.bmi != null ? ' · BMI ' + d.bmi : '') : '称重后自动上图', { size: 11, color: MUTED })

  if (fam === 'large') {
    // ── 近 14 日 HRV 折线（虚线 = 30 日基线）──
    w.addSpacer(12)
    const t1 = hrow(w)
    txt(t1, '近 14 日 HRV', { size: 10.5, color: MUTED })
    t1.addSpacer()
    txt(t1, hrv.base ? '基线 ' + hrv.base + ' ms' : '', { size: 9.5, color: FAINT })
    w.addSpacer(3)
    const hrvImg = drawLine(d.hrv14?.values || [], WW, 48, toneColor(hrv.tone), hrv.base)
    if (hrvImg) addImg(w, hrvImg, WW, 48)
    else txt(w, '记录积累中', { size: 9, color: MUTED })

    // ── 体重趋势（有 ≥2 点才画）──
    const ws = d.weight_series || []
    w.addSpacer(10)
    const t2 = hrow(w)
    txt(t2, '体重趋势', { size: 10.5, color: MUTED })
    t2.addSpacer()
    txt(t2, bodyLine(), { size: 9, color: FAINT, line: 1 })
    w.addSpacer(3)
    const wImg = drawLine(ws.map(p => p.kg), WW, 36, INK, null)
    if (wImg) addImg(w, wImg, WW, 36)
    else txt(w, '再称一次开始画趋势', { size: 9, color: MUTED })

    // ── 底部 ──
    w.addSpacer(6); w.addSpacer()
    txt(w, '步 ' + (d.steps ? d.steps.date + ' ' + fmt(d.steps.n) : '—') + ' · ' + (d.workout ? d.workout.name + ' ' + d.workout.dur_min + '分' : '无锻炼') + ' · 全部指标为 ' + (d.data_date || '—') + ' · →', { size: 9, color: MUTED })
  } else {
    w.addSpacer()
    txt(w, (d.steps ? '步 ' + fmt(d.steps.n) : '步 —') + ' · '
        + (d.workout ? d.workout.name + ' ' + d.workout.dur_min + '分' : '无锻炼') + ' · →',
        { size: 9.5, color: MUTED, line: 1 })
  }
}

if (!config.runsInWidget) {
  try {
    const nf = new Notification()
    nf.title = '健康看板 · ' + (d.verdict || '')
    nf.body = 'HRV ' + (d.hrv ?? '—') + ' ' + arrow(hrv.pct) + ' · 静息 ' + (d.rhr ?? '—') + ' ' + arrow(rhr.pct) + ' · 睡 ' + (d.sleep_h ?? '—') + 'h · ' + bodyLine()
    nf.schedule()
  } catch (e) {}
}
Script.setWidget(w)
Script.complete()

function fail(msg) {
  const fw = new ListWidget()
  fw.backgroundColor = new Color(PAPER)
  const t = fw.addText(msg)
  t.textColor = new Color(RED); t.font = Font.systemFont(11)
  Script.setWidget(fw)
  Script.complete()
  throw new Error('done')
}
