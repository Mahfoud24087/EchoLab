'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  BookOpenCheck,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  Download,
  FunctionSquare,
  Hand,
  Headphones,
  Play,
  Square,
  Terminal,
  Volume2,
} from 'lucide-react'
import { getAudioEngine, valueToFrequency } from '@/lib/echolab/audio-engine'
import type { DiagramRegion } from '@/lib/echolab/diagrams'
import { sampleInkAt, type ImageAnalysisResult } from '@/lib/echolab/image-vision'
import { tryCompile } from '@/lib/echolab/math-eval'
import { speak, stopSpeaking } from '@/lib/echolab/speech'
import type {
  CodeLabBlueprint,
  CustomSvgShape,
  LanguageLabBlueprint,
  MathGraphBlueprint,
} from '@/lib/echolab/study-presets'
import { cn } from '@/lib/utils'
import { useStore } from './store'
import { Btn } from './ui'

/* ═══════════════════════════════════════════════════════════════════════════
   1. INTERACTIVE UPLOADED IMAGE: Image-to-Sound Curve Sweep + Touch-to-Hear Ink
   ═══════════════════════════════════════════════════════════════════════════ */

interface TouchVisual {
  u: number
  v: number
  kind: 'landmark' | 'curve' | 'red' | 'blue' | 'axis'
}

export function InteractiveImageCanvas({
  imageUrl,
  analysis,
  regions,
  activeRegionId,
  onSelectRegion,
  onExportTactile,
}: {
  imageUrl: string
  analysis?: ImageAnalysisResult
  regions: DiagramRegion[]
  activeRegionId: string
  onSelectRegion: (r: DiagramRegion) => void
  onExportTactile: () => void
}) {
  const { lang, unlockAudio, announce } = useStore()
  const imgRef = useRef<HTMLImageElement>(null)
  const rafRef = useRef<number | null>(null)
  const lastClickRef = useRef(0)
  const lastIdRef = useRef<string | null>(null)

  const [sweeping, setSweeping] = useState(false)
  const [sweepPt, setSweepPt] = useState<{ u: number; v: number } | null>(null)
  const [liveHz, setLiveHz] = useState<number | null>(null)
  const [touchSpot, setTouchSpot] = useState<TouchVisual | null>(null)
  const [touchLabel, setTouchLabel] = useState<string | null>(null)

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

  const stopTouch = useCallback(() => {
    setTouchSpot(null)
    lastIdRef.current = null
    if (!rafRef.current) getAudioEngine().release()
  }, [])

  useEffect(() => () => stopSweep(), [stopSweep])

  const playImageCurveSweep = useCallback(async () => {
    if (!analysis || !analysis.hasGraphCurve || analysis.curveTrace.length < 4) return
    await unlockAudio()
    stopSweep()
    const eng = getAudioEngine()
    const pts = analysis.curveTrace

    let minV = Infinity
    let maxV = -Infinity
    for (const p of pts) {
      if (p.v < minV) minV = p.v
      if (p.v > maxV) maxV = p.v
    }
    const spanV = Math.max(0.02, maxV - minV)

    // Detect local valley/peak (in screen coords: larger v = valley, smaller v = peak)
    const extrema: { idx: number; kind: 'min' | 'max'; fired: boolean }[] = []
    const step = Math.max(2, Math.floor(pts.length / 24))
    for (let i = step; i < pts.length - step; i++) {
      const dPrev = pts[i].v - pts[i - step].v
      const dNext = pts[i + step].v - pts[i].v
      if (dPrev > 0.015 && dNext < -0.015) {
        if (!extrema.length || i - extrema[extrema.length - 1].idx > step * 2) {
          extrema.push({ idx: i, kind: 'min', fired: false })
        }
      } else if (dPrev < -0.015 && dNext > 0.015) {
        if (!extrema.length || i - extrema[extrema.length - 1].idx > step * 2) {
          extrema.push({ idx: i, kind: 'max', fired: false })
        }
      }
    }

    const axesFeat = analysis.accentFeatures.find((f) => f.kind === 'axes')
    let crossedAxisX = false

    setSweeping(true)
    const durationMs = 4000
    const t0 = performance.now()
    let prevIdx = 0

    const frame = (now: number) => {
      const p = Math.max(0, Math.min(1, (now - t0) / durationMs))
      const fIdx = p * (pts.length - 1)
      const i0 = Math.max(0, Math.min(pts.length - 1, Math.floor(fIdx)))
      const i1 = Math.min(pts.length - 1, i0 + 1)
      const frac = fIdx - i0
      const u = pts[i0].u + (pts[i1].u - pts[i0].u) * frac
      const v = pts[i0].v + (pts[i1].v - pts[i0].v) * frac

      const pan = u * 2 - 1
      const normY = 1 - (v - minV) / spanV
      const freq = valueToFrequency(normY, false)
      eng.tone(pan, freq, { sustainMs: 220 })

      if (axesFeat && !crossedAxisX && pts[prevIdx].u < axesFeat.u && u >= axesFeat.u) {
        crossedAxisX = true
        eng.click(pan)
      }
      for (const ex of extrema) {
        if (!ex.fired && prevIdx < ex.idx && i0 >= ex.idx) {
          ex.fired = true
          eng.chime(pan, ex.kind)
        }
      }

      prevIdx = i0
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
  }, [analysis, unlockAudio, stopSweep])

  const handlePointer = (clientX: number, clientY: number, speakOut: boolean) => {
    if (sweeping) return
    const imgEl = imgRef.current
    if (!imgEl) return
    const rect = imgEl.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) return

    const u = (clientX - rect.left) / rect.width
    const v = (clientY - rect.top) / rect.height
    if (u < 0 || u > 1 || v < 0 || v > 1) {
      stopTouch()
      return
    }

    const now = performance.now()

    // 1. Check labeled regions first (exact click/hover landmark)
    let hitRegion: DiagramRegion | null = null
    let bestRegDist = 0.065
    for (const r of regions) {
      const d = Math.hypot(r.x / 100 - u, r.y / 100 - v)
      if (d < bestRegDist) {
        bestRegDist = d
        hitRegion = r
      }
    }

    if (hitRegion) {
      const ru = hitRegion.x / 100
      const rv = hitRegion.y / 100
      const pan = ru * 2 - 1
      setTouchSpot({ u: ru, v: rv, kind: 'landmark' })
      setTouchLabel(`${hitRegion.name[lang]} — ${hitRegion.desc[lang]}`)
      if (lastIdRef.current !== `reg-${hitRegion.id}` || speakOut) {
        lastIdRef.current = `reg-${hitRegion.id}`
        lastClickRef.current = now
        if (typeof navigator !== 'undefined' && 'vibrate' in navigator) navigator.vibrate?.([22, 30, 22])
        void unlockAudio().then(() => {
          const eng = getAudioEngine()
          eng.release()
          eng.click(pan)
          setTimeout(() => eng.click(pan), 55)
          eng.chime(pan, 'intersection')
        })
        if (speakOut) onSelectRegion(hitRegion)
      }
      return
    }

    // 2. Real pixel-ink Touch-to-Hear on the uploaded image itself!
    if (!analysis) {
      stopTouch()
      return
    }

    const { ink, snapU, snapV } = sampleInkAt(analysis, u, v, 3)
    if (ink === 0) {
      stopTouch()
      setTouchLabel(
        lang === 'ar'
          ? 'مساحة فارغة (صامتة) — حرّك المؤشر فوق خطوط الرسم أو المنحنى أو النقاط الملوّنة لسماعها.'
          : 'Blank background (silent) — trace along the drawn curve, colored lines, or labeled landmarks to hear them.',
      )
      return
    }

    const pan = snapU * 2 - 1
    const normY = 1 - snapV
    const freq = valueToFrequency(normY, false)

    if (ink === 1) {
      // Primary dark/high-contrast curve ink → smooth continuous tone + tactile click
      setTouchSpot({ u: snapU, v: snapV, kind: 'curve' })
      const lbl =
        lang === 'ar'
          ? `━ خط/منحنى الرسم (${Math.round(freq)} Hz · موقع ${Math.round(snapU * 100)}% أفقياً، ${Math.round((1 - snapV) * 100)}% ارتفاعاً)`
          : `━ Drawn curve ink (${Math.round(freq)} Hz · X ${Math.round(snapU * 100)}%, Height ${Math.round((1 - snapV) * 100)}%)`
      setTouchLabel(lbl)
      const entered = lastIdRef.current !== 'ink-1'
      lastIdRef.current = 'ink-1'
      void unlockAudio().then(() => {
        const eng = getAudioEngine()
        eng.tone(pan, freq, { sustainMs: 260 })
        if (entered || now - lastClickRef.current > 115) {
          lastClickRef.current = now
          eng.click(pan)
          if (typeof navigator !== 'undefined' && 'vibrate' in navigator) navigator.vibrate?.(8)
        }
      })
      if (speakOut) announce(lbl)
      return
    }

    if (ink === 2) {
      // Red/orange focal dot or highlight
      setTouchSpot({ u: snapU, v: snapV, kind: 'red' })
      const lbl =
        lang === 'ar'
          ? `● علامة ملوّنة بارزة (أحمر) عند (${Math.round(snapU * 100)}%، ${Math.round((1 - snapV) * 100)}%)`
          : `● Highlighted red marker at (${Math.round(snapU * 100)}%, ${Math.round((1 - snapV) * 100)}%)`
      setTouchLabel(lbl)
      if (lastIdRef.current !== 'ink-2' || now - lastClickRef.current > 240 || speakOut) {
        lastIdRef.current = 'ink-2'
        lastClickRef.current = now
        if (typeof navigator !== 'undefined' && 'vibrate' in navigator) navigator.vibrate?.([20, 28, 20])
        void unlockAudio().then(() => {
          const eng = getAudioEngine()
          eng.release()
          eng.click(pan)
          eng.chime(pan, 'max')
        })
        if (speakOut) announce(lbl)
      }
      return
    }

    if (ink === 3) {
      // Blue reference line (e.g. directrix d) → distinct bumpy tactile tick + pluck
      setTouchSpot({ u: snapU, v: snapV, kind: 'blue' })
      const lbl =
        lang === 'ar'
          ? `╌ خط مرجعي أزرق (${Math.round(freq)} Hz · ارتفاع ${Math.round((1 - snapV) * 100)}%)`
          : `╌ Blue reference line (${Math.round(freq)} Hz · height ${Math.round((1 - snapV) * 100)}%)`
      setTouchLabel(lbl)
      const entered = lastIdRef.current !== 'ink-3'
      lastIdRef.current = 'ink-3'
      if (entered || now - lastClickRef.current > 125 || speakOut) {
        lastClickRef.current = now
        if (typeof navigator !== 'undefined' && 'vibrate' in navigator) navigator.vibrate?.(14)
        void unlockAudio().then(() => {
          const eng = getAudioEngine()
          eng.release()
          eng.click(pan)
          eng.pluck(pan, freq, 0.14)
        })
        if (speakOut) announce(lbl)
      }
      return
    }

    // ink === 4 (axes / faint grid)
    setTouchSpot({ u: snapU, v: snapV, kind: 'axis' })
    setTouchLabel(lang === 'ar' ? '┼ محور إحداثيات / خط شبكة' : '┼ Coordinate axis / grid line')
    if (lastIdRef.current !== 'ink-4' || now - lastClickRef.current > 180) {
      lastIdRef.current = 'ink-4'
      lastClickRef.current = now
      void unlockAudio().then(() => {
        const eng = getAudioEngine()
        eng.release()
        eng.click(pan)
      })
    }
  }

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card/80 p-3 sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/40 bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary">
            <Hand className="size-3.5" aria-hidden="true" />
            {lang === 'ar' ? 'لمس صوتي حقيقي على الصورة' : 'Touch-to-Hear Image Ink'}
          </span>
          {liveHz !== null && (
            <span className="rounded-md border border-primary/40 bg-primary/10 px-2 py-0.5 font-mono text-xs text-primary" dir="ltr">
              {liveHz} Hz
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {analysis?.hasGraphCurve && (
            <Btn
              size="sm"
              variant={sweeping ? 'accent' : 'primary'}
              onClick={() => (sweeping ? stopSweep() : void playImageCurveSweep())}
              className="gap-1.5"
            >
              {sweeping ? <Square className="size-3.5" aria-hidden="true" /> : <Headphones className="size-3.5" aria-hidden="true" />}
              <span>
                {sweeping
                  ? lang === 'ar'
                    ? 'إيقاف المسح'
                    : 'Stop Sweep'
                  : lang === 'ar'
                    ? 'اسمع هذا الرسم بالصوت المكاني'
                    : 'Hear This Graph in Stereo'}
              </span>
            </Btn>
          )}
          <Btn size="sm" variant="outline" onClick={onExportTactile}>
            <Download className="size-3.5" aria-hidden="true" />
            <span>{lang === 'ar' ? 'تصدير لمسي SVG' : 'Tactile SVG'}</span>
          </Btn>
        </div>
      </div>

      {/* Exact pixel-locked interactive image stage */}
      <div className="flex justify-center overflow-hidden rounded-xl border border-border bg-[#060912] p-2">
        <div
          dir="ltr"
          onPointerMove={(e) => handlePointer(e.clientX, e.clientY, false)}
          onPointerDown={(e) => handlePointer(e.clientX, e.clientY, true)}
          onPointerLeave={stopTouch}
          className="relative inline-block max-w-full cursor-crosshair touch-none select-none"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            ref={imgRef}
            src={imageUrl}
            alt={lang === 'ar' ? 'الصورة الدراسية المرفوعة للمس الصوتي' : 'Uploaded study image for touch-to-hear exploration'}
            draggable={false}
            className="pointer-events-none block h-auto max-h-[54dvh] w-auto max-w-full rounded-lg select-none"
          />

          {/* Subtle landmark dots (only active one expands to prevent clutter) */}
          {regions.map((r) => {
            const active = activeRegionId === r.id
            return (
              <button
                key={r.id}
                type="button"
                aria-label={`${r.name[lang]}: ${r.desc[lang]}`}
                onClick={(e) => {
                  e.stopPropagation()
                  void unlockAudio().then(() => onSelectRegion(r))
                }}
                style={{ left: `${r.x}%`, top: `${r.y}%` }}
                className={cn(
                  'absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2 transition-all',
                  active
                    ? 'z-20 size-6 border-white bg-amber-500/80 shadow-[0_0_16px_rgba(245,158,11,0.95)]'
                    : 'z-10 size-3.5 border-white/90 bg-amber-400/75 hover:scale-125',
                )}
              />
            )
          })}

          {/* Live Image-to-Sound sweep cursor */}
          {sweepPt && (
            <>
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-0 bottom-0 z-20 w-0.5 -translate-x-1/2 bg-amber-400/60"
                style={{ left: `${sweepPt.u * 100}%` }}
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute z-30 size-6 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-amber-500 shadow-[0_0_20px_rgba(245,158,11,1)]"
                style={{ left: `${sweepPt.u * 100}%`, top: `${sweepPt.v * 100}%` }}
              />
            </>
          )}

          {/* Live Touch-to-Hear Ink ring */}
          {!sweepPt && touchSpot && (
            <span
              aria-hidden="true"
              className={cn(
                'pointer-events-none absolute z-30 -translate-x-1/2 -translate-y-1/2 rounded-full',
                touchSpot.kind === 'landmark' && 'size-7 border-[3px] border-amber-500 bg-amber-400/35 shadow-[0_0_18px_rgba(245,158,11,0.95)]',
                touchSpot.kind === 'curve' && 'size-5 border-2 border-amber-500 bg-amber-400/40 shadow-[0_0_14px_rgba(245,158,11,0.85)]',
                touchSpot.kind === 'red' && 'size-6 border-2 border-rose-500 bg-rose-400/35 shadow-[0_0_16px_rgba(244,63,94,0.9)]',
                touchSpot.kind === 'blue' && 'size-5 border-2 border-dashed border-cyan-500 bg-cyan-400/35 shadow-[0_0_14px_rgba(6,182,212,0.85)]',
                touchSpot.kind === 'axis' && 'size-4 border border-emerald-400 bg-emerald-400/25',
              )}
              style={{ left: `${touchSpot.u * 100}%`, top: `${touchSpot.v * 100}%` }}
            />
          )}
        </div>
      </div>

      {/* Live audio tactile readout */}
      <p className="flex items-center gap-2 rounded-lg border border-primary/30 bg-primary/5 px-3 py-2 text-xs text-foreground">
        <Volume2 className="size-4 shrink-0 text-primary" aria-hidden="true" />
        <span>
          {touchLabel ??
            (lang === 'ar'
              ? 'حرّك المؤشر فوق خطوط الرسم أو المنحنى لتسمعه بصوت متصل (المساحة الفارغة صامتة)، أو اضغط على أي نقطة لسماع شرحها.'
              : 'Trace along curves or colored lines to hear real-time spatial audio (blank background stays silent), or tap any marker to hear its explanation.')}
        </span>
      </p>

      {/* Accessible region selector pills */}
      {regions.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {regions.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => void unlockAudio().then(() => onSelectRegion(r))}
              className={cn(
                'rounded-md border px-2.5 py-1 text-xs font-medium transition-colors',
                activeRegionId === r.id
                  ? 'border-primary bg-primary/15 text-primary'
                  : 'border-border text-foreground hover:border-primary',
              )}
            >
              {r.name[lang]}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

/* ═══════════════════════════════════════════════════════════════════════════
   2. MATH GRAPH BRIDGE: Opens extracted equation directly in Math Audio & Braille SVG
   ═══════════════════════════════════════════════════════════════════════════ */

export function MathBridgeCard({ graph }: { graph: MathGraphBlueprint }) {
  const { lang, setEquation, setLabSubMode, setMode, setExportOpen } = useStore()

  const preview = useMemo(() => {
    const cf = tryCompile(graph.fExpr)
    const cg = graph.gExpr ? tryCompile(graph.gExpr) : null
    if (!cf.fn) return null
    const w = 420
    const h = 150
    const pad = 18
    const n = 90
    const xs: number[] = []
    const fs: number[] = []
    const gs: number[] = []
    let yMin = Infinity
    let yMax = -Infinity
    for (let i = 0; i <= n; i++) {
      const x = graph.xMin + (i / n) * (graph.xMax - graph.xMin)
      const y = cf.fn(x)
      xs.push(x)
      fs.push(y)
      if (Number.isFinite(y)) {
        if (y < yMin) yMin = y
        if (y > yMax) yMax = y
      }
      if (cg?.fn) {
        const gy = cg.fn(x)
        gs.push(gy)
        if (Number.isFinite(gy)) {
          if (gy < yMin) yMin = gy
          if (gy > yMax) yMax = gy
        }
      }
    }
    if (!Number.isFinite(yMin) || !Number.isFinite(yMax)) return null
    const padY = Math.max(0.5, (yMax - yMin) * 0.12)
    yMin -= padY
    yMax += padY
    const sx = (x: number) => pad + ((x - graph.xMin) / (graph.xMax - graph.xMin)) * (w - pad * 2)
    const sy = (y: number) => h - pad - ((y - yMin) / (yMax - yMin)) * (h - pad * 2)
    const build = (arr: number[]) =>
      arr
        .map((y, i) => (Number.isFinite(y) ? `${i === 0 ? 'M' : 'L'}${sx(xs[i]).toFixed(1)},${sy(y).toFixed(1)}` : ''))
        .filter(Boolean)
        .join(' ')
    return {
      w,
      h,
      pad,
      fPath: build(fs),
      gPath: gs.length ? build(gs) : '',
      zeroX: graph.xMin <= 0 && graph.xMax >= 0 ? sx(0) : null,
      zeroY: yMin <= 0 && yMax >= 0 ? sy(0) : null,
    }
  }, [graph])

  const openInMathLab = (alsoOpenExport: boolean) => {
    setEquation({
      fExpr: graph.fExpr,
      gExpr: graph.gExpr ?? '',
      xMin: graph.xMin,
      xMax: graph.xMax,
      presetId: null,
    })
    setLabSubMode('equations')
    setMode('lab')
    if (alsoOpenExport) {
      setTimeout(() => setExportOpen(true), 120)
    }
  }

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-primary/45 bg-gradient-to-br from-primary/10 via-card to-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <FunctionSquare className="size-4 text-primary" aria-hidden="true" />
          <span className="text-sm font-bold text-foreground">
            {lang === 'ar' ? 'المعادلة المستخرجة جاهزة لمختبر الصوت المكاني وبرايل' : 'Extracted Equation Ready for Spatial Audio & Braille'}
          </span>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/40 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] text-emerald-400">
          <CheckCircle2 className="size-3" aria-hidden="true" />
          {lang === 'ar' ? 'تم التحقق رياضياً' : 'Verified Formula'}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2 font-mono text-xs" dir="ltr">
        <span className="rounded-lg border border-primary/40 bg-background px-2.5 py-1 text-primary">
          f(x) = {graph.fExpr}
        </span>
        {graph.gExpr && (
          <span className="rounded-lg border border-accent/40 bg-background px-2.5 py-1 text-accent">
            g(x) = {graph.gExpr}
          </span>
        )}
        <span className="text-muted-foreground">
          x ∈ [{graph.xMin}, {graph.xMax}]
        </span>
      </div>

      {preview && (
        <svg viewBox={`0 0 ${preview.w} ${preview.h}`} className="h-36 w-full rounded-xl border border-border bg-[#050812]" aria-hidden="true">
          {preview.zeroY !== null && (
            <line x1={preview.pad} y1={preview.zeroY} x2={preview.w - preview.pad} y2={preview.zeroY} stroke="rgba(255,255,255,0.18)" strokeDasharray="4 4" />
          )}
          {preview.zeroX !== null && (
            <line x1={preview.zeroX} y1={preview.pad} x2={preview.zeroX} y2={preview.h - preview.pad} stroke="rgba(255,255,255,0.18)" strokeDasharray="4 4" />
          )}
          <path d={preview.fPath} fill="none" stroke="#f59e0b" strokeWidth="3.5" strokeLinecap="round" />
          {preview.gPath && <path d={preview.gPath} fill="none" stroke="#38bdf8" strokeWidth="2.5" strokeDasharray="7 5" />}
        </svg>
      )}

      <div className="flex flex-wrap gap-2">
        <Btn size="sm" variant="primary" onClick={() => openInMathLab(false)} className="gap-1.5">
          <Headphones className="size-4" aria-hidden="true" />
          <span>{lang === 'ar' ? 'افتح في مختبر صوت الرياضيات' : 'Open in Math Audio Lab'}</span>
        </Btn>
        <Btn size="sm" variant="outline" onClick={() => openInMathLab(true)} className="gap-1.5">
          <Download className="size-4" aria-hidden="true" />
          <span>{lang === 'ar' ? 'طباعة ولمس ورقة برايل SVG' : 'Touch & Print Tactile Braille SVG'}</span>
        </Btn>
      </div>
    </div>
  )
}

/* ═══════════════════════════════════════════════════════════════════════════
   3. DESIGNED HUMAN BRAIN SVG + UNIVERSAL AI VECTOR DIAGRAM RENDERER
   ═══════════════════════════════════════════════════════════════════════════ */

export function BrainSvg({ active, onPick }: { active: string; onPick: (id: string) => void }) {
  const lobeCls = (id: string, baseFill: string, baseStroke: string) =>
    cn(
      'cursor-pointer transition-all duration-200',
      active === id ? 'fill-primary/35 stroke-primary' : `${baseFill} ${baseStroke} hover:opacity-90`,
    )
  return (
    <g>
      {/* Soft anatomical aura */}
      <ellipse cx={500} cy={265} rx={360} ry={215} fill="rgba(56,189,248,0.04)" stroke="rgba(148,163,184,0.16)" strokeDasharray="8 8" />

      {/* Brainstem (bottom center-right) */}
      <path
        d="M500,370 C495,425 502,475 516,515 L574,515 C566,472 566,422 586,375 Z"
        className={lobeCls('brainstem', 'fill-slate-400/20', 'stroke-slate-400')}
        strokeWidth={active === 'brainstem' ? 5 : 3}
        onPointerDown={() => onPick('brainstem')}
      />

      {/* Cerebellum (ribbed oval lower-right) */}
      <g onPointerDown={() => onPick('cerebellum')} className="cursor-pointer">
        <path
          d="M585,355 C655,342 760,362 778,418 C786,456 715,478 642,462 C602,452 574,422 575,382 Z"
          className={lobeCls('cerebellum', 'fill-rose-400/20', 'stroke-rose-400')}
          strokeWidth={active === 'cerebellum' ? 5 : 3}
        />
        <path d="M602,388 Q680,378 755,402" fill="none" stroke="rgba(251,113,133,0.55)" strokeWidth={2.5} />
        <path d="M598,414 Q678,408 758,426" fill="none" stroke="rgba(251,113,133,0.55)" strokeWidth={2.5} />
        <path d="M615,438 Q678,438 732,448" fill="none" stroke="rgba(251,113,133,0.55)" strokeWidth={2.5} />
      </g>

      {/* Frontal Lobe (left-front) */}
      <g onPointerDown={() => onPick('frontal')} className="cursor-pointer">
        <path
          d="M178,275 C168,175 245,86 382,72 C448,66 492,76 518,98 C492,162 478,220 468,280 C395,294 315,316 242,326 C202,324 182,306 178,275 Z"
          className={lobeCls('frontal', 'fill-amber-400/18', 'stroke-amber-400')}
          strokeWidth={active === 'frontal' ? 5 : 3}
        />
        {/* Cortical folds */}
        <path d="M235,175 Q305,148 365,178" fill="none" stroke="rgba(251,191,36,0.45)" strokeWidth={3} strokeLinecap="round" />
        <path d="M218,238 Q295,212 385,235" fill="none" stroke="rgba(251,191,36,0.45)" strokeWidth={3} strokeLinecap="round" />
      </g>

      {/* Parietal Lobe (upper back-center) */}
      <g onPointerDown={() => onPick('parietal')} className="cursor-pointer">
        <path
          d="M518,98 C590,72 688,92 752,155 C725,205 696,246 668,284 C598,278 532,276 468,280 C478,220 492,162 518,98 Z"
          className={lobeCls('parietal', 'fill-cyan-400/18', 'stroke-cyan-400')}
          strokeWidth={active === 'parietal' ? 5 : 3}
        />
        <path d="M538,158 Q610,136 680,175" fill="none" stroke="rgba(56,189,248,0.45)" strokeWidth={3} strokeLinecap="round" />
        <path d="M518,222 Q595,205 656,232" fill="none" stroke="rgba(56,189,248,0.45)" strokeWidth={3} strokeLinecap="round" />
      </g>

      {/* Occipital Lobe (far right-back) */}
      <g onPointerDown={() => onPick('occipital')} className="cursor-pointer">
        <path
          d="M752,155 C818,205 842,278 815,342 C798,376 765,382 720,362 C698,342 680,314 668,284 C696,246 725,205 752,155 Z"
          className={lobeCls('occipital', 'fill-violet-400/20', 'stroke-violet-400')}
          strokeWidth={active === 'occipital' ? 5 : 3}
        />
        <path d="M726,255 Q772,248 796,288" fill="none" stroke="rgba(167,139,250,0.45)" strokeWidth={3} strokeLinecap="round" />
      </g>

      {/* Temporal Lobe (lower center) */}
      <g onPointerDown={() => onPick('temporal')} className="cursor-pointer">
        <path
          d="M348,298 C425,274 555,272 668,284 C682,318 690,348 646,374 C568,402 456,404 378,372 C340,355 326,320 348,298 Z"
          className={lobeCls('temporal', 'fill-emerald-400/18', 'stroke-emerald-400')}
          strokeWidth={active === 'temporal' ? 5 : 3}
        />
        <path d="M398,334 Q492,318 608,338" fill="none" stroke="rgba(52,211,153,0.45)" strokeWidth={3} strokeLinecap="round" />
      </g>
    </g>
  )
}

export function CustomVectorSvg({
  shapes,
  active,
  onPick,
}: {
  shapes: CustomSvgShape[]
  active: string
  onPick: (id: string) => void
}) {
  return (
    <g>
      {shapes.map((s, idx) => {
        const isActive = !!s.regionId && s.regionId === active
        const stroke = isActive ? '#f59e0b' : s.stroke ?? '#38bdf8'
        const fill = isActive ? 'rgba(245,158,11,0.28)' : s.fill ?? 'rgba(56,189,248,0.14)'
        const strokeWidth = isActive ? Math.max(4, (s.strokeWidth ?? 3) + 2) : s.strokeWidth ?? 3
        const common = {
          fill,
          stroke,
          strokeWidth,
          strokeDasharray: s.dash,
          className: s.regionId ? 'cursor-pointer transition-all duration-150' : undefined,
          onPointerDown: s.regionId ? () => onPick(s.regionId!) : undefined,
        }
        if (s.type === 'path' && s.d) return <path key={idx} d={s.d} {...common} strokeLinecap="round" strokeLinejoin="round" />
        if (s.type === 'ellipse')
          return <ellipse key={idx} cx={s.cx ?? 500} cy={s.cy ?? 270} rx={s.rx ?? 120} ry={s.ry ?? 70} {...common} />
        if (s.type === 'circle') return <circle key={idx} cx={s.cx ?? 500} cy={s.cy ?? 270} r={s.r ?? 50} {...common} />
        if (s.type === 'rect')
          return (
            <rect
              key={idx}
              x={s.x ?? 200}
              y={s.y ?? 140}
              width={s.width ?? 180}
              height={s.height ?? 100}
              rx={14}
              {...common}
            />
          )
        if (s.type === 'line')
          return (
            <line
              key={idx}
              x1={s.x1 ?? 100}
              y1={s.y1 ?? 270}
              x2={s.x2 ?? 900}
              y2={s.y2 ?? 270}
              {...common}
              fill="none"
              strokeLinecap="round"
            />
          )
        if (s.type === 'polygon' && s.points) return <polygon key={idx} points={s.points} {...common} />
        return null
      })}
    </g>
  )
}

/* ═══════════════════════════════════════════════════════════════════════════
   4. INTERACTIVE AUDIO CODE WALKTHROUGH STUDIO (for CS & Programming topics)
   ═══════════════════════════════════════════════════════════════════════════ */

export function CodeStudioCard({ codeLab }: { codeLab: CodeLabBlueprint }) {
  const { lang, speechRate, unlockAudio } = useStore()
  const [activeStep, setActiveStep] = useState(0)
  const [playingWalkthrough, setPlayingWalkthrough] = useState(false)
  const [copied, setCopied] = useState(false)
  const cancelRef = useRef(false)

  const lines = useMemo(() => codeLab.code.replace(/\r\n/g, '\n').split('\n'), [codeLab.code])
  const steps = codeLab.steps.length ? codeLab.steps : []
  const currentStep = steps[activeStep] ?? null

  const playStep = useCallback(
    async (idx: number) => {
      const step = steps[idx]
      if (!step) return
      setActiveStep(idx)
      await unlockAudio()
      const eng = getAudioEngine()
      const pan = steps.length > 1 ? (idx / (steps.length - 1)) * 1.4 - 0.7 : 0
      const normY = 1 - Math.min(1, (step.lineStart - 1) / Math.max(1, lines.length))
      eng.pluck(pan, valueToFrequency(normY, true), 0.34)
      await speak(`${step.title[lang]}. ${step.explanation[lang]}`, lang, { rate: speechRate })
    },
    [steps, lines.length, unlockAudio, lang, speechRate],
  )

  const toggleWalkthrough = async () => {
    if (playingWalkthrough) {
      cancelRef.current = true
      stopSpeaking()
      setPlayingWalkthrough(false)
      return
    }
    cancelRef.current = false
    setPlayingWalkthrough(true)
    for (let i = 0; i < steps.length; i++) {
      if (cancelRef.current) break
      await playStep(i)
    }
    setPlayingWalkthrough(false)
  }

  useEffect(() => {
    return () => {
      cancelRef.current = true
    }
  }, [])

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(codeLab.code)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      /* ignore */
    }
  }

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-cyan-500/40 bg-[#080d18] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 pb-3">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-md border border-cyan-500/40 bg-cyan-500/15 px-2 py-0.5 font-mono text-[11px] font-bold uppercase text-cyan-300">
            <Code2 className="size-3.5" aria-hidden="true" />
            {codeLab.language || 'CODE'}
          </span>
          <h3 className="text-sm font-bold text-foreground">{codeLab.title[lang]}</h3>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {steps.length > 0 && (
            <Btn size="sm" variant={playingWalkthrough ? 'accent' : 'primary'} onClick={() => void toggleWalkthrough()} className="gap-1.5">
              {playingWalkthrough ? <Square className="size-3.5" aria-hidden="true" /> : <Play className="size-3.5" aria-hidden="true" />}
              <span>
                {playingWalkthrough
                  ? lang === 'ar'
                    ? 'إيقاف الشرح الصوتي'
                    : 'Stop Walkthrough'
                  : lang === 'ar'
                    ? 'شرح صوتي سطراً بسطر'
                    : 'Audio Line-by-Line'}
              </span>
            </Btn>
          )}
          <Btn size="sm" variant="outline" onClick={() => void copyCode()} className="gap-1.5">
            {copied ? <Check className="size-3.5 text-emerald-400" aria-hidden="true" /> : <Copy className="size-3.5" aria-hidden="true" />}
            <span>{copied ? (lang === 'ar' ? 'تم النسخ' : 'Copied') : lang === 'ar' ? 'نسخ الكود' : 'Copy'}</span>
          </Btn>
        </div>
      </div>

      {/* Line-numbered code editor panel (always LTR) */}
      <div dir="ltr" className="overflow-x-auto rounded-xl border border-slate-800 bg-[#050811] p-3 font-mono text-xs leading-6 sm:text-sm">
        {lines.map((line, i) => {
          const lineNum = i + 1
          const highlighted = currentStep && lineNum >= currentStep.lineStart && lineNum <= currentStep.lineEnd
          return (
            <div
              key={i}
              onClick={() => {
                const matchIdx = steps.findIndex((s) => lineNum >= s.lineStart && lineNum <= s.lineEnd)
                if (matchIdx >= 0) void playStep(matchIdx)
              }}
              className={cn(
                'flex cursor-pointer gap-3 rounded px-2 transition-colors',
                highlighted ? 'border-l-2 border-amber-400 bg-amber-500/15 text-amber-100' : 'text-slate-300 hover:bg-slate-800/60',
              )}
            >
              <span className="w-6 shrink-0 select-none text-right text-slate-500">{lineNum}</span>
              <span className="whitespace-pre">{line || ' '}</span>
            </div>
          )
        })}
      </div>

      {/* Active step explanation banner */}
      {currentStep && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-3.5 py-2.5">
          <div className="flex items-center justify-between gap-2 text-xs font-bold text-amber-300">
            <span>{currentStep.title[lang]}</span>
            <span className="font-mono text-[11px]" dir="ltr">
              L{currentStep.lineStart}
              {currentStep.lineEnd > currentStep.lineStart ? `–${currentStep.lineEnd}` : ''}
            </span>
          </div>
          <p className="mt-1 text-xs leading-relaxed text-foreground sm:text-sm">{currentStep.explanation[lang]}</p>
        </div>
      )}

      {/* Interactive step pills */}
      {steps.length > 0 && (
        <div className="grid gap-1.5 sm:grid-cols-2">
          {steps.map((s, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => void playStep(idx)}
              className={cn(
                'flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-start text-xs transition-colors',
                activeStep === idx
                  ? 'border-primary bg-primary/15 font-semibold text-primary'
                  : 'border-border bg-card/60 text-foreground hover:border-primary',
              )}
            >
              <span className="truncate">
                {idx + 1}. {s.title[lang]}
              </span>
              <Volume2 className="size-3.5 shrink-0 opacity-75" aria-hidden="true" />
            </button>
          ))}
        </div>
      )}

      {/* Sample output terminal */}
      {codeLab.sampleOutput && (
        <div dir="ltr" className="rounded-xl border border-emerald-500/30 bg-emerald-950/20 px-3 py-2 font-mono text-xs text-emerald-300">
          <div className="mb-1 flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-emerald-400/80">
            <Terminal className="size-3.5" aria-hidden="true" />
            <span>Output</span>
          </div>
          <pre className="whitespace-pre-wrap">{codeLab.sampleOutput}</pre>
        </div>
      )}
    </div>
  )
}

/* ═══════════════════════════════════════════════════════════════════════════
   5. LANGUAGE, POETRY & LITERATURE SPOTLIGHT STUDIO
   ═══════════════════════════════════════════════════════════════════════════ */

export function LanguageStudioCard({ languageLab }: { languageLab: LanguageLabBlueprint }) {
  const { lang, speechRate, unlockAudio } = useStore()
  const [activeIdx, setActiveIdx] = useState<number | null>(null)

  const speakLine = async (idx: number) => {
    const item = languageLab.lines[idx]
    if (!item) return
    setActiveIdx(idx)
    await unlockAudio()
    const pan = languageLab.lines.length > 1 ? (idx / (languageLab.lines.length - 1)) * 1.2 - 0.6 : 0
    getAudioEngine().pluck(pan, 440, 0.22)
    void speak(`${item.original}. ${item.meaning[lang]}`, lang, { rate: speechRate })
  }

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-amber-500/35 bg-card/90 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2.5">
        <span className="inline-flex items-center gap-1.5 text-sm font-bold text-primary">
          <BookOpenCheck className="size-4" aria-hidden="true" />
          {lang === 'ar' ? 'تحليل النص والأبيات واللغة سطراً بسطر' : 'Line-by-Line Literature & Language Breakdown'}
        </span>
        {languageLab.authorOrSource && (
          <span className="rounded-full border border-primary/40 bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary">
            {languageLab.authorOrSource[lang]}
          </span>
        )}
      </div>

      <div className="flex flex-col gap-2">
        {languageLab.lines.map((item, idx) => (
          <button
            key={idx}
            type="button"
            onClick={() => void speakLine(idx)}
            className={cn(
              'flex flex-col gap-1.5 rounded-xl border p-3 text-start transition-colors',
              activeIdx === idx ? 'border-primary bg-primary/10' : 'border-border bg-background/60 hover:border-primary/60',
            )}
          >
            <div className="flex items-start justify-between gap-2">
              <p className="text-sm font-bold leading-relaxed text-foreground sm:text-base">{item.original}</p>
              <Volume2 className="mt-1 size-4 shrink-0 text-primary" aria-hidden="true" />
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">{item.meaning[lang]}</p>
            {item.note?.[lang] && (
              <span className="w-fit rounded-md border border-accent/35 bg-accent/10 px-2 py-0.5 text-[11px] text-accent">
                {item.note[lang]}
              </span>
            )}
          </button>
        ))}
      </div>
    </div>
  )
}
