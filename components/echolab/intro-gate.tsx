'use client'

import { useEffect, useRef, useState } from 'react'
import {
  ArrowRight,
  AudioWaveform,
  BookOpen,
  Eye,
  Hand,
  Headphones,
  Languages,
  Moon,
  ShieldCheck,
  Sparkles,
  Sun,
  Volume2,
} from 'lucide-react'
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
  enTitle: string
  arTitle: string
  enBadge: string
  arBadge: string
  enCaption: string
  arCaption: string
  accent: 'amber' | 'cyan'
}

const STORIES: StoryPillar[] = [
  {
    id: 0,
    num: '01',
    image: '/intro/scene-motor.jpg',
    icon: Hand,
    enTitle: 'Head Pointer & Blink',
    arTitle: 'مؤشر الرأس والرمش',
    enBadge: '100% On-Device · No Touch',
    arBadge: '100% محلي · بلا لمس',
    enCaption: 'Steer smoothly with head motion, click by blink or 1.2s dwell, and type via Blink Keyboard.',
    arCaption: 'تحكّم بسلاسة بحركة الرأس، انقر بالرمش أو التثبيت، واكتب بكيبورد الرمش دون لمس الجهاز.',
    accent: 'amber',
  },
  {
    id: 1,
    num: '02',
    image: '/intro/scene-dyslexia.jpg',
    icon: BookOpen,
    enTitle: 'Dyslexia & EchoCast',
    arTitle: 'عُسر القراءة وEchoCast',
    enBadge: 'Reading Ruler · 2-Voice Audio',
    arBadge: 'مسطرة القراءة · بودكاست ثنائي',
    enCaption: 'Calm spaced typography, interactive Reading Ruler focus band, and natural 2-voice study podcasts.',
    arCaption: 'خطوط مريحة متباعدة، مسطرة قراءة أفقية تمنع تشتت العين، وبودكاست ثنائي الصوت.',
    accent: 'cyan',
  },
  {
    id: 2,
    num: '03',
    image: '/intro/scene-blind.jpg',
    icon: Eye,
    enTitle: 'Spatial Audio (Beta)',
    arTitle: 'الصوت المكاني (تجريبي)',
    enBadge: 'Active Beta · Tactile SVG',
    arBadge: 'تجريبي Beta · طباعة برايل SVG',
    enCaption: 'Hear math curves in stereo L↔R pitch and export touchable tactile Braille SVG diagrams.',
    arCaption: 'اسمع المنحنيات بصوت مكاني ستيريو يمين/يسار واطبع رسوماً لمسية قابلة للطباعة لبرايل.',
    accent: 'amber',
  },
  {
    id: 3,
    num: '04',
    image: '/intro/scene-language.jpg',
    icon: Languages,
    enTitle: 'Bilingual SDG 4 & 10',
    arTitle: 'ثنائي اللغة · SDG 4 & 10',
    enBadge: 'Free · Offline-Ready',
    arBadge: 'مجاني · يعمل بلا تثبيت',
    enCaption: 'Zero-install AR/EN adaptive studio for any subject — built for inclusive, low-resource schools.',
    arCaption: 'استوديو مجاني بلا تثبيت بالعربية والإنجليزية لكل التخصصات والمدارس محدودة الموارد.',
    accent: 'cyan',
  },
]

export function IntroGate({ onEnter }: { onEnter: () => void }) {
  const { lang, setLang, theme, setTheme, motion, unlockAudio, announce } = useStore()
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const skipBtnRef = useRef<HTMLButtonElement>(null)
  const [focus, setFocus] = useState<AssistiveFocus>(0)
  const [lockedFocus, setLockedFocus] = useState(false)
  const [exiting, setExiting] = useState(false)
  const [lowBandwidth, setLowBandwidth] = useState(false)
  const [playingSound, setPlayingSound] = useState(false)
  const [reticle, setReticle] = useState({ x: 52, y: 44 })
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 })
  const [demoPhase, setDemoPhase] = useState(0)

  const isLight = theme === 'light'

  // Smooth JS-driven 20fps animation clock for the Showcase live demo (works even if OS reduced-motion is on)
  useEffect(() => {
    if (motion === 'reduce') return
    let raf = 0
    let last = 0
    const tick = (now: number) => {
      if (now - last >= 50) {
        last = now
        setDemoPhase((now / 1000) % 60)
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [motion])

  useEffect(() => {
    skipBtnRef.current?.focus()
    const conn = (navigator as unknown as { connection?: { saveData?: boolean; effectiveType?: string } }).connection
    if (conn?.saveData || conn?.effectiveType === '2g' || conn?.effectiveType === 'slow-2g') {
      setLowBandwidth(true)
    } else {
      STORIES.forEach((st) => {
        const img = new window.Image()
        img.src = st.image
      })
    }
  }, [])

  const focusRef = useRef<AssistiveFocus>(0)
  focusRef.current = focus
  const isLightRef = useRef(isLight)
  isLightRef.current = isLight
  const pulseRef = useRef(0)
  const pointerRef = useRef<{ x: number; y: number; active: boolean }>({ x: 0.5, y: 0.5, active: false })
  const ripplesRef = useRef<Ripple[]>([])

  // Gently transition across the 4 student stories every 5.5s unless user picked one
  useEffect(() => {
    if (motion === 'reduce' || lockedFocus) return
    const id = setInterval(() => {
      setFocus((s) => ((s + 1) % 4) as AssistiveFocus)
    }, 4000)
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
      maxRadius: Math.max(window.innerWidth, window.innerHeight) * 0.48,
      alpha: 0.8,
      color,
    })
    if (ripplesRef.current.length > 8) ripplesRef.current.shift()
  }

  // 60fps Acoustic Waveform & Echolocation Ripples
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let rafId = 0
    let t = 0
    let lastAutoSonar = 0
    const reduce = motion === 'reduce'
    const nodes = Array.from({ length: 38 }, (_, idx) => ({
      x: ((idx * 137.5) % 100) * 0.01 * window.innerWidth,
      y: ((idx * 73.1) % 100) * 0.01 * window.innerHeight,
      r: 2.2 + (idx % 3) * 1.4,
      vy: (idx % 2 === 0 ? -1 : 1) * (0.65 + (idx % 4) * 0.22),
      vx: (idx % 3 === 0 ? 1 : -1) * (0.58 + (idx % 3) * 0.22),
      color: idx % 2 === 0 ? 'amber' : 'cyan',
    }))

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
      if (!reduce) t += 0.048

      if (!reduce && now - lastAutoSonar > 1250) {
        lastAutoSonar = now
        ripplesRef.current.push({
          x: cx,
          y: cy,
          radius: 32,
          maxRadius: Math.max(w, h) * 0.65,
          alpha: 0.68,
          color: focusRef.current % 2 === 0 ? 'amber' : 'cyan',
        })
        if (ripplesRef.current.length > 12) ripplesRef.current.shift()
      }

      const light = isLightRef.current
      const amberRgb = light ? '217, 119, 6' : '245, 158, 11'
      const cyanRgb = light ? '13, 148, 136' : '34, 211, 238'

      // 1. Expanding Sonar Rings
      for (let i = ripplesRef.current.length - 1; i >= 0; i--) {
        const rp = ripplesRef.current[i]
        if (!reduce) {
          rp.radius += 6.2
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
            ? `rgba(${amberRgb}, ${rp.alpha * (light ? 0.55 : 0.45)})`
            : `rgba(${cyanRgb}, ${rp.alpha * (light ? 0.55 : 0.45)})`
        ctx.lineWidth = 2
        ctx.stroke()
      }

      // 2. Interactive Neural Constellation Mesh
      for (let i = 0; i < nodes.length; i++) {
        const p = nodes[i]
        if (!reduce) {
          p.y += p.vy * (1 + pulseRef.current * 0.6)
          p.x += p.vx * (1 + pulseRef.current * 0.6)
          if (p.y < -16) p.y = h + 16
          if (p.y > h + 16) p.y = -16
          if (p.x < -16) p.x = w + 16
          if (p.x > w + 16) p.x = -16
        }
        for (let j = i + 1; j < nodes.length; j++) {
          const q = nodes[j]
          const dx = p.x - q.x
          const dy = p.y - q.y
          const dist = Math.hypot(dx, dy)
          if (dist < 155) {
            const alpha = (1 - dist / 155) * (light ? 0.34 : 0.26)
            ctx.beginPath()
            ctx.moveTo(p.x, p.y)
            ctx.lineTo(q.x, q.y)
            ctx.strokeStyle = p.color === 'amber' ? `rgba(${amberRgb}, ${alpha})` : `rgba(${cyanRgb}, ${alpha})`
            ctx.lineWidth = 1.15
            ctx.stroke()
          }
        }
        if (pointerRef.current.active) {
          const mx = pointerRef.current.x * w
          const my = pointerRef.current.y * h
          const mdist = Math.hypot(p.x - mx, p.y - my)
          if (mdist < 190) {
            ctx.beginPath()
            ctx.moveTo(p.x, p.y)
            ctx.lineTo(mx, my)
            ctx.strokeStyle = `rgba(${amberRgb}, ${(1 - mdist / 190) * (light ? 0.52 : 0.42)})`
            ctx.lineWidth = 1.4
            ctx.stroke()
          }
        }
        ctx.beginPath()
        ctx.arc(p.x, p.y, p.r * (1 + pulseRef.current * 0.35), 0, Math.PI * 2)
        ctx.fillStyle = p.color === 'amber' ? `rgba(${amberRgb}, ${light ? 0.72 : 0.6})` : `rgba(${cyanRgb}, ${light ? 0.72 : 0.6})`
        ctx.fill()
      }

      // 3. Three Bold Flowing Stereo Acoustic Ribbons across the visible mid-backdrop
      const waveY = Math.round(h * 0.56)
      const ribbonColors = [
        `rgba(${cyanRgb}, ${light ? 0.65 : 0.55})`,
        `rgba(${amberRgb}, ${light ? 0.6 : 0.5})`,
        `rgba(234, 88, 12, ${light ? 0.42 : 0.36})`,
      ]
      for (let layer = 0; layer < 3; layer++) {
        ctx.beginPath()
        ctx.strokeStyle = ribbonColors[layer]
        ctx.lineWidth = layer === 0 ? 3.2 : 2.2
        for (let x = 0; x <= w; x += 10) {
          const env = Math.sin((x / w) * Math.PI)
          const amp = (28 + layer * 14) * (1 + pulseRef.current * 0.75)
          const y =
            waveY +
            Math.sin(x * 0.013 + t * (2.2 + layer * 0.7) + focusRef.current) * amp * env +
            Math.cos(x * 0.028 - t * 1.9) * (amp * 0.42) * env
          if (x === 0) ctx.moveTo(x, y)
          else ctx.lineTo(x, y)
        }
        ctx.stroke()
      }

      // 4. Live 36-Bar Glowing Audio Spectrum rising cleanly above the bottom footer
      const barCount = 36
      const barSpacing = w / barCount
      const spectrumBaseY = h - 82
      for (let b = 0; b < barCount; b++) {
        const wave =
          Math.abs(Math.sin(t * 2.3 + b * 0.38 + focusRef.current * 0.7)) * 0.65 +
          Math.abs(Math.cos(t * 1.6 - b * 0.24)) * 0.35
        const barH = (16 + wave * 52) * (1 + pulseRef.current * 0.65)
        const bx = b * barSpacing + barSpacing * 0.35
        const bw = Math.max(3, Math.min(7, barSpacing * 0.32))
        ctx.fillStyle =
          b % 2 === 0
            ? `rgba(${amberRgb}, ${light ? 0.32 : 0.28})`
            : `rgba(${cyanRgb}, ${light ? 0.32 : 0.28})`
        ctx.beginPath()
        ctx.roundRect(bx, spectrumBaseY - barH, bw, barH, 3)
        ctx.fill()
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
    eng.pluck((idx - 1.5) * 0.55, freq, 0.36)
    spawnRipple(window.innerWidth / 2, window.innerHeight / 2, idx % 2 === 0 ? 'amber' : 'cyan')
  }

  const handleTestSound = () => {
    unlockAudio()
    setPlayingSound(true)
    setTimeout(() => setPlayingSound(false), 1200)
    const eng = getAudioEngine()
    spawnRipple(window.innerWidth / 2, window.innerHeight / 2, 'amber')
    const notes = [0.15, 0.42, 0.68, 0.95]
    notes.forEach((norm, idx) => {
      setTimeout(() => {
        const freq = valueToFrequency(norm, true)
        eng.pluck((idx - 1.5) * 0.6, freq, 0.42)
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
        ? 'مرحباً بك في إيكو لاب. مصمّم لمؤشر الرأس وعُسر القراءة والصوت المكاني في كل المواد واللغات.'
        : 'Welcome to EchoLab. Built for Head Pointer control, dyslexia reading focus, and spatial audio across every subject.',
      { speak: true },
    )
  }

  const handleEnter = () => {
    unlockAudio()
    getAudioEngine().welcomeChord()
    spawnRipple(window.innerWidth / 2, window.innerHeight / 2, 'amber')
    setExiting(true)
    setTimeout(onEnter, 320)
  }

  const activeStory = STORIES[focus]
  const ActiveIcon = activeStory.icon

  return (
    <div
      dir={lang === 'ar' ? 'rtl' : 'ltr'}
      onPointerMove={(e) => {
        const nx = e.clientX / Math.max(1, window.innerWidth)
        const ny = e.clientY / Math.max(1, window.innerHeight)
        pointerRef.current = { x: nx, y: ny, active: true }
        setReticle({
          x: Math.min(82, Math.max(18, nx * 100)),
          y: Math.min(76, Math.max(20, ny * 100)),
        })
        if (motion !== 'reduce') {
          setTilt({
            rx: (0.5 - ny) * 7,
            ry: (nx - 0.5) * 9,
          })
        }
      }}
      onPointerDown={(e) => {
        spawnRipple(e.clientX, e.clientY, 'cyan')
      }}
      className={cn(
        'fixed inset-0 z-[100] flex flex-col justify-between overflow-y-auto overflow-x-hidden transition-all duration-300',
        isLight ? 'bg-[#f8fafc] text-slate-900' : 'bg-[#050814] text-slate-100',
        exiting ? 'pointer-events-none opacity-0' : 'opacity-100',
      )}
      role="dialog"
      aria-modal="true"
      aria-label={lang === 'ar' ? 'ترحيب إيكو لاب — اضغط تخطي للدخول المباشر' : 'EchoLab Welcome — press Skip to enter directly'}
      aria-describedby="intro-gate-desc"
    >
      {/* Ambient Mesh Aurora + Subtle Background Student Texture */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        <div
          className={cn(
            'absolute -top-40 start-1/4 h-[460px] w-[460px] rounded-full blur-[120px] transition-colors duration-700',
            isLight ? 'bg-amber-300/25' : 'bg-amber-500/15',
          )}
        />
        <div
          className={cn(
            'absolute -bottom-32 end-1/4 h-[420px] w-[420px] rounded-full blur-[120px] transition-colors duration-700',
            isLight ? 'bg-teal-300/25' : 'bg-cyan-500/12',
          )}
        />
        {!lowBandwidth && (
          <img
            key={`bg-${activeStory.num}`}
            src={activeStory.image}
            alt=""
            decoding="async"
            className={cn(
              'absolute inset-0 h-full w-full scale-105 object-cover transition-opacity duration-700',
              isLight ? 'opacity-[0.06]' : 'opacity-[0.16]',
            )}
          />
        )}
      </div>

      {/* 60fps Acoustic Waveform & Sonar Canvas */}
      <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 z-10 h-full w-full" aria-hidden="true" />

      {/* Top Glass Header — Skip button FIRST in DOM order */}
      <header className="relative z-20 mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-3.5 sm:px-8">
        <div className="flex items-center gap-2.5 sm:gap-3">
          <button
            ref={skipBtnRef}
            type="button"
            onClick={handleEnter}
            className={cn(
              'rounded-full border px-3.5 py-1.5 text-xs font-semibold backdrop-blur-md transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400',
              isLight
                ? 'border-amber-500/40 bg-amber-500/10 text-amber-800 hover:bg-amber-500/20'
                : 'border-amber-400/45 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25',
            )}
          >
            {lang === 'ar' ? 'تخطي إلى التطبيق' : 'Skip to App'}
          </button>

          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500 text-slate-950 shadow-lg shadow-amber-500/25">
              <AudioWaveform className="h-5 w-5" />
            </div>
            <span className={cn('text-lg font-bold tracking-tight', isLight ? 'text-slate-900' : 'text-white')}>
              EchoLab
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setTheme(isLight ? 'studio' : 'light')}
            aria-pressed={isLight}
            aria-label={isLight ? (lang === 'ar' ? 'الوضع الداكن' : 'Dark mode') : lang === 'ar' ? 'الوضع الأبيض الفاتح' : 'White / Light mode'}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium backdrop-blur-md transition',
              isLight
                ? 'border-slate-300 bg-white text-slate-800 shadow-sm hover:bg-slate-100'
                : 'border-white/15 bg-white/5 text-slate-200 hover:bg-white/10',
            )}
          >
            {isLight ? <Moon className="h-3.5 w-3.5 text-slate-700" /> : <Sun className="h-3.5 w-3.5 text-amber-400" />}
            <span className="hidden sm:inline">
              {isLight ? (lang === 'ar' ? 'داكن' : 'Dark') : lang === 'ar' ? 'أبيض' : 'White'}
            </span>
          </button>

          <Segmented
            label={lang === 'ar' ? 'اختيار اللغة' : 'Select language'}
            value={lang}
            onChange={(v) => setLang(v as 'en' | 'ar')}
            options={[
              { value: 'en', label: 'EN' },
              { value: 'ar', label: 'عربي' },
            ]}
          />
        </div>
      </header>

      {/* Main Split Editorial Hero + Live Interactive Showcase Card */}
      <main className="relative z-20 mx-auto my-auto grid w-full max-w-6xl grid-cols-1 items-center gap-7 px-4 py-4 sm:px-8 lg:grid-cols-12 lg:gap-10">
        {/* Left / Start Column: Clean Typography & Primary Actions */}
        <div className="flex flex-col items-start text-start lg:col-span-7">
          <div
            style={{ animationDelay: '40ms' }}
            className={cn(
              'intro-fade-up mb-4 inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-[11px] font-semibold backdrop-blur-md',
              isLight
                ? 'border-amber-500/35 bg-amber-500/10 text-amber-800'
                : 'border-amber-400/35 bg-amber-500/10 text-amber-300',
            )}
          >
            <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
            <span>
              {lang === 'ar'
                ? 'SDG 4 & 10 • يعمل 100% محلياً بالكاميرا والصوت • مجاني وبلا تثبيت'
                : 'SDG 4 & 10 · 100% On-Device Privacy · Free & Zero-Install'}
            </span>
          </div>

          <h1
            style={{ animationDelay: '110ms' }}
            className={cn(
              'intro-fade-up text-balance text-3xl font-extrabold leading-[1.12] tracking-tight sm:text-5xl xl:text-[3.5rem]',
              isLight ? 'text-slate-950' : 'text-white',
            )}
          >
            {lang === 'ar' ? 'تعلّم بلا حواجز. ' : 'Learn Without Barriers. '}
            <span
              className={cn(
                'intro-gradient-flow bg-gradient-to-l bg-clip-text text-transparent',
                isLight
                  ? 'from-amber-600 via-orange-500 to-teal-600'
                  : 'from-amber-300 via-cyan-300 to-orange-400',
              )}
            >
              {lang === 'ar' ? 'بالرأس والصوت والتركيز.' : 'By Head, Sound & Focus.'}
            </span>
          </h1>

          <p
            id="intro-gate-desc"
            style={{ animationDelay: '180ms' }}
            className={cn(
              'intro-fade-up mt-4 max-w-xl text-pretty text-sm leading-relaxed sm:text-base',
              isLight ? 'text-slate-600' : 'text-slate-300',
            )}
          >
            {lang === 'ar'
              ? 'منصة تعليمية شاملة: تحكّم بمؤشر الرأس والرمش بالكاميرا دون لمس، اقرأ بهدوء مع مسطرة عُسر القراءة وبودكاست EchoCast، وحوّل أي درس أو صورة إلى شرح تفاعلي.'
              : 'An inclusive learning studio: navigate hands-free with Head Pointer & Blink, read calmly with Dyslexia focus tools and EchoCast, and turn any lesson or photo into interactive study.'}
          </p>

          <div style={{ animationDelay: '250ms' }} className="intro-fade-up mt-6 flex flex-wrap items-center gap-3">
            <Btn
              variant="primary"
              onClick={handleEnter}
              className="relative h-12 gap-2.5 overflow-hidden rounded-2xl px-7 text-base font-bold shadow-xl shadow-amber-500/25 transition-transform hover:scale-[1.03]"
            >
              <span
                aria-hidden="true"
                className="intro-sheen pointer-events-none absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-white/35 to-transparent"
              />
              <span>{lang === 'ar' ? 'ادخل إلى EchoLab' : 'Enter EchoLab'}</span>
              <ArrowRight className={cn('intro-arrow-nudge h-4 w-4', lang === 'ar' && 'rotate-180')} />
            </Btn>

            <Btn
              variant="outline"
              onClick={handleTestSound}
              className={cn(
                'h-12 gap-2.5 rounded-2xl px-5 text-sm font-semibold backdrop-blur-md transition',
                isLight
                  ? 'border-slate-300 bg-white/90 text-slate-800 hover:border-teal-500 hover:text-teal-700'
                  : 'border-white/20 bg-white/5 text-slate-100 hover:border-cyan-400/50 hover:text-cyan-200',
              )}
            >
              <Volume2 className={cn('h-4 w-4', isLight ? 'text-teal-600' : 'text-cyan-400')} />
              <span>{lang === 'ar' ? 'اسمع تجربة الصوت المكاني' : 'Hear Spatial Sound'}</span>
              <span className="inline-flex h-4 items-end gap-0.5" aria-hidden="true">
                {[0, 1, 2, 3].map((b) => (
                  <span
                    key={b}
                    style={{ animationDelay: `${b * 140}ms` }}
                    className={cn(
                      'intro-bar-dance w-0.5 rounded-full',
                      playingSound ? 'h-4 bg-amber-400' : 'h-3 bg-cyan-400/80',
                    )}
                  />
                ))}
              </span>
            </Btn>
          </div>

          <p className={cn('mt-3 inline-flex items-center gap-1.5 text-xs', isLight ? 'text-slate-500' : 'text-slate-400')}>
            <Headphones className="h-3.5 w-3.5 text-amber-500" />
            <span>
              {lang === 'ar'
                ? 'يُفضّل استخدام سماعات الرأس لسماع التوزيع الصوتي المكاني (يمين / يسار).'
                : 'Headphones recommended for stereo left-to-right spatial audio.'}
            </span>
          </p>
        </div>

        {/* Right / End Column: Crisp Live Interactive Student Showcase Card */}
        <div style={{ animationDelay: '200ms' }} className="intro-fade-up lg:col-span-5">
          <div
            style={{
              transform: `perspective(1000px) translateY(${(Math.sin(demoPhase * 1.7) * 9).toFixed(1)}px) rotateX(${tilt.rx.toFixed(2)}deg) rotateY(${tilt.ry.toFixed(2)}deg)`,
            }}
            className="group relative rounded-3xl p-[2px] shadow-2xl transition-transform duration-150 ease-out"
          >
            {/* Rotating Glowing Conic Light Beam Border */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 overflow-hidden rounded-3xl"
            >
              <div
                className="intro-spin-border absolute -inset-[60%] opacity-85"
                style={{
                  background: isLight
                    ? 'conic-gradient(from 0deg, transparent 0deg, #f59e0b 60deg, #0d9488 140deg, transparent 220deg, #f59e0b 300deg, transparent 360deg)'
                    : 'conic-gradient(from 0deg, transparent 0deg, #fbbf24 60deg, #22d3ee 140deg, transparent 220deg, #fbbf24 300deg, transparent 360deg)',
                }}
              />
            </div>

            <div
              className={cn(
                'relative overflow-hidden rounded-[22px] border',
                isLight
                  ? 'border-slate-200/90 bg-white shadow-slate-900/10'
                  : 'border-white/10 bg-[#0b1224]/95 shadow-black/60',
              )}
            >
            {/* Un-obscured Real Student Photography Window */}
            <div className="relative aspect-[16/10] w-full overflow-hidden sm:aspect-[16/11]">
              {!lowBandwidth ? (
                <img
                  key={activeStory.num}
                  src={activeStory.image}
                  alt={lang === 'ar' ? activeStory.arTitle : activeStory.enTitle}
                  decoding="async"
                  className="intro-card-swap intro-ken-burns h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-slate-900 text-amber-400">
                  <AudioWaveform className="h-12 w-12" />
                </div>
              )}

              {/* Holographic Laser Scan Sweep across the live showcase frame */}
              <div
                aria-hidden="true"
                className="intro-laser-sweep pointer-events-none absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-transparent via-cyan-400/20 to-transparent"
              />

              {/* Live 12-Bar Dancing Audio Spectrum inside the Showcase Card */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute bottom-12 end-3 flex h-5 items-end gap-0.5"
              >
                {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((bar) => (
                  <span
                    key={bar}
                    style={{ animationDelay: `${bar * 90}ms` }}
                    className={cn(
                      'intro-bar-dance h-5 w-1 rounded-full',
                      bar % 2 === 0 ? 'bg-amber-400/80' : 'bg-cyan-400/80',
                    )}
                  />
                ))}
              </div>

              {/* Soft bottom gradient only so the student's face stays crystal clear */}
              <div
                className="pointer-events-none absolute inset-0"
                style={{
                  background:
                    'linear-gradient(180deg, rgba(5,8,20,0.08) 0%, rgba(5,8,20,0.12) 55%, rgba(5,8,20,0.82) 100%)',
                }}
              />

              {/* Top-left Live Pillar Badge */}
              <div className="absolute start-3 top-3 inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-slate-950/75 px-3 py-1 text-[11px] font-semibold text-white backdrop-blur-md">
                <span
                  className={cn(
                    'h-2 w-2 animate-pulse rounded-full',
                    activeStory.accent === 'amber' ? 'bg-amber-400 shadow-[0_0_8px_#f59e0b]' : 'bg-cyan-400 shadow-[0_0_8px_#22d3ee]',
                  )}
                />
                <span>{lang === 'ar' ? activeStory.arBadge : activeStory.enBadge}</span>
              </div>

              {/* Interactive Live Head-Pointer Reticle gliding across 3 mini UI pills on Story 01 */}
              {focus === 0 && (() => {
                const activePill = Math.floor(demoPhase / 1.2) % 3
                const pillPositions = [22, 50, 78]
                const px = pillPositions[activePill]
                const py = 63 + Math.sin(demoPhase * 2.8) * 4
                const labels = lang === 'ar' ? ['🎙️ صوت', '📝 اختبار', '✋ برايل'] : ['🎙️ Voice', '📝 Quiz', '✋ Braille']
                return (
                  <div className="pointer-events-none absolute inset-0" aria-hidden="true">
                    <div className="absolute inset-x-4 top-[58%] flex items-center justify-around gap-2">
                      {labels.map((lbl, idx) => (
                        <div
                          key={lbl}
                          className={cn(
                            'rounded-full border px-2.5 py-1 text-[10px] font-semibold backdrop-blur-md transition-all duration-300',
                            activePill === idx
                              ? 'scale-110 border-amber-400 bg-amber-500/40 text-amber-100 shadow-[0_0_16px_rgba(245,158,11,0.85)]'
                              : 'border-white/20 bg-slate-950/65 text-slate-200',
                          )}
                        >
                          {lbl}
                        </div>
                      ))}
                    </div>
                    <div
                      className="absolute -translate-x-1/2 -translate-y-1/2 transition-all duration-500 ease-out"
                      style={{ left: `${px}%`, top: `${py}%` }}
                    >
                      <div className="relative flex h-11 w-11 items-center justify-center rounded-full border-2 border-amber-400 bg-amber-400/20 shadow-[0_0_24px_rgba(245,158,11,0.85)]">
                        <div className="h-2.5 w-2.5 rounded-full bg-white shadow-[0_0_8px_#fff]" />
                      </div>
                    </div>
                  </div>
                )
              })()}

              {/* Live Animated Reading Ruler scanning over text bars on Story 02 */}
              {focus === 1 && (() => {
                const scanY = 44 + Math.sin(demoPhase * 1.6) * 16
                return (
                  <div className="pointer-events-none absolute inset-0" aria-hidden="true">
                    <div className="absolute inset-x-6 top-[32%] space-y-2 opacity-65">
                      <div className="h-2 w-4/5 rounded-full bg-white/30" />
                      <div className="h-2 w-full rounded-full bg-white/30" />
                      <div className="h-2 w-3/4 rounded-full bg-white/30" />
                    </div>
                    <div
                      className="absolute inset-x-4 h-8 -translate-y-1/2 rounded-lg border-2 border-cyan-300/80 bg-cyan-400/20 shadow-[0_0_24px_rgba(34,211,238,0.45)] backdrop-blur-[1px]"
                      style={{ top: `${scanY}%` }}
                    />
                  </div>
                )
              })()}

              {/* Live Animated Sine-Curve Spatial Audio Sweep on Story 03 */}
              {focus === 2 && (() => {
                const sweepT = (Math.sin(demoPhase * 1.8) + 1) / 2
                const dotX = 12 + sweepT * 76
                const dotY = 50 - Math.sin(sweepT * Math.PI * 2) * 18
                return (
                  <div className="pointer-events-none absolute inset-x-6 top-1/2 -translate-y-1/2" aria-hidden="true">
                    <svg viewBox="0 0 200 60" className="h-16 w-full overflow-visible">
                      <path
                        d="M 10 30 Q 55 2, 100 30 T 190 30"
                        fill="none"
                        stroke="rgba(255,255,255,0.35)"
                        strokeWidth="2.5"
                      />
                      <circle
                        cx={10 + sweepT * 180}
                        cy={30 - Math.sin(sweepT * Math.PI * 2) * 15}
                        r="6.5"
                        fill="#fbbf24"
                        stroke="#ffffff"
                        strokeWidth="2"
                      />
                    </svg>
                    <div
                      className="sr-only"
                      style={{ left: `${dotX}%`, top: `${dotY}%` }}
                    />
                  </div>
                )
              })()}

              {/* Live Bilingual AR <-> EN Pulse on Story 04 */}
              {focus === 3 && (
                <div className="pointer-events-none absolute inset-x-4 top-1/2 flex -translate-y-1/2 justify-center" aria-hidden="true">
                  <div
                    className="rounded-full border border-cyan-300/60 bg-slate-950/75 px-4 py-1.5 text-xs font-bold text-cyan-200 shadow-[0_0_24px_rgba(34,211,238,0.45)] backdrop-blur-md"
                    style={{ transform: `scale(${1 + Math.sin(demoPhase * 3) * 0.06})` }}
                  >
                    {Math.floor(demoPhase / 1.5) % 2 === 0 ? '🇸🇦 العربية ↔ 🇬🇧 English' : '✨ SDG 4 & 10 · Offline Ready'}
                  </div>
                </div>
              )}

              {/* Bottom caption inside the media frame */}
              <div className="absolute inset-x-3 bottom-3 flex items-end justify-between gap-2 text-white">
                <div className="flex items-center gap-2">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-500/90 text-slate-950">
                    <ActiveIcon className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="text-xs font-bold sm:text-sm">
                      {lang === 'ar' ? activeStory.arTitle : activeStory.enTitle}
                    </div>
                  </div>
                </div>
                <span className="rounded-md bg-black/55 px-2 py-0.5 font-mono text-[11px] text-amber-300 backdrop-blur-sm">
                  {activeStory.num} / 04
                </span>
              </div>
            </div>

            {/* Clean Footer Description inside Showcase Card */}
            <div className={cn('px-4 py-3 text-xs leading-relaxed sm:px-5', isLight ? 'text-slate-600' : 'text-slate-300')}>
              <div className="flex items-start gap-2">
                <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" />
                <span>{lang === 'ar' ? activeStory.arCaption : activeStory.enCaption}</span>
              </div>
            </div>
            </div>
          </div>
        </div>
      </main>

      {/* Balanced 4-Card Interactive Pillar Bar (2x2 on mobile, 4-col on desktop — never wraps unevenly) */}
      <footer className="relative z-20 mx-auto w-full max-w-6xl px-4 pb-4 pt-1 sm:px-8">
        <div className="grid grid-cols-2 gap-2 lg:grid-cols-4 lg:gap-3">
          {STORIES.map((st) => {
            const Icon = st.icon
            const active = focus === st.id
            return (
              <button
                key={st.id}
                type="button"
                onClick={() => selectStory(st.id)}
                style={{ animationDelay: `${300 + st.id * 60}ms` }}
                className={cn(
                  'intro-fade-up group relative flex items-center gap-2.5 overflow-hidden rounded-2xl border px-3 py-2.5 text-start backdrop-blur-md transition-all',
                  active
                    ? isLight
                      ? 'border-amber-500 bg-amber-50 text-slate-900 shadow-md shadow-amber-500/10'
                      : 'border-amber-400/70 bg-amber-500/15 text-amber-100 shadow-lg shadow-amber-500/10'
                    : isLight
                      ? 'border-slate-200 bg-white/85 text-slate-700 hover:border-slate-300 hover:bg-white'
                      : 'border-white/10 bg-white/[0.04] text-slate-300 hover:border-white/25 hover:bg-white/[0.08] hover:text-white',
                )}
              >
                {active && !lockedFocus && motion !== 'reduce' && (
                  <span
                    key={`prog-${st.id}-${focus}`}
                    aria-hidden="true"
                    className="intro-progress absolute inset-x-0 bottom-0 h-0.5 origin-left bg-amber-400"
                  />
                )}
                <span
                  className={cn(
                    'flex h-8 w-8 shrink-0 items-center justify-center rounded-xl transition-colors',
                    active
                      ? 'bg-amber-500 text-slate-950'
                      : isLight
                        ? 'bg-slate-100 text-slate-600 group-hover:text-amber-600'
                        : 'bg-white/10 text-cyan-300 group-hover:text-amber-300',
                  )}
                >
                  <Icon className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-xs font-semibold">
                    {lang === 'ar' ? st.arTitle : st.enTitle}
                  </div>
                  <div className={cn('truncate text-[10px]', isLight ? 'text-slate-500' : 'text-slate-400')}>
                    {lang === 'ar' ? st.arBadge : st.enBadge}
                  </div>
                </div>
              </button>
            )
          })}
        </div>
      </footer>
    </div>
  )
}
