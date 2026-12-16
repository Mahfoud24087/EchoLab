import type { Snapshot } from './qa'
import { chartLabel } from './qa'

export interface TactileOptions {
  paper: 'a4' | 'letter'
  showGrid: boolean
  markerSize: 'standard' | 'large'
  showLabels: boolean
}

export const DEFAULT_TACTILE_OPTIONS: TactileOptions = {
  paper: 'letter',
  showGrid: true,
  markerSize: 'standard',
  showLabels: true,
}

export const TACTILE_MARGIN = { l: 110, r: 60, t: 120, b: 110 } as const
const M = TACTILE_MARGIN

export function tactileDims(paper: TactileOptions['paper']) {
  return paper === 'a4' ? { W: 1122, H: 794 } : { W: 1100, H: 850 }
}

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

function frame(W: number, H: number, title: string, body: string, legend: string, showLabels: boolean) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(title)}">
<title>${esc(title)}</title>
<defs>
  <pattern id="hatch" width="16" height="16" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="16" stroke="#000" stroke-width="5"/></pattern>
  <pattern id="dots" width="18" height="18" patternUnits="userSpaceOnUse"><circle cx="9" cy="9" r="4" fill="#000"/></pattern>
</defs>
<rect width="100%" height="100%" fill="#fff"/>
${showLabels ? `<text x="${W / 2}" y="64" font-family="Arial, sans-serif" font-size="38" font-weight="700" text-anchor="middle">${esc(title)}</text>` : ''}
${body}
${showLabels ? legend : ''}
</svg>`
}

function axes(
  W: number,
  H: number,
  xToPx: (x: number) => number,
  yToPx: (y: number) => number,
  xMin: number,
  xMax: number,
  yMin: number,
  yMax: number,
  opts: TactileOptions,
) {
  let s = `<rect x="${M.l}" y="${M.t}" width="${W - M.l - M.r}" height="${H - M.t - M.b}" fill="none" stroke="#000" stroke-width="3"/>`
  if (opts.showGrid) {
    for (let i = 1; i <= 3; i++) {
      const gx = M.l + ((W - M.l - M.r) * i) / 4
      const gy = M.t + ((H - M.t - M.b) * i) / 4
      s += `<line x1="${gx}" y1="${M.t}" x2="${gx}" y2="${H - M.b}" stroke="#000" stroke-opacity="0.3" stroke-width="2" stroke-dasharray="6 10"/>`
      s += `<line x1="${M.l}" y1="${gy}" x2="${W - M.r}" y2="${gy}" stroke="#000" stroke-opacity="0.3" stroke-width="2" stroke-dasharray="6 10"/>`
    }
  }
  if (xMin < 0 && xMax > 0) s += `<line x1="${xToPx(0)}" y1="${M.t}" x2="${xToPx(0)}" y2="${H - M.b}" stroke="#000" stroke-width="5"/>`
  if (yMin < 0 && yMax > 0) s += `<line x1="${M.l}" y1="${yToPx(0)}" x2="${W - M.r}" y2="${yToPx(0)}" stroke="#000" stroke-width="5"/>`
  if (opts.showLabels) {
    s += `<text x="${M.l}" y="${H - M.b + 48}" font-family="Arial" font-size="30">${+xMin.toFixed(2)}</text>`
    s += `<text x="${W - M.r}" y="${H - M.b + 48}" font-family="Arial" font-size="30" text-anchor="end">${+xMax.toFixed(2)}</text>`
    s += `<text x="${M.l - 14}" y="${M.t + 24}" font-family="Arial" font-size="30" text-anchor="end">${+yMax.toFixed(2)}</text>`
    s += `<text x="${M.l - 14}" y="${H - M.b}" font-family="Arial" font-size="30" text-anchor="end">${+yMin.toFixed(2)}</text>`
  }
  return s
}

function marker(kind: string, x: number, y: number, large: boolean) {
  const k = large ? 1.45 : 1
  if (kind === 'max') return `<polygon points="${x},${y - 20 * k} ${x - 18 * k},${y + 12 * k} ${x + 18 * k},${y + 12 * k}" fill="#000"/>`
  if (kind === 'min') return `<polygon points="${x},${y + 20 * k} ${x - 18 * k},${y - 12 * k} ${x + 18 * k},${y - 12 * k}" fill="#fff" stroke="#000" stroke-width="${5 * k}"/>`
  if (kind === 'intersection') return `<rect x="${x - 16 * k}" y="${y - 16 * k}" width="${32 * k}" height="${32 * k}" fill="#000"/>`
  return `<circle cx="${x}" cy="${y}" r="${14 * k}" fill="#fff" stroke="#000" stroke-width="${5 * k}"/>`
}

export function tactileSvg(s: Snapshot, partialOpts?: Partial<TactileOptions>): string {
  const opts: TactileOptions = { ...DEFAULT_TACTILE_OPTIONS, ...partialOpts }
  const { W, H } = tactileDims(opts.paper)
  const large = opts.markerSize === 'large'
  const lang = s.lang

  if (s.mode === 'equations' || s.mode === 'quiz') {
    const { eq } = s
    if (!eq.sampled) return frame(W, H, 'Empty graph', '', '', opts.showLabels)
    const { xs, f, g, yMin, yMax } = eq.sampled
    const xToPx = (x: number) => M.l + ((x - eq.xMin) / (eq.xMax - eq.xMin)) * (W - M.l - M.r)
    const yToPx = (y: number) => M.t + (1 - (y - yMin) / (yMax - yMin)) * (H - M.t - M.b)
    const path = (ys: number[]) => {
      let d = ''
      let pen = false
      ys.forEach((y, i) => {
        if (!Number.isFinite(y)) {
          pen = false
          return
        }
        d += `${pen ? 'L' : 'M'}${xToPx(xs[i]).toFixed(1)},${yToPx(y).toFixed(1)}`
        pen = true
      })
      return d
    }
    let body = axes(W, H, xToPx, yToPx, eq.xMin, eq.xMax, yMin, yMax, opts)
    body += `<path d="${path(f)}" fill="none" stroke="#000" stroke-width="9" stroke-linecap="round"/>`
    if (g) body += `<path d="${path(g)}" fill="none" stroke="#000" stroke-width="7" stroke-dasharray="26 16"/>`
    eq.landmarks
      .filter((l) => l.kind !== 'yIntercept')
      .forEach((l) => (body += marker(l.kind, xToPx(l.x), yToPx(l.y), large)))
    const legend = `<g font-family="Arial" font-size="26">
<line x1="${M.l}" y1="${H - 30}" x2="${M.l + 60}" y2="${H - 30}" stroke="#000" stroke-width="9"/><text x="${M.l + 72}" y="${H - 21}">f(x) = ${esc(eq.fExpr)}</text>
${g ? `<line x1="${W / 2}" y1="${H - 30}" x2="${W / 2 + 60}" y2="${H - 30}" stroke="#000" stroke-width="7" stroke-dasharray="26 16"/><text x="${W / 2 + 72}" y="${H - 21}">g(x) = ${esc(eq.gExpr)}</text>` : ''}
</g>`
    return frame(W, H, lang === 'ar' ? 'رسم بياني لمسي' : 'Tactile graph — ▲ peak ▽ valley ■ intersection ○ zero', body, legend, opts.showLabels)
  }

  if (s.mode === 'charts') {
    const d = s.dataset
    const vals = d.points.map((p) => p.value)
    const yMin = Math.min(0, ...vals)
    const yMax = Math.max(...vals) * 1.08
    const n = d.points.length
    const plotW = W - M.l - M.r
    const yToPx = (y: number) => M.t + (1 - (y - yMin) / (yMax - yMin)) * (H - M.t - M.b)
    let body = axes(W, H, (x) => x, yToPx, 1, 1, yMin, yMax, opts)
    if (d.type === 'bar') {
      const bw = plotW / n
      const fills = ['#000', 'url(#hatch)', 'url(#dots)', '#fff']
      d.points.forEach((p, i) => {
        const x = M.l + i * bw + bw * 0.15
        const y = yToPx(p.value)
        body += `<rect x="${x}" y="${y}" width="${bw * 0.7}" height="${yToPx(yMin) - y}" fill="${fills[i % fills.length]}" stroke="#000" stroke-width="5"/>`
        if (opts.showLabels) {
          body += `<text x="${x + bw * 0.35}" y="${H - M.b + 44}" font-family="Arial" font-size="26" text-anchor="middle">${esc(chartLabel(p.label, lang).slice(0, 12))}</text>`
        }
      })
    } else {
      const xToPx = (i: number) => M.l + (i / Math.max(1, n - 1)) * plotW
      body += `<path d="${d.points.map((p, i) => `${i ? 'L' : 'M'}${xToPx(i).toFixed(1)},${yToPx(p.value).toFixed(1)}`).join('')}" fill="none" stroke="#000" stroke-width="9" stroke-linejoin="round"/>`
      const st = { max: vals.indexOf(Math.max(...vals)), min: vals.indexOf(Math.min(...vals)) }
      body += marker('max', xToPx(st.max), yToPx(vals[st.max]), large)
      body += marker('min', xToPx(st.min), yToPx(vals[st.min]), large)
      const step = Math.ceil(n / 6)
      if (opts.showLabels) {
        d.points.forEach((p, i) => {
          if (i % step === 0 || i === n - 1)
            body += `<text x="${xToPx(i)}" y="${H - M.b + 44}" font-family="Arial" font-size="26" text-anchor="middle">${esc(p.label)}</text>`
        })
      }
    }
    return frame(W, H, d.title[lang], body, `<text x="${M.l}" y="${H - 20}" font-family="Arial" font-size="24">${esc(d.yLabel[lang])}</text>`, opts.showLabels)
  }

  const dg = s.diagram
  const sx = (x: number) => 80 + (x / 100) * (W - 160)
  const sy = (y: number) => 110 + (y / 100) * (H - 300)
  let body = ''
  if (opts.showGrid) {
    for (let i = 1; i <= 3; i++) {
      const gx = 80 + ((W - 160) * i) / 4
      const gy = 110 + ((H - 300) * i) / 4
      body += `<line x1="${gx}" y1="110" x2="${gx}" y2="${H - 190}" stroke="#000" stroke-opacity="0.25" stroke-width="2" stroke-dasharray="6 10"/>`
      body += `<line x1="80" y1="${gy}" x2="${W - 80}" y2="${gy}" stroke="#000" stroke-opacity="0.25" stroke-width="2" stroke-dasharray="6 10"/>`
    }
  }
  if (dg.kind === 'bst') {
    dg.regions.forEach((r) => {
      const p = dg.regions.find((x) => x.id === r.tree?.parent)
      if (p) body += `<line x1="${sx(p.x)}" y1="${sy(p.y)}" x2="${sx(r.x)}" y2="${sy(r.y)}" stroke="#000" stroke-width="7"/>`
    })
  } else if (dg.kind === 'cell') {
    body += `<ellipse cx="${sx(50)}" cy="${sy(50)}" rx="${(W - 200) / 2}" ry="${(H - 320) / 2}" fill="none" stroke="#000" stroke-width="10" stroke-dasharray="4 0"/>`
  } else if (dg.kind === 'brain') {
    // High-contrast anatomical Brain lobe tactile outlines scaled cleanly into the printable box
    const scaleX = (W - 160) / 1000
    const scaleY = (H - 300) / 540
    body += `<g transform="translate(80,110) scale(${scaleX.toFixed(4)},${scaleY.toFixed(4)})" fill="none" stroke="#000" stroke-width="10" stroke-linecap="round" stroke-linejoin="round">`
    body += `<path d="M178,275 C168,175 245,86 382,72 C448,66 492,76 518,98 C492,162 478,220 468,280 C395,294 315,316 242,326 C202,324 182,306 178,275 Z"/>`
    body += `<path d="M518,98 C590,72 688,92 752,155 C725,205 696,246 668,284 C598,278 532,276 468,280 Z"/>`
    body += `<path d="M752,155 C818,205 842,278 815,342 C798,376 765,382 720,362 C698,342 680,314 668,284 Z"/>`
    body += `<path d="M348,298 C425,274 555,272 668,284 C682,318 690,348 646,374 C568,402 456,404 378,372 C340,355 326,320 348,298 Z"/>`
    body += `<path d="M585,355 C655,342 760,362 778,418 C786,456 715,478 642,462 C602,452 574,422 575,382 Z" stroke-dasharray="18 10"/>`
    body += `<path d="M500,370 C495,425 502,475 516,515 L574,515 C566,472 566,422 586,375 Z"/>`
    body += `</g>`
  } else if (dg.kind === 'custom-svg' && dg.customShapes?.length) {
    const scaleX = (W - 160) / 1000
    const scaleY = (H - 300) / 540
    body += `<g transform="translate(80,110) scale(${scaleX.toFixed(4)},${scaleY.toFixed(4)})" fill="none" stroke="#000" stroke-width="9" stroke-linecap="round" stroke-linejoin="round">`
    for (const sh of dg.customShapes) {
      const dashAttr = sh.dash ? ` stroke-dasharray="${esc(sh.dash)}"` : ''
      if (sh.type === 'path' && sh.d) body += `<path d="${esc(sh.d)}"${dashAttr}/>`
      else if (sh.type === 'ellipse') body += `<ellipse cx="${sh.cx ?? 500}" cy="${sh.cy ?? 270}" rx="${sh.rx ?? 120}" ry="${sh.ry ?? 70}"${dashAttr}/>`
      else if (sh.type === 'circle') body += `<circle cx="${sh.cx ?? 500}" cy="${sh.cy ?? 270}" r="${sh.r ?? 50}"${dashAttr}/>`
      else if (sh.type === 'rect') body += `<rect x="${sh.x ?? 200}" y="${sh.y ?? 140}" width="${sh.width ?? 180}" height="${sh.height ?? 100}" rx="12"${dashAttr}/>`
      else if (sh.type === 'line') body += `<line x1="${sh.x1 ?? 100}" y1="${sh.y1 ?? 270}" x2="${sh.x2 ?? 900}" y2="${sh.y2 ?? 270}"${dashAttr}/>`
      else if (sh.type === 'polygon' && sh.points) body += `<polygon points="${esc(sh.points)}"${dashAttr}/>`
    }
    body += `</g>`
  } else {
    body += `<rect x="80" y="110" width="${W - 160}" height="${H - 300}" fill="none" stroke="#000" stroke-width="5" stroke-dasharray="18 12"/>`
  }
  const rRad = large ? 42 : 34
  dg.regions.forEach((r, i) => {
    const label = dg.kind === 'bst' ? String(r.tree?.value) : String(i + 1)
    body += `<circle cx="${sx(r.x)}" cy="${sy(r.y)}" r="${rRad}" fill="#fff" stroke="#000" stroke-width="7"/>`
    if (opts.showLabels) {
      body += `<text x="${sx(r.x)}" y="${sy(r.y) + 11}" font-family="Arial" font-size="${large ? 34 : 30}" font-weight="700" text-anchor="middle">${label}</text>`
    }
  })
  const legend =
    dg.kind === 'bst'
      ? ''
      : `<g font-family="Arial" font-size="25">${dg.regions
          .map((r, i) => `<text x="${80 + (i % 3) * 330}" y="${H - 130 + Math.floor(i / 3) * 38}">${i + 1}. ${esc(r.name[lang])}</text>`)
          .join('')}</g>`
  return frame(W, H, dg.title[lang], body, legend, opts.showLabels)
}

export function downloadSvg(filename: string, svg: string) {
  const blob = new Blob([svg], { type: 'image/svg+xml' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
