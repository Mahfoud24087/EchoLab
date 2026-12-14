import type { CompiledFn } from './math-eval'
import { fmt, type Dict, type Lang, type Localized } from './i18n'

export type SeriesId = 'f' | 'g'
export type LandmarkKind = 'max' | 'min' | 'zero' | 'intersection' | 'yIntercept'

export interface Landmark {
  id: string
  kind: LandmarkKind
  series: SeriesId | 'both'
  x: number
  y: number
}

export interface EquationPreset {
  id: string
  title: Localized
  f: string
  g: string
  xMin: number
  xMax: number
}

export const EQUATION_PRESETS: EquationPreset[] = [
  {
    id: 'calculus',
    title: { en: 'Calculus: Parabola & Line Intersection', ar: 'التفاضل: تقاطع قطع مكافئ ومستقيم' },
    f: '0.25*x^2 - 2',
    g: '0.5*x + 1',
    xMin: -8,
    xMax: 8,
  },
  {
    id: 'physics',
    title: { en: 'Physics: Damped Harmonic Wave', ar: 'الفيزياء: موجة توافقية مُخمَّدة' },
    f: '3 * exp(-0.15*abs(x)) * sin(2*x)',
    g: '',
    xMin: -10,
    xMax: 10,
  },
  {
    id: 'economics',
    title: { en: 'Economics: Supply & Demand Equilibrium', ar: 'الاقتصاد: توازن العرض والطلب' },
    f: '0.8*x + 2',
    g: '-0.7*x + 8',
    xMin: 0,
    xMax: 10,
  },
]

export interface Sampled {
  xs: number[]
  f: number[]
  g: number[] | null
  yMin: number
  yMax: number
}

export function sampleCurves(f: CompiledFn, g: CompiledFn | null, xMin: number, xMax: number, n = 480): Sampled {
  const xs: number[] = []
  const fy: number[] = []
  const gy: number[] | null = g ? [] : null
  let yMin = Infinity
  let yMax = -Infinity
  for (let i = 0; i < n; i++) {
    const x = xMin + ((xMax - xMin) * i) / (n - 1)
    xs.push(x)
    const a = f(x)
    fy.push(a)
    if (Number.isFinite(a)) {
      yMin = Math.min(yMin, a)
      yMax = Math.max(yMax, a)
    }
    if (g && gy) {
      const b = g(x)
      gy.push(b)
      if (Number.isFinite(b)) {
        yMin = Math.min(yMin, b)
        yMax = Math.max(yMax, b)
      }
    }
  }
  if (!Number.isFinite(yMin)) {
    yMin = -1
    yMax = 1
  }
  if (yMax - yMin < 1e-6) {
    yMin -= 1
    yMax += 1
  }
  const pad = (yMax - yMin) * 0.08
  return { xs, f: fy, g: gy, yMin: yMin - pad, yMax: yMax + pad }
}

function refineRoot(fn: (x: number) => number, a: number, b: number) {
  let fa = fn(a)
  for (let i = 0; i < 40; i++) {
    const m = (a + b) / 2
    const fm = fn(m)
    if (!Number.isFinite(fm)) break
    if (Math.sign(fm) === Math.sign(fa)) {
      a = m
      fa = fm
    } else b = m
  }
  return (a + b) / 2
}

export function findLandmarks(s: Sampled, f: CompiledFn, g: CompiledFn | null): Landmark[] {
  const out: Landmark[] = []
  const { xs } = s
  const span = xs[xs.length - 1] - xs[0]
  const series: [SeriesId, number[], CompiledFn][] = [['f', s.f, f]]
  if (g && s.g) series.push(['g', s.g, g])

  for (const [id, ys, fn] of series) {
    for (let i = 1; i < ys.length - 1; i++) {
      const a = ys[i - 1]
      const b = ys[i]
      const c = ys[i + 1]
      if (![a, b, c].every(Number.isFinite)) continue
      if (b > a && b >= c && b - Math.min(a, c) > 1e-9) out.push({ id: `${id}-max-${i}`, kind: 'max', series: id, x: xs[i], y: b })
      else if (b < a && b <= c && Math.max(a, c) - b > 1e-9) out.push({ id: `${id}-min-${i}`, kind: 'min', series: id, x: xs[i], y: b })
    }
    for (let i = 0; i < ys.length - 1; i++) {
      const a = ys[i]
      const b = ys[i + 1]
      if (!Number.isFinite(a) || !Number.isFinite(b)) continue
      if (a === 0 || Math.sign(a) !== Math.sign(b)) {
        if (Math.abs(a - b) > (s.yMax - s.yMin) * 0.5) continue // discontinuity, not a root
        const x = a === 0 ? xs[i] : refineRoot(fn, xs[i], xs[i + 1])
        if (out.some((l) => l.kind === 'zero' && l.series === id && Math.abs(l.x - x) < span / 400)) continue
        out.push({ id: `${id}-zero-${i}`, kind: 'zero', series: id, x, y: 0 })
      }
    }
    if (xs[0] < 0 && xs[xs.length - 1] > 0) {
      const y0 = fn(0)
      if (Number.isFinite(y0) && Math.abs(y0) > 1e-9) out.push({ id: `${id}-yint`, kind: 'yIntercept', series: id, x: 0, y: y0 })
    }
  }

  if (g && s.g) {
    const diff = (x: number) => f(x) - g(x)
    for (let i = 0; i < xs.length - 1; i++) {
      const a = s.f[i] - s.g[i]
      const b = s.f[i + 1] - s.g[i + 1]
      if (!Number.isFinite(a) || !Number.isFinite(b)) continue
      if (a === 0 || Math.sign(a) !== Math.sign(b)) {
        const x = a === 0 ? xs[i] : refineRoot(diff, xs[i], xs[i + 1])
        if (out.some((l) => l.kind === 'intersection' && Math.abs(l.x - x) < span / 400)) continue
        out.push({ id: `int-${i}`, kind: 'intersection', series: 'both', x, y: f(x) })
      }
    }
  }
  return out.sort((a, b) => a.x - b.x).slice(0, 40)
}

export function slopeAt(fn: CompiledFn, x: number, span: number) {
  const h = span / 2000
  return (fn(x + h) - fn(x - h)) / (2 * h)
}

export function describeSlope(slope: number, ySpan: number, xSpan: number, t: Dict) {
  if (!Number.isFinite(slope)) return t.undefinedHere
  const normalized = slope * (xSpan / ySpan)
  if (normalized > 2) return t.risingSteeply
  if (normalized > 0.15) return t.rising
  if (normalized < -2) return t.fallingSteeply
  if (normalized < -0.15) return t.falling
  return t.flat
}

export function landmarkLabel(l: Landmark, t: Dict, lang: Lang) {
  const kind = t[l.kind]
  const who = l.series === 'both' ? 'f, g' : `${l.series}(x)`
  return `${kind} · ${who} · (${fmt(l.x, lang)}, ${fmt(l.y, lang)})`
}
