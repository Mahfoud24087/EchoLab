'use client'

import { useCallback, useEffect, useMemo, useRef } from 'react'
import { getAudioEngine, valueToFrequency } from '@/lib/echolab/audio-engine'
import { stats } from '@/lib/echolab/charts'
import { fmt } from '@/lib/echolab/i18n'
import { chartLabel, chartPointReadout, chartSummary } from '@/lib/echolab/qa'
import { cn } from '@/lib/utils'
import { HudChip, StageShell } from './stage-shell'
import { useStore } from './store'
import { useSnapshot } from './use-snapshot'

const VW = 1000
const VH = 560
const P = { l: 64, r: 20, t: 24, b: 44 }

export function ChartStage() {
  const store = useStore()
  const { dataset, chartIndex, setChartIndex, t, lang, speed, pentatonic, playing, setPlaying, announce, stageApi } = store
  const snapshot = useSnapshot()
  const snapRef = useRef(snapshot)
  snapRef.current = snapshot
  const idxRef = useRef(chartIndex)
  idxRef.current = chartIndex
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const speakTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const draggingRef = useRef(false)

  const pts = dataset.points
  const n = pts.length
  const st = useMemo(() => stats(pts), [pts])
  const yMin = Math.min(0, st.minV - (dataset.type === 'line' ? (st.maxV - st.minV) * 0.1 : 0))
  const yMax = st.maxV + (st.maxV - yMin) * 0.08 || 1
  const plotW = VW - P.l - P.r
  const isBar = dataset.type === 'bar'
  const xCenter = (i: number) => (isBar ? P.l + ((i + 0.5) * plotW) / n : P.l + (i / Math.max(1, n - 1)) * plotW)
  const yToPx = (v: number) => P.t + (1 - (v - yMin) / (yMax - yMin)) * (VH - P.t - P.b)

  const play = useCallback(
    (i: number, opts: { speakAfter?: boolean } = {}) => {
      const engine = getAudioEngine()
      const p = pts[i]
      if (!p) return
      const pan = n > 1 ? (i / (n - 1)) * 2 - 1 : 0
      const norm = (p.value - st.minV) / (st.maxV - st.minV || 1)
      engine.pluck(pan, valueToFrequency(norm, pentatonic), 0.36)
      if (i === st.maxIdx) setTimeout(() => engine.chime(pan, 'max'), 90)
      if (i === st.minIdx) setTimeout(() => engine.chime(pan, 'min'), 90)
      const prev = pts[i - 1]
      if (prev && Math.sign(prev.value) !== Math.sign(p.value) && prev.value !== 0) engine.click(pan)
      idxRef.current = i
      setChartIndex(i)
      const text = chartPointReadout({ ...snapRef.current, chartIndex: i })
      announce(text, { speak: false })
      if (opts.speakAfter) {
        if (speakTimer.current) clearTimeout(speakTimer.current)
        speakTimer.current = setTimeout(() => announce(text), 380)
      }
    },
    [pts, n, st, pentatonic, setChartIndex, announce],
  )

  const stopSweep = useCallback(() => {
    if (timerRef.current) clearInterval(timerRef.current)
    timerRef.current = null
    setPlaying(false)
  }, [setPlaying])

  const startSweep = useCallback(() => {
    let i = idxRef.current >= n - 1 ? 0 : idxRef.current
    setPlaying(true)
    play(i)
    const interval = Math.max(70, Math.min(600, 6500 / n) / speed)
    timerRef.current = setInterval(() => {
      i++
      if (i >= n) {
        stopSweep()
        announce(chartSummary(snapRef.current))
        return
      }
      play(i)
    }, interval)
  }, [n, speed, play, setPlaying, stopSweep, announce])

  const togglePlay = useCallback(() => {
    if (timerRef.current) {
      stopSweep()
      announce(t.paused, { speak: false })
    } else startSweep()
  }, [startSweep, stopSweep, announce, t])

  useEffect(() => () => stopSweep(), [stopSweep])
  useEffect(() => {
    if (!playing && timerRef.current) stopSweep()
  }, [playing, stopSweep])
  useEffect(() => stopSweep(), [dataset.id, stopSweep])

  const onKey = useCallback(
    (e: KeyboardEvent) => {
      const cur = idxRef.current
      switch (e.key) {
        case ' ':
          togglePlay()
          return true
        case 'ArrowRight':
        case 'ArrowLeft': {
          if (timerRef.current) stopSweep()
          const dir = e.key === 'ArrowRight' ? 1 : -1
          const stepSize = e.shiftKey ? Math.max(1, Math.round(n / 10)) : 1
          const next = cur + dir * stepSize
          if (next < 0 || next >= n) {
            getAudioEngine().boundary(dir)
            return true
          }
          play(next, { speakAfter: true })
          return true
        }
        case 'Home':
        case 'End':
          play(e.key === 'Home' ? 0 : n - 1, { speakAfter: true })
          return true
        case 'ArrowUp':
        case 'ArrowDown': {
          const target = e.key === 'ArrowUp' ? st.maxIdx : st.minIdx
          play(target)
          announce(`${e.key === 'ArrowUp' ? t.highest : t.lowest}: ${chartPointReadout({ ...snapRef.current, chartIndex: target })}`)
          return true
        }
        case 'l':
        case 'L': {
          const marks = [...new Set([st.maxIdx, st.minIdx, st.bigRise.idx])].sort((a, b) => a - b)
          const target = e.shiftKey ? [...marks].reverse().find((m) => m < cur) ?? marks[marks.length - 1] : marks.find((m) => m > cur) ?? marks[0]
          play(target, { speakAfter: true })
          return true
        }
        case 'Enter':
          announce(chartSummary(snapRef.current))
          return true
      }
      return false
    },
    [n, st, togglePlay, stopSweep, play, announce, t],
  )

  useEffect(() => {
    stageApi.current = { onKey, togglePlay, summary: () => chartSummary(snapRef.current) }
    return () => {
      stageApi.current = null
    }
  }, [onKey, togglePlay, stageApi])

  const indexFromPointer = (el: SVGSVGElement | null, clientX: number): number | null => {
    if (!el) return null
    const rect = el.getBoundingClientRect()
    if (!rect || rect.width <= 0) return null
    const px = ((clientX - rect.left) / rect.width) * VW
    const f = (px - P.l) / plotW
    return Math.max(0, Math.min(n - 1, isBar ? Math.floor(f * n) : Math.round(f * (n - 1))))
  }

  const linePath = pts.map((p, i) => `${i ? 'L' : 'M'}${xCenter(i).toFixed(1)},${yToPx(p.value).toFixed(1)}`).join('')
  const yTicks = Array.from({ length: 5 }, (_, i) => yMin + ((yMax - yMin) * i) / 4)
  const labelEvery = Math.max(1, Math.ceil(n / 9))
  const current = pts[chartIndex]

  return (
    <StageShell
      title={dataset.title[lang]}
      label={t.stageLabel}
      hud={
        current && (
          <>
            <HudChip label={t.point} value={`${fmt(chartIndex + 1, lang, 0)}/${fmt(n, lang, 0)}`} ltr />
            <HudChip label={chartLabel(current.label, lang)} value={dataset.unit ? `${fmt(current.value, lang)} ${dataset.unit}` : fmt(current.value, lang)} tone="primary" ltr />
          </>
        )
      }
      footer={dataset.note && <p className="px-1 text-xs leading-relaxed text-muted-foreground">{dataset.note[lang]}</p>}
    >
      <svg
        viewBox={`0 0 ${VW} ${VH}`}
        className="block aspect-[1000/560] w-full touch-none select-none"
        aria-hidden="true"
        onPointerDown={(e) => {
          const el = e.currentTarget
          if (!el) return
          const i = indexFromPointer(el, e.clientX)
          draggingRef.current = true
          try {
            el.setPointerCapture(e.pointerId)
          } catch {
            /* ignore */
          }
          if (timerRef.current) stopSweep()
          if (i !== null) void store.unlockAudio().then(() => play(i, { speakAfter: true }))
        }}
        onPointerMove={(e) => {
          if (!draggingRef.current) return
          const i = indexFromPointer(e.currentTarget, e.clientX)
          if (i !== null && i !== idxRef.current) play(i, { speakAfter: true })
        }}
        onPointerUp={() => (draggingRef.current = false)}
        onPointerCancel={() => (draggingRef.current = false)}
      >
        {yTicks.map((v) => (
          <g key={v}>
            <line x1={P.l} x2={VW - P.r} y1={yToPx(v)} y2={yToPx(v)} className="stroke-grid" />
            <text x={P.l - 8} y={yToPx(v) + 4} textAnchor="end" className="fill-muted-foreground font-mono text-[13px]">
              {Math.abs(yMax - yMin) > 50 ? Math.round(v) : v.toFixed(2)}
            </text>
          </g>
        ))}
        <line x1={P.l} x2={VW - P.r} y1={yToPx(0)} y2={yToPx(0)} className="stroke-muted-foreground" strokeWidth={1.5} />

        {isBar
          ? pts.map((p, i) => {
              const bw = (plotW / n) * 0.62
              const y = yToPx(Math.max(0, p.value))
              const h = Math.abs(yToPx(p.value) - yToPx(0))
              return (
                <rect
                  key={i}
                  x={xCenter(i) - bw / 2}
                  y={y}
                  width={bw}
                  height={Math.max(1, h)}
                  rx={4}
                  className={cn(i === chartIndex ? 'fill-primary' : 'fill-accent opacity-50')}
                />
              )
            })
          : (
            <>
              <path d={`${linePath}L${xCenter(n - 1)},${yToPx(yMin)}L${xCenter(0)},${yToPx(yMin)}Z`} className="fill-primary opacity-10" />
              <path d={linePath} fill="none" className="stroke-primary" strokeWidth={3} strokeLinejoin="round" />
              {pts.map((p, i) => (
                <circle key={i} cx={xCenter(i)} cy={yToPx(p.value)} r={i === chartIndex ? 8 : 2.5} className={i === chartIndex ? 'fill-primary stroke-background' : 'fill-primary'} strokeWidth={3} />
              ))}
            </>
          )}

        {pts.map((p, i) =>
          i % labelEvery === 0 || i === n - 1 ? (
            <text key={`l${i}`} x={xCenter(i)} y={VH - 16} textAnchor="middle" className="fill-muted-foreground font-mono text-[13px]">
              {chartLabel(p.label, lang).slice(0, 14)}
            </text>
          ) : null,
        )}
        {[st.maxIdx, st.minIdx].map((i, k) => (
          <polygon
            key={`m${k}`}
            points={
              k === 0
                ? `${xCenter(i)},${yToPx(pts[i].value) - 16} ${xCenter(i) - 7},${yToPx(pts[i].value) - 28} ${xCenter(i) + 7},${yToPx(pts[i].value) - 28}`
                : `${xCenter(i)},${yToPx(pts[i].value) - 14} ${xCenter(i) - 7},${yToPx(pts[i].value) - 2 - 14 - 10} ${xCenter(i) + 7},${yToPx(pts[i].value) - 26}`
            }
            className="fill-foreground"
          />
        ))}
        <line x1={xCenter(chartIndex)} x2={xCenter(chartIndex)} y1={P.t} y2={VH - P.b} className="stroke-foreground" strokeOpacity={0.4} strokeDasharray="4 4" />
      </svg>
    </StageShell>
  )
}
