'use client'

import { useEffect, useRef, useState } from 'react'
import { ArrowRight, AudioWaveform, BookOpen, Eye, Globe2, Hand, Languages, Sparkles, Volume2 } from 'lucide-react'
import { getAudioEngine, valueToFrequency } from '@/lib/echolab/audio-engine'
import { cn } from '@/lib/utils'
import { useStore } from './store'
import { Btn, Segmented } from './ui'

type AssistiveFocus = 0 | 1 | 2 | 3

interface Ripple {
  x: number
  y: number
  radius: number
  maxRadius: number
  alpha: number
  color: 'amber' | 'cyan'
}

interface StoryPillar {
  id: AssistiveFocus
  num: string
  image: string
  icon: typeof Eye
  enPill: string
  arPill: string
  enCaption: string
  arCaption: string
  accent: 'amber' | 'cyan'
}

const STORIES: StoryPillar[] = [
  {
    id: 0,
    num: '01',
    image: '/intro/scene-blind.jpg',
    icon: Eye,
    enPill: 'Blind · Braille & Sonar',
    arPill: 'المكفوفون · برايل والصوت',
    enCaption: 'Blind & Low Vision · Graphs, equations & pages become 3D spatial sound',
    arCaption: 'المكفوفون وضعاف البصر · الرسوم والمعادلات والصفحات تتحول إلى صوت مكاني',
    accent: 'amber',
  },
  {
    id: 1,
    num: '02',
    image: '/intro/scene-dyslexia.jpg',
    icon: BookOpen,
    enPill: 'Dyslexia · Calm Reading',
    arPill: 'عُسر القراءة · قراءة مريحة',
    enCaption: 'Dyslexia Support · Dense text rearranges into calm, spaced lines with voice',
    arCaption: 'عُسر القراءة · النصوص المزدحمة تتحول إلى سطور هادئة متباعدة مع قراءة صوتية',
    accent: 'cyan',
  },
  {
    id: 2,
    num: '03',
    image: '/intro/scene-motor.jpg',
    icon: Hand,
    enPill: 'Motor-Impaired · Voice Control',
    arPill: 'الإعاقة الحركية · تحكم صوتي',
    enCaption: 'Motor Disabilities · Navigate, upload & take quizzes 100% hands-free by voice',
    arCaption: 'الإعاقة الحركية · تنقّل وارفع الملفات وأجب عن الاختبارات بالصوت فقط دون لمس',
    accent: 'amber',
  },
  {
    id: 3,
    num: '04',
    image: '/intro/scene-language.jpg',
    icon: Languages,
    enPill: 'All Subjects · AR / EN',
    arPill: 'كل المواد واللغات',
    enCaption: 'Every Subject & Language · History, Medicine, Science in natural AR / EN voice',
    arCaption: 'كل المواد واللغات · التاريخ والطب والعلوم بصوت عربي وإنجليزي طبيعي',
    accent: 'cyan',
  },
]

export function IntroGate({ onEnter }: { onEnter: () => void }) {
  const { lang, setLang, motion, unlockAudio, announce } = useStore()
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [focus, setFocus] = useState<AssistiveFocus>(0)
  const [lockedFocus, setLockedFocus] = useState(false)
  const [exiting, setExiting] = useState(false)

  const focusRef = useRef<AssistiveFocus>(0)
  focusRef.current = focus
  const pulseRef = useRef(0)
  const pointerRef = useRef<{ x: number; y: number; active: boolean }>({ x: 0.5, y: 0.5, active: false })
  const ripplesRef = useRef<Ripple[]>([])

  // Gently transition across the 4 real student scenes every 5s unless user clicked/scrolled to one
  useEffect(() => {
    if (motion === 'reduce' || lockedFocus) return
    const id = setInterval(() => {
      setFocus((s) => ((s + 1) % 4) as AssistiveFocus)
    }, 5000)
    return () => clearInterval(id)
  }, [motion, lockedFocus])

  useEffect(() => {
    return getAudioEngine().subscribe(({ active, freq }) => {
      if (active) pulseRef.current = Math.min(1.8, 0.65 + (freq - 220) / 550)
    })
  }, [])

  // Keyboard arrow navigation between the 4 student stories
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
        setFocus((s) => ((s + 1) % 4) as AssistiveFocus)
      } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
        setFocus((s) => ((s + 3) % 4) as AssistiveFocus)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const spawnRipple = (x: number, y: number, color: 'amber' | 'cyan' = 'amber') => {
    ripplesRef.current.push({
      x,
      y,
      radius: 14,
      maxRadius: Math.max(window.innerWidth, window.innerHeight) * 0.55,
      alpha: 0.85,
      color,
    })
    if (ripplesRef.current.length > 8) ripplesRef.current.shift()
  }

  // 60fps Acoustic Waveform & Echolocation Ripples over the full-bleed student scenes
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let rafId = 0
    let t = 0
    let lastAutoSonar = 0
    const reduce = motion === 'reduce' || window.matchMedia('(prefers-reduced-motion: reduce)').matches

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.max(1, Math.floor(window.innerWidth * dpr))
      canvas.height = Math.max(1, Math.floor(window.innerHeight * dpr))
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    resize()
    window.addEventListener('resize', resize)

    const render = (now: number) => {
      const w = window.innerWidth
      const h = window.innerHeight
      const cx = w / 2
      const cy = h / 2

      ctx.clearRect(0, 0, w, h)
      pulseRef.current *= 0.94
      if (!reduce) t += 0.02

      // Gentle echolocation sonar pulse from center
      if (!reduce && now - lastAutoSonar > 2400) {
        lastAutoSonar = now
        ripplesRef.current.push({
          x: cx,
          y: cy,
          radius: 24,
          maxRadius: Math.max(w, h) * 0.6,
          alpha: 0.42,
          color: focusRef.current % 2 === 0 ? 'amber' : 'cyan',
        })
        if (ripplesRef.current.length > 8) ripplesRef.current.shift()
      }

      // 1. Echolocation Ripples
      for (let i = ripplesRef.current.length - 1; i >= 0; i--) {
        const rp = ripplesRef.current[i]
        if (!reduce) {
          rp.radius += 3.8
          rp.alpha *= 0.985
        }
        if (rp.radius > rp.maxRadius || rp.alpha < 0.02) {
          ripplesRef.current.splice(i, 1)
          continue
        }
        ctx.beginPath()
        ctx.arc(rp.x, rp.y, rp.radius, 0, Math.PI * 2)
        ctx.strokeStyle =
          rp.color === 'amber'
            ? `rgba(245, 158, 11, ${rp.alpha * 0.36})`
            : `rgba(34, 211, 238, ${rp.alpha * 0.36})`
        ctx.lineWidth = 1.5
        ctx.stroke()
      }

      // 2. Live Stereo Acoustic Waveform across the lower third
      const waveY = h - 92
      for (let layer = 0; layer < 2; layer++) {
        ctx.beginPath()
        ctx.strokeStyle = layer === 0 ? 'rgba(34, 211, 238, 0.45)' : 'rgba(245, 158, 11, 0.38)'
        ctx.lineWidth = layer === 0 ? 2 : 1.4
        for (let x = 0; x <= w; x += 12) {
          const env = Math.sin((x / w) * Math.PI)
          const amp = (12 + layer * 8) * (1 + pulseRef.current * 0.6)
          const y =
            waveY +
            Math.sin(x * 0.014 + t * (2 + layer) + focusRef.current) * amp * env +
            Math.cos(x * 0.028 - t * 1.5) * (amp * 0.35) * env
          if (x === 0) ctx.moveTo(x, y)
          else ctx.lineTo(x, y)
        }
        ctx.stroke()
      }

      if (!reduce) rafId = requestAnimationFrame(render)
    }

    rafId = requestAnimationFrame(render)
    return () => {
      cancelAnimationFrame(rafId)
      window.removeEventListener('resize', resize)
    }
  }, [motion])

  const selectStory = (idx: AssistiveFocus) => {
    setFocus(idx)
    setLockedFocus(true)
    unlockAudio()
    const eng = getAudioEngine()
    const freq = valueToFrequency(idx / 3, true)
    eng.pluck(freq, (idx - 1.5) * 0.55)
    spawnRipple(window.innerWidth / 2, window.innerHeight / 2, idx % 2 === 0 ? 'amber' : 'cyan')
  }

  const handleTestSound = () => {
    unlockAudio()
    const eng = getAudioEngine()
    spawnRipple(window.innerWidth / 2, window.innerHeight / 2, 'amber')
    const notes = [0.15, 0.42, 0.68, 0.95]
    notes.forEach((norm, idx) => {
      setTimeout(() => {
        const freq = valueToFrequency(norm, true)
        eng.pluck(freq, (idx - 1.5) * 0.6)
        pulseRef.current = 1.4
        spawnRipple(
          window.innerWidth * (0.2 + idx * 0.2),
          window.innerHeight * 0.5,
          idx % 2 === 0 ? 'amber' : 'cyan',
        )
      }, idx * 180)
    })
    announce(
      lang === 'ar'
        ? 'مرحباً بك في إيكو لاب. مصمّم للمكفوفين وعُسر القراءة وذوي الإعاقة الحركية في كل المواد واللغات.'
        : 'Welcome to EchoLab. Built for blind, dyslexic, and motor-impaired learners across every subject and language.',
      { speak: true },
    )
  }

  const handleEnter = () => {
    unlockAudio()
    getAudioEngine().welcomeChord()
    spawnRipple(window.innerWidth / 2, window.innerHeight / 2, 'amber')
    setExiting(true)
    setTimeout(onEnter, 360)
  }

  const activeStory = STORIES[focus]

  return (
    <div
      dir={lang === 'ar' ? 'rtl' : 'ltr'}
      onPointerMove={(e) => {
        pointerRef.current = {
          x: e.clientX / Math.max(1, window.innerWidth),
          y: e.clientY / Math.max(1, window.innerHeight),
          active: true,
        }
      }}
      onPointerDown={(e) => {
        spawnRipple(e.clientX, e.clientY, 'cyan')
      }}
      className={cn(
        'fixed inset-0 z-[100] flex flex-col justify-between overflow-hidden bg-[#040711] text-slate-100 transition-opacity duration-300',
        exiting ? 'pointer-events-none opacity-0' : 'opacity-100',
      )}
      role="dialog"
      aria-modal="true"
      aria-label={lang === 'ar' ? 'بوابة دخول إيكو لاب' : 'EchoLab Welcome Gate'}
    >
      {/* Full-bleed Ken Burns Real Student Photography behind all writing */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        {STORIES.map((st, idx) => {
          const isCurr = focus === idx
          return (
            <img
              key={st.num}
              src={st.image}
              alt=""
              className={cn(
                'absolute inset-0 h-full w-full object-cover transition-all duration-1000 ease-out',
                isCurr ? 'scale-105 opacity-75' : 'scale-100 opacity-0',
              )}
            />
          )
        })}
        {/* Deep obsidian vignette keeping edges seamless & center text crisp */}
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 50% 45%, rgba(4,7,17,0.34) 0%, rgba(4,7,17,0.74) 58%, rgba(4,7,17,0.96) 100%)',
          }}
        />
      </div>

      {/* 60fps Acoustic Waveform & Sonar Canvas */}
      <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 z-10 h-full w-full" aria-hidden="true" />

      {/* Top minimal bar */}
      <header className="relative z-20 flex items-center justify-between px-5 py-3.5 sm:px-8">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500 text-slate-950 shadow-lg shadow-amber-500/30">
            <AudioWaveform className="h-5 w-5" />
          </div>
          <span className="text-lg font-bold tracking-tight text-white">EchoLab</span>
        </div>

        <div className="flex items-center gap-3">
          <Segmented
            label={lang === 'ar' ? 'اختيار اللغة' : 'Select language'}
            value={lang}
            onChange={(v) => setLang(v as 'en' | 'ar')}
            options={[
              { value: 'en', label: 'EN' },
              { value: 'ar', label: 'عربي' },
            ]}
          />
          <button
            type="button"
            onClick={handleEnter}
            className="rounded-lg border border-white/15 bg-[#080d1a]/70 px-3 py-1.5 text-xs text-slate-200 backdrop-blur-md transition hover:bg-white/10 hover:text-white"
          >
            {lang === 'ar' ? 'تخطي' : 'Skip'}
          </button>
        </div>
      </header>

      {/* Right-side Still-Out-There style 4-stop Student Story Rail */}
      <nav
        aria-label={lang === 'ar' ? 'قصص الطلاب' : 'Student stories'}
        className="fixed end-5 top-1/2 z-20 hidden -translate-y-1/2 flex-col items-end gap-3 md:flex"
      >
        {STORIES.map((st) => {
          const isCurr = focus === st.id
          return (
            <button
              key={st.num}
              type="button"
              onClick={() => selectStory(st.id)}
              className="group flex items-center gap-2.5 text-end"
            >
              <span
                className={cn(
                  'font-mono text-[11px] transition-opacity',
                  isCurr ? 'text-amber-300 opacity-100' : 'text-slate-300/70 opacity-70 group-hover:opacity-100',
                )}
              >
                {st.num}
              </span>
              <span
                className={cn(
                  'h-2.5 w-2.5 rounded-full border transition-all',
                  isCurr
                    ? 'scale-125 border-amber-300 bg-amber-400 shadow-[0_0_12px_rgba(245,158,11,0.9)]'
                    : 'border-white/35 bg-white/10 group-hover:border-cyan-300',
                )}
              />
            </button>
          )
        })}
      </nav>

      {/* Centered Hero Typography floating seamlessly over the real student photography */}
      <main className="relative z-20 mx-auto flex max-w-2xl flex-col items-center px-6 text-center">
        <div className="mb-3.5 inline-flex items-center gap-2 rounded-full border border-amber-400/40 bg-[#040711]/75 px-4 py-1.5 text-[11px] font-semibold tracking-[0.06em] text-amber-300 shadow-lg backdrop-blur-md">
          <Sparkles className="h-3.5 w-3.5 shrink-0" />
          <span>{lang === 'ar' ? activeStory.arCaption : activeStory.enCaption}</span>
        </div>

        <h1 className="text-balance text-4xl font-extrabold tracking-tight text-white drop-shadow-[0_6px_30px_rgba(0,0,0,0.95)] sm:text-6xl">
          {lang === 'ar' ? 'أبصِر بالصوت. تعلّم بلا حدود.' : 'See With Sound. Learn Without Limits.'}
        </h1>

        <p className="mt-3.5 max-w-xl text-pretty rounded-2xl bg-[#040711]/65 px-5 py-2.5 text-sm leading-relaxed text-slate-200 backdrop-blur-md sm:text-base">
          {lang === 'ar'
            ? 'من التاريخ والطب واللغات إلى العلوم: يحوّل EchoLab أي كتاب PDF أو صورة أو درس إلى صوت عربي/إنجليزي طبيعي، ووضع قراءة مريح لعُسر القراءة، وتحكم صوتي كامل بلا لمس.'
            : 'From History, Medicine, and Languages to Science: EchoLab turns any PDF, photo, or lesson into natural AR/EN voice, dyslexia-friendly reading, and 100% hands-free control.'}
        </p>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <Btn
            variant="primary"
            onClick={handleEnter}
            className="h-11 gap-2 rounded-xl px-7 text-base font-bold shadow-xl shadow-amber-500/30 transition-transform hover:scale-[1.03]"
          >
            <span>{lang === 'ar' ? 'ادخل إلى EchoLab' : 'Enter EchoLab'}</span>
            <ArrowRight className={cn('h-4 w-4', lang === 'ar' && 'rotate-180')} />
          </Btn>

          <Btn
            variant="outline"
            onClick={handleTestSound}
            className="h-11 gap-2 rounded-xl border-white/25 bg-[#080d1a]/80 px-5 text-sm font-medium text-slate-100 backdrop-blur-md hover:border-cyan-400/50 hover:text-cyan-200"
          >
            <Volume2 className="h-4 w-4 text-cyan-400" />
            <span>{lang === 'ar' ? 'اسمع التجربة الصوتية' : 'Hear Spatial Sound'}</span>
          </Btn>
        </div>
      </main>

      {/* Bottom Interactive Student Category Pills */}
      <footer className="relative z-20 mx-auto flex w-full max-w-4xl flex-col items-center gap-1.5 px-4 pb-4">
        <div className="flex flex-wrap items-center justify-center gap-2">
          {STORIES.map((st) => {
            const Icon = st.icon
            const active = focus === st.id
            return (
              <button
                key={st.id}
                type="button"
                onClick={() => selectStory(st.id)}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium backdrop-blur-md transition',
                  active
                    ? 'border-amber-400/80 bg-amber-500/25 text-amber-200 shadow-lg shadow-amber-500/20'
                    : 'border-white/15 bg-[#080d1a]/75 text-slate-200 hover:border-white/30 hover:text-white',
                )}
              >
                <Icon className={cn('h-3.5 w-3.5', active ? 'text-amber-400' : 'text-cyan-400')} />
                <span>{lang === 'ar' ? st.arPill : st.enPill}</span>
              </button>
            )
          })}
        </div>
      </footer>
    </div>
  )
}
