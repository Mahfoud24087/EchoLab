'use client'

import { useEffect, useRef, useState } from 'react'
import { AudioWaveform, BookOpen, Eye, Globe2, Mic, Pause, Play, SkipForward } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useStore } from './store'

type SceneIndex = 0 | 1 | 2 | 3 | 4 // 0..3 = 4 full-bleed chapters, 4 = convergence into EchoLab

const SCENE_DURATION_MS = 4500
const CONVERGE_DURATION_MS = 1100

interface ChapterSpec {
  num: string
  image: string
  icon: typeof Eye
  enTitle: string
  arTitle: string
  enSubtitle: string
  arSubtitle: string
  enTelemetry: string
  arTelemetry: string
  accent: 'amber' | 'cyan'
}

const CHAPTERS: ChapterSpec[] = [
  {
    num: '01',
    image: '/intro/scene-blind.jpg',
    icon: Eye,
    enTitle: 'Blindness & Low Vision',
    arTitle: 'المكفوفون وضعاف البصر',
    enSubtitle: 'Graphs, equations, and scientific diagrams transform into 3D spatial soundwaves and spoken telemetry.',
    arSubtitle: 'تتحول الرسوم البيانية والمعادلات إلى موجات صوتية مكانية ثلاثية الأبعاد ومعلومات منطوقة.',
    enTelemetry: 'SPATIAL AUDIO · 440→660 Hz · STEREO PAN L◀━━●━━▶R',
    arTelemetry: 'صوت مكاني · 440→660 هرتز · توزيع ستيريو يمين/يسار',
    accent: 'amber',
  },
  {
    num: '02',
    image: '/intro/scene-dyslexia.jpg',
    icon: BookOpen,
    enTitle: 'Dyslexia & Reading Support',
    arTitle: 'عُسر القراءة وصعوبات التعلم',
    enSubtitle: 'Dense, crowded pages untangle into calm, wide-spaced reading beams with synchronized voice guidance.',
    arSubtitle: 'تُعاد صياغة الصفحات المزدحمة إلى سطور هادئة متباعدة مع تظليل وقراءة صوتية متزامنة.',
    enTelemetry: 'EASY READ · LINE SPACING +45% · SYNC VOICE FOCUS',
    arTelemetry: 'قراءة ميسّرة · تباعد السطور +45% · تتبع صوتي متزامن',
    accent: 'cyan',
  },
  {
    num: '03',
    image: '/intro/scene-motor.jpg',
    icon: Mic,
    enTitle: 'Motor Disabilities',
    arTitle: 'ذوو الإعاقة الحركية',
    enSubtitle: 'Navigate lessons, upload files, and take quizzes 100% hands-free using natural voice commands.',
    arSubtitle: 'افتح الدروس، ارفع الملفات، وأجب عن الاختبارات بالكامل عبر الأوامر الصوتية دون لمس.',
    enTelemetry: 'VOICE COMMANDER · ZERO TOUCH · "OPEN LESSON"',
    arTelemetry: 'التحكم بالصوت · دون استخدام اليدين · «افتح الدرس»',
    accent: 'amber',
  },
  {
    num: '04',
    image: '/intro/scene-language.jpg',
    icon: Globe2,
    enTitle: 'Language Barriers',
    arTitle: 'حواجز اللغة',
    enSubtitle: 'The same lesson switches seamlessly between English and Arabic with native neural speech.',
    arSubtitle: 'ينتقل الدرس نفسه بسلاسة بين العربية والإنجليزية مع نطق عصبي طبيعي مطابق.',
    enTelemetry: 'BILINGUAL NEURAL VOICE · EN ⇄ عربي · RTL/LTR SYNC',
    arTelemetry: 'صوت عصبي ثنائي اللغة · عربي ⇄ EN · تزامن فوري',
    accent: 'cyan',
  },
]

export function CinematicIntro({ onComplete }: { onComplete: () => void }) {
  const { lang, setLang, motion } = useStore()
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [scene, setScene] = useState<SceneIndex>(0)
  const [paused, setPaused] = useState(false)
  const [warping, setWarping] = useState(false)
  const [exiting, setExiting] = useState(false)
  const [reducedMotion, setReducedMotion] = useState(false)
  const pointerRef = useRef({ x: 0.5, y: 0.5 })
  const warpRef = useRef(0)
  const sceneRef = useRef<SceneIndex>(0)
  sceneRef.current = scene

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    setReducedMotion(motion === 'reduce' || mq.matches)
  }, [motion])

  const finish = () => {
    if (exiting) return
    setExiting(true)
    setTimeout(onComplete, 480)
  }

  // Choreographed timeline across the 4 full-bleed chapters -> convergence
  useEffect(() => {
    if (paused) return
    if (reducedMotion) {
      const t = setTimeout(finish, 2600)
      return () => clearTimeout(t)
    }

    setWarping(false)
    const warpTimer = setTimeout(
      () => {
        setWarping(true)
        warpRef.current = 1
      },
      scene < 4 ? SCENE_DURATION_MS - 650 : 500,
    )
    const nextTimer = setTimeout(
      () => {
        if (scene < 4) setScene((s) => (s + 1) as SceneIndex)
        else finish()
      },
      scene < 4 ? SCENE_DURATION_MS : CONVERGE_DURATION_MS,
    )

    return () => {
      clearTimeout(warpTimer)
      clearTimeout(nextTimer)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scene, paused, reducedMotion])

  // Keyboard navigation & Escape to skip
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        finish()
      } else if (e.key === ' ') {
        e.preventDefault()
        setPaused((p) => !p)
      } else if (e.key === 'ArrowRight' && scene < 4) {
        setScene((s) => Math.min(4, s + 1) as SceneIndex)
      } else if (e.key === 'ArrowLeft' && scene > 0) {
        setScene((s) => Math.max(0, s - 1) as SceneIndex)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scene])

  // Persistent 60fps Acoustic Waveform + Warp Light-Streak Canvas Overlay
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let rafId = 0
    let t = 0

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.max(1, Math.floor(window.innerWidth * dpr))
      canvas.height = Math.max(1, Math.floor(window.innerHeight * dpr))
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    resize()
    window.addEventListener('resize', resize)

    const render = () => {
      const w = window.innerWidth
      const h = window.innerHeight
      const cx = w / 2
      const cy = h / 2

      ctx.clearRect(0, 0, w, h)
      if (!reducedMotion) t += 0.024
      warpRef.current *= 0.93

      // 1. CHRONOS-style live undulating stereo waveform along the bottom edge
      const waveY = h - 74
      for (let layer = 0; layer < 2; layer++) {
        ctx.beginPath()
        ctx.strokeStyle = layer === 0 ? 'rgba(34, 211, 238, 0.5)' : 'rgba(245, 158, 11, 0.4)'
        ctx.lineWidth = layer === 0 ? 2 : 1.4
        for (let x = 0; x <= w; x += 10) {
          const env = Math.sin((x / w) * Math.PI)
          const amp = (14 + layer * 8) * (1 + warpRef.current * 1.6)
          const y =
            waveY +
            Math.sin(x * 0.015 + t * (2.2 + layer) + sceneRef.current) * amp * env +
            Math.cos(x * 0.032 - t * 1.7) * (amp * 0.4) * env
          if (x === 0) ctx.moveTo(x, y)
          else ctx.lineTo(x, y)
        }
        ctx.stroke()
      }

      // 2. Radial Light-Streak Warp during chapter transitions
      if (warpRef.current > 0.05 && !reducedMotion) {
        const streaks = 28
        for (let i = 0; i < streaks; i++) {
          const ang = (i / streaks) * Math.PI * 2 + t * 0.4
          const r1 = 80 + (1 - warpRef.current) * 180
          const r2 = r1 + 140 * warpRef.current
          ctx.beginPath()
          ctx.moveTo(cx + Math.cos(ang) * r1, cy + Math.sin(ang) * r1)
          ctx.lineTo(cx + Math.cos(ang) * r2, cy + Math.sin(ang) * r2)
          ctx.strokeStyle =
            i % 2 === 0
              ? `rgba(34, 211, 238, ${warpRef.current * 0.42})`
              : `rgba(245, 158, 11, ${warpRef.current * 0.42})`
          ctx.lineWidth = 1.6
          ctx.stroke()
        }
      }

      if (!reducedMotion) rafId = requestAnimationFrame(render)
    }

    rafId = requestAnimationFrame(render)
    return () => {
      cancelAnimationFrame(rafId)
      window.removeEventListener('resize', resize)
    }
  }, [reducedMotion])

  const active = CHAPTERS[Math.min(scene, 3)]

  return (
    <div
      dir={lang === 'ar' ? 'rtl' : 'ltr'}
      onPointerMove={(e) => {
        pointerRef.current = {
          x: e.clientX / Math.max(1, window.innerWidth),
          y: e.clientY / Math.max(1, window.innerHeight),
        }
      }}
      role="dialog"
      aria-modal="true"
      aria-label={lang === 'ar' ? 'المقدمة التفاعلية لإيكو لاب' : 'EchoLab Cinematic Introduction'}
      className={cn(
        'fixed inset-0 z-[120] flex flex-col justify-between overflow-hidden bg-[#040711] text-slate-100 transition-opacity duration-500',
        exiting ? 'pointer-events-none opacity-0' : 'opacity-100',
      )}
    >
      {/* Full-bleed Ken Burns Camera Layer with Custom Editorial Imagery */}
      {scene < 4 && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
          {CHAPTERS.map((ch, idx) => {
            const isCurrent = scene === idx
            return (
              <img
                key={ch.num}
                src={ch.image}
                alt=""
                className={cn(
                  'absolute inset-0 h-full w-full object-cover transition-all duration-1000 ease-out',
                  isCurrent
                    ? warping
                      ? 'scale-110 opacity-40 blur-[2px]'
                      : 'scale-105 opacity-85'
                    : 'scale-100 opacity-0',
                )}
              />
            )
          })}
          {/* Seamless dark obsidian vignette blending edges into the app palette */}
          <div
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 50% 45%, rgba(4,7,17,0.22) 0%, rgba(4,7,17,0.72) 62%, rgba(4,7,17,0.96) 100%)',
            }}
          />
        </div>
      )}

      {/* Live 60fps Acoustic Waveform & Transit Warp Canvas */}
      <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 z-10 h-full w-full" aria-hidden="true" />

      {/* Top Bar: Brand + Live Telemetry + Controls (Skip, Pause, Language) */}
      <header className="relative z-20 flex flex-wrap items-center justify-between gap-3 px-5 py-4 sm:px-8">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500 text-slate-950 shadow-lg shadow-amber-500/30">
            <AudioWaveform className="h-5 w-5" />
          </div>
          <div>
            <div className="text-sm font-bold tracking-tight text-white">EchoLab</div>
            <div className="font-mono text-[10px] tracking-[0.16em] text-cyan-300/90">
              {scene < 4 ? `CHAPTER ${active.num} / 04` : 'ECHOLAB · READY'}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            aria-label={paused ? (lang === 'ar' ? 'استئناف' : 'Resume') : lang === 'ar' ? 'إيقاف مؤقت' : 'Pause'}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#080d1a]/75 px-3 py-1.5 text-xs font-medium text-slate-200 backdrop-blur-md transition hover:bg-white/10"
          >
            {paused ? <Play className="h-3.5 w-3.5 text-amber-400" /> : <Pause className="h-3.5 w-3.5 text-cyan-400" />}
            <span className="hidden sm:inline">{paused ? (lang === 'ar' ? 'استئناف' : 'Resume') : lang === 'ar' ? 'إيقاف' : 'Pause'}</span>
          </button>

          <button
            type="button"
            onClick={() => setLang(lang === 'en' ? 'ar' : 'en')}
            className="rounded-lg border border-white/15 bg-[#080d1a]/75 px-2.5 py-1.5 text-xs font-medium text-slate-200 backdrop-blur-md transition hover:bg-white/10"
          >
            {lang === 'en' ? 'عربي' : 'EN'}
          </button>

          <button
            type="button"
            onClick={finish}
            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/50 bg-amber-500/20 px-3.5 py-1.5 text-xs font-semibold text-amber-200 backdrop-blur-md transition hover:bg-amber-500/30"
          >
            <span>{lang === 'ar' ? 'تخطي المقدمة' : 'Skip Introduction'}</span>
            <SkipForward className="h-3.5 w-3.5" />
          </button>
        </div>
      </header>

      {/* Right-side Still-Out-There style vertical chapter rail */}
      {scene < 4 && (
        <nav
          aria-label={lang === 'ar' ? 'فصول المقدمة' : 'Introduction chapters'}
          className="fixed end-5 top-1/2 z-20 hidden -translate-y-1/2 flex-col items-end gap-3 md:flex"
        >
          {CHAPTERS.map((ch, idx) => {
            const isCurr = scene === idx
            return (
              <button
                key={ch.num}
                type="button"
                onClick={() => setScene(idx as SceneIndex)}
                className="group flex items-center gap-2.5 text-end"
              >
                <span
                  className={cn(
                    'font-mono text-[11px] transition-opacity',
                    isCurr ? 'text-amber-300 opacity-100' : 'text-slate-400 opacity-60 group-hover:opacity-100',
                  )}
                >
                  {ch.num} · {lang === 'ar' ? ch.arTitle : ch.enTitle}
                </span>
                <span
                  className={cn(
                    'h-2.5 w-2.5 rounded-full border transition-all',
                    isCurr
                      ? 'scale-125 border-amber-300 bg-amber-400 shadow-[0_0_12px_rgba(245,158,11,0.9)]'
                      : 'border-white/30 bg-white/10 group-hover:border-cyan-300',
                  )}
                />
              </button>
            )
          })}
        </nav>
      )}

      {/* Center Editorial Narrative Overlay (or Final Beacon Convergence) */}
      <main className="relative z-20 mx-auto flex w-full max-w-4xl flex-1 flex-col items-center justify-center px-6 text-center">
        <div className="sr-only" aria-live="polite">
          {scene < 4
            ? `${lang === 'ar' ? active.arTitle : active.enTitle}. ${lang === 'ar' ? active.arSubtitle : active.enSubtitle}`
            : 'EchoLab'}
        </div>

        {scene < 4 ? (
          <div className="flex max-w-2xl flex-col items-center">
            <div
              className={cn(
                'mb-4 inline-flex items-center gap-2 rounded-full border px-4 py-1.5 font-mono text-[11px] font-semibold tracking-[0.14em] backdrop-blur-md',
                active.accent === 'amber'
                  ? 'border-amber-400/45 bg-[#080d1a]/75 text-amber-300'
                  : 'border-cyan-400/45 bg-[#080d1a]/75 text-cyan-300',
              )}
            >
              <active.icon className="h-3.5 w-3.5" />
              <span>{lang === 'ar' ? active.arTelemetry : active.enTelemetry}</span>
            </div>

            <h1 className="text-balance text-4xl font-extrabold tracking-tight text-white drop-shadow-[0_8px_32px_rgba(0,0,0,0.95)] sm:text-6xl">
              {lang === 'ar' ? active.arTitle : active.enTitle}
            </h1>

            <p className="mt-4 max-w-xl rounded-2xl bg-[#040711]/60 px-5 py-3 text-sm leading-relaxed text-slate-200 backdrop-blur-md sm:text-base">
              {lang === 'ar' ? active.arSubtitle : active.enSubtitle}
            </p>
          </div>
        ) : (
          /* Scene 4 -> Convergence into EchoLab Beacon Emblem */
          <div className="flex flex-col items-center gap-4">
            <div className="flex h-24 w-24 items-center justify-center rounded-3xl bg-amber-500 text-slate-950 shadow-[0_0_60px_rgba(245,158,11,0.55)]">
              <AudioWaveform className="h-12 w-12" />
            </div>
            <div className="text-3xl font-extrabold tracking-tight text-white">EchoLab</div>
          </div>
        )}
      </main>

      {/* Bottom Telemetry Strip */}
      <footer className="relative z-20 flex items-center justify-between px-6 pb-5 font-mono text-[11px] text-slate-400 sm:px-8">
        <span>{lang === 'ar' ? 'SPACE إيقاف مؤقت · ESC تخطي' : 'SPACE PAUSE · ESC SKIP'}</span>
        <span className="text-cyan-300/80">
          {scene < 4 ? `${scene + 1} / 4` : '100%'}
        </span>
      </footer>
    </div>
  )
}
