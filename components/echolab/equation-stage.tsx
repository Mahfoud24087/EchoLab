'use client'

import { useCallback, useEffect, useMemo, useRef } from 'react'
import { getAudioEngine, valueToFrequency } from '@/lib/echolab/audio-engine'
import { describeSlope, EQUATION_PRESETS, landmarkLabel, slopeAt, type SeriesId } from '@/lib/echolab/equations'
import { fmt } from '@/lib/echolab/i18n'
import { equationSummary, pointReadout } from '@/lib/echolab/qa'
import { cn } from '@/lib/utils'
import { HudChip, StageShell } from './stage-shell'
import { useStore } from './store'
import { useSnapshot } from './use-snapshot'

const VW = 1000
const VH = 560
const P = { l: 52, r: 20, t: 20, b: 36 }

function niceTicks(min: number, max: number, count = 8) {
  const span = max - min
  const raw = span / count
  const mag = Math.pow(10, Math.floor(Math.log10(raw)))
  const step = [1, 2, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? raw
  const ticks: number[] = []
  for (let v = Math.ceil(min / step) * step; v <= max + 1e-9; v += step) ticks.push(+v.toFixed(10))
  return ticks
}

export function EquationStage() {
  const store = useStore()
  const { equation, sampled, landmarks, fFn, gFn, eqCursor, setEqCursor, t, lang, speed, pentatonic, playing, setPlaying, announce, stageApi } = store
  const snapshot = useSnapshot()
  const snapRef = useRef(snapshot)
  snapRef.current = snapshot
  const cursorRef = useRef(eqCursor)
  cursorRef.current = eqCursor
  const speakTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const rafRef = useRef<number | null>(null)
  const draggingRef = useRef(false)

  const { xMin, xMax } = equation
  const xToPx = useCallback((x: number) => P.l + ((x - xMin) / (xMax - xMin)) * (VW - P.l - P.r), [xMin, xMax])
  const yToPx = useCallback(
    (y: number) => (sampled ? P.t + (1 - (y - sampled.yMin) / (sampled.yMax - sampled.yMin)) * (VH - P.t - P.b) : 0),
    [sampled],
  )

  const paths = useMemo(() => {
    if (!sampled) return { f: '', g: '' }
    const build = (ys: number[]) => {
      let d = ''
      let pen = false
      ys.forEach((y, i) => {
        if (!Number.isFinite(y) || y < sampled.yMin - (sampled.yMax - sampled.yMin) || y > sampled.yMax + (sampled.yMax - sampled.yMin)) {
          pen = false
          return
        }
        d += `${pen ? 'L' : 'M'}${xToPx(sampled.xs[i]).toFixed(1)},${yToPx(y).toFixed(1)}`
        pen = true
      })
      return d
    }
    return { f: build(sampled.f), g: sampled.g ? build(sampled.g) : '' }
  }, [sampled, xToPx, yToPx])

  const xTicks = useMemo(() => niceTicks(xMin, xMax), [xMin, xMax])
  const yTicks = useMemo(() => (sampled ? niceTicks(sampled.yMin, sampled.yMax, 6) : []), [sampled])

  const fnFor = useCallback((s: SeriesId) => (s === 'g' && gFn ? gFn : fFn), [fFn, gFn])

  /** Core sonification step: moves the cursor and fires tone, clicks and chimes for anything crossed. */
  const moveTo = useCallback(
    (nextX: number, opts: { series?: SeriesId; speakAfter?: boolean; sustain?: number } = {}) => {
      if (!sampled) return
      const engine = getAudioEngine()
      const prev = cursorRef.current
      const series = opts.series ?? prev.series
      const fn = fnFor(series)
      if (!fn) return
      const x = Math.min(xMax, Math.max(xMin, nextX))
      const y = fn(x)
      const pan = ((x - xMin) / (xMax - xMin)) * 2 - 1
      if (Number.isFinite(y)) {
        const norm = (y - sampled.yMin) / (sampled.yMax - sampled.yMin)
        engine.tone(pan, valueToFrequency(norm, pentatonic), { sustainMs: opts.sustain ?? 0 })
      } else {
        engine.release()
      }

      const lo = Math.min(prev.x, x)
      const hi = Math.max(prev.x, x)
      if (hi > lo) {
        const prevY = fn(prev.x)
        if (Number.isFinite(prevY) && Number.isFinite(y) && Math.sign(prevY) !== Math.sign(y) && prevY !== 0) engine.click(pan)
        if (lo < 0 && hi >= 0) engine.click(((0 - xMin) / (xMax - xMin)) * 2 - 1)
        const crossed = landmarks.filter(
          (l) => l.x > lo && l.x <= hi && (l.series === series || l.series === 'both') && l.kind !== 'zero' && l.kind !== 'yIntercept',
        )
        if (crossed.length) {
          const l = crossed[0]
          engine.chime(pan, l.kind === 'max' || l.kind === 'min' || l.kind === 'intersection' ? l.kind : 'other')
          if (!opts.speakAfter) announce(landmarkLabel(l, t, lang), { speak: false })
        }
      }

      const next = { x, series }
      cursorRef.current = next
      setEqCursor(next)

      if (opts.speakAfter) {
        const text = pointReadout({ ...snapRef.current, eq: { ...snapRef.current.eq, cursor: next } })
        announce(text, { speak: false })
        if (speakTimer.current) clearTimeout(speakTimer.current)
        speakTimer.current = setTimeout(() => announce(text), 420)
      }
    },
    [sampled, fnFor, xMin, xMax, pentatonic, landmarks, setEqCursor, announce, t, lang],
  )

  const stopSweep = useCallback(() => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current)
    rafRef.current = null
    getAudioEngine().release()
    setPlaying(false)
  }, [setPlaying])

  const startSweep = useCallback(() => {
    if (!sampled) return
    let startX = cursorRef.current.x
    if (startX >= xMax - (xMax - xMin) * 0.01) {
      startX = xMin
      cursorRef.current = { ...cursorRef.current, x: xMin }
    }
    const duration = (7000 / speed) * ((xMax - startX) / (xMax - xMin))
    const t0 = performance.now()
    setPlaying(true)
    announce(t.playing, { speak: false })
    const frame = (now: number) => {
      const p = Math.min(1, (now - t0) / duration)
      moveTo(startX + (xMax - startX) * p)
      if (p < 1) rafRef.current = requestAnimationFrame(frame)
      else {
        stopSweep()
        announce(pointReadout(snapRef.current))
      }
    }
    rafRef.current = requestAnimationFrame(frame)
  }, [sampled, xMin, xMax, speed, setPlaying, announce, t, moveTo, stopSweep])

  const togglePlay = useCallback(() => {
    if (rafRef.current) {
      stopSweep()
      announce(t.paused, { speak: false })
    } else startSweep()
  }, [startSweep, stopSweep, announce, t])

  useEffect(() => () => stopSweep(), [stopSweep])
  // Restart sweep speed changes mid-play.
  useEffect(() => {
    if (!playing && rafRef.current) stopSweep()
  }, [playing, stopSweep])

  // Reset cursor when the range changes.
  useEffect(() => {
    if (cursorRef.current.x < xMin || cursorRef.current.x > xMax) setEqCursor({ x: xMin, series: 'f' })
    if (!gFn && cursorRef.current.series === 'g') setEqCursor({ x: cursorRef.current.x, series: 'f' })
  }, [xMin, xMax, gFn, setEqCursor])

  const onKey = useCallback(
    (e: KeyboardEvent) => {
      const step = (xMax - xMin) / (e.shiftKey ? 500 : 100)
      const cur = cursorRef.current
      switch (e.key) {
        case ' ':
          togglePlay()
          return true
        case 'ArrowRight':
        case 'ArrowLeft': {
          if (rafRef.current) stopSweep()
          const dir = e.key === 'ArrowRight' ? 1 : -1
          const nx = cur.x + dir * step
          if (nx > xMax + 1e-9 || nx < xMin - 1e-9) {
            getAudioEngine().boundary(dir)
            return true
          }
          moveTo(nx, { speakAfter: true, sustain: 380 })
          return true
        }
        case 'Home':
        case 'End':
          moveTo(e.key === 'Home' ? xMin : xMax, { speakAfter: true, sustain: 380 })
          return true
        case 'ArrowUp':
        case 'ArrowDown': {
          if (!gFn) {
            announce(`${t.activeSeries}: f(x)`)
            return true
          }
          const series: SeriesId = cur.series === 'f' ? 'g' : 'f'
          cursorRef.current = { ...cur, series }
          moveTo(cur.x, { series, sustain: 450 })
          announce(`${t.activeSeries}: ${series}(x). ${pointReadout({ ...snapRef.current, eq: { ...snapRef.current.eq, cursor: { x: cur.x, series } } })}`)
          return true
        }
        case 'Enter':
          announce(equationSummary(snapRef.current))
          return true
        case 'l':
        case 'L': {
          const ordered = landmarks.filter((l) => l.kind !== 'yIntercept')
          if (!ordered.length) {
            announce(t.noLandmarks)
            return true
          }
          const target = e.shiftKey
            ? [...ordered].reverse().find((l) => l.x < cur.x - 1e-6) ?? ordered[ordered.length - 1]
            : ordered.find((l) => l.x > cur.x + 1e-6) ?? ordered[0]
          const series: SeriesId = target.series === 'both' ? cur.series : target.series
          cursorRef.current = { x: target.x, series }
          moveTo(target.x, { series, sustain: 500 })
          getAudioEngine().chime(((target.x - xMin) / (xMax - xMin)) * 2 - 1, target.kind === 'zero' || target.kind === 'yIntercept' ? 'other' : target.kind)
          announce(landmarkLabel(target, t, lang))
          return true
        }
      }
      return false
    },
    [xMin, xMax, gFn, togglePlay, stopSweep, moveTo, announce, t, landmarks, lang],
  )

  useEffect(() => {
    stageApi.current = { onKey, togglePlay, summary: () => equationSummary(snapRef.current) }
    return () => {
      stageApi.current = null
    }
  }, [onKey, togglePlay, stageApi])

  const pointerX = (el: SVGSVGElement | null, clientX: number): number | null => {
    if (!el) return null
    const rect = el.getBoundingClientRect()
    if (!rect || rect.width <= 0) return null
    const px = ((clientX - rect.left) / rect.width) * VW
    return xMin + ((px - P.l) / (VW - P.l - P.r)) * (xMax - xMin)
  }

  const activeFn = fnFor(eqCursor.series)
  const cy = activeFn ? activeFn(eqCursor.x) : NaN
  const slope = activeFn ? slopeAt(activeFn, eqCursor.x, xMax - xMin) : NaN

  return (
    <StageShell
      title={EQUATION_PRESETS.find((p) => p.id === equation.presetId)?.title[lang] ?? `f(x) = ${equation.fExpr}`}
      label={t.stageLabel}
      hud={
        <>
          <HudChip label="x" value={fmt(eqCursor.x, lang)} ltr />
          <HudChip label={`${eqCursor.series}(x)`} value={Number.isFinite(cy) ? fmt(cy, lang) : '—'} tone={eqCursor.series === 'f' ? 'primary' : 'accent'} ltr />
          {sampled && (
            <HudChip label={t.trend} value={describeSlope(slope, sampled.yMax - sampled.yMin, xMax - xMin, t)} />
          )}
        </>
      }
    >
      <svg
        viewBox={`0 0 ${VW} ${VH}`}
        className="block aspect-[1000/560] w-full touch-none select-none"
        aria-hidden="true"
        onPointerDown={(e) => {
          const el = e.currentTarget
          if (!el) return
          const nx = pointerX(el, e.clientX)
          draggingRef.current = true
          try {
            el.setPointerCapture(e.pointerId)
          } catch {
            /* ignore */
          }
          if (rafRef.current) stopSweep()
          void store.unlockAudio().then(() => {
            if (nx !== null) moveTo(nx, { speakAfter: true })
          })
        }}
        onPointerMove={(e) => {
          if (!draggingRef.current) return
          const nx = pointerX(e.currentTarget, e.clientX)
          if (nx !== null) moveTo(nx, { speakAfter: true })
        }}
        onPointerUp={() => {
          draggingRef.current = false
          getAudioEngine().release()
        }}
        onPointerCancel={() => {
          draggingRef.current = false
          getAudioEngine().release()
        }}
      >
        {xTicks.map((v) => (
          <g key={`x${v}`}>
            <line x1={xToPx(v)} x2={xToPx(v)} y1={P.t} y2={VH - P.b} className="stroke-grid" strokeWidth={1} />
            <text x={xToPx(v)} y={VH - 12} textAnchor="middle" className="fill-muted-foreground font-mono text-[13px]">
              {+v.toFixed(4)}
            </text>
          </g>
        ))}
        {yTicks.map((v) => (
          <g key={`y${v}`}>
            <line x1={P.l} x2={VW - P.r} y1={yToPx(v)} y2={yToPx(v)} className="stroke-grid" strokeWidth={1} />
            <text x={P.l - 8} y={yToPx(v) + 4} textAnchor="end" className="fill-muted-foreground font-mono text-[13px]">
              {+v.toFixed(4)}
            </text>
          </g>
        ))}
        {sampled && sampled.yMin < 0 && sampled.yMax > 0 && (
          <line x1={P.l} x2={VW - P.r} y1={yToPx(0)} y2={yToPx(0)} className="stroke-muted-foreground" strokeWidth={1.5} />
        )}
        {xMin < 0 && xMax > 0 && (
          <line x1={xToPx(0)} x2={xToPx(0)} y1={P.t} y2={VH - P.b} className="stroke-muted-foreground" strokeWidth={1.5} />
        )}

        {paths.g && (
          <path
            d={paths.g}
            fill="none"
            className={cn('stroke-accent', eqCursor.series === 'g' ? 'opacity-100' : 'opacity-60')}
            strokeWidth={eqCursor.series === 'g' ? 3.5 : 2.5}
            strokeDasharray="10 7"
            strokeLinecap="round"
          />
        )}
        <path
          d={paths.f}
          fill="none"
          className={cn('stroke-primary', eqCursor.series === 'f' ? 'opacity-100' : 'opacity-60')}
          strokeWidth={eqCursor.series === 'f' ? 3.5 : 2.5}
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {sampled &&
          landmarks
            .filter((l) => l.kind !== 'yIntercept')
            .map((l) => {
              const x = xToPx(l.x)
              const y = yToPx(l.y)
              if (l.kind === 'intersection')
                return <rect key={l.id} x={x - 6} y={y - 6} width={12} height={12} className="fill-foreground stroke-background" strokeWidth={2} />
              if (l.kind === 'zero')
                return <circle key={l.id} cx={x} cy={y} r={5} className="fill-background stroke-foreground" strokeWidth={2} />
              return (
                <polygon
                  key={l.id}
                  points={l.kind === 'max' ? `${x},${y - 9} ${x - 7},${y + 4} ${x + 7},${y + 4}` : `${x},${y + 9} ${x - 7},${y - 4} ${x + 7},${y - 4}`}
                  className={l.series === 'g' ? 'fill-accent' : 'fill-primary'}
                />
              )
            })}

        {sampled && (
          <g>
            <line x1={xToPx(eqCursor.x)} x2={xToPx(eqCursor.x)} y1={P.t} y2={VH - P.b} className="stroke-foreground" strokeOpacity={0.5} strokeWidth={1.5} strokeDasharray="4 4" />
            {Number.isFinite(cy) && (
              <circle
                cx={xToPx(eqCursor.x)}
                cy={yToPx(cy)}
                r={9}
                className={cn('stroke-background', eqCursor.series === 'f' ? 'fill-primary' : 'fill-accent')}
                strokeWidth={3}
              />
            )}
          </g>
        )}
        {!sampled && (
          <text x={VW / 2} y={VH / 2} textAnchor="middle" className="fill-muted-foreground text-[18px]">
            {store.fError ?? '—'}
          </text>
        )}
      </svg>
    </StageShell>
  )
}
