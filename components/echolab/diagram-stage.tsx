'use client'

import { useCallback, useEffect, useMemo, useRef } from 'react'
import { getAudioEngine, valueToFrequency } from '@/lib/echolab/audio-engine'
import type { DiagramRegion } from '@/lib/echolab/diagrams'
import { diagramSummary, regionReadout } from '@/lib/echolab/qa'
import { cn } from '@/lib/utils'
import { HudChip, StageShell } from './stage-shell'
import { useStore } from './store'
import { useSnapshot } from './use-snapshot'

const VW = 1000
const VH = 640
const X = (x: number) => (x / 100) * VW
const Y = (y: number) => (y / 100) * VH

function CellArt({ active, onPick }: { active: string; onPick: (id: string) => void }) {
  const cls = (id: string) =>
    cn('cursor-pointer transition-all', active === id ? 'stroke-primary' : 'stroke-muted-foreground')
  const sw = (id: string) => (active === id ? 5 : 2.5)
  return (
    <g>
      <ellipse
        cx={500}
        cy={320}
        rx={470}
        ry={295}
        className={cn(cls('membrane'), 'fill-primary/5')}
        strokeWidth={active === 'membrane' ? 8 : 4}
        onPointerDown={() => onPick('membrane')}
      />
      {/* ribosomes */}
      <g onPointerDown={() => onPick('ribosome')} className="cursor-pointer">
        {[
          [220, 150], [250, 175], [285, 160], [230, 215], [275, 225], [310, 195], [205, 255], [255, 260],
        ].map(([cx, cy], i) => (
          <circle key={i} cx={cx} cy={cy} r={active === 'ribosome' ? 11 : 8} className={active === 'ribosome' ? 'fill-primary' : 'fill-muted-foreground'} />
        ))}
        <rect x={180} y={120} width={160} height={170} fill="transparent" />
      </g>
      {/* ER */}
      <g onPointerDown={() => onPick('er')}>
        {[0, 1, 2].map((k) => (
          <path
            key={k}
            d={`M${140 + k * 30},${370 + k * 26} q40,-40 80,0 t80,0 t80,0`}
            fill="none"
            className={cls('er')}
            strokeWidth={sw('er') + 2}
            strokeLinecap="round"
          />
        ))}
        <rect x={130} y={340} width={280} height={130} fill="transparent" className="cursor-pointer" />
      </g>
      {/* nucleus */}
      <g onPointerDown={() => onPick('nucleus')} className="cursor-pointer">
        <circle cx={500} cy={320} r={110} className={cn(cls('nucleus'), 'fill-accent/15')} strokeWidth={sw('nucleus') + 1} />
        <circle cx={520} cy={300} r={34} className={active === 'nucleus' ? 'fill-primary' : 'fill-accent/60'} />
      </g>
      {/* golgi */}
      <g onPointerDown={() => onPick('golgi')} className="cursor-pointer">
        {[0, 1, 2, 3].map((k) => (
          <path
            key={k}
            d={`M${660},${140 + k * 22} q80,-30 160,0`}
            fill="none"
            className={cls('golgi')}
            strokeWidth={sw('golgi') + 3}
            strokeLinecap="round"
          />
        ))}
        <rect x={650} y={110} width={180} height={110} fill="transparent" />
      </g>
      {/* mitochondria */}
      <g onPointerDown={() => onPick('mitochondria')} className="cursor-pointer">
        {[
          [740, 420, -15],
          [810, 480, 20],
        ].map(([cx, cy, rot], i) => (
          <g key={i} transform={`rotate(${rot} ${cx} ${cy})`}>
            <ellipse cx={cx} cy={cy} rx={70} ry={30} className={cn(cls('mitochondria'), 'fill-primary/10')} strokeWidth={sw('mitochondria')} />
            <path
              d={`M${cx - 50},${cy} l12,-16 l12,32 l12,-32 l12,32 l12,-32 l12,32 l12,-16`}
              fill="none"
              className={cls('mitochondria')}
              strokeWidth={2}
            />
          </g>
        ))}
      </g>
    </g>
  )
}

export function DiagramStage() {
  const store = useStore()
  const { diagram, regionId, setRegionId, t, lang, speed, playing, setPlaying, announce, stageApi } = store
  const snapshot = useSnapshot()
  const snapRef = useRef(snapshot)
  snapRef.current = snapshot
  const regionRef = useRef(regionId)
  regionRef.current = regionId
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const regions = diagram.regions
  const byId = useMemo(() => new Map(regions.map((r) => [r.id, r])), [regions])
  const maxDepth = Math.max(1, ...regions.map((r) => r.tree?.depth ?? 0))
  const tourOrder = useMemo(() => {
    if (diagram.kind === 'bst') return [...regions].sort((a, b) => (a.tree!.depth - b.tree!.depth) || a.x - b.x)
    return [...regions].sort((a, b) => a.x - b.x || a.y - b.y)
  }, [regions, diagram.kind])

  const sound = useCallback(
    (r: DiagramRegion) => {
      const engine = getAudioEngine()
      const pan = (r.x / 100) * 2 - 1
      const norm = r.tree ? 1 - r.tree.depth / maxDepth : 1 - r.y / 100
      engine.pluck(pan, valueToFrequency(norm, true), 0.5)
    },
    [maxDepth],
  )

  const select = useCallback(
    (id: string, opts: { speak?: boolean; prefix?: string } = {}) => {
      const r = byId.get(id)
      if (!r) return
      sound(r)
      regionRef.current = id
      setRegionId(id)
      const text = regionReadout({ ...snapRef.current, regionId: id })
      announce(opts.prefix ? `${opts.prefix}. ${text}` : text, { speak: opts.speak !== false })
    },
    [byId, sound, setRegionId, announce],
  )

  const nearest = useCallback(
    (dir: 'left' | 'right' | 'up' | 'down') => {
      const cur = byId.get(regionRef.current)
      if (!cur) return regions[0]
      let best: DiagramRegion | undefined
      let bestScore = Infinity
      for (const r of regions) {
        if (r.id === cur.id) continue
        const dx = r.x - cur.x
        const dy = r.y - cur.y
        const primary = dir === 'left' ? -dx : dir === 'right' ? dx : dir === 'up' ? -dy : dy
        if (primary <= 0.5) continue
        const lateral = dir === 'left' || dir === 'right' ? Math.abs(dy) : Math.abs(dx)
        const score = primary + lateral * 1.6
        if (score < bestScore) {
          bestScore = score
          best = r
        }
      }
      return best
    },
    [byId, regions],
  )

  const stopTour = useCallback(() => {
    if (timerRef.current) clearInterval(timerRef.current)
    timerRef.current = null
    setPlaying(false)
  }, [setPlaying])

  const startTour = useCallback(() => {
    let i = Math.max(0, tourOrder.findIndex((r) => r.id === regionRef.current))
    if (i >= tourOrder.length - 1) i = 0
    setPlaying(true)
    const step = () => {
      const r = tourOrder[i]
      sound(r)
      regionRef.current = r.id
      setRegionId(r.id)
      announce(r.name[lang])
    }
    step()
    timerRef.current = setInterval(() => {
      i++
      if (i >= tourOrder.length) {
        stopTour()
        return
      }
      step()
    }, 1400 / speed)
  }, [tourOrder, sound, setRegionId, announce, lang, speed, stopTour])

  const togglePlay = useCallback(() => {
    if (timerRef.current) {
      stopTour()
      announce(t.paused, { speak: false })
    } else startTour()
  }, [startTour, stopTour, announce, t])

  useEffect(() => () => stopTour(), [stopTour])
  useEffect(() => {
    if (!playing && timerRef.current) stopTour()
  }, [playing, stopTour])
  useEffect(() => stopTour(), [diagram.id, stopTour])

  const onKey = useCallback(
    (e: KeyboardEvent) => {
      const cur = byId.get(regionRef.current)
      if (e.key === ' ') {
        togglePlay()
        return true
      }
      if (e.key === 'Enter') {
        announce(cur ? `${regionReadout(snapRef.current)}` : diagramSummary(snapRef.current))
        return true
      }
      if (e.key === 's' || e.key === 'S') {
        announce(diagramSummary(snapRef.current))
        return true
      }
      if (!e.key.startsWith('Arrow') && e.key !== 'Home' && e.key !== 'End') return false
      if (timerRef.current) stopTour()
      if (e.key === 'Home' || e.key === 'End') {
        const r = e.key === 'Home' ? tourOrder[0] : tourOrder[tourOrder.length - 1]
        select(r.id)
        return true
      }

      if (diagram.kind === 'bst' && cur?.tree) {
        const map: Record<string, [string | undefined, string]> = {
          ArrowLeft: [cur.tree.left, t.leftChild],
          ArrowRight: [cur.tree.right, t.rightChild],
          ArrowUp: [cur.tree.parent, t.parent],
        }
        if (e.key === 'ArrowDown') {
          const i = tourOrder.findIndex((r) => r.id === cur.id)
          const next = tourOrder[(i + 1) % tourOrder.length]
          select(next.id)
          return true
        }
        const [target, label] = map[e.key]
        if (!target) {
          getAudioEngine().boundary(e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0)
          announce(t.noChild)
          return true
        }
        select(target, { prefix: label })
        return true
      }

      const dir = ({ ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' } as const)[e.key as 'ArrowLeft']
      const target = nearest(dir)
      if (!target) {
        getAudioEngine().boundary(dir === 'left' ? -1 : dir === 'right' ? 1 : 0)
        announce(t.noChild, { speak: true })
        return true
      }
      select(target.id)
      return true
    },
    [byId, togglePlay, announce, stopTour, tourOrder, select, diagram.kind, t, nearest],
  )

  useEffect(() => {
    stageApi.current = { onKey, togglePlay, summary: () => diagramSummary(snapRef.current) }
    return () => {
      stageApi.current = null
    }
  }, [onKey, togglePlay, stageApi])

  const pick = (id: string) => {
    if (timerRef.current) stopTour()
    void store.unlockAudio().then(() => select(id))
  }

  const current = byId.get(regionId)

  return (
    <StageShell
      title={diagram.title[lang]}
      label={`${diagram.title[lang]}. ${t.stageLabel}`}
      hud={
        current && (
          <>
            <HudChip label={diagram.subject[lang]} value={current.name[lang]} tone="primary" />
            {current.tree && <HudChip label={t.depth} value={String(current.tree.depth)} ltr />}
          </>
        )
      }
      footer={
        current && (
          <div className="flex flex-col gap-1 rounded-lg border border-border bg-muted/40 px-3 py-2.5">
            <p className="text-sm font-semibold text-foreground">{current.name[lang]}</p>
            <p className="text-pretty text-sm leading-relaxed text-muted-foreground">{current.desc[lang]}</p>
            {current.related.length > 0 && (
              <p className="text-xs text-muted-foreground">
                {t.relatedTo}:{' '}
                {current.related.map((id, i) => (
                  <span key={id}>
                    {i > 0 && ', '}
                    <button type="button" className="text-primary underline-offset-2 hover:underline" onClick={() => pick(id)}>
                      {byId.get(id)?.name[lang] ?? id}
                    </button>
                  </span>
                ))}
              </p>
            )}
          </div>
        )
      }
    >
      <svg viewBox={`0 0 ${VW} ${VH}`} className="block aspect-[1000/640] w-full touch-none select-none" aria-hidden="true">
        {diagram.kind === 'cell' && <CellArt active={regionId} onPick={pick} />}

        {diagram.kind === 'image' && diagram.imageUrl && (
          <>
            <image href={diagram.imageUrl} x={0} y={0} width={VW} height={VH} preserveAspectRatio="none" opacity={0.85} />
            {diagram.series && (
              <polyline
                points={diagram.series.map((v, i) => `${(i / (diagram.series!.length - 1)) * VW},${(1 - v) * VH}`).join(' ')}
                fill="none"
                className="stroke-primary"
                strokeWidth={3}
                strokeDasharray="8 5"
              />
            )}
          </>
        )}

        {diagram.kind === 'bst' &&
          regions.map((r) =>
            r.tree?.parent ? (
              <line
                key={`e-${r.id}`}
                x1={X(byId.get(r.tree.parent)!.x)}
                y1={Y(byId.get(r.tree.parent)!.y)}
                x2={X(r.x)}
                y2={Y(r.y)}
                className={cn(regionId === r.id || regionId === r.tree.parent ? 'stroke-primary' : 'stroke-muted-foreground')}
                strokeWidth={regionId === r.id || regionId === r.tree.parent ? 4 : 2}
              />
            ) : null,
          )}

        {diagram.kind === 'bst' &&
          regions.map((r) => (
            <g key={r.id} onPointerDown={() => pick(r.id)} className="cursor-pointer">
              <circle
                cx={X(r.x)}
                cy={Y(r.y)}
                r={regionId === r.id ? 38 : 32}
                className={regionId === r.id ? 'fill-primary stroke-background' : 'fill-card stroke-muted-foreground'}
                strokeWidth={3}
              />
              <text
                x={X(r.x)}
                y={Y(r.y) + 8}
                textAnchor="middle"
                className={cn('font-mono text-[24px] font-semibold', regionId === r.id ? 'fill-primary-foreground' : 'fill-foreground')}
              >
                {r.tree?.value}
              </text>
            </g>
          ))}

        {diagram.kind !== 'bst' &&
          regions.map((r) => {
            const active = regionId === r.id
            const cellOffset: Record<string, [number, number]> = {
              membrane: [0, 34],
              ribosome: [0, -82],
              er: [0, 66],
              nucleus: [0, 56],
              golgi: [0, 58],
              mitochondria: [-16, -68],
            }
            const [dx, dy] = diagram.kind === 'cell' && cellOffset[r.id] ? cellOffset[r.id] : [0, r.y > 85 ? -26 : 40]
            return (
              <g key={`lbl-${r.id}`} onPointerDown={() => pick(r.id)} className="cursor-pointer">
                <circle cx={X(r.x)} cy={Y(r.y)} r={active ? 16 : 11} className={active ? 'fill-primary stroke-background' : 'fill-foreground/70 stroke-background'} strokeWidth={3} />
                {active && <circle cx={X(r.x)} cy={Y(r.y)} r={28} fill="none" className="stroke-primary" strokeWidth={2} />}
                <text
                  x={X(r.x) + dx}
                  y={Y(r.y) + dy}
                  textAnchor="middle"
                  className={cn('text-[20px] font-medium', active ? 'fill-primary' : 'fill-foreground')}
                  style={{ paintOrder: 'stroke' }}
                  stroke="var(--background)"
                  strokeWidth={6}
                >
                  {r.name[lang]}
                </text>
              </g>
            )
          })}
      </svg>
    </StageShell>
  )
}
