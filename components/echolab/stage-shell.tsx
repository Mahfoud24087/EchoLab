'use client'

import { useEffect, useRef, type ReactNode } from 'react'
import { EyeOff, Volume2 } from 'lucide-react'
import { getAudioEngine } from '@/lib/echolab/audio-engine'
import { useStore } from './store'

function CurtainOverlay() {
  const { t, caption } = useStore()
  const orbRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    return getAudioEngine().subscribe(({ active, pan, freq }) => {
      const el = orbRef.current
      if (!el) return
      const scale = active ? 0.7 + Math.min(1, Math.max(0, (freq - 220) / 660)) * 0.9 : 0.55
      el.style.transform = `translateX(${pan * 34}%) scale(${scale})`
      el.style.opacity = active ? '1' : '0.45'
    })
  }, [])

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center gap-6 rounded-xl bg-curtain">
      <div className="relative flex h-40 w-full items-center justify-center">
        <div ref={orbRef} className="relative flex size-28 items-center justify-center transition-all duration-150 ease-out">
          <span className="echo-ring absolute inset-0 rounded-full border-2 border-primary" />
          <span className="echo-ring absolute inset-0 rounded-full border-2 border-accent [animation-delay:1.2s]" />
          <span className="size-6 rounded-full bg-primary" />
        </div>
      </div>
      <p className="flex items-center gap-2 font-mono text-xs uppercase tracking-widest text-muted-foreground">
        <EyeOff className="size-4" />
        {t.curtainHint}
      </p>
      {caption && (
        <p className="absolute inset-x-6 bottom-6 rounded-lg border border-border bg-card/90 px-4 py-3 text-center text-base leading-relaxed text-foreground">
          {caption}
        </p>
      )}
    </div>
  )
}

export function StageShell({
  title,
  hud,
  children,
  label,
  footer,
}: {
  title: string
  hud: ReactNode
  children: ReactNode
  label: string
  footer?: ReactNode
}) {
  const { audioReady, t } = useStore()
  return (
    <section className="relative flex flex-col gap-3 rounded-xl border border-border bg-card p-3 md:p-4" aria-label={title}>
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <h2 className="text-pretty text-base font-semibold text-foreground md:text-lg">{title}</h2>
        {!audioReady && (
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Volume2 className="size-3.5" aria-hidden="true" />
            {t.enableAudio}
          </p>
        )}
      </div>
      {hud && <div className="flex flex-wrap items-center gap-2 px-0.5">{hud}</div>}
      <div className="relative">
        <div
          role="application"
          aria-roledescription="sonified stage"
          aria-label={label}
          tabIndex={0}
          dir="ltr"
          className="relative overflow-hidden rounded-lg border border-border bg-background"
        >
          {children}
        </div>
      </div>
      {footer}
    </section>
  )
}

export function HudChip({
  label,
  value,
  tone = 'default',
  ltr = false,
}: {
  label: string
  value: string
  tone?: 'default' | 'primary' | 'accent'
  ltr?: boolean
}) {
  return (
    <div className="flex items-baseline gap-1.5 rounded-md border border-border bg-muted/60 px-2.5 py-1 font-mono text-xs">
      <span className="text-muted-foreground">{label}</span>
      <span
        dir={ltr ? 'ltr' : undefined}
        style={ltr ? { unicodeBidi: 'isolate' } : undefined}
        className={tone === 'primary' ? 'font-semibold text-primary' : tone === 'accent' ? 'font-semibold text-accent' : 'font-semibold text-foreground'}
      >
        {value}
      </span>
    </div>
  )
}
