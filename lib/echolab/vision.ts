import type { Localized } from './i18n'
import type { Diagram, DiagramRegion } from './diagrams'

export interface VisionResult {
  title_en: string
  title_ar: string
  subject_en: string
  subject_ar: string
  kind: 'graph' | 'diagram'
  summary_en: string
  summary_ar: string
  regions: { name_en: string; name_ar: string; desc_en: string; desc_ar: string; x: number; y: number }[]
  series?: number[]
}

export const VISION_PROMPT = `You are an accessibility assistant converting a STEM image (graph, chart, or diagram) into a spatial audio map for blind students.
Return ONLY JSON with this exact shape:
{"title_en": string, "title_ar": string, "subject_en": string, "subject_ar": string, "kind": "graph" | "diagram",
 "summary_en": string, "summary_ar": string,
 "regions": [{"name_en": string, "name_ar": string, "desc_en": string, "desc_ar": string, "x": number, "y": number}],
 "series": number[]}
Rules: x and y are the region centre on a 0–100 grid (x=0 left, y=0 top). Provide 3–10 regions (labels, landmarks, axes, peaks, organelles, nodes...).
Descriptions are 1–2 educational sentences. Arabic fields must be Modern Standard Arabic.
If the image is a graph or chart, "series" is 24–60 values from left to right, each normalized 0–1 (1 = top of plot); otherwise an empty array.`

const clamp = (n: unknown, lo: number, hi: number, d: number) => {
  const v = typeof n === 'number' && Number.isFinite(n) ? n : d
  return Math.min(hi, Math.max(lo, v))
}
const str = (v: unknown, max = 400) => (typeof v === 'string' ? v.slice(0, max) : '')

export function toDiagram(raw: unknown, imageUrl: string, source: Localized): Diagram {
  const r = (raw ?? {}) as Partial<VisionResult>
  const regions: DiagramRegion[] = (Array.isArray(r.regions) ? r.regions : []).slice(0, 12).map((g, i) => {
    const nameEn = str(g?.name_en, 80) || `Region ${i + 1}`
    return {
      id: `img-${i}`,
      name: { en: nameEn, ar: str(g?.name_ar, 80) || nameEn },
      desc: { en: str(g?.desc_en) || nameEn, ar: str(g?.desc_ar) || str(g?.desc_en) || nameEn },
      x: clamp(g?.x, 0, 100, 50),
      y: clamp(g?.y, 0, 100, 50),
      related: [],
    }
  })
  const series = Array.isArray(r.series)
    ? r.series.filter((v): v is number => typeof v === 'number' && Number.isFinite(v)).slice(0, 120).map((v) => clamp(v, 0, 1, 0))
    : []
  const titleEn = str(r.title_en, 120) || 'Uploaded image'
  return {
    id: `upload-${Date.now()}`,
    kind: 'image',
    title: { en: titleEn, ar: str(r.title_ar, 120) || titleEn },
    subject: { en: str(r.subject_en, 60) || 'Uploaded', ar: str(r.subject_ar, 60) || 'مرفوع' },
    summary: { en: str(r.summary_en, 800) || titleEn, ar: str(r.summary_ar, 800) || str(r.summary_en, 800) || titleEn },
    regions: regions.length
      ? regions
      : [{ id: 'img-0', name: { en: 'Image centre', ar: 'مركز الصورة' }, desc: { en: titleEn, ar: titleEn }, x: 50, y: 50, related: [] }],
    imageUrl,
    series: series.length >= 4 ? series : undefined,
    source,
  }
}

export async function analyzeWithGemini(dataUrl: string, apiKey: string, model: string): Promise<unknown> {
  const [meta, data] = dataUrl.split(',')
  const mime = /data:(.*?);/.exec(meta)?.[1] ?? 'image/png'
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
    body: JSON.stringify({
      contents: [{ parts: [{ text: VISION_PROMPT }, { inline_data: { mime_type: mime, data } }] }],
      generationConfig: { responseMimeType: 'application/json', temperature: 0.2 },
    }),
  })
  if (!res.ok) throw new Error(`Gemini error ${res.status}`)
  const json = await res.json()
  const text: string = json?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? '').join('') ?? ''
  return JSON.parse(text.replace(/^```json|```$/g, '').trim())
}

const AREA_NAMES: [string, string][][] = [
  [
    ['Upper-left area', 'المنطقة العلوية اليسرى'],
    ['Upper-centre area', 'المنطقة العلوية الوسطى'],
    ['Upper-right area', 'المنطقة العلوية اليمنى'],
  ],
  [
    ['Middle-left area', 'المنطقة الوسطى اليسرى'],
    ['Centre', 'المركز'],
    ['Middle-right area', 'المنطقة الوسطى اليمنى'],
  ],
  [
    ['Lower-left area', 'المنطقة السفلية اليسرى'],
    ['Lower-centre area', 'المنطقة السفلية الوسطى'],
    ['Lower-right area', 'المنطقة السفلية اليمنى'],
  ],
]

function hueName(r: number, g: number, b: number): [string, string] {
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  if (max - min < 30) return max < 90 ? ['dark', 'داكن'] : max > 200 ? ['light', 'فاتح'] : ['grey', 'رمادي']
  if (r === max) return g > b + 40 ? ['orange-yellow', 'برتقالي مصفر'] : ['red', 'أحمر']
  if (g === max) return ['green', 'أخضر']
  return ['blue', 'أزرق']
}

/** On-device fallback: traces the dominant curve column-by-column and maps ink density into regions. */
export async function analyzeLocally(dataUrl: string): Promise<VisionResult> {
  const img = new Image()
  img.crossOrigin = 'anonymous'
  img.src = dataUrl
  await img.decode()
  const w = 160
  const h = Math.max(40, Math.round((img.height / img.width) * w))
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  ctx.drawImage(img, 0, 0, w, h)
  const { data } = ctx.getImageData(0, 0, w, h)
  const lum = (i: number) => 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]
  const sat = (i: number) => Math.max(data[i], data[i + 1], data[i + 2]) - Math.min(data[i], data[i + 1], data[i + 2])
  const lums: number[] = []
  for (let i = 0; i < data.length; i += 4) lums.push(lum(i))
  const sorted = [...lums].sort((a, b) => a - b)
  const bg = sorted[Math.floor(sorted.length / 2)]

  const ink = (x: number, y: number) => {
    const i = (y * w + x) * 4
    return Math.abs(lum(i) - bg) * 0.6 + sat(i) * 0.9
  }

  // Curve trace: strongest saturated ink per column, ignoring near-uniform axis rows.
  const series: (number | null)[] = []
  for (let x = 0; x < w; x++) {
    let best = -1
    let bestY = -1
    for (let y = 2; y < h - 2; y++) {
      const i = (y * w + x) * 4
      const score = sat(i) * 1.4 + Math.abs(lum(i) - bg) * 0.4
      if (score > best) {
        best = score
        bestY = y
      }
    }
    series.push(best > 70 ? 1 - bestY / h : null)
  }
  const found = series.filter((v) => v !== null).length
  const isGraph = found > w * 0.45

  const cells: { gx: number; gy: number; density: number; color: [string, string] }[] = []
  for (let gy = 0; gy < 3; gy++)
    for (let gx = 0; gx < 3; gx++) {
      let total = 0
      let r = 0
      let g = 0
      let b = 0
      let n = 0
      for (let y = Math.floor((gy * h) / 3); y < ((gy + 1) * h) / 3; y += 2)
        for (let x = Math.floor((gx * w) / 3); x < ((gx + 1) * w) / 3; x += 2) {
          const v = ink(x, y)
          total += v
          if (v > 40) {
            const i = (y * w + x) * 4
            r += data[i]
            g += data[i + 1]
            b += data[i + 2]
            n++
          }
        }
      cells.push({ gx, gy, density: total, color: n ? hueName(r / n, g / n, b / n) : ['empty', 'فارغ'] })
    }
  const maxD = Math.max(...cells.map((c) => c.density), 1)
  const regions = cells
    .filter((c) => c.density / maxD > 0.35)
    .map((c) => {
      const [en, ar] = AREA_NAMES[c.gy][c.gx]
      const pct = Math.round((c.density / maxD) * 100)
      return {
        name_en: en,
        name_ar: ar,
        desc_en: `Detail density ${pct}% of the busiest area, mostly ${c.color[0]} marks.`,
        desc_ar: `كثافة التفاصيل ${pct}% من أكثر المناطق ازدحامًا، ومعظم العلامات ${c.color[1]}.`,
        x: c.gx * 33.3 + 16.7,
        y: c.gy * 33.3 + 16.7,
      }
    })

  let out: number[] = []
  if (isGraph) {
    // fill gaps, then resample to 48 points
    let last = series.find((v) => v !== null) ?? 0.5
    const filled = series.map((v) => (v === null ? last : (last = v)))
    const N = 48
    out = Array.from({ length: N }, (_, k) => {
      const a = Math.floor((k * w) / N)
      const b = Math.floor(((k + 1) * w) / N)
      const slice = filled.slice(a, Math.max(a + 1, b))
      return slice.reduce((s, v) => s + v, 0) / slice.length
    })
    const peak = out.indexOf(Math.max(...out))
    const valley = out.indexOf(Math.min(...out))
    regions.unshift(
      {
        name_en: 'Highest point of the traced curve',
        name_ar: 'أعلى نقطة في المنحنى المتتبَّع',
        desc_en: `The traced line peaks about ${Math.round((peak / N) * 100)}% of the way across.`,
        desc_ar: `يبلغ الخط المتتبَّع ذروته عند نحو ${Math.round((peak / N) * 100)}% من العرض.`,
        x: (peak / (N - 1)) * 100,
        y: (1 - out[peak]) * 100,
      },
      {
        name_en: 'Lowest point of the traced curve',
        name_ar: 'أدنى نقطة في المنحنى المتتبَّع',
        desc_en: `The traced line dips lowest about ${Math.round((valley / N) * 100)}% of the way across.`,
        desc_ar: `يهبط الخط المتتبَّع لأدنى مستوى عند نحو ${Math.round((valley / N) * 100)}% من العرض.`,
        x: (valley / (N - 1)) * 100,
        y: (1 - out[valley]) * 100,
      },
    )
  }
  const trend = out.length ? out[out.length - 1] - out[0] : 0
  return {
    title_en: isGraph ? 'Uploaded graph (on-device trace)' : 'Uploaded diagram (on-device scan)',
    title_ar: isGraph ? 'رسم بياني مرفوع (تتبّع على الجهاز)' : 'مخطط مرفوع (مسح على الجهاز)',
    subject_en: 'On-device analysis',
    subject_ar: 'تحليل على الجهاز',
    kind: isGraph ? 'graph' : 'diagram',
    summary_en: isGraph
      ? `A line was traced across ${Math.round((found / w) * 100)}% of the image width. Overall it ${trend > 0.08 ? 'rises' : trend < -0.08 ? 'falls' : 'stays roughly level'} from left to right.`
      : `The image was scanned as a 3 by 3 grid; ${regions.length} areas contain significant detail. Add a Gemini key for labelled regions.`,
    summary_ar: isGraph
      ? `تم تتبّع خط عبر ${Math.round((found / w) * 100)}% من عرض الصورة. بشكل عام ${trend > 0.08 ? 'يصعد' : trend < -0.08 ? 'يهبط' : 'يبقى مستويًا تقريبًا'} من اليسار إلى اليمين.`
      : `تم مسح الصورة كشبكة 3×3؛ تحتوي ${regions.length} مناطق على تفاصيل ملحوظة. أضف مفتاح Gemini للحصول على مناطق مسمّاة.`,
    regions,
    series: out,
  }
}
