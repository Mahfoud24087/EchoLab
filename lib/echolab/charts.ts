import type { Localized } from './i18n'

export interface DataPoint {
  label: string
  value: number
}

export interface Dataset {
  id: string
  title: Localized
  type: 'line' | 'bar'
  unit: string
  yLabel: Localized
  note?: Localized
  points: DataPoint[]
}

const tempValues = [
  0.26, 0.32, 0.14, 0.31, 0.16, 0.12, 0.18, 0.32, 0.39, 0.27, 0.45, 0.41, 0.22, 0.23, 0.31, 0.45, 0.33, 0.46,
  0.61, 0.38, 0.39, 0.53, 0.63, 0.62, 0.53, 0.68, 0.64, 0.66, 0.54, 0.65, 0.72, 0.61, 0.64, 0.68, 0.75, 0.9,
  1.01, 0.92, 0.85, 0.98, 1.01, 0.85, 0.89, 1.17, 1.28, 1.19, 1.22,
]

export const CHART_PRESETS: Dataset[] = [
  {
    id: 'temperature',
    title: { en: 'Global Temperature Anomaly (1980–2026)', ar: 'شذوذ درجة الحرارة العالمية (1980–2026)' },
    type: 'line',
    unit: '°C',
    yLabel: { en: 'Anomaly vs. 1951–1980 baseline (°C)', ar: 'الانحراف عن خط أساس 1951–1980 (°م)' },
    note: {
      en: 'Approximate NASA GISTEMP annual means; 2025–2026 are estimates.',
      ar: 'متوسطات سنوية تقريبية من NASA GISTEMP؛ قيم 2025–2026 تقديرية.',
    },
    points: tempValues.map((value, i) => ({ label: String(1980 + i), value })),
  },
  {
    id: 'renewables',
    title: { en: 'Renewable Energy Adoption by Source', ar: 'اعتماد الطاقة المتجددة حسب المصدر' },
    type: 'bar',
    unit: 'TWh',
    yLabel: { en: 'Global electricity generation (TWh, approx. 2025)', ar: 'توليد الكهرباء عالميًا (تيراواط ساعة، تقريبًا 2025)' },
    note: { en: 'Rounded estimates for illustration.', ar: 'تقديرات مقرّبة لأغراض توضيحية.' },
    points: [
      { label: 'Hydro', value: 4450 },
      { label: 'Wind', value: 2700 },
      { label: 'Solar', value: 2600 },
      { label: 'Bioenergy', value: 720 },
      { label: 'Geothermal', value: 100 },
      { label: 'Marine', value: 1 },
    ],
  },
]

export const CHART_LABELS_AR: Record<string, string> = {
  Hydro: 'الطاقة الكهرومائية',
  Wind: 'الرياح',
  Solar: 'الطاقة الشمسية',
  Bioenergy: 'الطاقة الحيوية',
  Geothermal: 'الحرارة الجوفية',
  Marine: 'الطاقة البحرية',
}

export function parseCsv(text: string): DataPoint[] | null {
  const rows = text
    .split(/\r?\n/)
    .map((r) => r.trim())
    .filter(Boolean)
    .slice(0, 500)
  const points: DataPoint[] = []
  for (const row of rows) {
    const cells = row.split(/[,;\t]/).map((c) => c.trim().replace(/^"|"$/g, ''))
    if (cells.length < 2) continue
    const value = parseFloat(cells[cells.length - 1].replace(/[^0-9eE.+-]/g, ''))
    if (!Number.isFinite(value)) continue // header row or invalid
    points.push({ label: cells.slice(0, -1).join(' ').slice(0, 60) || String(points.length + 1), value })
  }
  return points.length >= 2 ? points : null
}

export function stats(points: DataPoint[]) {
  const values = points.map((p) => p.value)
  const maxV = Math.max(...values)
  const minV = Math.min(...values)
  const maxIdx = values.indexOf(maxV)
  const minIdx = values.indexOf(minV)
  const mean = values.reduce((a, b) => a + b, 0) / values.length
  const n = values.length
  const xMean = (n - 1) / 2
  let num = 0
  let den = 0
  values.forEach((v, i) => {
    num += (i - xMean) * (v - mean)
    den += (i - xMean) ** 2
  })
  const slope = den ? num / den : 0
  let bigRise = { idx: 1, delta: -Infinity }
  for (let i = 1; i < n; i++) {
    const d = values[i] - values[i - 1]
    if (d > bigRise.delta) bigRise = { idx: i, delta: d }
  }
  return { maxV, minV, maxIdx, minIdx, mean, slope, bigRise, total: values.reduce((a, b) => a + b, 0) }
}
