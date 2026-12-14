'use client'

import { useEffect, useState } from 'react'
import { Download, Pause, Play, Volume2, VolumeX } from 'lucide-react'
import { getAudioEngine } from '@/lib/echolab/audio-engine'
import { cn } from '@/lib/utils'
import { Btn, Segmented } from './ui'
import { useStore, type Speed } from './store'

function LiveAudioMeter() {
  const { motion } = useStore()
  const [level, setLevel] = useState({ active: false, pan: 0, freq: 0 })

  useEffect(() => {
    return getAudioEngine().subscribe(setLevel)
  }, [])

  const normFreq = level.active ? Math.min(1, Math.max(0.15, (level.freq - 220) / 660)) : 0.08
  const panPct = Math.round(((level.pan + 1) / 2) * 100)
  const bars = [0.45, 0.72, 0.95, 0.85, 1, 0.8, 0.9, 0.65, 0.4]

  return (
    <div aria-hidden="true" className="hidden items-center gap-2 rounded-lg border border-border bg-background/70 px-2 py-1 sm:flex">
      <div className="flex h-4 items-end gap-0.5">
        {bars.map((weight, i) => {
          const h = level.active ? Math.max(20, Math.round(normFreq * weight * 100)) : 20
          return (
            <span
              key={i}
              className={cn(
                'w-1 rounded-full',
                level.active ? 'bg-primary' : 'bg-muted-foreground/30',
                motion !== 'reduce' && 'transition-all duration-100',
              )}
              style={{ height: `${h}%` }}
            />
          )
        })}
      </div>
      <div className="flex items-center gap-1 font-mono text-[10px] text-muted-foreground" dir="ltr">
        <span>L</span>
        <span className="relative h-1.5 w-8 overflow-hidden rounded-full bg-muted">
          <span
            className={cn('absolute top-0 size-1.5 -translate-x-1/2 rounded-full', level.active ? 'bg-accent' : 'bg-muted-foreground/40')}
            style={{ left: `${level.active ? panPct : 50}%` }}
          />
        </span>
        <span>R</span>
      </div>
      <span dir="ltr" className="w-10 text-end font-mono text-[10px] text-muted-foreground">
        {level.active && level.freq > 0 ? `${Math.round(level.freq)}Hz` : '—'}
      </span>
    </div>
  )
}

export function TransportBar() {
  const { t, playing, stageApi, unlockAudio, speed, setSpeed, pentatonic, setPentatonic, speechMuted, setSpeechMuted, setExportOpen } = useStore()
  const [volume, setVolume] = useState(70)

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-card p-2.5 xl:flex-nowrap">
      <Btn
        variant="primary"
        size="md"
        aria-pressed={playing}
        onClick={async () => {
          await unlockAudio()
          stageApi.current?.togglePlay()
        }}
        className="shrink-0 whitespace-nowrap"
      >
        {playing ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
        {playing ? t.pause : t.play}
      </Btn>

      <div className="flex shrink-0 items-center gap-1.5">
        <span className="hidden text-xs text-muted-foreground 2xl:inline">{t.speed}</span>
        <Segmented<Speed>
          label={t.speed}
          value={speed}
          onChange={setSpeed}
          options={[
            { value: 0.5, label: '0.5×' },
            { value: 1, label: '1×' },
            { value: 1.5, label: '1.5×' },
          ]}
        />
      </div>

      <div className="flex shrink-0 items-center gap-1.5">
        <span className="hidden text-xs text-muted-foreground 2xl:inline">{t.scale}</span>
        <Segmented
          label={t.scale}
          value={pentatonic ? 'p' : 'c'}
          onChange={(v) => setPentatonic(v === 'p')}
          options={[
            { value: 'c', label: t.scaleContinuous },
            { value: 'p', label: t.scalePentatonic },
          ]}
        />
      </div>

      <LiveAudioMeter />

      <div className="flex shrink-0 items-center gap-1.5 xl:ms-auto">
        <label htmlFor="volume" className="sr-only">
          {t.volume}
        </label>
        <input
          id="volume"
          type="range"
          min={0}
          max={100}
          value={volume}
          onChange={(e) => {
            const v = Number(e.target.value)
            setVolume(v)
            getAudioEngine().setVolume(v / 100)
          }}
          className="w-16 accent-primary"
        />
        <Btn size="sm" aria-pressed={speechMuted} onClick={() => setSpeechMuted(!speechMuted)} aria-label={speechMuted ? t.speechOff : t.speechOn}>
          {speechMuted ? <VolumeX aria-hidden="true" /> : <Volume2 aria-hidden="true" />}
          <span className="hidden 2xl:inline">{speechMuted ? t.speechOff : t.speechOn}</span>
        </Btn>
        <Btn size="sm" variant="outline" onClick={() => setExportOpen(true)} aria-label={t.exportTactile} title={t.exportTactile}>
          <Download aria-hidden="true" />
          <span className="hidden 2xl:inline">{t.exportTactile}</span>
        </Btn>
      </div>
    </div>
  )
}
