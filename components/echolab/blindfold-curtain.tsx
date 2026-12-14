'use client'

import { useEffect, useRef } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { getAudioEngine } from '@/lib/echolab/audio-engine'
import { useStore } from './store'
import { Btn } from './ui'

export function BlindfoldCurtain() {
  const { curtain, toggleCurtain, caption, t } = useStore()
  const orbRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!curtain) return
    return getAudioEngine().subscribe(({ active, pan, freq }) => {
      const el = orbRef.current
      if (!el) return
      const scale = active ? 0.75 + Math.min(1, Math.max(0, (freq - 220) / 660)) * 0.95 : 0.6
      el.style.transform = `translateX(${pan * 38}%) scale(${scale})`
      el.style.opacity = active ? '1' : '0.5'
    })
  }, [curtain])

  if (!curtain) return null

  return (
    <div
      role="region"
      aria-label={t.curtain}
      className="fixed inset-0 z-50 flex flex-col items-center justify-between bg-curtain/98 p-6 text-foreground backdrop-blur-sm"
    >
      <div className="flex w-full max-w-2xl items-center justify-between gap-3">
        <span className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-widest text-muted-foreground">
          <EyeOff className="size-4 text-primary" aria-hidden="true" />
          {t.curtain}
        </span>
        <Btn size="sm" variant="primary" onClick={toggleCurtain}>
          <Eye aria-hidden="true" />
          {t.exitBlindfold}
        </Btn>
      </div>

      <div className="flex flex-col items-center gap-8 text-center">
        <div className="relative flex h-44 w-72 items-center justify-center">
          <div ref={orbRef} className="relative flex size-28 items-center justify-center transition-all duration-150 ease-out">
            <span className="echo-ring absolute inset-0 rounded-full border-2 border-primary" />
            <span className="echo-ring absolute inset-0 rounded-full border-2 border-accent [animation-delay:1.2s]" />
            <span className="size-7 rounded-full bg-primary" />
          </div>
        </div>

        <p className="max-w-lg text-pretty text-sm text-muted-foreground">{t.blindfoldFullHint}</p>
      </div>

      <div className="w-full max-w-2xl">
        {caption ? (
          <p className="rounded-xl border border-border bg-card/95 px-5 py-3.5 text-center text-base leading-relaxed text-foreground shadow-lg">
            {caption}
          </p>
        ) : (
          <div className="h-12" />
        )}
      </div>
    </div>
  )
}
