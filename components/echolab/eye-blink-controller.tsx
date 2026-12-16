'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  Camera,
  Crosshair,
  Eye,
  FolderOpen,
  Keyboard,
  Pause,
  Play,
  ShieldCheck,
  X,
} from 'lucide-react'
import { getAudioEngine } from '@/lib/echolab/audio-engine'
import { cn } from '@/lib/utils'
import { useStore } from './store'

interface FaceLandmarkerLike {
  detectForVideo: (
    video: HTMLVideoElement,
    timestampMs: number,
  ) => {
    faceLandmarks?: { x: number; y: number; z: number }[][]
    faceBlendshapes?: { categories: { categoryName: string; score: number }[] }[]
  }
  close?: () => void
}

function getEyeScannableElements(): HTMLElement[] {
  const nodes = Array.from(
    document.querySelectorAll<HTMLElement>(
      'button:not(:disabled), [role="tab"]:not([aria-disabled="true"]), a[href]',
    ),
  )
  return nodes.filter((el) => {
    if (el.dataset.eyeIgnore === 'true') return false
    if (el.closest('[data-eye-keyboard="true"]')) return false
    const style = window.getComputedStyle(el)
    if (style.visibility === 'hidden' || style.display === 'none' || Number(style.opacity) === 0) return false
    const rect = el.getBoundingClientRect()
    return rect.width >= 16 && rect.height >= 16 && rect.bottom > 4 && rect.top < window.innerHeight - 4
  })
}

function scoreOf(cats: { categoryName: string; score: number }[] | undefined, name: string): number {
  if (!cats) return 0
  return cats.find((c) => c.categoryName === name)?.score ?? 0
}

export function EyeBlinkController() {
  const {
    lang,
    eyeControl,
    setEyeControl,
    eyeMode,
    setEyeMode,
    blinkKeyboardOpen,
    setBlinkKeyboardOpen,
    setMode,
    setLauncherOpen,
    unlockAudio,
    announce,
  } = useStore()

  const videoRef = useRef<HTMLVideoElement>(null)
  const landmarkerRef = useRef<FaceLandmarkerLike | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const rafRef = useRef<number | null>(null)

  const [camStatus, setCamStatus] = useState<'loading' | 'ready' | 'fallback'>('loading')
  const [camHint, setCamHint] = useState<string>('')
  const [paused, setPaused] = useState(false)
  const [dwellEnabled, setDwellEnabled] = useState(true)
  const [showPreview, setShowPreview] = useState(true)
  const [blinkMeter, setBlinkMeter] = useState(0)
  const [eventBadge, setEventBadge] = useState<string | null>(null)

  // Eyes-only scan state
  const [scanBox, setScanBox] = useState<{ top: number; left: number; width: number; height: number } | null>(null)
  const scanIdxRef = useRef(0)
  const activeElRef = useRef<HTMLElement | null>(null)

  // Head-pointer state
  const [cursor, setCursor] = useState<{ x: number; y: number }>({ x: 640, y: 360 })
  const [dwellPct, setDwellPct] = useState(0)
  const [penDown, setPenDown] = useState(false)
  const [clickPulse, setClickPulse] = useState<{ x: number; y: number } | null>(null)

  const neutralRef = useRef<{ x: number; y: number } | null>(null)
  const smoothRef = useRef<{ x: number; y: number }>({ x: 640, y: 360 })
  const dwellTargetRef = useRef<HTMLElement | null>(null)
  const dwellStartRef = useRef(0)
  const penDownRef = useRef(false)
  const jawLatchRef = useRef(false)

  // Refs for fresh state inside rAF loop
  const eyeModeRef = useRef(eyeMode)
  eyeModeRef.current = eyeMode
  const pausedRef = useRef(paused)
  pausedRef.current = paused
  const dwellEnabledRef = useRef(dwellEnabled)
  dwellEnabledRef.current = dwellEnabled
  const kbOpenRef = useRef(blinkKeyboardOpen)
  kbOpenRef.current = blinkKeyboardOpen
  const langRef = useRef(lang)
  langRef.current = lang

  const flashBadge = useCallback((msg: string) => {
    setEventBadge(msg)
    setTimeout(() => setEventBadge((cur) => (cur === msg ? null : cur)), 1300)
  }, [])

  const updateScanHighlight = useCallback((targetIdx: number) => {
    const list = getEyeScannableElements()
    if (!list.length) {
      setScanBox(null)
      activeElRef.current = null
      return
    }
    const safeIdx = ((targetIdx % list.length) + list.length) % list.length
    scanIdxRef.current = safeIdx
    const el = list[safeIdx]
    activeElRef.current = el
    const r = el.getBoundingClientRect()
    setScanBox({ top: r.top - 4, left: r.left - 4, width: r.width + 8, height: r.height + 8 })
  }, [])

  const stepScan = useCallback(
    (dir: 1 | -1) => {
      if (kbOpenRef.current) {
        window.dispatchEvent(new CustomEvent('echolab:eye-step', { detail: { dir } }))
        return
      }
      updateScanHighlight(scanIdxRef.current + dir)
    },
    [updateScanHighlight],
  )

  const triggerHeadClick = useCallback(
    (x: number, y: number) => {
      const el = document.elementFromPoint(x, y) as HTMLElement | null
      const clickable = el?.closest('button, a, [role="tab"], input, label, svg[role="application"]') as HTMLElement | null
      setClickPulse({ x, y })
      setTimeout(() => setClickPulse(null), 420)
      void unlockAudio().then(() => getAudioEngine().click((x / Math.max(1, window.innerWidth)) * 2 - 1))
      if (clickable && typeof clickable.click === 'function') {
        clickable.click()
        const lbl = clickable.getAttribute('aria-label') || clickable.innerText?.trim()?.slice(0, 32) || ''
        if (lbl) flashBadge(langRef.current === 'ar' ? `✓ ${lbl}` : `✓ ${lbl}`)
      }
    },
    [unlockAudio, flashBadge],
  )

  const triggerBlinkAction = useCallback(() => {
    void unlockAudio().then(() => getAudioEngine().click(0))
    if (kbOpenRef.current) {
      window.dispatchEvent(new CustomEvent('echolab:eye-blink'))
      flashBadge(langRef.current === 'ar' ? '👁️ رمشة ← اختيار' : '👁️ Blink → Select')
      return
    }
    if (eyeModeRef.current === 'head-pointer') {
      const { x, y } = smoothRef.current
      triggerHeadClick(x, y)
      return
    }
    const el = activeElRef.current
    if (el) {
      const r = el.getBoundingClientRect()
      setClickPulse({ x: r.left + r.width / 2, y: r.top + r.height / 2 })
      setTimeout(() => setClickPulse(null), 420)
      const lbl = el.getAttribute('aria-label') || el.innerText?.trim()?.slice(0, 34) || ''
      flashBadge(langRef.current === 'ar' ? `👁️ نقر: ${lbl}` : `👁️ Clicked: ${lbl}`)
      el.click()
    }
  }, [unlockAudio, flashBadge, triggerHeadClick])

  const triggerBlinkRef = useRef(triggerBlinkAction)
  triggerBlinkRef.current = triggerBlinkAction
  const stepScanRef = useRef(stepScan)
  stepScanRef.current = stepScan

  // Snap physical page directly from webcam (zero OS file dialog!)
  const captureLessonFromCamera = useCallback(() => {
    const vid = videoRef.current
    if (!vid || vid.videoWidth === 0 || vid.videoHeight === 0) {
      announce(lang === 'ar' ? 'الكاميرا غير متاحة حالياً لالتقاط صفحة.' : 'Camera is not active to capture a page.')
      return
    }
    const c = document.createElement('canvas')
    const scale = Math.min(1, 1024 / Math.max(vid.videoWidth, vid.videoHeight))
    c.width = Math.round(vid.videoWidth * scale)
    c.height = Math.round(vid.videoHeight * scale)
    // Draw un-mirrored so printed text & equations stay readable for OCR!
    c.getContext('2d')!.drawImage(vid, 0, 0, c.width, c.height)
    const dataUrl = c.toDataURL('image/jpeg', 0.9)
    void unlockAudio().then(() => getAudioEngine().chime(0, 'max'))
    flashBadge(lang === 'ar' ? '📷 تم التقاط الصفحة — جاري التحليل...' : '📷 Page Captured — Analyzing...')
    setMode('study')
    window.dispatchEvent(new CustomEvent('echolab:camera-snap', { detail: { dataUrl } }))
  }, [announce, lang, unlockAudio, flashBadge, setMode])

  // Auto-scan interval in Eyes-Only mode
  useEffect(() => {
    if (!eyeControl || eyeMode !== 'eyes-only' || paused || blinkKeyboardOpen) {
      setScanBox(null)
      return
    }
    updateScanHighlight(scanIdxRef.current)
    const id = setInterval(() => {
      updateScanHighlight(scanIdxRef.current + 1)
    }, 1850)
    return () => clearInterval(id)
  }, [eyeControl, eyeMode, paused, blinkKeyboardOpen, updateScanHighlight])

  // Keyboard fallback / judge test shortcut (Space = Blink, Arrows = Glance, R = Recenter, Esc = Close)
  useEffect(() => {
    if (!eyeControl || blinkKeyboardOpen) return
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA') return
      if (e.key === 'Escape') {
        e.preventDefault()
        setEyeControl(false)
      } else if (e.key.toLowerCase() === 'r') {
        neutralRef.current = null
        flashBadge(langRef.current === 'ar' ? 'تم إعادة التوسيط ✓' : 'Recentered ✓')
      } else if (e.key === ' ' && eyeModeRef.current === 'eyes-only') {
        e.preventDefault()
        triggerBlinkRef.current()
      } else if ((e.key === 'ArrowRight' || e.key === 'ArrowDown') && eyeModeRef.current === 'eyes-only') {
        e.preventDefault()
        stepScanRef.current(1)
      } else if ((e.key === 'ArrowLeft' || e.key === 'ArrowUp') && eyeModeRef.current === 'eyes-only') {
        e.preventDefault()
        stepScanRef.current(-1)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [eyeControl, blinkKeyboardOpen, setEyeControl, flashBadge])

  // Main webcam + MediaPipe FaceLandmarker lifecycle
  useEffect(() => {
    if (!eyeControl) return
    let cancelled = false
    setCamStatus('loading')
    setCamHint(lang === 'ar' ? 'جاري تشغيل الكاميرا ومحرّك تتبّع العين محلياً...' : 'Starting local on-device eye-tracking engine...')

    let blinkClosed = false
    let blinkStart = 0
    let lastBlinkTrigger = 0
    let glanceDir: 0 | 1 | -1 = 0
    let glanceStart = 0
    let lastGlanceTrigger = 0
    let lastVideoTime = -1
    let lastMeterUpdate = 0

    const init = async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          throw new Error('NO_CAMERA_API')
        }
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
          audio: false,
        })
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop())
          return
        }
        streamRef.current = stream
        const vid = videoRef.current
        if (vid) {
          vid.srcObject = stream
          await vid.play().catch(() => {})
        }

        const { FilesetResolver, FaceLandmarker } = await import('@mediapipe/tasks-vision')
        if (cancelled) return
        const fileset = await FilesetResolver.forVisionTasks(
          'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.4.0/wasm',
        )
        const modelAssetPath =
          'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task'

        let landmarker: FaceLandmarkerLike
        try {
          landmarker = (await FaceLandmarker.createFromOptions(fileset, {
            baseOptions: { modelAssetPath, delegate: 'GPU' },
            outputFaceBlendshapes: true,
            runningMode: 'VIDEO',
            numFaces: 1,
          })) as unknown as FaceLandmarkerLike
        } catch {
          landmarker = (await FaceLandmarker.createFromOptions(fileset, {
            baseOptions: { modelAssetPath, delegate: 'CPU' },
            outputFaceBlendshapes: true,
            runningMode: 'VIDEO',
            numFaces: 1,
          })) as unknown as FaceLandmarkerLike
        }
        if (cancelled) {
          landmarker.close?.()
          return
        }
        landmarkerRef.current = landmarker
        setCamStatus('ready')
        setCamHint('')

        const loop = () => {
          if (cancelled) return
          const v = videoRef.current
          const lm = landmarkerRef.current
          const now = performance.now()

          if (v && lm && v.readyState >= 2 && v.currentTime !== lastVideoTime) {
            lastVideoTime = v.currentTime
            const res = lm.detectForVideo(v, now)
            const cats = res.faceBlendshapes?.[0]?.categories
            const face = res.faceLandmarks?.[0]

            if (cats && !pausedRef.current) {
              // 1. Deliberate Blink detection (ignores fast natural <210ms blinks & >920ms eye rest!)
              const bL = scoreOf(cats, 'eyeBlinkLeft')
              const bR = scoreOf(cats, 'eyeBlinkRight')
              const blinkAvg = (bL + bR) / 2

              if (now - lastMeterUpdate > 70) {
                lastMeterUpdate = now
                setBlinkMeter(Math.round(Math.min(1, blinkAvg) * 100))
              }

              if (!blinkClosed && blinkAvg >= 0.5) {
                blinkClosed = true
                blinkStart = now
              } else if (blinkClosed && blinkAvg <= 0.34) {
                blinkClosed = false
                const dur = now - blinkStart
                if (dur >= 210 && dur <= 920 && now - lastBlinkTrigger > 550) {
                  lastBlinkTrigger = now
                  triggerBlinkRef.current()
                }
              }

              // 2. Eye-Glance Left/Right stepping (works with ZERO head movement in Eyes-Only mode!)
              if (eyeModeRef.current === 'eyes-only' && !blinkClosed) {
                // Camera is front-facing mirrored: user looking to their screen-right raises eyeLookInLeft + eyeLookOutRight
                const lookRight = (scoreOf(cats, 'eyeLookInLeft') + scoreOf(cats, 'eyeLookOutRight')) / 2
                const lookLeft = (scoreOf(cats, 'eyeLookOutLeft') + scoreOf(cats, 'eyeLookInRight')) / 2
                const curDir: 0 | 1 | -1 = lookRight > 0.5 ? 1 : lookLeft > 0.5 ? -1 : 0
                if (curDir !== 0) {
                  if (curDir !== glanceDir) {
                    glanceDir = curDir
                    glanceStart = now
                  } else if (now - glanceStart >= 270 && now - lastGlanceTrigger > 680) {
                    lastGlanceTrigger = now
                    stepScanRef.current(curDir)
                    flashBadge(
                      curDir === 1
                        ? langRef.current === 'ar'
                          ? '👀 نظرة يمين → التالي'
                          : '👀 Glance Right → Next'
                        : langRef.current === 'ar'
                          ? '👀 نظرة يسار ← السابق'
                          : '👀 Glance Left ← Prev',
                    )
                  }
                } else {
                  glanceDir = 0
                }
              }

              // 3. Head/Face Pointer mode (smooth nose-tip cursor + edge auto-scroll + dwell click + jaw-open drawing)
              if (eyeModeRef.current === 'head-pointer' && face && face[1]) {
                const nose = face[1]
                if (!neutralRef.current) {
                  neutralRef.current = { x: nose.x, y: nose.y }
                }
                const dx = (neutralRef.current.x - nose.x) * 3.1 // mirrored natural direction
                const dy = (nose.y - neutralRef.current.y) * 3.6
                const targetX = Math.max(8, Math.min(window.innerWidth - 8, (0.5 + dx) * window.innerWidth))
                const targetY = Math.max(8, Math.min(window.innerHeight - 8, (0.5 + dy) * window.innerHeight))

                const sm = smoothRef.current
                sm.x += (targetX - sm.x) * 0.22
                sm.y += (targetY - sm.y) * 0.22
                setCursor({ x: Math.round(sm.x), y: Math.round(sm.y) })

                // Edge auto-scroll
                if (sm.y < window.innerHeight * 0.08) window.scrollBy(0, -6)
                else if (sm.y > window.innerHeight * 0.92) window.scrollBy(0, 6)

                // Jaw-open toggle for hands-free drawing on Draw-to-Sound canvas
                const jaw = scoreOf(cats, 'jawOpen')
                const underEl = document.elementFromPoint(sm.x, sm.y) as HTMLElement | null
                const drawCanvas = underEl?.closest('svg[role="application"]') as SVGSVGElement | null
                if (drawCanvas) {
                  if (jaw > 0.42 && !jawLatchRef.current) {
                    jawLatchRef.current = true
                    const nextPen = !penDownRef.current
                    penDownRef.current = nextPen
                    setPenDown(nextPen)
                    drawCanvas.dispatchEvent(
                      new PointerEvent(nextPen ? 'pointerdown' : 'pointerup', {
                        bubbles: true,
                        clientX: sm.x,
                        clientY: sm.y,
                        pointerId: 99,
                      }),
                    )
                  } else if (jaw < 0.25) {
                    jawLatchRef.current = false
                  }
                  if (penDownRef.current) {
                    drawCanvas.dispatchEvent(
                      new PointerEvent('pointermove', {
                        bubbles: true,
                        clientX: sm.x,
                        clientY: sm.y,
                        pointerId: 99,
                      }),
                    )
                  }
                } else if (penDownRef.current) {
                  penDownRef.current = false
                  setPenDown(false)
                }

                // Optional Dwell-to-Click (1.2s hover over a clickable button)
                if (dwellEnabledRef.current && !penDownRef.current) {
                  const btn = underEl?.closest('button:not(:disabled), a[href], [role="tab"]') as HTMLElement | null
                  if (btn && btn === dwellTargetRef.current) {
                    const elapsed = now - dwellStartRef.current
                    const pct = Math.min(100, Math.round((elapsed / 1200) * 100))
                    setDwellPct(pct)
                    if (elapsed >= 1200) {
                      dwellStartRef.current = now + 900 // cooldown
                      setDwellPct(0)
                      triggerHeadClick(sm.x, sm.y)
                    }
                  } else {
                    dwellTargetRef.current = btn
                    dwellStartRef.current = now
                    setDwellPct(0)
                  }
                } else {
                  setDwellPct(0)
                }
              }
            }
          }

          rafRef.current = requestAnimationFrame(loop)
        }

        rafRef.current = requestAnimationFrame(loop)
      } catch {
        if (cancelled) return
        setCamStatus('fallback')
        setCamHint(
          lang === 'ar'
            ? 'الكاميرا غير متصلة — وضع المحاكاة نشط: اضغط Space (رمشة) والأسهم ← → (نظرة).'
            : 'Camera unavailable — Simulation active: press Space (blink) & ← → arrows (eye glance).',
        )
      }
    }

    void init()

    return () => {
      cancelled = true
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current)
        rafRef.current = null
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop())
        streamRef.current = null
      }
      landmarkerRef.current?.close?.()
      landmarkerRef.current = null
      neutralRef.current = null
      penDownRef.current = false
      setPenDown(false)
      setScanBox(null)
    }
  }, [eyeControl, lang, flashBadge, triggerHeadClick])

  if (!eyeControl) return null

  return (
    <>
      {/* 1. Eyes-Only Glowing Scan Frame */}
      {eyeMode === 'eyes-only' && scanBox && !blinkKeyboardOpen && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed z-[60] rounded-xl border-[3px] border-amber-400 shadow-[0_0_24px_rgba(245,158,11,0.75)] transition-all duration-150"
          style={{ top: scanBox.top, left: scanBox.left, width: scanBox.width, height: scanBox.height }}
        />
      )}

      {/* 2. Head/Face Pointer Floating Cursor + Dwell Progress Ring */}
      {eyeMode === 'head-pointer' && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed z-[75] -translate-x-1/2 -translate-y-1/2"
          style={{ left: cursor.x, top: cursor.y }}
        >
          <svg width="44" height="44" viewBox="0 0 44 44">
            <circle cx="22" cy="22" r="16" fill={penDown ? 'rgba(52,211,153,0.28)' : 'rgba(245,158,11,0.2)'} stroke={penDown ? '#34d399' : '#f59e0b'} strokeWidth="2.5" />
            {dwellPct > 0 && (
              <circle
                cx="22"
                cy="22"
                r="19"
                fill="none"
                stroke="#38bdf8"
                strokeWidth="3.5"
                strokeDasharray={`${(dwellPct / 100) * 119.4} 119.4`}
                transform="rotate(-90 22 22)"
              />
            )}
            <circle cx="22" cy="22" r="4" fill="#ffffff" />
          </svg>
        </div>
      )}

      {/* 3. Click Pulse Feedback */}
      {clickPulse && (
        <span
          aria-hidden="true"
          className="pointer-events-none fixed z-[80] size-12 -translate-x-1/2 -translate-y-1/2 animate-ping rounded-full border-2 border-amber-400 bg-amber-400/30"
          style={{ left: clickPulse.x, top: clickPulse.y }}
        />
      )}

      {/* 4. Local On-Device Camera Mini Preview (Privacy-First Corner Widget) */}
      <div
        data-eye-panel="true"
        className="fixed bottom-20 end-3 z-[65] flex w-48 flex-col gap-1.5 rounded-2xl border border-primary/50 bg-card/95 p-2 shadow-2xl backdrop-blur"
      >
        <div className="flex items-center justify-between gap-1 text-[10px] font-semibold">
          <span className="inline-flex items-center gap-1 text-emerald-400">
            <ShieldCheck className="size-3.5" aria-hidden="true" />
            {lang === 'ar' ? '100% محلي على جهازك' : '100% On-Device'}
          </span>
          <button
            type="button"
            data-eye-ignore="true"
            onClick={() => setShowPreview((v) => !v)}
            className="text-muted-foreground hover:text-foreground"
          >
            {showPreview ? (lang === 'ar' ? 'إخفاء' : 'Hide') : lang === 'ar' ? 'إظهار' : 'Show'}
          </button>
        </div>

        <div className={cn('relative overflow-hidden rounded-xl bg-black', !showPreview && 'hidden')}>
          <video
            ref={videoRef}
            playsInline
            muted
            className="aspect-[4/3] w-full -scale-x-100 object-cover opacity-90"
          />
          {camStatus !== 'ready' && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/75 p-2 text-center text-[10px] text-amber-200">
              {camHint}
            </div>
          )}
        </div>

        {/* Live Blink Strength Bar */}
        <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
          <Eye className="size-3 shrink-0 text-primary" aria-hidden="true" />
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
            <div
              className={cn('h-full transition-all duration-75', blinkMeter >= 50 ? 'bg-amber-400' : 'bg-cyan-400')}
              style={{ width: `${blinkMeter}%` }}
            />
          </div>
          <span className="font-mono" dir="ltr">
            {blinkMeter}%
          </span>
        </div>

        {/* Mode Switcher: Eyes-Only vs Head Pointer */}
        <div className="grid grid-cols-2 gap-1 text-[10px]">
          <button
            type="button"
            data-eye-ignore="true"
            onClick={() => setEyeMode('eyes-only')}
            className={cn(
              'rounded-lg border px-1.5 py-1 font-semibold transition-colors',
              eyeMode === 'eyes-only' ? 'border-primary bg-primary/20 text-primary' : 'border-border text-muted-foreground',
            )}
          >
            {lang === 'ar' ? 'العينان فقط' : 'Eyes-Only'}
          </button>
          <button
            type="button"
            data-eye-ignore="true"
            onClick={() => {
              neutralRef.current = null
              setEyeMode('head-pointer')
            }}
            className={cn(
              'rounded-lg border px-1.5 py-1 font-semibold transition-colors',
              eyeMode === 'head-pointer' ? 'border-primary bg-primary/20 text-primary' : 'border-border text-muted-foreground',
            )}
          >
            {lang === 'ar' ? 'مؤشر الرأس' : 'Head Pointer'}
          </button>
        </div>

        {eyeMode === 'head-pointer' && (
          <div className="flex items-center justify-between gap-1 text-[10px]">
            <button
              type="button"
              data-eye-ignore="true"
              onClick={() => {
                neutralRef.current = null
                flashBadge(lang === 'ar' ? 'تم التوسيط ✓' : 'Recentered ✓')
              }}
              className="inline-flex items-center gap-1 rounded-md border border-border px-1.5 py-0.5 text-foreground hover:border-primary"
            >
              <Crosshair className="size-3" aria-hidden="true" />
              {lang === 'ar' ? 'توسيط' : 'Center'}
            </button>
            <button
              type="button"
              data-eye-ignore="true"
              onClick={() => setDwellEnabled((v) => !v)}
              className={cn(
                'rounded-md border px-1.5 py-0.5',
                dwellEnabled ? 'border-cyan-400/60 bg-cyan-500/15 text-cyan-300' : 'border-border text-muted-foreground',
              )}
            >
              {lang === 'ar' ? (dwellEnabled ? 'تثبيت: نشط' : 'تثبيت: مغلق') : dwellEnabled ? 'Dwell: On' : 'Dwell: Off'}
            </button>
          </div>
        )}

        {eventBadge && (
          <div className="rounded-lg border border-amber-400/50 bg-amber-500/15 px-2 py-1 text-center text-[10px] font-semibold text-amber-200">
            {eventBadge}
          </div>
        )}
      </div>

      {/* 5. Floating Eyes-Only Navigation Dock (Zero-Trap Exploration & Revision!) */}
      <div
        role="toolbar"
        aria-label={lang === 'ar' ? 'شريط التنقّل بالعينين فقط' : 'Eyes-Only Navigation Dock'}
        className="fixed inset-x-2 bottom-2 z-[65] mx-auto flex max-w-4xl flex-wrap items-center justify-center gap-1.5 rounded-2xl border border-primary/50 bg-card/95 px-2.5 py-2 shadow-2xl backdrop-blur"
      >
        <button
          type="button"
          onClick={() => {
            setMode('study')
            setLauncherOpen(true)
          }}
          className="inline-flex items-center gap-1 rounded-xl border border-border bg-background px-2.5 py-1.5 text-xs font-semibold hover:border-primary"
        >
          <BookOpen className="size-3.5 text-primary" aria-hidden="true" />
          <span>{lang === 'ar' ? 'الرئيسية' : 'Home'}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setMode('study')
            setLauncherOpen(true)
            setTimeout(() => document.getElementById('saved-lessons-locker')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 120)
          }}
          className="inline-flex items-center gap-1 rounded-xl border border-border bg-background px-2.5 py-1.5 text-xs font-semibold hover:border-primary"
        >
          <FolderOpen className="size-3.5 text-amber-400" aria-hidden="true" />
          <span>{lang === 'ar' ? 'دروسي المحفوظة' : 'Saved Lessons'}</span>
        </button>

        <button
          type="button"
          onClick={() => window.scrollBy({ top: -380, behavior: 'smooth' })}
          className="inline-flex items-center gap-1 rounded-xl border border-border bg-background px-2.5 py-1.5 text-xs font-semibold hover:border-primary"
        >
          <ArrowUp className="size-3.5 text-cyan-400" aria-hidden="true" />
          <span>{lang === 'ar' ? 'اصعد' : 'Up'}</span>
        </button>

        <button
          type="button"
          onClick={() => window.scrollBy({ top: 380, behavior: 'smooth' })}
          className="inline-flex items-center gap-1 rounded-xl border border-border bg-background px-2.5 py-1.5 text-xs font-semibold hover:border-primary"
        >
          <ArrowDown className="size-3.5 text-cyan-400" aria-hidden="true" />
          <span>{lang === 'ar' ? 'انزل' : 'Down'}</span>
        </button>

        {camStatus === 'ready' && (
          <button
            type="button"
            onClick={captureLessonFromCamera}
            className="inline-flex items-center gap-1 rounded-xl border border-emerald-500/50 bg-emerald-500/15 px-2.5 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/25"
          >
            <Camera className="size-3.5" aria-hidden="true" />
            <span>{lang === 'ar' ? 'التقط صفحة درس' : 'Snap Page'}</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => setBlinkKeyboardOpen(!blinkKeyboardOpen)}
          className={cn(
            'inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-semibold',
            blinkKeyboardOpen
              ? 'border-primary bg-primary text-primary-foreground'
              : 'border-primary/50 bg-primary/15 text-primary hover:bg-primary/25',
          )}
        >
          <Keyboard className="size-3.5" aria-hidden="true" />
          <span>{lang === 'ar' ? 'كيبورد الرمش' : 'Blink Keyboard'}</span>
        </button>

        <button
          type="button"
          data-eye-ignore="true"
          onClick={() => setPaused((p) => !p)}
          className="inline-flex items-center gap-1 rounded-xl border border-border bg-background px-2.5 py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
        >
          {paused ? <Play className="size-3.5" aria-hidden="true" /> : <Pause className="size-3.5" aria-hidden="true" />}
          <span>{paused ? (lang === 'ar' ? 'متابعة' : 'Resume') : lang === 'ar' ? 'إيقاف مؤقت' : 'Pause'}</span>
        </button>

        <button
          type="button"
          data-eye-ignore="true"
          onClick={() => setEyeControl(false)}
          aria-label={lang === 'ar' ? 'إغلاق التحكم بالعينين' : 'Close Eye Control'}
          className="inline-flex items-center gap-1 rounded-xl border border-destructive/40 bg-destructive/10 px-2.5 py-1.5 text-xs font-semibold text-destructive hover:bg-destructive/20"
        >
          <X className="size-3.5" aria-hidden="true" />
          <span>{lang === 'ar' ? 'إغلاق' : 'Exit'}</span>
        </button>
      </div>
    </>
  )
}
