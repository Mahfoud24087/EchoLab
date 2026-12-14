import { fmt, type Dict, type Lang } from './i18n'
import type { CompiledFn } from './math-eval'
import { describeSlope, slopeAt, type Landmark, type Sampled, type SeriesId } from './equations'
import { CHART_LABELS_AR, stats, type Dataset } from './charts'
import type { Diagram } from './diagrams'

export interface Snapshot {
  mode: 'equations' | 'charts' | 'diagrams' | 'quiz'
  lang: Lang
  t: Dict
  verbosity?: 'concise' | 'detailed'
  eq: {
    fExpr: string
    gExpr: string
    xMin: number
    xMax: number
    fFn: CompiledFn | null
    gFn: CompiledFn | null
    sampled: Sampled | null
    landmarks: Landmark[]
    cursor: { x: number; series: SeriesId }
  }
  dataset: Dataset
  chartIndex: number
  diagram: Diagram
  regionId: string
}

export function chartLabel(label: string, lang: Lang) {
  return lang === 'ar' ? (CHART_LABELS_AR[label] ?? label) : label
}

const L = (lang: Lang, en: string, ar: string) => (lang === 'ar' ? ar : en)
const withUnit = (val: string, unit: string) => (unit ? `${val} ${unit}` : val)

// ---------------- Equations ----------------
export function pointReadout(s: Snapshot): string {
  const { lang, t, eq } = s
  const fn = eq.cursor.series === 'g' && eq.gFn ? eq.gFn : eq.fFn
  if (!fn || !eq.sampled) return ''
  const x = eq.cursor.x
  const y = fn(x)
  if (s.verbosity === 'concise') return `${eq.cursor.series}(${fmt(x, lang)}) = ${fmt(y, lang)}`
  const slope = slopeAt(fn, x, eq.xMax - eq.xMin)
  const trend = describeSlope(slope, eq.sampled.yMax - eq.sampled.yMin, eq.xMax - eq.xMin, t)
  return `${eq.cursor.series}(${fmt(x, lang)}) = ${fmt(y, lang)}, ${trend}`
}

function extremes(eq: Snapshot['eq'], series: SeriesId) {
  const ys = series === 'g' ? eq.sampled?.g : eq.sampled?.f
  if (!ys || !eq.sampled) return null
  let maxI = -1
  let minI = -1
  ys.forEach((y, i) => {
    if (!Number.isFinite(y)) return
    if (maxI < 0 || y > ys[maxI]) maxI = i
    if (minI < 0 || y < ys[minI]) minI = i
  })
  if (maxI < 0) return null
  return {
    max: { x: eq.sampled.xs[maxI], y: ys[maxI] },
    min: { x: eq.sampled.xs[minI], y: ys[minI] },
  }
}

export function equationSummary(s: Snapshot): string {
  const { lang, eq } = s
  if (!eq.fFn || !eq.sampled) return L(lang, 'No valid curve is loaded.', 'لا يوجد منحنى صالح محمّل.')
  const parts: string[] = []
  parts.push(
    L(
      lang,
      `Showing f(x) = ${eq.fExpr}${eq.gFn ? ` and g(x) = ${eq.gExpr}` : ''}, from x = ${fmt(eq.xMin, lang)} to ${fmt(eq.xMax, lang)}.`,
      `يُعرض f(x) = ${eq.fExpr}${eq.gFn ? ` و g(x) = ${eq.gExpr}` : ''}، من x = ${fmt(eq.xMin, lang)} إلى ${fmt(eq.xMax, lang)}.`,
    ),
  )
  const ex = extremes(eq, 'f')
  if (ex)
    parts.push(
      L(
        lang,
        `f reaches its highest value ${fmt(ex.max.y, lang)} at x = ${fmt(ex.max.x, lang)} and its lowest ${fmt(ex.min.y, lang)} at x = ${fmt(ex.min.x, lang)}.`,
        `يبلغ f أعلى قيمة ${fmt(ex.max.y, lang)} عند x = ${fmt(ex.max.x, lang)} وأدنى قيمة ${fmt(ex.min.y, lang)} عند x = ${fmt(ex.min.x, lang)}.`,
      ),
    )
  const counts = { max: 0, min: 0, zero: 0, intersection: 0 }
  eq.landmarks.forEach((l) => {
    if (l.kind in counts) counts[l.kind as keyof typeof counts]++
  })
  parts.push(
    L(
      lang,
      `Landmarks: ${counts.max} peaks, ${counts.min} valleys, ${counts.zero} zero crossings${eq.gFn ? `, ${counts.intersection} intersections` : ''}.`,
      `المعالم: ${counts.max} قمم، ${counts.min} قيعان، ${counts.zero} تقاطعات مع الصفر${eq.gFn ? `، ${counts.intersection} نقاط تقاطع` : ''}.`,
    ),
  )
  const cur = pointReadout(s)
  if (cur) parts.push(L(lang, `Cursor: ${cur}.`, `المؤشر: ${cur}.`))
  return parts.join(' ')
}

// ---------------- Charts ----------------
export function chartPointReadout(s: Snapshot): string {
  const { dataset, chartIndex, lang, t } = s
  const p = dataset.points[chartIndex]
  if (!p) return ''
  const v = withUnit(fmt(p.value, lang), dataset.unit)
  if (s.verbosity === 'concise') return `${chartLabel(p.label, lang)}: ${v}.`
  return `${chartLabel(p.label, lang)}: ${v}. ${t.point} ${fmt(chartIndex + 1, lang, 0)} ${t.of} ${fmt(dataset.points.length, lang, 0)}.`
}

export function chartSummary(s: Snapshot): string {
  const { dataset, lang, t } = s
  const st = stats(dataset.points)
  const pts = dataset.points
  const trendWord =
    Math.abs(st.slope) < (st.maxV - st.minV) * 0.005 ? t.stable : st.slope > 0 ? t.upward : t.downward
  const title = dataset.title[lang]
  const hi = `${chartLabel(pts[st.maxIdx].label, lang)} (${withUnit(fmt(st.maxV, lang), dataset.unit)})`
  const lo = `${chartLabel(pts[st.minIdx].label, lang)} (${withUnit(fmt(st.minV, lang), dataset.unit)})`
  if (dataset.type === 'bar') {
    const share = st.total ? (st.maxV / st.total) * 100 : 0
    return L(
      lang,
      `${title}: ${pts.length} bars. Largest is ${hi}, about ${fmt(share, lang, 0)}% of the total. Smallest is ${lo}. Average ${withUnit(fmt(st.mean, lang), dataset.unit)}.`,
      `${title}: ${pts.length} أعمدة. الأكبر ${hi}، أي نحو ${fmt(share, lang, 0)}% من الإجمالي. الأصغر ${lo}. المتوسط ${withUnit(fmt(st.mean, lang), dataset.unit)}.`,
    )
  }
  const first = pts[0]
  const last = pts[pts.length - 1]
  return L(
    lang,
    `${title}: ${pts.length} points from ${chartLabel(first.label, lang)} to ${chartLabel(last.label, lang)}. Overall trend is ${trendWord}, changing by ${withUnit(fmt(last.value - first.value, lang), dataset.unit)}. Highest ${hi}; lowest ${lo}. Biggest single jump at ${chartLabel(pts[st.bigRise.idx].label, lang)} (+${fmt(st.bigRise.delta, lang)}).`,
    `${title}: ${pts.length} نقطة من ${chartLabel(first.label, lang)} إلى ${chartLabel(last.label, lang)}. الاتجاه العام ${trendWord}، بتغيّر قدره ${withUnit(fmt(last.value - first.value, lang), dataset.unit)}. الأعلى ${hi}؛ الأدنى ${lo}. أكبر قفزة عند ${chartLabel(pts[st.bigRise.idx].label, lang)} (+${fmt(st.bigRise.delta, lang)}).`,
  )
}

// ---------------- Diagrams ----------------
export function regionReadout(s: Snapshot): string {
  const { diagram, regionId, lang, t } = s
  const r = diagram.regions.find((x) => x.id === regionId)
  if (!r) return ''
  if (s.verbosity === 'concise') return `${r.name[lang]}.`
  const related = r.related
    .map((id) => diagram.regions.find((x) => x.id === id)?.name[lang])
    .filter(Boolean)
    .join(lang === 'ar' ? '، ' : ', ')
  return `${r.name[lang]}. ${r.desc[lang]}${related ? ` ${t.relatedTo} ${related}.` : ''}`
}

export function diagramSummary(s: Snapshot): string {
  const { diagram, lang } = s
  const names = diagram.regions.map((r) => r.name[lang]).join(lang === 'ar' ? '، ' : ', ')
  return `${diagram.title[lang]} (${diagram.subject[lang]}). ${diagram.summary[lang]} ${L(lang, 'Regions', 'المناطق')}: ${names}.`
}

export function modeSummary(s: Snapshot) {
  if (s.mode === 'equations') return equationSummary(s)
  if (s.mode === 'charts') return chartSummary(s)
  return diagramSummary(s)
}

// ---------------- Q&A ----------------
const has = (q: string, words: string[]) => words.some((w) => q.includes(w))

const W = {
  intersect: ['intersect', 'cross each other', 'meet', 'equilibrium', 'تقاطع', 'يتقاطع', 'يلتقي', 'توازن'],
  max: ['max', 'highest', 'peak', 'largest', 'biggest', 'top', 'أعلى', 'قمة', 'أقصى', 'أكبر', 'ذروة'],
  min: ['min', 'lowest', 'valley', 'smallest', 'bottom', 'أدنى', 'قاع', 'أقل', 'أصغر'],
  zero: ['zero', 'root', 'x-axis', 'جذر', 'صفر', 'جذور'],
  trend: ['trend', 'describe', 'summar', 'overview', 'what is this', 'اتجاه', 'صف', 'ملخص', 'لخص'],
  explain: ['explain', 'region', 'this part', 'what does', 'where am i', 'here', 'اشرح', 'منطقة', 'هنا', 'وظيفة'],
  average: ['average', 'mean', 'متوسط', 'معدل'],
  slope: ['slope', 'steep', 'rising', 'falling', 'increasing', 'decreasing', 'ميل', 'صاعد', 'هابط'],
  count: ['how many', 'count', 'كم عدد', 'كم'],
}

export function answerQuestion(question: string, s: Snapshot): string {
  const q = question.toLowerCase().trim()
  const { lang, t } = s
  if (!q) return modeSummary(s)

  if (s.mode === 'equations') {
    const { eq } = s
    if (!eq.fFn) return L(lang, 'Enter a valid f(x) first.', 'أدخل دالة f(x) صالحة أولًا.')
    const list = (kind: Landmark['kind']) => eq.landmarks.filter((l) => l.kind === kind)
    const pts = (ls: Landmark[]) =>
      ls
        .slice(0, 6)
        .map((l) => `(${fmt(l.x, lang)}, ${fmt(l.y, lang)})`)
        .join(lang === 'ar' ? '، ' : ', ')
    if (has(q, W.intersect)) {
      if (!eq.gFn) return L(lang, 'Only one curve is loaded, so there are no intersections. Add g(x) to compare.', 'يوجد منحنى واحد فقط، لذا لا توجد تقاطعات. أضف g(x) للمقارنة.')
      const ints = list('intersection')
      if (!ints.length) return L(lang, 'The curves do not intersect in this range.', 'لا يتقاطع المنحنيان في هذا المدى.')
      return L(lang, `The curves intersect ${ints.length} time${ints.length > 1 ? 's' : ''}, at ${pts(ints)}.`, `يتقاطع المنحنيان ${ints.length} مرة عند ${pts(ints)}.`)
    }
    if (has(q, W.average)) {
      const ys = (eq.sampled?.f ?? []).filter(Number.isFinite)
      const mean = ys.reduce((a, b) => a + b, 0) / Math.max(1, ys.length)
      return L(lang, `The average value of f over this range is about ${fmt(mean, lang)}.`, `متوسط قيمة f في هذا المدى نحو ${fmt(mean, lang)}.`)
    }
    if (has(q, W.max) || has(q, W.min)) {
      const wantMax = has(q, W.max)
      const series: SeriesId = q.includes('g(') || q.includes(' g ') ? 'g' : 'f'
      const ex = extremes(eq, series)
      if (!ex) return L(lang, 'That curve is not defined.', 'هذا المنحنى غير معرّف.')
      const p = wantMax ? ex.max : ex.min
      const local = list(wantMax ? 'max' : 'min').filter((l) => l.series === series)
      return L(
        lang,
        `The ${wantMax ? 'maximum' : 'minimum'} of ${series}(x) in this range is ${fmt(p.y, lang)} at x = ${fmt(p.x, lang)}.${local.length ? ` Local ${wantMax ? 'peaks' : 'valleys'}: ${pts(local)}.` : ''}`,
        `${wantMax ? 'القيمة العظمى' : 'القيمة الصغرى'} لـ ${series}(x) في هذا المدى هي ${fmt(p.y, lang)} عند x = ${fmt(p.x, lang)}.${local.length ? ` ${wantMax ? 'القمم المحلية' : 'القيعان المحلية'}: ${pts(local)}.` : ''}`,
      )
    }
    if (has(q, W.zero)) {
      const zs = list('zero')
      if (!zs.length) return L(lang, 'Neither curve crosses zero in this range.', 'لا يقطع أي منحنى الصفر في هذا المدى.')
      return L(lang, `Zero crossings at x = ${zs.slice(0, 8).map((z) => `${fmt(z.x, lang)} (${z.series})`).join(', ')}.`, `التقاطعات مع الصفر عند x = ${zs.slice(0, 8).map((z) => `${fmt(z.x, lang)} (${z.series})`).join('، ')}.`)
    }
    if (has(q, W.slope) || has(q, W.explain)) {
      return L(lang, `At the cursor, ${pointReadout(s)}.`, `عند المؤشر، ${pointReadout(s)}.`)
    }
    return equationSummary(s)
  }

  if (s.mode === 'charts') {
    const { dataset, lang: lg } = s
    const st = stats(dataset.points)
    const pts = dataset.points
    if (has(q, W.max)) return L(lg, `The highest value is ${chartLabel(pts[st.maxIdx].label, lg)} at ${withUnit(fmt(st.maxV, lg), dataset.unit)}.`, `أعلى قيمة هي ${chartLabel(pts[st.maxIdx].label, lg)} بمقدار ${withUnit(fmt(st.maxV, lg), dataset.unit)}.`)
    if (has(q, W.min)) return L(lg, `The lowest value is ${chartLabel(pts[st.minIdx].label, lg)} at ${withUnit(fmt(st.minV, lg), dataset.unit)}.`, `أدنى قيمة هي ${chartLabel(pts[st.minIdx].label, lg)} بمقدار ${withUnit(fmt(st.minV, lg), dataset.unit)}.`)
    if (has(q, W.average)) return L(lg, `The average is ${withUnit(fmt(st.mean, lg), dataset.unit)} across ${pts.length} values.`, `المتوسط ${withUnit(fmt(st.mean, lg), dataset.unit)} عبر ${pts.length} قيمة.`)
    if (has(q, W.explain)) return chartPointReadout(s)
    const named = pts.find((p) => q.includes(p.label.toLowerCase()) || q.includes(chartLabel(p.label, 'ar')))
    if (named) return `${chartLabel(named.label, lg)}: ${withUnit(fmt(named.value, lg), dataset.unit)}.`
    return chartSummary(s)
  }

  // diagrams
  const { diagram } = s
  const named = diagram.regions.find(
    (r) => q.includes(r.name.en.toLowerCase().replace(/s$/, '')) || q.includes(r.name.ar) || (r.tree && q.includes(String(r.tree.value))),
  )
  if (named) return regionReadout({ ...s, regionId: named.id })
  if (has(q, W.count)) return L(lang, `This diagram has ${diagram.regions.length} regions.`, `يحتوي هذا المخطط على ${diagram.regions.length} مناطق.`)
  if (diagram.kind === 'bst' && (has(q, W.max) || has(q, W.min))) {
    const vals = diagram.regions.map((r) => r.tree!.value)
    const v = has(q, W.max) ? Math.max(...vals) : Math.min(...vals)
    return L(lang, `The ${has(q, W.max) ? 'largest' : 'smallest'} value is ${v}, found by always going ${has(q, W.max) ? 'right' : 'left'} from the root.`, `${has(q, W.max) ? 'أكبر' : 'أصغر'} قيمة هي ${v}، ونصل إليها بالاتجاه دائمًا ${has(q, W.max) ? 'يمينًا' : 'يسارًا'} من الجذر.`)
  }
  if (has(q, W.explain)) return regionReadout(s)
  void t
  return diagramSummary(s)
}

export function suggestedQuestions(s: Pick<Snapshot, 'mode' | 'lang'> & { hasG: boolean; kind?: string }): string[] {
  const { lang } = s
  if (s.mode === 'equations')
    return lang === 'ar'
      ? [s.hasG ? 'أين يتقاطع المنحنيان؟' : 'أين الجذور؟', 'ما هي القيمة العظمى؟', 'صف الرسم']
      : [s.hasG ? 'Where do the curves intersect?' : 'Where are the zero crossings?', 'What is the maximum value?', 'Describe the graph']
  if (s.mode === 'charts')
    return lang === 'ar' ? ['صف الاتجاه', 'ما هي أعلى قيمة؟', 'ما المتوسط؟'] : ['Describe the trend', 'What is the maximum value?', 'What is the average?']
  return lang === 'ar' ? ['اشرح هذه المنطقة', 'كم عدد المناطق؟', 'صف المخطط'] : ['Explain this region', 'How many regions?', 'Describe the diagram']
}
