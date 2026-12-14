'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { Headphones, Loader2, Radio, Square, Volume2 } from 'lucide-react'
import type { EchoCastTurn } from '@/app/api/echocast/route'
import { stopSpeaking } from '@/lib/echolab/speech'
import type { StudyMaterial } from '@/lib/echolab/study-presets'
import { cn } from '@/lib/utils'
import { useStore } from './store'
import { Btn } from './ui'

function buildLocalFallbackTurns(m: StudyMaterial): EchoCastTurn[] {
  const firstTerm = m.keyTerms[0]
  return [
    {
      speaker: 'host',
      en: `Welcome to EchoCast! Today we are exploring ${m.title.en}. What is the big idea?`,
      ar: `أهلاً بكم في إيكو كاست! نستكشف اليوم درس ${m.title.ar}. ما الفكرة الأساسية هنا؟`,
    },
    {
      speaker: 'expert',
      en: m.simpleSummary.en || m.detailedSummary.en,
      ar: m.simpleSummary.ar || m.detailedSummary.ar,
    },
    {
      speaker: 'host',
      en: firstTerm ? `That makes sense. Why is ${firstTerm.term.en} so important here?` : `How does this connect to real life?`,
      ar: firstTerm ? `مفهوم جداً. ولماذا يُعدّ مصطلح ${firstTerm.term.ar} مهماً هنا؟` : `كيف يرتبط هذا المفهوم بالواقع العملي؟`,
    },
    {
      speaker: 'expert',
      en: firstTerm ? firstTerm.definition.en : m.detailedSummary.en,
      ar: firstTerm ? firstTerm.definition.ar : m.detailedSummary.ar,
    },
  ]
}

export function EchoCastPlayer({ material }: { material: StudyMaterial }) {
  const { lang, geminiKey, geminiModel, speechRate, unlockAudio } = useStore()
  const [turnsByLesson, setTurnsByLesson] = useState<Record<string, EchoCastTurn[]>>({})
  const [generating, setGenerating] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [activeIdx, setActiveIdx] = useState<number>(-1)
  const abortRef = useRef<AbortController | null>(null)
  const audioCtxRef = useRef<AudioContext | null>(null)
  const sourceRef = useRef<AudioBufferSourceNode | null>(null)

  const turns = turnsByLesson[material.id] ?? null

  const stopPlayback = useCallback(() => {
    abortRef.current?.abort()
    abortRef.current = null
    try {
      sourceRef.current?.stop()
    } catch {
      /* ignore */
    }
    sourceRef.current = null
    stopSpeaking()
    setPlaying(false)
    setActiveIdx(-1)
  }, [])

  useEffect(() => {
    stopPlayback()
  }, [material.id, stopPlayback])

  useEffect(() => () => stopPlayback(), [stopPlayback])

  const playTurnAudio = async (
    text: string,
    speaker: 'host' | 'expert',
    signal: AbortSignal,
  ): Promise<void> => {
    const panValue = speaker === 'host' ? -0.55 : 0.55
    try {
      const res = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, lang, speaker }),
        signal,
      })
      if (!res.ok) throw new Error('TTS failed')
      const arrBuf = await res.arrayBuffer()
      if (signal.aborted) return

      const Ctor =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      if (!audioCtxRef.current || audioCtxRef.current.state === 'closed') {
        audioCtxRef.current = new Ctor()
      }
      const ctx = audioCtxRef.current
      if (ctx.state === 'suspended') await ctx.resume()

      const decoded = await ctx.decodeAudioData(arrBuf.slice(0))
      if (signal.aborted) return

      await new Promise<void>((resolve) => {
        const src = ctx.createBufferSource()
        src.buffer = decoded
        src.playbackRate.value = Math.min(1.4, Math.max(0.8, speechRate))
        const panner = ctx.createStereoPanner()
        panner.pan.value = panValue
        src.connect(panner)
        panner.connect(ctx.destination)
        sourceRef.current = src
        src.onended = () => {
          sourceRef.current = null
          resolve()
        }
        src.start()
      })
    } catch {
      // Offline / fallback to speechSynthesis if not aborted
      if (signal.aborted || typeof window === 'undefined' || !('speechSynthesis' in window)) return
      await new Promise<void>((resolve) => {
        const u = new SpeechSynthesisUtterance(text)
        u.lang = lang === 'ar' ? 'ar-SA' : 'en-US'
        u.rate = speechRate
        u.pitch = speaker === 'host' ? 1.08 : 0.92
        u.onend = () => resolve()
        u.onerror = () => resolve()
        window.speechSynthesis.speak(u)
      })
    }
  }

  const startEchoCast = useCallback(async () => {
    if (playing) {
      stopPlayback()
      return
    }
    await unlockAudio()
    stopSpeaking()

    let script = turnsByLesson[material.id]
    if (!script) {
      setGenerating(true)
      try {
        const context = [
          material.simpleSummary[lang],
          material.detailedSummary[lang],
          material.readingPassage?.[lang] ?? '',
          material.keyTerms.map((k) => `${k.term[lang]}: ${k.definition[lang]}`).join('; '),
        ]
          .filter(Boolean)
          .join('\n')
        const res = await fetch('/api/echocast', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: material.title[lang],
            context,
            apiKey: geminiKey && !geminiKey.startsWith('AIza') ? geminiKey : undefined,
            model: geminiModel || 'gemini-2.5-flash',
          }),
        })
        if (res.ok) {
          const data = (await res.json()) as { turns?: EchoCastTurn[] }
          if (Array.isArray(data.turns) && data.turns.length > 0) {
            script = data.turns
          }
        }
      } catch {
        /* fallback below */
      } finally {
        setGenerating(false)
      }
      if (!script) script = buildLocalFallbackTurns(material)
      setTurnsByLesson((prev) => ({ ...prev, [material.id]: script! }))
    }

    const ctrl = new AbortController()
    abortRef.current = ctrl
    setPlaying(true)

    for (let i = 0; i < script.length; i++) {
      if (ctrl.signal.aborted) break
      setActiveIdx(i)
      const line = script[i]
      await playTurnAudio(line[lang] || line.en, line.speaker, ctrl.signal)
    }

    if (!ctrl.signal.aborted) {
      setPlaying(false)
      setActiveIdx(-1)
    }
  }, [playing, stopPlayback, unlockAudio, turnsByLesson, material, lang, geminiKey, geminiModel, speechRate])

  useEffect(() => {
    const onCmd = (e: Event) => {
      const detail = (e as CustomEvent<{ cmd?: string }>).detail
      if (detail?.cmd === 'echocast-play') {
        document.getElementById('echocast-section')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
        void startEchoCast()
      }
    }
    const onStop = () => stopPlayback()
    window.addEventListener('echolab:cmd', onCmd)
    window.addEventListener('echolab:stop-echocast', onStop)
    return () => {
      window.removeEventListener('echolab:cmd', onCmd)
      window.removeEventListener('echolab:stop-echocast', onStop)
    }
  }, [startEchoCast, stopPlayback])

  return (
    <section
      id="echocast-section"
      aria-label="EchoCast Spatial Podcast"
      className="flex flex-col gap-3 rounded-2xl border border-primary/35 bg-gradient-to-br from-primary/10 via-card to-accent/10 p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="flex size-9 items-center justify-center rounded-xl bg-primary/20 text-primary">
            <Headphones className="size-5" aria-hidden="true" />
          </span>
          <div>
            <h2 className="flex items-center gap-1.5 text-sm font-bold text-foreground">
              <span>EchoCast</span>
              <span className="rounded-full border border-primary/40 bg-primary/15 px-2 py-0.5 font-mono text-[10px] text-primary">
                L ◀━━●━━▶ R
              </span>
            </h2>
            <p className="text-xs text-muted-foreground">
              {lang === 'ar'
                ? 'حوار بالذكاء الاصطناعي بين محاوِر (يسار) وخبير (يمين) · يُفضّل استخدام سماعات الرأس'
                : 'AI-generated 2-host dialogue (Host Left · Expert Right) · Headphones recommended'}
            </p>
          </div>
        </div>

        <Btn
          size="sm"
          variant={playing ? 'accent' : 'primary'}
          disabled={generating}
          onClick={() => void startEchoCast()}
        >
          {generating ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : playing ? (
            <Square className="size-4" aria-hidden="true" />
          ) : (
            <Radio className="size-4" aria-hidden="true" />
          )}
          <span>
            {generating
              ? lang === 'ar'
                ? 'جاري إعداد الحوار...'
                : 'Creating EchoCast...'
              : playing
                ? lang === 'ar'
                  ? 'إيقاف EchoCast'
                  : 'Stop EchoCast'
                : lang === 'ar'
                  ? 'استمع كبودكاست مكاني'
                  : 'Play Spatial Podcast'}
          </span>
        </Btn>
      </div>

      {turns && (
        <ol className="flex flex-col gap-2">
          {turns.map((turn, idx) => {
            const isHost = turn.speaker === 'host'
            const active = activeIdx === idx
            return (
              <li
                key={idx}
                className={cn(
                  'flex items-start gap-2.5 rounded-xl border px-3 py-2 text-xs leading-relaxed transition-all sm:text-sm',
                  active
                    ? isHost
                      ? 'border-accent bg-accent/15 text-foreground shadow-sm'
                      : 'border-primary bg-primary/15 text-foreground shadow-sm'
                    : 'border-border/70 bg-background/60 text-muted-foreground',
                )}
              >
                <span
                  className={cn(
                    'mt-0.5 shrink-0 rounded-md px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase',
                    isHost ? 'bg-accent/20 text-accent' : 'bg-primary/20 text-primary',
                  )}
                >
                  {isHost ? (lang === 'ar' ? 'يسار · محاوِر' : 'L · Host') : lang === 'ar' ? 'يمين · خبير' : 'R · Expert'}
                </span>
                <span className="flex-1">{turn[lang] || turn.en}</span>
                {active && <Volume2 className="mt-0.5 size-4 shrink-0 animate-pulse text-primary" aria-hidden="true" />}
              </li>
            )
          })}
        </ol>
      )}
    </section>
  )
}
