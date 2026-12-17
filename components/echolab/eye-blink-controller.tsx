'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  Crosshair,
  Eye,
  FolderOpen,
  Keyboard,
  RefreshCw,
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

function scoreOf(cats: { categoryName: string; score: number }[] | undefined, name: string): number {
  if (!cats) return 0
  return cats.find((c) => c.categoryName === name)?.score ?? 0
}

const VIRTUAL_CAM_RE = /phone|link|virtual|droid|iriun|obs|snap|manycam|epoc/i

export function EyeBlinkController() {
  const {
    lang,
    eyeControl,
    setEyeControl,
    blinkKeyboardOpen,
    setBlinkKeyboardOpen,
    setMode,
    setLauncherOpen,
    unlockAudio,
  } = useStore()

  const videoRef = useRef<HTMLVideoElement>(null)
  const landmarkerRef = useRef<FaceLandmarkerLike | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const rafRef = useRef<number | null>(null)

  const [camStatus, setCamStatus] = useState<'loading' | 'ready' | 'fallback'>('loading')
  const [camHint, setCamHint] = useState<string>('')
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([])
  const [deviceIdx, setDeviceIdx] = useState(0)
  const [faceDetected, setFaceDetected] = useState(false)
  const [dwellEnabled, setDwellEnabled] = useState(true)
  const [blinkMeter, setBlinkMeter] = useState(0)
  const [eventBadge, setEventBadge] = useState<string | null>(null)

  const [cursor, setCursor] = useState<{ x: number; y: number }>(() =>
    typeof window !== 'undefined'
      ? { x: Math.round(window.innerWidth / 2), y: Math.round(window.innerHeight / 2) }
      : { x: 640, y: 360 },
  )
  const [dwellPct, setDwellPct] = useState(0)
  const [penDown, setPenDown] = useState(false)
  const [clickPulse, setClickPulse] = useState<{ x: number; y: number } | null>(null)
  const [portalTarget, setPortalTarget] = useState<HTMLElement | null>(null)

  const neutralRef = useRef<{ x: number; y: number } | null>(null)
  const smoothRef = useRef<{ x: number; y: number }>({ x: 640, y: 360 })
  const dwellTargetRef = useRef<HTMLElement | null>(null)
  const dwellStartRef = useRef(0)
  const penDownRef = useRef(false)
  const jawLatchRef = useRef(false)

  const dwellEnabledRef = useRef(dwellEnabled)
  dwellEnabledRef.current = dwellEnabled
  const kbOpenRef = useRef(blinkKeyboardOpen)
  kbOpenRef.current = blinkKeyboardOpen
  const langRef = useRef(lang)
  langRef.current = lang

  // Portal cursor into any open <dialog> Top Layer so it always stays visible over modals
  useEffect(() => {
    if (!eyeControl) {
      setPortalTarget(null)
      return
    }
    const syncPortal = () => {
      const openDlg = document.querySelector<HTMLElement>('dialog[open]')
      setPortalTarget(openDlg ?? document.body)
    }
    syncPortal()
    const obs = new MutationObserver(syncPortal)
    obs.observe(document.body, { attributes: true, attributeFilter: ['open'], subtree: true, childList: true })
    return () => obs.disconnect()
  }, [eyeControl])

  const flashBadge = useCallback((msg: string) => {
    setEventBadge(msg)
    setTimeout(() => setEventBadge((cur) => (cur === msg ? null : cur)), 1300)
  }, [])

  const triggerHeadClick = useCallback(
    (x: number, y: number) => {
      const el = document.elementFromPoint(x, y) as HTMLElement | null
      const clickable = el?.closest(
        'button, a, [role="tab"], input, label, svg[role="application"]',
      ) as HTMLElement | null
      setClickPulse({ x, y })
      setTimeout(() => setClickPulse(null), 420)
      void unlockAudio().then(() => getAudioEngine().click((x / Math.max(1, window.innerWidth)) * 2 - 1))
      if (clickable && typeof clickable.click === 'function') {
        clickable.click()
        const lbl = clickable.getAttribute('aria-label') || clickable.innerText?.trim()?.slice(0, 28) || ''
        if (lbl) flashBadge(langRef.current === 'ar' ? `✓ ${lbl}` : `✓ ${lbl}`)
      }
    },
    [unlockAudio, flashBadge],
  )

  const triggerBlinkAction = useCallback(() => {
    void unlockAudio().then(() => getAudioEngine().click(0))
    const { x, y } = smoothRef.current
    if (kbOpenRef.current) {
      const el = document.elementFromPoint(x, y) as HTMLElement | null
      const kbBtn = el?.closest('[data-eye-keyboard="true"] button') as HTMLElement | null
      if (kbBtn) {
        triggerHeadClick(x, y)
        return
      }
      window.dispatchEvent(new CustomEvent('echolab:eye-blink'))
      flashBadge(langRef.current === 'ar' ? '👁️ رمشة ← اختيار' : '👁️ Blink → Select')
      return
    }
    triggerHeadClick(x, y)
  }, [unlockAudio, flashBadge, triggerHeadClick])

  const triggerBlinkRef = useRef(triggerBlinkAction)
  triggerBlinkRef.current = triggerBlinkAction

  // Keyboard shortcuts: R = Recenter, Esc = Close Head Nav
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
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [eyeControl, blinkKeyboardOpen, setEyeControl, flashBadge])

  // Main webcam + local MediaPipe FaceLandmarker lifecycle (Head Pointer + Blink)
  useEffect(() => {
    if (!eyeControl) return
    let cancelled = false
    setCamStatus('loading')
    setFaceDetected(false)
    setCamHint(lang === 'ar' ? 'جاري تشغيل الكاميرا...' : 'Starting camera...')

    if (typeof window !== 'undefined') {
      smoothRef.current = { x: window.innerWidth / 2, y: window.innerHeight / 2 }
      setCursor({ x: Math.round(window.innerWidth / 2), y: Math.round(window.innerHeight / 2) })
    }

    let blinkClosed = false
    let blinkStart = 0
    let lastBlinkTrigger = 0
    let lastVideoTime = -1
    let lastUiUpdate = 0

    // Adaptive open-eye blink baseline
    let baseBlink = 0.25
    let calibSamples = 0
    let calibBlinkSum = 0

    const init = async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          throw new Error('NO_CAMERA_API')
        }

        const initialDevices = await navigator.mediaDevices.enumerateDevices().catch(() => [])
        const cams = initialDevices.filter((d) => d.kind === 'videoinput' && d.deviceId)
        let selectedDeviceId: string | undefined
        if (cams.length > 0) {
          const ordered = [...cams].sort((a, b) => {
            const av = VIRTUAL_CAM_RE.test(a.label) ? 1 : 0
            const bv = VIRTUAL_CAM_RE.test(b.label) ? 1 : 0
            return av - bv
          })
          setDevices(ordered)
          const chosen = ordered[deviceIdx % ordered.length]
          if (chosen?.deviceId) selectedDeviceId = chosen.deviceId
        }

        let stream: MediaStream
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: selectedDeviceId
              ? { deviceId: { ideal: selectedDeviceId }, width: { ideal: 640 }, height: { ideal: 480 } }
              : { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
            audio: false,
          })
        } catch {
          stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false })
        }
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop())
          return
        }
        streamRef.current = stream

        const refreshed = (await navigator.mediaDevices.enumerateDevices().catch(() => [])).filter(
          (d) => d.kind === 'videoinput',
        )
        if (refreshed.length > 0 && !cancelled) {
          const ordered = [...refreshed].sort((a, b) => {
            const av = VIRTUAL_CAM_RE.test(a.label) ? 1 : 0
            const bv = VIRTUAL_CAM_RE.test(b.label) ? 1 : 0
            return av - bv
          })
          setDevices(ordered)
        }

        const vid = videoRef.current
        if (vid) {
          vid.srcObject = stream
          await vid.play().catch(() => {})
        }

        const { FilesetResolver, FaceLandmarker } = await import('@mediapipe/tasks-vision')
        if (cancelled) return
        const fileset = await FilesetResolver.forVisionTasks('/mediapipe/wasm')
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
            const hasFace = Boolean(face && face.length > 0 && cats && cats.length > 0)

            if (!hasFace) {
              if (now - lastUiUpdate > 140) {
                lastUiUpdate = now
                setFaceDetected(false)
                setBlinkMeter(0)
              }
            } else if (cats && face) {
              const rawBlink = (scoreOf(cats, 'eyeBlinkLeft') + scoreOf(cats, 'eyeBlinkRight')) / 2

              if (calibSamples < 12) {
                calibSamples++
                calibBlinkSum += rawBlink
                if (calibSamples === 12) baseBlink = Math.min(0.68, calibBlinkSum / 12)
              } else if (rawBlink - baseBlink < 0.08) {
                baseBlink = baseBlink * 0.96 + Math.min(0.68, rawBlink) * 0.04
              }

              const relBlink = Math.min(1, Math.max(0, rawBlink - baseBlink) / Math.max(0.16, 0.92 - baseBlink))

              if (now - lastUiUpdate > 65) {
                lastUiUpdate = now
                setFaceDetected(true)
                setBlinkMeter(Math.round(relBlink * 100))
              }

              // Deliberate blink (170ms..920ms) clicks, long blink (950ms..2200ms) closes Blink Keyboard
              if (!blinkClosed && relBlink >= 0.6) {
                blinkClosed = true
                blinkStart = now
              } else if (blinkClosed && relBlink <= 0.34) {
                blinkClosed = false
                const dur = now - blinkStart
                if (dur >= 950 && dur <= 2200 && kbOpenRef.current) {
                  lastBlinkTrigger = now
                  window.dispatchEvent(new CustomEvent('echolab:eye-back'))
                  flashBadge(langRef.current === 'ar' ? '👁️ رمشة طويلة ← إغلاق' : '👁️ Long Blink → Close')
                } else if (dur >= 170 && dur < 950 && now - lastBlinkTrigger > 620) {
                  lastBlinkTrigger = now
                  triggerBlinkRef.current()
                }
              }

              // Smooth Head Pointer (nose bridge landmark 168 / 1) — stays active inside Blink Keyboard too
              const anchor = face[168] ?? face[1]
              if (anchor) {
                if (!neutralRef.current) neutralRef.current = { x: anchor.x, y: anchor.y }
                const rawDx = neutralRef.current.x - anchor.x
                const rawDy = anchor.y - neutralRef.current.y
                const dead = 0.008
                const adjDx = Math.abs(rawDx) < dead ? 0 : rawDx - Math.sign(rawDx) * dead
                const adjDy = Math.abs(rawDy) < dead ? 0 : rawDy - Math.sign(rawDy) * dead
                const targetX = Math.max(10, Math.min(window.innerWidth - 10, (0.5 + adjDx * 2.8) * window.innerWidth))
                const targetY = Math.max(10, Math.min(window.innerHeight - 10, (0.5 + adjDy * 3.2) * window.innerHeight))

                const sm = smoothRef.current
                sm.x += (targetX - sm.x) * 0.16
                sm.y += (targetY - sm.y) * 0.16
                setCursor({ x: Math.round(sm.x), y: Math.round(sm.y) })

                // Edge auto-scroll (or active modal scroll)
                const openDlg = document.querySelector<HTMLElement>('dialog[open]')
                const scrollTarget: { scrollBy: (x: number, y: number) => void } = openDlg ?? window
                if (sm.y < window.innerHeight * 0.08) scrollTarget.scrollBy(0, -6)
                else if (sm.y > window.innerHeight * 0.92) scrollTarget.scrollBy(0, 6)

                // Jaw-open drawing on Draw-to-Sound canvas
                const jaw = scoreOf(cats, 'jawOpen')
                const underEl = document.elementFromPoint(sm.x, sm.y) as HTMLElement | null
                const drawCanvas = underEl?.closest('svg[role="application"]') as SVGSVGElement | null
                if (drawCanvas) {
                  if (jaw > 0.4 && !jawLatchRef.current) {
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
                  } else if (jaw < 0.24) {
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

                // Dwell-to-Click (1.2s hover over button)
                if (dwellEnabledRef.current && !penDownRef.current) {
                  const btn = underEl?.closest(
                    'button:not(:disabled), a[href], [role="tab"], input[type="checkbox"]:not(:disabled)',
                  ) as HTMLElement | null
                  if (btn && btn === dwellTargetRef.current) {
                    const elapsed = now - dwellStartRef.current
                    const pct = Math.min(100, Math.round((elapsed / 1200) * 100))
                    setDwellPct(pct)
                    if (elapsed >= 1200) {
                      dwellStartRef.current = now + 950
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
      } catch (err) {
        if (cancelled) return
        const code = err instanceof Error ? `${err.name}: ${err.message}` : 'UNKNOWN'
        setCamStatus('fallback')
        const isBusy = /NotReadableError|TrackStartError|AbortError/i.test(code)
        const isDenied = /NotAllowedError|PermissionDeniedError/i.test(code)
        setCamHint(
          lang === 'ar'
            ? isBusy
              ? 'الكاميرا مستخدمة في نافذة أخرى — أغلقها أو بدّل (↻).'
              : isDenied
                ? 'اسمح بإذن الكاميرا من شريط العنوان.'
                : `تعذّر تشغيل الكاميرا (${code.slice(0, 32)}).`
            : isBusy
              ? 'Camera busy in another tab — close it or click ↻.'
              : isDenied
                ? 'Allow camera permission in the address bar.'
                : `Camera unavailable (${code.slice(0, 32)}).`,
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
      setFaceDetected(false)
    }
  }, [eyeControl, deviceIdx, lang, flashBadge, triggerHeadClick])

  if (!eyeControl) return null

  return (
    <>
      {/* 1. Floating Head Pointer Circle + Dwell Ring (always visible on top, including over Blink Keyboard!) */}
      {portalTarget &&
        createPortal(
          <>
            <div
              aria-hidden="true"
              className="pointer-events-none fixed z-[9999] -translate-x-1/2 -translate-y-1/2"
              style={{ left: cursor.x, top: cursor.y }}
            >
              <svg width="44" height="44" viewBox="0 0 44 44">
                <circle
                  cx="22"
                  cy="22"
                  r="16"
                  fill={penDown ? 'rgba(52,211,153,0.28)' : 'rgba(245,158,11,0.22)'}
                  stroke={penDown ? '#34d399' : '#f59e0b'}
                  strokeWidth="2.5"
                />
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
                <circle cx="22" cy="22" r="4.5" fill="#ffffff" />
              </svg>
            </div>

            {clickPulse && (
              <span
                aria-hidden="true"
                className="pointer-events-none fixed z-[9999] size-12 -translate-x-1/2 -translate-y-1/2 animate-ping rounded-full border-2 border-amber-400 bg-amber-400/30"
                style={{ left: clickPulse.x, top: clickPulse.y }}
              />
            )}
          </>,
          portalTarget,
        )}

      {/* 2. Clean Sticky Head-Pointer Camera Strip */}
      <div
        data-eye-panel="true"
        className="sticky top-0 z-[55] border-b border-primary/40 bg-card/95 px-3 py-2 shadow-sm backdrop-blur"
      >
        <div className="mx-auto flex max-w-[1500px] flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative h-9 w-12 shrink-0 overflow-hidden rounded-lg border border-border bg-black">
              <video ref={videoRef} playsInline muted className="h-full w-full -scale-x-100 object-cover opacity-90" />
            </div>

            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-400">
              <ShieldCheck className="size-3.5" aria-hidden="true" />
              {lang === 'ar' ? '100% محلي' : 'On-Device'}
            </span>

            {camStatus !== 'ready' ? (
              <span className="rounded-md bg-amber-500/15 px-2 py-0.5 text-[11px] text-amber-200">{camHint}</span>
            ) : (
              <span
                className={cn(
                  'rounded-md px-2 py-0.5 text-[11px] font-bold',
                  faceDetected ? 'bg-emerald-500/85 text-slate-950' : 'bg-destructive/80 text-white',
                )}
              >
                {faceDetected
                  ? lang === 'ar'
                    ? '✅ مؤشر الرأس نشط'
                    : '✅ Head Pointer Active'
                  : lang === 'ar'
                    ? '👤 لا يوجد وجه'
                    : '👤 No face'}
              </span>
            )}

            {devices.length > 1 && (
              <button
                type="button"
                onClick={() => setDeviceIdx((i) => i + 1)}
                title={lang === 'ar' ? 'تبديل الكاميرا' : 'Switch camera'}
                aria-label={lang === 'ar' ? 'تبديل الكاميرا' : 'Switch camera'}
                className="inline-flex items-center gap-1 rounded-md border border-border px-1.5 py-0.5 text-[11px] text-muted-foreground hover:text-foreground"
              >
                <RefreshCw className="size-3" aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
              <Eye className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
              <div className="h-2 w-20 overflow-hidden rounded-full bg-muted">
                <div
                  className={cn('h-full transition-all duration-75', blinkMeter >= 60 ? 'bg-amber-400' : 'bg-cyan-400')}
                  style={{ width: `${blinkMeter}%` }}
                />
              </div>
              <span className="w-8 font-mono text-[10px]" dir="ltr">
                {blinkMeter}%
              </span>
            </div>

            <button
              type="button"
              onClick={() => {
                neutralRef.current = null
                flashBadge(lang === 'ar' ? 'تم التوسيط ✓' : 'Centered ✓')
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-primary/40 bg-primary/10 px-2.5 py-1 text-[11px] font-semibold text-primary hover:bg-primary/20"
            >
              <Crosshair className="size-3" aria-hidden="true" />
              {lang === 'ar' ? 'توسيط المؤشر' : 'Center'}
            </button>

            <button
              type="button"
              onClick={() => setDwellEnabled((v) => !v)}
              className={cn(
                'rounded-lg border px-2.5 py-1 text-[11px] font-semibold',
                dwellEnabled
                  ? 'border-cyan-400/60 bg-cyan-500/15 text-cyan-300'
                  : 'border-border text-muted-foreground',
              )}
            >
              {lang === 'ar' ? (dwellEnabled ? 'التثبيت (1.2ث): نشط' : 'التثبيت: مغلق') : dwellEnabled ? 'Dwell: On' : 'Dwell: Off'}
            </button>

            {eventBadge && (
              <span className="rounded-lg border border-amber-400/50 bg-amber-500/15 px-2 py-0.5 text-[11px] font-semibold text-amber-200">
                {eventBadge}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* 3. Clean Focused Bottom Navigation Dock */}
      <div
        role="toolbar"
        aria-label={lang === 'ar' ? 'شريط التنقّل بمؤشر الرأس' : 'Head-Pointer Navigation Dock'}
        className="fixed inset-x-2 bottom-2 z-[65] mx-auto flex max-w-2xl flex-wrap items-center justify-center gap-1.5 rounded-2xl border border-primary/50 bg-card/95 px-2.5 py-2 shadow-2xl backdrop-blur"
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
            setTimeout(
              () => document.getElementById('saved-lessons-locker')?.scrollIntoView({ behavior: 'smooth', block: 'center' }),
              120,
            )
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
          onClick={() => setEyeControl(false)}
          aria-label={lang === 'ar' ? 'إغلاق مؤشر الرأس' : 'Close Head Pointer'}
          className="inline-flex items-center gap-1 rounded-xl border border-destructive/40 bg-destructive/10 px-2.5 py-1.5 text-xs font-semibold text-destructive hover:bg-destructive/20"
        >
          <X className="size-3.5" aria-hidden="true" />
          <span>{lang === 'ar' ? 'إغلاق' : 'Exit'}</span>
        </button>
      </div>
    </>
  )
}
