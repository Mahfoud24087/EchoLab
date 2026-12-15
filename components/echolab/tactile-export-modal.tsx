'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { Download, Printer, Volume2, X } from 'lucide-react'
import { getAudioEngine, valueToFrequency } from '@/lib/echolab/audio-engine'
import { DEFAULT_TACTILE_OPTIONS, downloadSvg, tactileSvg, type TactileOptions } from '@/lib/echolab/tactile'
import { Btn, Segmented } from './ui'
import { useStore } from './store'
import { useSnapshot } from './use-snapshot'

interface TouchPoint {
  id: string
  u: number
  v: number
  label: string
  pan: number
  normY: number
  chimeKind: 'max' | 'min' | 'intersection' | 'other'
}

export function TactileExportModal() {
  const { t, lang, mode, pentatonic, exportOpen, setExportOpen, unlockAudio, announce } = useStore()
  const snapshot = useSnapshot()
  const ref = useRef<HTMLDialogElement>(null)
  const previewRef = useRef<HTMLDivElement>(null)
  const [opts, setOpts] = useState<TactileOptions>(DEFAULT_TACTILE_OPTIONS)
  const [touchedLabel, setTouchedLabel] = useState<string | null>(null)
  const [activeSpot, setActiveSpot] = useState<{ u: number; v: number } | null>(null)
  const lastSoundRef = useRef(0)
  const lastIdRef = useRef<string | null>(null)

  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (exportOpen && !d.open) d.showModal()
    if (!exportOpen && d.open) d.close()
  }, [exportOpen])

  const svg = useMemo(() => (exportOpen ? tactileSvg(snapshot, opts) : ''), [exportOpen, snapshot, opts])
  const previewSrc = useMemo(() => (svg ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}` : ''), [svg])

  // Map important points of the active figure onto normalized preview coordinates (0..1)
  const hotspots = useMemo<TouchPoint[]>(() => {
    if (snapshot.mode === 'equations' && snapshot.eq.sampled) {
      const { xMin, xMax, sampled, landmarks } = snapshot.eq
      const xSpan = Math.max(0.001, xMax - xMin)
      const ySpan = Math.max(0.001, sampled.yMax - sampled.yMin)
      return landmarks.map((lm, i) => {
        const u = 0.12 + ((lm.x - xMin) / xSpan) * 0.76
        const normY = (lm.y - sampled.yMin) / ySpan
        const v = 0.82 - normY * 0.64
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
                  ? 'جذر'
                  : 'Zero'
        return {
          id: `lm-${i}`,
          u,
          v,
          normY,
          pan: (u - 0.5) * 1.8,
          chimeKind: lm.kind === 'max' || lm.kind === 'min' || lm.kind === 'intersection' ? lm.kind : 'other',
          label: `${kindLabel} (x = ${lm.x.toFixed(2)}, y = ${lm.y.toFixed(2)})`,
        }
      })
    }
    if (snapshot.mode === 'charts' && snapshot.dataset.points.length > 0) {
      const pts = snapshot.dataset.points
      const ys = pts.map((p) => p.value)
      const minY = Math.min(...ys)
      const maxY = Math.max(...ys)
      const span = Math.max(0.001, maxY - minY)
      return pts.map((p, i) => {
        const u = 0.12 + (i / Math.max(1, pts.length - 1)) * 0.76
        const normY = (p.value - minY) / span
        const v = 0.82 - normY * 0.64
        return {
          id: `pt-${i}`,
          u,
          v,
          normY,
          pan: (u - 0.5) * 1.8,
          chimeKind: p.value === maxY ? 'max' : p.value === minY ? 'min' : 'other',
          label: `${p.label}: ${p.value}${snapshot.dataset.unit ? ` ${snapshot.dataset.unit}` : ''}`,
        }
      })
    }
    if (snapshot.diagram.regions.length > 0) {
      return snapshot.diagram.regions.map((r) => ({
        id: r.id,
        u: r.x / 100,
        v: r.y / 100,
        normY: 1 - r.y / 100,
        pan: (r.x / 100 - 0.5) * 1.8,
        chimeKind: 'other' as const,
        label: `${r.name[lang]} — ${r.desc[lang]}`,
      }))
    }
    return []
  }, [snapshot, lang])

  const handleTouch = (clientX: number, clientY: number, speakOut: boolean) => {
    const el = previewRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) return
    const u = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width))
    const v = Math.min(1, Math.max(0, (clientY - rect.top) / rect.height))
    const now = performance.now()

    // Find closest landmark/important part
    let nearest: TouchPoint | null = null
    let minDist = 0.075
    for (const pt of hotspots) {
      const d = Math.hypot(pt.u - u, pt.v - v)
      if (d < minDist) {
        minDist = d
        nearest = pt
      }
    }

    if (nearest) {
      setActiveSpot({ u: nearest.u, v: nearest.v })
      setTouchedLabel(nearest.label)
      if (lastIdRef.current !== nearest.id || speakOut) {
        lastIdRef.current = nearest.id
        lastSoundRef.current = now
        if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
          navigator.vibrate?.([22, 30, 22])
        }
        void unlockAudio().then(() => {
          const eng = getAudioEngine()
          // Tactile "tac-tac" double click + landmark harmonic chime
          eng.click(nearest!.pan)
          setTimeout(() => eng.click(nearest!.pan), 55)
          eng.chime(nearest!.pan, nearest!.chimeKind)
        })
        if (speakOut) announce(nearest.label)
      }
    } else {
      lastIdRef.current = null
      setActiveSpot({ u, v })
      if (now - lastSoundRef.current > 85) {
        lastSoundRef.current = now
        const normY = 1 - v
        const pan = (u - 0.5) * 1.8
        if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
          navigator.vibrate?.(10)
        }
        void unlockAudio().then(() => {
          const eng = getAudioEngine()
          eng.click(pan)
          eng.pluck(pan, valueToFrequency(normY, pentatonic), 0.15)
        })
      }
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
      onClose={() => setExportOpen(false)}
      aria-labelledby="tactile-modal-title"
      className="m-auto max-h-[92dvh] w-[min(94vw,46rem)] overflow-y-auto rounded-xl border border-border bg-card p-0 text-foreground backdrop:bg-curtain/75"
    >
      <div className="flex flex-col gap-4 p-5">
        <div className="flex items-center justify-between gap-3 border-b border-border pb-3">
          <h2 id="tactile-modal-title" className="text-lg font-semibold">
            {t.tactilePreviewTitle}
          </h2>
          <Btn size="sm" variant="ghost" aria-label={t.close} onClick={() => setExportOpen(false)}>
            <X aria-hidden="true" />
          </Btn>
        </div>

        <div
          ref={previewRef}
          onPointerMove={(e) => handleTouch(e.clientX, e.clientY, false)}
          onPointerDown={(e) => handleTouch(e.clientX, e.clientY, true)}
          onPointerLeave={() => {
            setActiveSpot(null)
            lastIdRef.current = null
          }}
          className="relative cursor-crosshair touch-none overflow-hidden rounded-xl border border-border bg-white p-2"
        >
          {previewSrc && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={previewSrc} alt={t.tactilePreviewTitle} className="pointer-events-none mx-auto max-h-[46dvh] w-auto select-none object-contain" />
          )}
          {activeSpot && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute size-6 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-amber-500 bg-amber-400/30 shadow-[0_0_16px_rgba(245,158,11,0.75)]"
              style={{ left: `${activeSpot.u * 100}%`, top: `${activeSpot.v * 100}%` }}
            />
          )}
        </div>

        <p className="flex items-center gap-2 rounded-lg border border-primary/35 bg-primary/5 px-3 py-2 text-xs text-foreground">
          <Volume2 className="size-4 shrink-0 text-primary" aria-hidden="true" />
          <span>
            {touchedLabel ??
              (lang === 'ar'
                ? 'حرّك المؤشر أو المس النقاط المهمة في الرسم لسماعها صوتياً (اضغط للنطق الكامل).'
                : 'Hover or touch points & curves on the tactile figure to hear them (click to speak details).')}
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
            <input type="checkbox" checked={opts.showGrid} onChange={(e) => setOpts((o) => ({ ...o, showGrid: e.target.checked }))} className="size-4 accent-primary" />
          </label>
          <label className="flex cursor-pointer items-center justify-between gap-2 rounded-lg border border-border bg-background/60 px-3 py-2 text-xs font-medium">
            <span>{t.showLabels}</span>
            <input type="checkbox" checked={opts.showLabels} onChange={(e) => setOpts((o) => ({ ...o, showLabels: e.target.checked }))} className="size-4 accent-primary" />
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border pt-3">
          <Btn onClick={() => setExportOpen(false)}>{t.cancel}</Btn>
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
