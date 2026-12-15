'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Download, Printer, Volume2, X } from 'lucide-react'
import { getAudioEngine, valueToFrequency } from '@/lib/echolab/audio-engine'
import { chartLabel } from '@/lib/echolab/qa'
import {
  DEFAULT_TACTILE_OPTIONS,
  downloadSvg,
  TACTILE_MARGIN,
  tactileDims,
  tactileSvg,
  type TactileOptions,
} from '@/lib/echolab/tactile'
import { cn } from '@/lib/utils'
import { Btn, Segmented } from './ui'
import { useStore } from './store'
import { useSnapshot } from './use-snapshot'

interface ActiveSpot {
  svgX: number
  svgY: number
  style: 'landmark' | 'solid' | 'dashed'
}

interface ClosestHit {
  dist: number
  px: number
  py: number
  x: number
  y: number
}

function closestOnCurve(
  svgX: number,
  svgY: number,
  xs: number[],
  ys: number[],
  xToPx: (x: number) => number,
  yToPx: (y: number) => number,
): ClosestHit | null {
  let bestDistSq = Infinity
  let best: Omit<ClosestHit, 'dist'> | null = null
  for (let i = 0; i < xs.length - 1; i++) {
    const y1 = ys[i]
    const y2 = ys[i + 1]
    if (!Number.isFinite(y1) || !Number.isFinite(y2)) continue
    const ax = xToPx(xs[i])
    const ay = yToPx(y1)
    const bx = xToPx(xs[i + 1])
    const by = yToPx(y2)
    const dx = bx - ax
    const dy = by - ay
    const lenSq = dx * dx + dy * dy
    const t = lenSq > 0 ? Math.max(0, Math.min(1, ((svgX - ax) * dx + (svgY - ay) * dy) / lenSq)) : 0
    const px = ax + t * dx
    const py = ay + t * dy
    const dSq = (svgX - px) * (svgX - px) + (svgY - py) * (svgY - py)
    if (dSq < bestDistSq) {
      bestDistSq = dSq
      best = { px, py, x: xs[i] + t * (xs[i + 1] - xs[i]), y: y1 + t * (y2 - y1) }
    }
  }
  return best ? { dist: Math.sqrt(bestDistSq), ...best } : null
}

export function TactileExportModal() {
  const { t, lang, mode, exportOpen, setExportOpen, unlockAudio, announce } = useStore()
  const snapshot = useSnapshot()
  const ref = useRef<HTMLDialogElement>(null)
  const imgRef = useRef<HTMLImageElement>(null)
  const [opts, setOpts] = useState<TactileOptions>(DEFAULT_TACTILE_OPTIONS)
  const [touchedLabel, setTouchedLabel] = useState<string | null>(null)
  const [activeSpot, setActiveSpot] = useState<ActiveSpot | null>(null)
  const lastClickSoundRef = useRef(0)
  const lastIdRef = useRef<string | null>(null)

  const stopTouch = useCallback(() => {
    setActiveSpot(null)
    lastIdRef.current = null
    getAudioEngine().release()
  }, [])

  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (exportOpen && !d.open) d.showModal()
    if (!exportOpen && d.open) {
      stopTouch()
      d.close()
    }
  }, [exportOpen, stopTouch])

  useEffect(() => () => stopTouch(), [stopTouch])

  const { W, H } = useMemo(() => tactileDims(opts.paper), [opts.paper])
  const svg = useMemo(() => (exportOpen ? tactileSvg(snapshot, opts) : ''), [exportOpen, snapshot, opts])
  const previewSrc = useMemo(() => (svg ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}` : ''), [svg])

  const handleTouch = (clientX: number, clientY: number, speakOut: boolean) => {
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

    const svgX = u * W
    const svgY = v * H
    const now = performance.now()
    const M = TACTILE_MARGIN
    const plotW = W - M.l - M.r
    const plotH = H - M.t - M.b
    const large = opts.markerSize === 'large'

    // ── 1) EQUATIONS & QUIZ MODE ────────────────────────────────────────────
    if ((snapshot.mode === 'equations' || snapshot.mode === 'quiz') && snapshot.eq.sampled) {
      const { xMin, xMax, fExpr, gExpr, sampled, landmarks } = snapshot.eq
      const { xs, f, g, yMin, yMax } = sampled
      const xSpan = Math.max(0.001, xMax - xMin)
      const ySpan = Math.max(0.001, yMax - yMin)
      const xToPx = (x: number) => M.l + ((x - xMin) / xSpan) * plotW
      const yToPx = (y: number) => M.t + (1 - (y - yMin) / ySpan) * plotH

      // (a) Check visible landmarks first (matching tactile.ts: excludes yIntercept)
      const lmRadius = large ? 44 : 34
      let nearestLm: {
        id: string
        px: number
        py: number
        pan: number
        chimeKind: 'max' | 'min' | 'intersection' | 'other'
        label: string
      } | null = null
      let bestLmDist = lmRadius

      landmarks
        .filter((l) => l.kind !== 'yIntercept')
        .forEach((lm, idx) => {
          const lx = xToPx(lm.x)
          const ly = yToPx(lm.y)
          const d = Math.hypot(svgX - lx, svgY - ly)
          if (d < bestLmDist) {
            bestLmDist = d
            const symbol =
              lm.kind === 'max' ? '▲' : lm.kind === 'min' ? '▽' : lm.kind === 'intersection' ? '■' : '○'
            const kindLabel =
              lm.kind === 'max'
                ? lang === 'ar'
                  ? 'قمة'
                  : 'Peak'
                : lm.kind === 'min'
                  ? lang === 'ar'
                    ? 'قاع'
                    : 'Valley'
                  : lm.kind === 'intersection'
                    ? lang === 'ar'
                      ? 'تقاطع'
                      : 'Intersection'
                    : lang === 'ar'
                      ? 'جذر (تقاطع مع الصفر)'
                      : 'Zero crossing'
            const pan = ((lm.x - xMin) / xSpan) * 2 - 1
            nearestLm = {
              id: `lm-${idx}`,
              px: lx,
              py: ly,
              pan,
              chimeKind: lm.kind === 'max' || lm.kind === 'min' || lm.kind === 'intersection' ? lm.kind : 'other',
              label: `${symbol} ${kindLabel} (x = ${lm.x.toFixed(2)}, y = ${lm.y.toFixed(2)})`,
            }
          }
        })

      if (nearestLm) {
        const hit = nearestLm as {
          id: string
          px: number
          py: number
          pan: number
          chimeKind: 'max' | 'min' | 'intersection' | 'other'
          label: string
        }
        setActiveSpot({ svgX: hit.px, svgY: hit.py, style: 'landmark' })
        setTouchedLabel(hit.label)
        if (lastIdRef.current !== hit.id || speakOut) {
          lastIdRef.current = hit.id
          lastClickSoundRef.current = now
          if (typeof navigator !== 'undefined' && 'vibrate' in navigator) navigator.vibrate?.([22, 30, 22])
          void unlockAudio().then(() => {
            const eng = getAudioEngine()
            eng.release()
            eng.click(hit.pan)
            setTimeout(() => eng.click(hit.pan), 55)
            eng.chime(hit.pan, hit.chimeKind)
          })
          if (speakOut) announce(hit.label)
        }
        return
      }

      // (b) Check true 2D distance to solid parabola f(x) and dashed line g(x)
      const curveHitPx = 30
      const hitF = closestOnCurve(svgX, svgY, xs, f, xToPx, yToPx)
      const hitG = g ? closestOnCurve(svgX, svgY, xs, g, xToPx, yToPx) : null
      const onF = hitF !== null && hitF.dist <= curveHitPx
      const onG = hitG !== null && hitG.dist <= curveHitPx

      // Prefer solid curve f(x) whenever touching it or closer than g(x)
      if (onF && (!onG || hitF!.dist <= hitG!.dist + 6)) {
        const pt = hitF!
        const pan = ((pt.x - xMin) / xSpan) * 2 - 1
        const normY = (pt.y - yMin) / ySpan
        const freq = valueToFrequency(normY, false)
        const label =
          lang === 'ar'
            ? `━ المنحنى المتصل f(x) = ${fExpr} · (x = ${pt.x.toFixed(2)}, y = ${pt.y.toFixed(2)})`
            : `━ Solid curve f(x) = ${fExpr} · (x = ${pt.x.toFixed(2)}, y = ${pt.y.toFixed(2)})`
        setActiveSpot({ svgX: pt.px, svgY: pt.py, style: 'solid' })
        setTouchedLabel(label)
        const enteredCurve = lastIdRef.current !== 'curve-f'
        lastIdRef.current = 'curve-f'
        void unlockAudio().then(() => {
          const eng = getAudioEngine()
          // Smooth continuous gliding pitch matching exact y value of f(x)
          eng.tone(pan, freq, { sustainMs: 280 })
          if (enteredCurve || now - lastClickSoundRef.current > 115) {
            lastClickSoundRef.current = now
            eng.click(pan)
            if (typeof navigator !== 'undefined' && 'vibrate' in navigator) navigator.vibrate?.(8)
          }
        })
        if (speakOut) announce(label)
        return
      }

      if (onG) {
        const pt = hitG!
        const pan = ((pt.x - xMin) / xSpan) * 2 - 1
        const normY = (pt.y - yMin) / ySpan
        const freq = valueToFrequency(normY, false)
        const label =
          lang === 'ar'
            ? `╌ الخط المتقطع g(x) = ${gExpr} · (x = ${pt.x.toFixed(2)}, y = ${pt.y.toFixed(2)})`
            : `╌ Dashed line g(x) = ${gExpr} · (x = ${pt.x.toFixed(2)}, y = ${pt.y.toFixed(2)})`
        setActiveSpot({ svgX: pt.px, svgY: pt.py, style: 'dashed' })
        setTouchedLabel(label)
        const enteredCurve = lastIdRef.current !== 'curve-g'
        lastIdRef.current = 'curve-g'
        if (enteredCurve || now - lastClickSoundRef.current > 120 || speakOut) {
          lastClickSoundRef.current = now
          if (typeof navigator !== 'undefined' && 'vibrate' in navigator) navigator.vibrate?.(14)
          void unlockAudio().then(() => {
            const eng = getAudioEngine()
            eng.release()
            // Distinct bumpy/intermittent acoustic texture for dashed line g(x)
            eng.click(pan)
            eng.pluck(pan, freq, 0.13)
          })
        }
        if (speakOut) announce(label)
        return
      }

      // (c) Blank white paper — stay completely silent!
      stopTouch()
      setTouchedLabel(
        lang === 'ar'
          ? 'ورقة بيضاء فارغة (صامتة) — مرّر المؤشر فوق المنحنى الأسود المتصل f(x) أو الخط المتقطع g(x) أو النقاط البارزة للمسها.'
          : 'Blank white paper (silent) — trace along the bold curve f(x), dashed g(x), or markers to feel them by sound.',
      )
      return
    }

    // ── 2) CHARTS MODE ──────────────────────────────────────────────────────
    if (snapshot.mode === 'charts' && snapshot.dataset.points.length > 0) {
      const d = snapshot.dataset
      const vals = d.points.map((p) => p.value)
      const yMin = Math.min(0, ...vals)
      const yMax = Math.max(...vals) * 1.08
      const ySpan = Math.max(0.001, yMax - yMin)
      const n = d.points.length
      const yToPx = (y: number) => M.t + (1 - (y - yMin) / ySpan) * plotH

      if (d.type === 'bar') {
        const bw = plotW / n
        for (let i = 0; i < n; i++) {
          const p = d.points[i]
          const bx = M.l + i * bw + bw * 0.15
          const by = yToPx(p.value)
          const bWidth = bw * 0.7
          const bBottom = yToPx(yMin)
          if (svgX >= bx && svgX <= bx + bWidth && svgY >= by - 14 && svgY <= bBottom) {
            const cx = bx + bWidth / 2
            const pan = ((cx - M.l) / plotW) * 2 - 1
            const normY = (p.value - yMin) / ySpan
            const label = `${chartLabel(p.label, lang)}: ${p.value}${d.unit ? ` ${d.unit}` : ''}`
            setActiveSpot({ svgX: cx, svgY: by, style: 'solid' })
            setTouchedLabel(label)
            if (lastIdRef.current !== `bar-${i}` || speakOut) {
              lastIdRef.current = `bar-${i}`
              if (typeof navigator !== 'undefined' && 'vibrate' in navigator) navigator.vibrate?.(16)
              void unlockAudio().then(() => {
                const eng = getAudioEngine()
                eng.click(pan)
                eng.pluck(pan, valueToFrequency(normY, false), 0.25)
              })
              if (speakOut) announce(label)
            }
            return
          }
        }
        stopTouch()
        return
      } else {
        const xToPx = (i: number) => M.l + (i / Math.max(1, n - 1)) * plotW
        const idxs = d.points.map((_, i) => i)
        const hit = closestOnCurve(svgX, svgY, idxs, vals, xToPx, yToPx)
        if (hit && hit.dist <= 30) {
          const nearIdx = Math.round(hit.x)
          const p = d.points[Math.max(0, Math.min(n - 1, nearIdx))]
          const pan = ((hit.px - M.l) / plotW) * 2 - 1
          const normY = (hit.y - yMin) / ySpan
          const label = `${chartLabel(p.label, lang)}: ${hit.y.toFixed(1)}${d.unit ? ` ${d.unit}` : ''}`
          setActiveSpot({ svgX: hit.px, svgY: hit.py, style: 'solid' })
          setTouchedLabel(label)
          void unlockAudio().then(() => {
            const eng = getAudioEngine()
            eng.tone(pan, valueToFrequency(normY, false), { sustainMs: 260 })
            if (now - lastClickSoundRef.current > 115) {
              lastClickSoundRef.current = now
              eng.click(pan)
            }
          })
          if (speakOut) announce(label)
          return
        }
        stopTouch()
        return
      }
    }

    // ── 3) DIAGRAMS MODE ────────────────────────────────────────────────────
    if (snapshot.diagram.regions.length > 0) {
      const sx = (x: number) => 80 + (x / 100) * (W - 160)
      const sy = (y: number) => 110 + (y / 100) * (H - 300)
      const hitRad = (large ? 42 : 34) + 18
      let nearestRegion: { id: string; px: number; py: number; pan: number; normY: number; label: string } | null = null
      let minDist = hitRad

      snapshot.diagram.regions.forEach((r) => {
        const rx = sx(r.x)
        const ry = sy(r.y)
        const d = Math.hypot(svgX - rx, svgY - ry)
        if (d < minDist) {
          minDist = d
          nearestRegion = {
            id: r.id,
            px: rx,
            py: ry,
            pan: (r.x / 100) * 2 - 1,
            normY: 1 - r.y / 100,
            label: `${r.name[lang]} — ${r.desc[lang]}`,
          }
        }
      })

      if (nearestRegion) {
        const reg = nearestRegion as { id: string; px: number; py: number; pan: number; normY: number; label: string }
        setActiveSpot({ svgX: reg.px, svgY: reg.py, style: 'landmark' })
        setTouchedLabel(reg.label)
        if (lastIdRef.current !== reg.id || speakOut) {
          lastIdRef.current = reg.id
          if (typeof navigator !== 'undefined' && 'vibrate' in navigator) navigator.vibrate?.([18, 25, 18])
          void unlockAudio().then(() => {
            const eng = getAudioEngine()
            eng.click(reg.pan)
            eng.pluck(reg.pan, valueToFrequency(reg.normY, false), 0.28)
          })
          if (speakOut) announce(reg.label)
        }
        return
      }

      stopTouch()
    }
  }

  const handlePrint = () => {
    if (!svg) return
    const win = window.open('', '_blank', 'width=1000,height=800')
    if (!win) return
    win.document.write(
      `<!doctype html><html><head><title>${t.tactilePreviewTitle}</title><style>body{margin:0;display:flex;justify-content:center;align-items:center;min-height:100vh;background:#fff}svg{max-width:100%;height:auto}</style></head><body>${svg}</body></html>`,
    )
    win.document.close()
    win.focus()
    setTimeout(() => win.print(), 200)
  }

  return (
    <dialog
      ref={ref}
      onClose={() => {
        stopTouch()
        setExportOpen(false)
      }}
      aria-labelledby="tactile-modal-title"
      className="m-auto max-h-[92dvh] w-[min(94vw,46rem)] overflow-y-auto rounded-xl border border-border bg-card p-0 text-foreground backdrop:bg-curtain/75"
    >
      <div className="flex flex-col gap-4 p-5">
        <div className="flex items-center justify-between gap-3 border-b border-border pb-3">
          <h2 id="tactile-modal-title" className="text-lg font-semibold">
            {t.tactilePreviewTitle}
          </h2>
          <Btn
            size="sm"
            variant="ghost"
            aria-label={t.close}
            onClick={() => {
              stopTouch()
              setExportOpen(false)
            }}
          >
            <X aria-hidden="true" />
          </Btn>
        </div>

        <div className="flex justify-center overflow-hidden rounded-xl border border-border bg-white p-2">
          <div
            dir="ltr"
            onPointerMove={(e) => handleTouch(e.clientX, e.clientY, false)}
            onPointerDown={(e) => handleTouch(e.clientX, e.clientY, true)}
            onPointerLeave={stopTouch}
            className="relative inline-block max-w-full cursor-crosshair touch-none select-none"
          >
            {previewSrc && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                ref={imgRef}
                src={previewSrc}
                alt={t.tactilePreviewTitle}
                draggable={false}
                className="pointer-events-none block h-auto max-h-[46dvh] w-auto max-w-full select-none"
              />
            )}
            {activeSpot && (
              <span
                aria-hidden="true"
                className={cn(
                  'pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-full transition-transform duration-75',
                  activeSpot.style === 'landmark' &&
                    'size-7 border-[3px] border-amber-500 bg-amber-400/35 shadow-[0_0_18px_rgba(245,158,11,0.9)]',
                  activeSpot.style === 'solid' &&
                    'size-5 border-2 border-amber-500 bg-amber-400/40 shadow-[0_0_14px_rgba(245,158,11,0.8)]',
                  activeSpot.style === 'dashed' &&
                    'size-5 border-2 border-dashed border-cyan-600 bg-cyan-400/30 shadow-[0_0_14px_rgba(8,145,178,0.75)]',
                )}
                style={{
                  left: `${(activeSpot.svgX / W) * 100}%`,
                  top: `${(activeSpot.svgY / H) * 100}%`,
                }}
              />
            )}
          </div>
        </div>

        <p className="flex items-center gap-2 rounded-lg border border-primary/35 bg-primary/5 px-3 py-2 text-xs text-foreground">
          <Volume2 className="size-4 shrink-0 text-primary" aria-hidden="true" />
          <span>
            {touchedLabel ??
              (lang === 'ar'
                ? 'مرّر المؤشر فوق المنحنى الأسود المتصل f(x) (نغمة متصلة)، أو الخط المتقطع g(x) (نقرات متقطعة)، أو النقاط البارزة (رنين ونقرتان). الورقة البيضاء صامتة!'
                : 'Trace the solid curve f(x) (continuous tone), dashed g(x) (tactile ticks), or markers (double-click + chime). Blank paper stays silent.')}
          </span>
        </p>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="flex items-center justify-between gap-2 rounded-lg border border-border bg-background/60 px-3 py-2">
            <span className="text-xs font-medium text-foreground">{t.paperSize}</span>
            <Segmented<'a4' | 'letter'>
              label={t.paperSize}
              value={opts.paper}
              onChange={(paper) => setOpts((o) => ({ ...o, paper }))}
              options={[
                { value: 'a4', label: t.paperA4 },
                { value: 'letter', label: t.paperLetter },
              ]}
            />
          </div>
          <div className="flex items-center justify-between gap-2 rounded-lg border border-border bg-background/60 px-3 py-2">
            <span className="text-xs font-medium text-foreground">{t.markerSize}</span>
            <Segmented<'standard' | 'large'>
              label={t.markerSize}
              value={opts.markerSize}
              onChange={(markerSize) => setOpts((o) => ({ ...o, markerSize }))}
              options={[
                { value: 'standard', label: t.markerStandard },
                { value: 'large', label: t.markerLarge },
              ]}
            />
          </div>
          <label className="flex cursor-pointer items-center justify-between gap-2 rounded-lg border border-border bg-background/60 px-3 py-2 text-xs font-medium">
            <span>{t.showGrid}</span>
            <input
              type="checkbox"
              checked={opts.showGrid}
              onChange={(e) => setOpts((o) => ({ ...o, showGrid: e.target.checked }))}
              className="size-4 accent-primary"
            />
          </label>
          <label className="flex cursor-pointer items-center justify-between gap-2 rounded-lg border border-border bg-background/60 px-3 py-2 text-xs font-medium">
            <span>{t.showLabels}</span>
            <input
              type="checkbox"
              checked={opts.showLabels}
              onChange={(e) => setOpts((o) => ({ ...o, showLabels: e.target.checked }))}
              className="size-4 accent-primary"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border pt-3">
          <Btn
            onClick={() => {
              stopTouch()
              setExportOpen(false)
            }}
          >
            {t.cancel}
          </Btn>
          <Btn onClick={handlePrint}>
            <Printer aria-hidden="true" />
            {t.printTactile}
          </Btn>
          <Btn
            variant="primary"
            onClick={() => {
              downloadSvg(`echolab-${mode}-tactile.svg`, svg)
              announce(t.exported)
            }}
          >
            <Download aria-hidden="true" />
            {t.downloadSvg}
          </Btn>
        </div>
      </div>
    </dialog>
  )
}
