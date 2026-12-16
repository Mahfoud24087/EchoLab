'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import {
  Download,
  Hand,
  Headphones,
  Loader2,
  Pencil,
  Printer,
  RotateCcw,
  Sparkles,
  Square,
  Trash2,
  Volume2,
} from 'lucide-react'
import { getAudioEngine, valueToFrequency } from '@/lib/echolab/audio-engine'
import { analyzeImagePixels } from '@/lib/echolab/image-vision'
import { downloadSvg } from '@/lib/echolab/tactile'
import type { StudyCategory, StudyMaterial } from '@/lib/echolab/study-presets'
import { cn } from '@/lib/utils'
import { useStore } from './store'
import { Btn } from './ui'

interface StrokePoint {
  u: number // 0..1 left to right
  v: number // 0..1 top to bottom
}

interface DrawnStroke {
  id: string
  style: 'solid' | 'dashed'
  points: StrokePoint[]
}

const VW = 1000
const VH = 540

function makeTemplate(kind: 'wave' | 'mountain' | 'heart' | 'letterA'): DrawnStroke[] {
  if (kind === 'wave') {
    const pts: StrokePoint[] = []
    for (let i = 0; i <= 60; i++) {
      const u = 0.08 + (i / 60) * 0.84
      const v = 0.5 - Math.sin((i / 60) * Math.PI * 2) * 0.32
      pts.push({ u, v })
    }
    return [{ id: 'tpl-wave', style: 'solid', points: pts }]
  }
  if (kind === 'mountain') {
    const pts: StrokePoint[] = [
      { u: 0.08, v: 0.78 },
      { u: 0.22, v: 0.45 },
      { u: 0.34, v: 0.18 },
      { u: 0.48, v: 0.56 },
      { u: 0.58, v: 0.76 },
      { u: 0.72, v: 0.34 },
      { u: 0.82, v: 0.22 },
      { u: 0.92, v: 0.74 },
    ]
    const horizon: StrokePoint[] = [
      { u: 0.08, v: 0.78 },
      { u: 0.92, v: 0.78 },
    ]
    return [
      { id: 'tpl-mtn', style: 'solid', points: pts },
      { id: 'tpl-base', style: 'dashed', points: horizon },
    ]
  }
  if (kind === 'heart') {
    const pts: StrokePoint[] = []
    for (let i = 0; i <= 72; i++) {
      const t = (i / 72) * Math.PI * 2
      const hx = 16 * Math.pow(Math.sin(t), 3)
      const hy = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)
      pts.push({ u: 0.5 + hx * 0.015, v: 0.48 - hy * 0.022 })
    }
    return [{ id: 'tpl-heart', style: 'solid', points: pts }]
  }
  // Letter A (for non-math / literacy tactile exploration)
  return [
    {
      id: 'tpl-a-legs',
      style: 'solid',
      points: [
        { u: 0.3, v: 0.84 },
        { u: 0.5, v: 0.16 },
        { u: 0.7, v: 0.84 },
      ],
    },
    {
      id: 'tpl-a-bar',
      style: 'dashed',
      points: [
        { u: 0.38, v: 0.58 },
        { u: 0.62, v: 0.58 },
      ],
    },
  ]
}

function closestOnStrokes(
  u: number,
  v: number,
  strokes: DrawnStroke[],
): { dist: number; snapU: number; snapV: number; style: 'solid' | 'dashed'; strokeId: string } | null {
  let bestDistSq = Infinity
  let best: { snapU: number; snapV: number; style: 'solid' | 'dashed'; strokeId: string } | null = null
  const aspect = VW / VH

  for (const st of strokes) {
    const pts = st.points
    for (let i = 0; i < pts.length - 1; i++) {
      const ax = pts[i].u * aspect
      const ay = pts[i].v
      const bx = pts[i + 1].u * aspect
      const by = pts[i + 1].v
      const px = u * aspect
      const py = v
      const dx = bx - ax
      const dy = by - ay
      const lenSq = dx * dx + dy * dy
      const t = lenSq > 0 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq)) : 0
      const cx = ax + t * dx
      const cy = ay + t * dy
      const dSq = (px - cx) * (px - cx) + (py - cy) * (py - cy)
      if (dSq < bestDistSq) {
        bestDistSq = dSq
        best = {
          snapU: cx / aspect,
          snapV: cy,
          style: st.style,
          strokeId: st.id,
        }
      }
    }
  }

  return best ? { dist: Math.sqrt(bestDistSq), ...best } : null
}

function buildDrawnTactileSvg(strokes: DrawnStroke[], title: string): string {
  const W = 1100
  const H = 850
  const M = { l: 80, r: 80, t: 110, b: 90 }
  const pw = W - M.l - M.r
  const ph = H - M.t - M.b
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

  const paths = strokes
    .map((st) => {
      if (st.points.length < 2) return ''
      const d = st.points
        .map((p, i) => `${i === 0 ? 'M' : 'L'}${(M.l + p.u * pw).toFixed(1)},${(M.t + p.v * ph).toFixed(1)}`)
        .join('')
      const dash = st.style === 'dashed' ? ' stroke-dasharray="28 18"' : ''
      const sw = st.style === 'solid' ? 11 : 8
      return `<path d="${d}" fill="none" stroke="#000" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"${dash}/>`
    })
    .join('\n')

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(title)}">
<title>${esc(title)}</title>
<rect width="100%" height="100%" fill="#fff"/>
<text x="${W / 2}" y="62" font-family="Arial, sans-serif" font-size="36" font-weight="700" text-anchor="middle">${esc(title)}</text>
<rect x="${M.l}" y="${M.t}" width="${pw}" height="${ph}" fill="none" stroke="#000" stroke-width="4"/>
<!-- Tactile Braille orientation corner markers (top-left double dot) -->
<circle cx="${M.l + 24}" cy="${M.t + 24}" r="7" fill="#000"/>
<circle cx="${M.l + 44}" cy="${M.t + 24}" r="7" fill="#000"/>
${paths}
<text x="${M.l}" y="${H - 32}" font-family="Arial, sans-serif" font-size="24">EchoLab Tactile Sheet — Solid line = primary shape · Dashed line = secondary guide</text>
</svg>`
}

export function DrawPadStage() {
  const { lang, unlockAudio, announce, addMaterial, setMode, recordLesson, geminiKey, geminiModel } = useStore()
  const svgRef = useRef<SVGSVGElement>(null)
  const rafRef = useRef<number | null>(null)
  const drawingRef = useRef(false)
  const lastClickRef = useRef(0)

  const [tool, setTool] = useState<'draw' | 'touch'>('draw')
  const [brushStyle, setBrushStyle] = useState<'solid' | 'dashed'>('solid')
  const [strokes, setStrokes] = useState<DrawnStroke[]>(() => makeTemplate('wave'))
  const [sweeping, setSweeping] = useState(false)
  const [sweepPt, setSweepPt] = useState<StrokePoint | null>(null)
  const [touchSpot, setTouchSpot] = useState<{ u: number; v: number; style: 'solid' | 'dashed' } | null>(null)
  const [liveHz, setLiveHz] = useState<number | null>(null)
  const [statusText, setStatusText] = useState<string | null>(null)
  const [aiBusy, setAiBusy] = useState(false)

  const stopSweep = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current)
      rafRef.current = null
    }
    getAudioEngine().release()
    setSweeping(false)
    setSweepPt(null)
    setLiveHz(null)
  }, [])

  useEffect(() => () => stopSweep(), [stopSweep])

  const getUv = (clientX: number, clientY: number): StrokePoint | null => {
    const el = svgRef.current
    if (!el) return null
    const rect = el.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) return null
    const u = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width))
    const v = Math.min(1, Math.max(0, (clientY - rect.top) / rect.height))
    return { u, v }
  }

  const playTouchFeedback = (u: number, v: number, speakOut: boolean) => {
    const hit = closestOnStrokes(u, v, strokes)
    const now = performance.now()
    if (!hit || hit.dist > 0.055) {
      setTouchSpot(null)
      setLiveHz(null)
      getAudioEngine().release()
      setStatusText(
        lang === 'ar'
          ? 'مساحة فارغة (صامتة) — حرّك المؤشر فوق الخط المرسوم للمسه وسماعه.'
          : 'Blank space (silent) — move onto a drawn line to feel and hear it.',
      )
      return
    }
    const pan = hit.snapU * 2 - 1
    const normY = 1 - hit.snapV
    const freq = valueToFrequency(normY, false)
    setTouchSpot({ u: hit.snapU, v: hit.snapV, style: hit.style })
    setLiveHz(Math.round(freq))
    const msg =
      hit.style === 'solid'
        ? lang === 'ar'
          ? `━ خط متصل (${Math.round(freq)} Hz · أفقي ${Math.round(hit.snapU * 100)}% · ارتفاع ${Math.round(normY * 100)}%)`
          : `━ Solid stroke (${Math.round(freq)} Hz · X ${Math.round(hit.snapU * 100)}% · Height ${Math.round(normY * 100)}%)`
        : lang === 'ar'
          ? `╌ خط متقطع (${Math.round(freq)} Hz · أفقي ${Math.round(hit.snapU * 100)}% · ارتفاع ${Math.round(normY * 100)}%)`
          : `╌ Dashed guide (${Math.round(freq)} Hz · X ${Math.round(hit.snapU * 100)}% · Height ${Math.round(normY * 100)}%)`
    setStatusText(msg)

    void unlockAudio().then(() => {
      const eng = getAudioEngine()
      if (hit.style === 'solid') {
        eng.tone(pan, freq, { sustainMs: 260 })
        if (now - lastClickRef.current > 115) {
          lastClickRef.current = now
          eng.click(pan)
          if (typeof navigator !== 'undefined' && 'vibrate' in navigator) navigator.vibrate?.(8)
        }
      } else if (now - lastClickRef.current > 120 || speakOut) {
        lastClickRef.current = now
        eng.release()
        eng.click(pan)
        eng.pluck(pan, freq, 0.14)
        if (typeof navigator !== 'undefined' && 'vibrate' in navigator) navigator.vibrate?.(14)
      }
    })
    if (speakOut) announce(msg)
  }

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (sweeping) stopSweep()
    const pt = getUv(e.clientX, e.clientY)
    if (!pt) return
    e.currentTarget.setPointerCapture(e.pointerId)

    if (tool === 'touch') {
      playTouchFeedback(pt.u, pt.v, true)
      return
    }

    drawingRef.current = true
    const newStroke: DrawnStroke = { id: `st-${Date.now()}`, style: brushStyle, points: [pt] }
    setStrokes((prev) => [...prev, newStroke])
    const pan = pt.u * 2 - 1
    const freq = valueToFrequency(1 - pt.v, false)
    setLiveHz(Math.round(freq))
    void unlockAudio().then(() => {
      const eng = getAudioEngine()
      eng.click(pan)
      eng.tone(pan, freq, { sustainMs: 240 })
    })
  }

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (sweeping) return
    const pt = getUv(e.clientX, e.clientY)
    if (!pt) return

    if (tool === 'touch') {
      playTouchFeedback(pt.u, pt.v, false)
      return
    }

    if (!drawingRef.current) return
    setStrokes((prev) => {
      if (!prev.length) return prev
      const last = prev[prev.length - 1]
      const tail = last.points[last.points.length - 1]
      if (tail && Math.hypot(tail.u - pt.u, tail.v - pt.v) < 0.008) return prev
      const nextLast = { ...last, points: [...last.points, pt] }
      return [...prev.slice(0, -1), nextLast]
    })

    const pan = pt.u * 2 - 1
    const freq = valueToFrequency(1 - pt.v, false)
    setLiveHz(Math.round(freq))
    void unlockAudio().then(() => {
      getAudioEngine().tone(pan, freq, { sustainMs: 220 })
    })
  }

  const handlePointerUp = () => {
    if (drawingRef.current) {
      drawingRef.current = false
      getAudioEngine().release()
      setLiveHz(null)
    }
  }

  const playSweep = useCallback(async () => {
    const allPts = strokes.flatMap((s) => s.points)
    if (allPts.length < 2) {
      announce(lang === 'ar' ? 'ارسم شكلاً أو اختر قالباً أولاً.' : 'Draw a shape or pick a template first.')
      return
    }
    await unlockAudio()
    stopSweep()
    const eng = getAudioEngine()

    // Trace strokes in chronological path order so both open curves AND closed shapes (heart, letter A) sound faithful!
    const pathPts = allPts
    let minV = Infinity
    let maxV = -Infinity
    for (const p of pathPts) {
      if (p.v < minV) minV = p.v
      if (p.v > maxV) maxV = p.v
    }
    const spanV = Math.max(0.05, maxV - minV)

    setSweeping(true)
    const durationMs = 3800
    const t0 = performance.now()
    let prevSign = 0

    const frame = (now: number) => {
      const p = Math.max(0, Math.min(1, (now - t0) / durationMs))
      const fIdx = p * (pathPts.length - 1)
      const i0 = Math.max(0, Math.min(pathPts.length - 1, Math.floor(fIdx)))
      const i1 = Math.min(pathPts.length - 1, i0 + 1)
      const frac = fIdx - i0
      const u = pathPts[i0].u + (pathPts[i1].u - pathPts[i0].u) * frac
      const v = pathPts[i0].v + (pathPts[i1].v - pathPts[i0].v) * frac
      const pan = u * 2 - 1
      const normY = 1 - (v - minV) / spanV
      const freq = valueToFrequency(normY, false)
      eng.tone(pan, freq, { sustainMs: 220 })

      // Subtle peak/valley chime when vertical direction reverses cleanly
      if (i1 > i0) {
        const dv = pathPts[i1].v - pathPts[i0].v
        const sign = dv > 0.008 ? 1 : dv < -0.008 ? -1 : 0
        if (sign !== 0 && prevSign !== 0 && sign !== prevSign) {
          eng.chime(pan, prevSign > 0 ? 'min' : 'max')
        }
        if (sign !== 0) prevSign = sign
      }

      setSweepPt({ u, v })
      setLiveHz(Math.round(freq))

      if (p < 1) {
        rafRef.current = requestAnimationFrame(frame)
      } else {
        rafRef.current = null
        eng.release()
        setSweeping(false)
        setSweepPt(null)
        setLiveHz(null)
      }
    }

    rafRef.current = requestAnimationFrame(frame)
  }, [strokes, unlockAudio, stopSweep, announce, lang])

  const handlePrintBraille = () => {
    const title = lang === 'ar' ? 'ورقة لمسية من رسمك — EchoLab' : 'EchoLab Custom Drawn Tactile Sheet'
    const svg = buildDrawnTactileSvg(strokes, title)
    const win = window.open('', '_blank', 'width=1000,height=800')
    if (!win) return
    win.document.write(
      `<!doctype html><html><head><title>${title}</title><style>body{margin:0;display:flex;justify-content:center;align-items:center;min-height:100vh;background:#fff}svg{max-width:100%;height:auto}</style></head><body>${svg}</body></html>`,
    )
    win.document.close()
    win.focus()
    setTimeout(() => win.print(), 200)
  }

  const handleDownloadBraille = () => {
    const title = lang === 'ar' ? 'ورقة لمسية من رسمك — EchoLab' : 'EchoLab Custom Drawn Tactile Sheet'
    const svg = buildDrawnTactileSvg(strokes, title)
    downloadSvg('echolab-drawn-tactile.svg', svg)
    announce(lang === 'ar' ? 'تم تحميل ملف الورقة اللمسية SVG.' : 'Downloaded custom tactile SVG sheet.')
  }

  const handleExplainDrawingWithAi = async () => {
    if (!strokes.length) return
    setAiBusy(true)
    try {
      // Render strokes onto a crisp white PNG for pixel vision + AI explanation
      const c = document.createElement('canvas')
      c.width = 800
      c.height = 450
      const ctx = c.getContext('2d')!
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(0, 0, c.width, c.height)
      ctx.strokeStyle = '#d1d5db'
      ctx.lineWidth = 1.5
      ctx.beginPath()
      ctx.moveTo(0, c.height / 2)
      ctx.lineTo(c.width, c.height / 2)
      ctx.moveTo(c.width / 2, 0)
      ctx.lineTo(c.width / 2, c.height)
      ctx.stroke()

      for (const st of strokes) {
        if (st.points.length < 2) continue
        ctx.save()
        ctx.strokeStyle = st.style === 'solid' ? '#111827' : '#0284c7'
        ctx.lineWidth = st.style === 'solid' ? 7 : 5
        ctx.lineCap = 'round'
        ctx.lineJoin = 'round'
        if (st.style === 'dashed') ctx.setLineDash([16, 10])
        ctx.beginPath()
        st.points.forEach((p, idx) => {
          const x = p.u * c.width
          const y = p.v * c.height
          if (idx === 0) ctx.moveTo(x, y)
          else ctx.lineTo(x, y)
        })
        ctx.stroke()
        ctx.restore()
      }

      const dataUrl = c.toDataURL('image/png')
      const pixelAnalysis = await analyzeImagePixels(dataUrl)

      const res = await fetch('/api/study', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: 'image',
          image: dataUrl,
          text: '',
          visualReport: pixelAnalysis.visualReport,
          userPrompt:
            lang === 'ar'
              ? 'هذا رسم حر رسمه المعلم أو الطالب على لوحة ارسم لتسمع. اشرح شكل الرسم وخصائصه المكانية بوضوح للطالب الكفيف.'
              : 'This is a freehand sketch drawn on the EchoLab Draw-to-Sound Pad. Describe its spatial shape, peaks/valleys, and educational meaning clearly for a blind learner.',
          apiKey: geminiKey || undefined,
          model: geminiModel || 'gemini-2.5-flash',
        }),
      })

      if (res.ok) {
        const data = (await res.json()) as Partial<StudyMaterial> & {
          category?: StudyCategory
          regions?: { id?: string; name: { en: string; ar: string }; desc: { en: string; ar: string }; x: number; y: number }[]
        }
        addMaterial({
          id: `ai-draw-${Date.now()}`,
          category: data.category ?? 'general',
          lessonType: data.lessonType ?? 'math',
          title: data.title ?? { en: 'Your Drawn Tactile Figure', ar: 'شرح رسمك اللمسي' },
          subject: data.subject ?? { en: 'Draw-to-Sound Pad', ar: 'لوحة ارسم لتسمع' },
          simpleSummary: data.simpleSummary ?? { en: '', ar: '' },
          detailedSummary: data.detailedSummary ?? data.simpleSummary ?? { en: '', ar: '' },
          readingPassage: data.readingPassage,
          keyTerms: Array.isArray(data.keyTerms) ? data.keyTerms : [],
          visualKind: 'image',
          imageUrl: dataUrl,
          imageAnalysis: pixelAnalysis,
          mathGraph: data.mathGraph,
          regions: Array.isArray(data.regions)
            ? data.regions.map((r, i) => ({
                id: r.id || `dr-${i}`,
                name: r.name,
                desc: r.desc,
                x: Math.min(96, Math.max(4, Number(r.x) || 50)),
                y: Math.min(96, Math.max(4, Number(r.y) || 50)),
                related: [],
              }))
            : [],
          quiz: Array.isArray(data.quiz) ? data.quiz : [],
        })
        recordLesson()
        setMode('study')
      }
    } finally {
      setAiBusy(false)
    }
  }

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-3 sm:p-4">
      {/* Top Toolbar: Mode (Draw vs Touch), Brush, Templates */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-border bg-background p-0.5">
            <button
              type="button"
              onClick={() => {
                setTool('draw')
                setTouchSpot(null)
              }}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors',
                tool === 'draw' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground',
              )}
            >
              <Pencil className="size-3.5" aria-hidden="true" />
              <span>{lang === 'ar' ? 'رسم بالصوت' : 'Draw with Sound'}</span>
            </button>
            <button
              type="button"
              onClick={() => setTool('touch')}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors',
                tool === 'touch' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground',
              )}
            >
              <Hand className="size-3.5" aria-hidden="true" />
              <span>{lang === 'ar' ? 'لمس وسماع الرسم' : 'Touch-to-Hear'}</span>
            </button>
          </div>

          {tool === 'draw' && (
            <div className="inline-flex rounded-lg border border-border bg-background p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setBrushStyle('solid')}
                className={cn(
                  'rounded-md px-2.5 py-1 font-medium',
                  brushStyle === 'solid' ? 'bg-amber-500/20 text-amber-300' : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {lang === 'ar' ? '━ خط متصل' : '━ Solid'}
              </button>
              <button
                type="button"
                onClick={() => setBrushStyle('dashed')}
                className={cn(
                  'rounded-md px-2.5 py-1 font-medium',
                  brushStyle === 'dashed' ? 'bg-cyan-500/20 text-cyan-300' : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {lang === 'ar' ? '╌ خط متقطع' : '╌ Dashed'}
              </button>
            </div>
          )}

          {liveHz !== null && (
            <span className="rounded-md border border-primary/40 bg-primary/10 px-2 py-0.5 font-mono text-xs text-primary" dir="ltr">
              {liveHz} Hz
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <Btn
            size="sm"
            variant="ghost"
            onClick={() => setStrokes((prev) => prev.slice(0, -1))}
            disabled={!strokes.length}
            aria-label={lang === 'ar' ? 'تراجع' : 'Undo'}
          >
            <RotateCcw className="size-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">{lang === 'ar' ? 'تراجع' : 'Undo'}</span>
          </Btn>
          <Btn
            size="sm"
            variant="ghost"
            onClick={() => {
              stopSweep()
              setStrokes([])
              setTouchSpot(null)
            }}
            disabled={!strokes.length}
            aria-label={lang === 'ar' ? 'مسح اللوحة' : 'Clear pad'}
          >
            <Trash2 className="size-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">{lang === 'ar' ? 'مسح' : 'Clear'}</span>
          </Btn>
        </div>
      </div>

      {/* Starter quick templates for instant teacher/judge demos */}
      <div className="flex flex-wrap items-center gap-1.5 text-xs">
        <span className="text-muted-foreground">{lang === 'ar' ? 'قوالب سريعة:' : 'Quick shapes:'}</span>
        {(
          [
            { id: 'wave', ar: 'موجة', en: 'Wave' },
            { id: 'mountain', ar: 'جبل وقاع', en: 'Mountain & Valley' },
            { id: 'heart', ar: 'شكل قلب', en: 'Heart' },
            { id: 'letterA', ar: 'حرف A لمسي', en: 'Tactile Letter A' },
          ] as const
        ).map((tpl) => (
          <button
            key={tpl.id}
            type="button"
            onClick={() => {
              stopSweep()
              setStrokes(makeTemplate(tpl.id))
            }}
            className="rounded-md border border-border bg-background/70 px-2.5 py-1 font-medium text-foreground transition-colors hover:border-primary hover:text-primary"
          >
            {tpl[lang]}
          </button>
        ))}
      </div>

      {/* Interactive Draw & Touch-to-Hear SVG Canvas */}
      <div dir="ltr" className="relative overflow-hidden rounded-xl border border-border bg-[#050812]">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${VW} ${VH}`}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={() => {
            handlePointerUp()
            setTouchSpot(null)
          }}
          className={cn(
            'block aspect-[1000/540] w-full touch-none select-none',
            tool === 'draw' ? 'cursor-crosshair' : 'cursor-pointer',
          )}
          role="application"
          aria-label={
            lang === 'ar'
              ? 'لوحة ارسم لتسمع اللمسية: ارسم أي منحنى أو شكل لسماعه بالصوت المكاني وطباعته لبرايل'
              : 'Draw-to-Sound Tactile Pad: draw any curve or shape to hear it in stereo and print as Braille SVG'
          }
        >
          {/* Subtle grid & axes */}
          {[0.25, 0.5, 0.75].map((f) => (
            <g key={f}>
              <line x1={f * VW} y1={0} x2={f * VW} y2={VH} stroke="rgba(148,163,184,0.12)" strokeDasharray="6 8" />
              <line x1={0} y1={f * VH} x2={VW} y2={f * VH} stroke="rgba(148,163,184,0.12)" strokeDasharray="6 8" />
            </g>
          ))}
          <text x={16} y={28} fill="rgba(148,163,184,0.5)" fontSize="16" fontFamily="monospace">
            L (Left Ear · High 880Hz)
          </text>
          <text x={VW - 16} y={28} textAnchor="end" fill="rgba(148,163,184,0.5)" fontSize="16" fontFamily="monospace">
            R (Right Ear · High 880Hz)
          </text>
          <text x={16} y={VH - 14} fill="rgba(148,163,184,0.4)" fontSize="15" fontFamily="monospace">
            Low 220Hz
          </text>

          {/* Drawn strokes */}
          {strokes.map((st) => {
            if (st.points.length < 2) return null
            const d = st.points
              .map((p, i) => `${i === 0 ? 'M' : 'L'}${(p.u * VW).toFixed(1)},${(p.v * VH).toFixed(1)}`)
              .join(' ')
            return (
              <path
                key={st.id}
                d={d}
                fill="none"
                stroke={st.style === 'solid' ? '#f59e0b' : '#38bdf8'}
                strokeWidth={st.style === 'solid' ? 7 : 5}
                strokeDasharray={st.style === 'dashed' ? '18 12' : undefined}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )
          })}

          {/* Live Stereo Sweep cursor */}
          {sweepPt && (
            <>
              <line
                x1={sweepPt.u * VW}
                y1={0}
                x2={sweepPt.u * VW}
                y2={VH}
                stroke="rgba(245,158,11,0.45)"
                strokeWidth={2}
                strokeDasharray="6 6"
              />
              <circle
                cx={sweepPt.u * VW}
                cy={sweepPt.v * VH}
                r={12}
                fill="#f59e0b"
                stroke="#ffffff"
                strokeWidth={3.5}
              />
            </>
          )}

          {/* Live Touch-to-Hear cursor */}
          {!sweepPt && touchSpot && (
            <circle
              cx={touchSpot.u * VW}
              cy={touchSpot.v * VH}
              r={14}
              fill={touchSpot.style === 'solid' ? 'rgba(245,158,11,0.35)' : 'rgba(56,189,248,0.35)'}
              stroke={touchSpot.style === 'solid' ? '#f59e0b' : '#38bdf8'}
              strokeWidth={3.5}
              strokeDasharray={touchSpot.style === 'dashed' ? '6 4' : undefined}
            />
          )}
        </svg>
      </div>

      {/* Status readout */}
      <p className="flex items-center gap-2 rounded-lg border border-primary/30 bg-primary/5 px-3 py-2 text-xs text-foreground">
        <Volume2 className="size-4 shrink-0 text-primary" aria-hidden="true" />
        <span>
          {statusText ??
            (tool === 'draw'
              ? lang === 'ar'
                ? 'ارسم بأصبعك أو الفأرة وستسمع الصوت المكاني فوراً أثناء الرسم — ثم اضغط «لمس وسماع الرسم» ليجرّبه الطالب الكفيف!'
                : 'Sketch with mouse or touch to hear real-time stereo pitch while drawing — then switch to Touch-to-Hear for blind exploration!'
              : lang === 'ar'
                ? 'وضع اللمس نشط: المساحة السوداء صامتة، والمرور فوق الخط المرسوم يُصدر نغمة متصلة ونقرة لمسية.'
                : 'Touch-to-Hear active: dark background stays silent, tracing over any drawn stroke plays stereo pitch + tactile clicks.')}
        </span>
      </p>

      {/* Primary Action Bar: Play Sweep, Print Braille, Download SVG, Explain with AI */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <div className="flex flex-wrap items-center gap-2">
          <Btn
            size="sm"
            variant={sweeping ? 'accent' : 'primary'}
            onClick={() => (sweeping ? stopSweep() : void playSweep())}
            disabled={!strokes.length}
            className="gap-1.5"
          >
            {sweeping ? <Square className="size-3.5" aria-hidden="true" /> : <Headphones className="size-3.5" aria-hidden="true" />}
            <span>
              {sweeping
                ? lang === 'ar'
                  ? 'إيقاف المسح'
                  : 'Stop Sweep'
                : lang === 'ar'
                  ? 'اسمع رسمك بالصوت المكاني'
                  : 'Play Stereo Sweep'}
            </span>
          </Btn>

          <Btn size="sm" variant="outline" onClick={handlePrintBraille} disabled={!strokes.length} className="gap-1.5">
            <Printer className="size-3.5" aria-hidden="true" />
            <span>{lang === 'ar' ? 'طباعة ورقة برايل' : 'Print Braille Sheet'}</span>
          </Btn>

          <Btn size="sm" variant="outline" onClick={handleDownloadBraille} disabled={!strokes.length} className="gap-1.5">
            <Download className="size-3.5" aria-hidden="true" />
            <span>{lang === 'ar' ? 'تحميل SVG لمسي' : 'Download Tactile SVG'}</span>
          </Btn>
        </div>

        <Btn
          size="sm"
          variant="outline"
          onClick={() => void handleExplainDrawingWithAi()}
          disabled={aiBusy || !strokes.length}
          className="gap-1.5 border-primary/45 text-primary hover:bg-primary/10"
        >
          {aiBusy ? <Loader2 className="size-3.5 animate-spin" aria-hidden="true" /> : <Sparkles className="size-3.5" aria-hidden="true" />}
          <span>{lang === 'ar' ? 'اشرح رسمي بالذكاء الاصطناعي' : 'Explain My Drawing with AI'}</span>
        </Btn>
      </div>
    </div>
  )
}
