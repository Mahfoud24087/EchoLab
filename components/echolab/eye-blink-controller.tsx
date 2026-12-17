'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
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

function getEyeScannableElements(): HTMLElement[] {
  const openDialog = document.querySelector<HTMLElement>('dialog[open]')
  const selector =
    'button:not(:disabled), [role="tab"]:not([aria-disabled="true"]), a[href], input[type="checkbox"]:not(:disabled)'

  const filterVisible = (list: HTMLElement[]) =>
    list.filter((el) => {
      if (el.dataset.eyeIgnore === 'true') return false
      if (el.closest('[data-eye-keyboard="true"]')) return false
      if (el.closest('[data-eye-panel="true"]')) return false
      const style = window.getComputedStyle(el)
      if (style.visibility === 'hidden' || style.display === 'none' || Number(style.opacity) === 0) return false
      const rect = el.getBoundingClientRect()
      return rect.width >= 12 && rect.height >= 12
    })

  if (openDialog) {
    return filterVisible(Array.from(openDialog.querySelectorAll<HTMLElement>(selector)))
  }

  // Prioritize app body (<main>) first, then bottom dock, then TopBar (<header>) last!
  const mainEl = document.querySelector('main')
  const dockEl = document.querySelector('[role="toolbar"]')
  const headerEl = document.querySelector('header')
  const mainItems = mainEl ? filterVisible(Array.from(mainEl.querySelectorAll<HTMLElement>(selector))) : []
  const dockItems = dockEl ? filterVisible(Array.from(dockEl.querySelectorAll<HTMLElement>(selector))) : []
  const headerItems = headerEl ? filterVisible(Array.from(headerEl.querySelectorAll<HTMLElement>(selector))) : []

  const seen = new Set<HTMLElement>()
  const ordered: HTMLElement[] = []
  for (const el of [...mainItems, ...dockItems, ...headerItems]) {
    if (!seen.has(el)) {
      seen.add(el)
      ordered.push(el)
    }
  }
  return ordered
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
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([])
  const [deviceIdx, setDeviceIdx] = useState(0)
  const [faceDetected, setFaceDetected] = useState(false)
  const [eyesClosed, setEyesClosed] = useState(false)
  const [autoScan, setAutoScan] = useState(false) // OFF by default: never moves by itself!
  const [paused, setPaused] = useState(false)
  const [dwellEnabled, setDwellEnabled] = useState(true)
  const [showPreview, setShowPreview] = useState(false)
  const [blinkMeter, setBlinkMeter] = useState(0)
  const [gazeOffset, setGazeOffset] = useState(0) // -1 (left) .. 0 (center) .. +1 (right)
  const [eyeSpeed, setEyeSpeed] = useState<'calm' | 'normal'>('calm')
  const [eventBadge, setEventBadge] = useState<string | null>(null)
  const recalibrateEyeRef = useRef(true)
  const eyeSpeedRef = useRef(eyeSpeed)
  eyeSpeedRef.current = eyeSpeed

  // Eyes-only scan state
  const [scanBox, setScanBox] = useState<{ top: number; left: number; width: number; height: number } | null>(null)
  const scanIdxRef = useRef(0)
  const activeElRef = useRef<HTMLElement | null>(null)

  // Head-pointer state
  const [cursor, setCursor] = useState<{ x: number; y: number }>(() =>
    typeof window !== 'undefined' ? { x: Math.round(window.innerWidth / 2), y: Math.round(window.innerHeight / 2) } : { x: 640, y: 360 },
  )
  const [dwellPct, setDwellPct] = useState(0)
  const [penDown, setPenDown] = useState(false)
  const [clickPulse, setClickPulse] = useState<{ x: number; y: number } | null>(null)
  const [portalTarget, setPortalTarget] = useState<HTMLElement | null>(null)

  // Track open <dialog> so the floating circle portals into the browser's Top Layer above any modal!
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

  const neutralRef = useRef<{ x: number; y: number } | null>(null)
  const smoothRef = useRef<{ x: number; y: number }>({ x: 640, y: 360 })
  const dwellTargetRef = useRef<HTMLElement | null>(null)
  const dwellStartRef = useRef(0)
  const penDownRef = useRef(false)
  const jawLatchRef = useRef(false)

  // Refs for fresh state inside rAF / timers
  const eyeModeRef = useRef(eyeMode)
  eyeModeRef.current = eyeMode
  const pausedRef = useRef(paused)
  pausedRef.current = paused
  const dwellEnabledRef = useRef(dwellEnabled)
  dwellEnabledRef.current = dwellEnabled
  const kbOpenRef = useRef(blinkKeyboardOpen)
  kbOpenRef.current = blinkKeyboardOpen
  const faceDetectedRef = useRef(faceDetected)
  faceDetectedRef.current = faceDetected
  const eyesClosedRef = useRef(eyesClosed)
  eyesClosedRef.current = eyesClosed
  const langRef = useRef(lang)
  langRef.current = lang

  const flashBadge = useCallback((msg: string) => {
    setEventBadge(msg)
    setTimeout(() => setEventBadge((cur) => (cur === msg ? null : cur)), 1300)
  }, [])

  const syncActiveRect = useCallback(() => {
    const el = activeElRef.current
    if (!el || !el.isConnected) {
      setScanBox(null)
      return
    }
    const r = el.getBoundingClientRect()
    if (r.width <= 0 || r.height <= 0 || r.bottom < 0 || r.top > window.innerHeight) {
      setScanBox(null)
      return
    }
    setScanBox({ top: r.top - 4, left: r.left - 4, width: r.width + 8, height: r.height + 8 })
  }, [])

  const updateScanHighlight = useCallback(
    (targetIdx: number, opts?: { scroll?: boolean }) => {
      const list = getEyeScannableElements()
      if (!list.length) {
        setScanBox(null)
        activeElRef.current = null
        return
      }
      const safeIdx = ((targetIdx % list.length) + list.length) % list.length
      scanIdxRef.current = safeIdx
      if (activeElRef.current) activeElRef.current.removeAttribute('data-eye-active')
      const el = list[safeIdx]
      activeElRef.current = el
      el.setAttribute('data-eye-active', 'true')
      if (opts?.scroll !== false) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' })
      }
      const r = el.getBoundingClientRect()
      setScanBox({ top: r.top - 4, left: r.left - 4, width: r.width + 8, height: r.height + 8 })
    },
    [],
  )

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
    const { x, y } = smoothRef.current
    triggerHeadClick(x, y)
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
    c.getContext('2d')!.drawImage(vid, 0, 0, c.width, c.height)
    const dataUrl = c.toDataURL('image/jpeg', 0.9)
    void unlockAudio().then(() => getAudioEngine().chime(0, 'max'))
    flashBadge(lang === 'ar' ? '📷 تم التقاط الصفحة — جاري التحليل...' : '📷 Page Captured — Analyzing...')
    setMode('study')
    window.dispatchEvent(new CustomEvent('echolab:camera-snap', { detail: { dataUrl } }))
  }, [announce, lang, unlockAudio, flashBadge, setMode])

  // Keep scanBox unused when using unified 2D Eye-Gaze Circle, clean up any old attribute
  useEffect(() => {
    setScanBox(null)
    if (activeElRef.current) {
      activeElRef.current.removeAttribute('data-eye-active')
      activeElRef.current = null
    }
  }, [eyeControl, eyeMode, blinkKeyboardOpen])

  // Keyboard shortcuts (Space = Blink, Arrows = Glance, R = Recenter, Esc = Close)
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

  // Main webcam + local MediaPipe FaceLandmarker lifecycle
  useEffect(() => {
    if (!eyeControl) return
    let cancelled = false
    setCamStatus('loading')
    setFaceDetected(false)
    setEyesClosed(false)
    setCamHint(lang === 'ar' ? 'جاري تشغيل الكاميرا ومحرّك تتبّع العين...' : 'Starting local on-device eye engine...')

    if (typeof window !== 'undefined') {
      smoothRef.current = { x: window.innerWidth / 2, y: window.innerHeight / 2 }
      setCursor({ x: Math.round(window.innerWidth / 2), y: Math.round(window.innerHeight / 2) })
    }

    let blinkClosed = false
    let blinkStart = 0
    let lastBlinkTrigger = 0
    let glanceDir: 0 | 1 | -1 = 0
    let glanceStart = 0
    let glanceLatched = false // Edge-triggered: 1 step per glance until eyes return to center!
    let vertLatched = false
    let smoothGaze = 0
    let smoothGazeY = 0
    let lastVideoTime = -1
    let lastUiUpdate = 0

    // Adaptive per-user baseline (prevents 66% open-eye false "eyes closed"!)
    let baseBlink = 0.25
    let baseGazeX = 0.5
    let baseGazeY = 0.5
    let calibSamples = 0
    let calibBlinkSum = 0
    let calibGazeXSum = 0
    let calibGazeYSum = 0
    recalibrateEyeRef.current = true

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

        // Refresh device labels after permission granted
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
        // Self-hosted WASM in /mediapipe/wasm (zero CDN failure & works offline!)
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
                setEyesClosed(false)
                setBlinkMeter(0)
              }
            } else if (cats && face && !pausedRef.current) {
              const bL = scoreOf(cats, 'eyeBlinkLeft')
              const bR = scoreOf(cats, 'eyeBlinkRight')
              const rawBlink = (bL + bR) / 2

              // Compute true 2D iris position inside eye sockets (0..1) when 478 iris landmarks are present
              let rawGazeX = 0.5
              let rawGazeY = 0.5
              if (face.length >= 474 && face[33] && face[133] && face[362] && face[263] && face[468] && face[473]) {
                const spanL = Math.max(0.005, Math.abs(face[133].x - face[33].x))
                const ratioL = (face[468].x - Math.min(face[33].x, face[133].x)) / spanL
                const spanR = Math.max(0.005, Math.abs(face[263].x - face[362].x))
                const ratioR = (face[473].x - Math.min(face[362].x, face[263].x)) / spanR
                // Flip horizontally because webcam is mirrored to user's perspective
                rawGazeX = 1 - (ratioL + ratioR) / 2

                if (face[159] && face[145] && face[386] && face[374]) {
                  const vSpanL = Math.max(0.004, Math.abs(face[145].y - face[159].y))
                  const vRatioL = (face[468].y - Math.min(face[159].y, face[145].y)) / vSpanL
                  const vSpanR = Math.max(0.004, Math.abs(face[374].y - face[386].y))
                  const vRatioR = (face[473].y - Math.min(face[386].y, face[374].y)) / vSpanR
                  rawGazeY = (vRatioL + vRatioR) / 2
                }
              } else {
                const lookRight = (scoreOf(cats, 'eyeLookInLeft') + scoreOf(cats, 'eyeLookOutRight')) / 2
                const lookLeft = (scoreOf(cats, 'eyeLookOutLeft') + scoreOf(cats, 'eyeLookInRight')) / 2
                const lookDown = (scoreOf(cats, 'eyeLookDownLeft') + scoreOf(cats, 'eyeLookDownRight')) / 2
                const lookUp = (scoreOf(cats, 'eyeLookUpLeft') + scoreOf(cats, 'eyeLookUpRight')) / 2
                rawGazeX = 0.5 + (lookRight - lookLeft) * 0.45
                rawGazeY = 0.5 + (lookDown - lookUp) * 0.45
              }

              // Fast 12-frame adaptive calibration on startup or when user clicks Calibrate
              if (recalibrateEyeRef.current) {
                calibSamples++
                calibBlinkSum += rawBlink
                calibGazeXSum += rawGazeX
                calibGazeYSum += rawGazeY
                if (calibSamples >= 12) {
                  baseBlink = Math.min(0.68, calibBlinkSum / calibSamples)
                  baseGazeX = calibGazeXSum / calibSamples
                  baseGazeY = calibGazeYSum / calibSamples
                  calibSamples = 0
                  calibBlinkSum = 0
                  calibGazeXSum = 0
                  calibGazeYSum = 0
                  recalibrateEyeRef.current = false
                }
              } else {
                const deltaFromBase = rawBlink - baseBlink
                if (deltaFromBase < 0.08) {
                  baseBlink = baseBlink * 0.96 + Math.min(0.68, rawBlink) * 0.04
                }
              }

              // Relative blink activation (0 = open eyes, 1 = fully closed)
              const blinkRise = Math.max(0, rawBlink - baseBlink)
              const blinkHeadroom = Math.max(0.16, 0.92 - baseBlink)
              const relBlink = Math.min(1, blinkRise / blinkHeadroom)
              const isClosedNow = relBlink >= 0.72

              // Combine Iris landmark ratio + MediaPipe eyeLook blendshapes + smooth EMA filter
              const lookRightBlend = (scoreOf(cats, 'eyeLookInLeft') + scoreOf(cats, 'eyeLookOutRight')) / 2
              const lookLeftBlend = (scoreOf(cats, 'eyeLookOutLeft') + scoreOf(cats, 'eyeLookInRight')) / 2
              const lookUpBlend = (scoreOf(cats, 'eyeLookUpLeft') + scoreOf(cats, 'eyeLookUpRight')) / 2
              const lookDownBlend = (scoreOf(cats, 'eyeLookDownLeft') + scoreOf(cats, 'eyeLookDownRight')) / 2
              const blendGazeX = (lookRightBlend - lookLeftBlend) * 1.25
              const blendGazeY = (lookDownBlend - lookUpBlend) * 1.25
              const irisNormX = Math.max(-1, Math.min(1, (rawGazeX - baseGazeX) / 0.065))
              const irisNormY = Math.max(-1, Math.min(1, (rawGazeY - baseGazeY) / 0.09))
              const rawCombinedX = Math.max(-1, Math.min(1, irisNormX * 0.6 + blendGazeX * 0.6))
              const rawCombinedY = Math.max(-1, Math.min(1, irisNormY * 0.55 + blendGazeY * 0.65))
              // Heavy low-pass filter kills webcam pixel noise so the circle NEVER jumps randomly
              smoothGaze = smoothGaze * 0.86 + rawCombinedX * 0.14
              smoothGazeY = smoothGazeY * 0.86 + rawCombinedY * 0.14

              if (now - lastUiUpdate > 60) {
                lastUiUpdate = now
                setFaceDetected(true)
                setEyesClosed(isClosedNow)
                setBlinkMeter(Math.round(relBlink * 100))
                setGazeOffset(Math.round(smoothGaze * 100) / 100)
              }

              // 1. Effortless Blink detection:
              //    - Short deliberate blink (170ms..920ms) -> Click / Select
              //    - Long blink (950ms..2200ms) -> Close Blink Keyboard / Back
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

              // 2. Smooth Floating Circle Cursor for BOTH Eyes-Only (2D Iris Gaze) & Head Pointer!
              if (kbOpenRef.current) {
                // Inside Blink Keyboard: keep edge-triggered left/right stepping for fast row/col picking
                if (eyeModeRef.current === 'eyes-only' && !blinkClosed && !isClosedNow) {
                  const enterThresh = eyeSpeedRef.current === 'calm' ? 0.56 : 0.44
                  const holdMs = eyeSpeedRef.current === 'calm' ? 240 : 150
                  if (Math.abs(smoothGaze) <= 0.26) {
                    glanceLatched = false
                    glanceDir = 0
                  } else if (!glanceLatched) {
                    const curDir: 0 | 1 | -1 = smoothGaze >= enterThresh ? 1 : smoothGaze <= -enterThresh ? -1 : 0
                    if (curDir !== 0) {
                      if (curDir !== glanceDir) {
                        glanceDir = curDir
                        glanceStart = now
                      } else if (now - glanceStart >= holdMs) {
                        glanceLatched = true
                        stepScanRef.current(curDir)
                      }
                    }
                  }
                }
              } else {
                let moved = false
                const sm = smoothRef.current

                if (eyeModeRef.current === 'eyes-only' && !blinkClosed && !isClosedNow) {
                  // Smooth Joystick Velocity with generous center deadzone:
                  // Looking straight keeps the circle 100% STILL so Dwell 1.2s never slips off a button!
                  const deadX = 0.32
                  const deadY = 0.34
                  const maxSpeed = eyeSpeedRef.current === 'calm' ? 5.5 : 10.5
                  const vx =
                    Math.abs(smoothGaze) <= deadX
                      ? 0
                      : Math.sign(smoothGaze) * ((Math.abs(smoothGaze) - deadX) / (1 - deadX)) * maxSpeed
                  const vy =
                    Math.abs(smoothGazeY) <= deadY
                      ? 0
                      : Math.sign(smoothGazeY) * ((Math.abs(smoothGazeY) - deadY) / (1 - deadY)) * maxSpeed
                  if (vx !== 0 || vy !== 0) {
                    sm.x = Math.max(16, Math.min(window.innerWidth - 16, sm.x + vx))
                    sm.y = Math.max(16, Math.min(window.innerHeight - 16, sm.y + vy))
                  }
                  moved = true
                } else if (eyeModeRef.current === 'head-pointer' && face) {
                  const anchor = face[168] ?? face[1]
                  if (anchor) {
                    if (!neutralRef.current) {
                      neutralRef.current = { x: anchor.x, y: anchor.y }
                    }
                    const rawDx = neutralRef.current.x - anchor.x
                    const rawDy = anchor.y - neutralRef.current.y
                    const dead = 0.008
                    const adjDx = Math.abs(rawDx) < dead ? 0 : rawDx - Math.sign(rawDx) * dead
                    const adjDy = Math.abs(rawDy) < dead ? 0 : rawDy - Math.sign(rawDy) * dead
                    const targetX = Math.max(10, Math.min(window.innerWidth - 10, (0.5 + adjDx * 2.8) * window.innerWidth))
                    const targetY = Math.max(10, Math.min(window.innerHeight - 10, (0.5 + adjDy * 3.2) * window.innerHeight))
                    sm.x += (targetX - sm.x) * 0.16
                    sm.y += (targetY - sm.y) * 0.16
                    moved = true
                  }
                }

                if (moved) {
                  setCursor({ x: Math.round(sm.x), y: Math.round(sm.y) })

                  // Edge auto-scroll (or active modal scroll)
                  const openDlg = document.querySelector<HTMLElement>('dialog[open]')
                  const scrollTarget: { scrollBy: (x: number, y: number) => void } = openDlg ?? window
                  if (sm.y < window.innerHeight * 0.08) scrollTarget.scrollBy(0, -6)
                  else if (sm.y > window.innerHeight * 0.92) scrollTarget.scrollBy(0, 6)

                  // Jaw-open drawing in Head Pointer mode
                  const jaw = scoreOf(cats, 'jawOpen')
                  const underEl = document.elementFromPoint(sm.x, sm.y) as HTMLElement | null
                  const drawCanvas = underEl?.closest('svg[role="application"]') as SVGSVGElement | null
                  if (eyeModeRef.current === 'head-pointer' && drawCanvas) {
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

                  // Dwell-to-Click (1.2s hover ring — works in BOTH Eyes-Only & Head Pointer!)
                  if (dwellEnabledRef.current && !penDownRef.current) {
                    const btn = underEl?.closest('button:not(:disabled), a[href], [role="tab"], input[type="checkbox"]:not(:disabled)') as HTMLElement | null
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
          }

          rafRef.current = requestAnimationFrame(loop)
        }

        rafRef.current = requestAnimationFrame(loop)
      } catch (err) {
        if (cancelled) return
        const code = err instanceof Error ? `${err.name}: ${err.message}` : 'UNKNOWN'
        console.warn('[echolab] EyeControl init failed:', code)
        setCamStatus('fallback')
        const isBusy = /NotReadableError|TrackStartError|AbortError/i.test(code)
        const isDenied = /NotAllowedError|PermissionDeniedError/i.test(code)
        setCamHint(
          lang === 'ar'
            ? isBusy
              ? 'الكاميرا مستخدمة في نافذة/تطبيق آخر — أغلقها أو بدّل الكاميرا (↻).'
              : isDenied
                ? 'تم رفض إذن الكاميرا — اسمح بالكاميرا من شريط العنوان.'
                : `تعذّر تشغيل التتبّع (${code.slice(0, 48)}) — استخدم ← → وSpace.`
            : isBusy
              ? 'Camera is in use by another tab/app — close it or click ↻.'
              : isDenied
                ? 'Camera permission denied — allow camera in address bar.'
                : `Tracker fallback (${code.slice(0, 48)}) — use ← → & Space.`,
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
      setEyesClosed(false)
      setScanBox(null)
    }
  }, [eyeControl, deviceIdx, lang, flashBadge, triggerHeadClick])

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

      {/* 2 & 3. Unified Floating Circle Cursor + Dwell Ring + Click Pulse (portaled into open <dialog> Top Layer when a modal is open!) */}
      {portalTarget &&
        createPortal(
          <>
            {!blinkKeyboardOpen && (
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
            )}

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

      {/* 4. Zero-Overlap Sticky Inline Camera & Eye Calibration Strip (always visible at top!) */}
      <div
        data-eye-panel="true"
        className="sticky top-0 z-[55] border-b border-primary/40 bg-card/95 px-3 py-2 shadow-sm backdrop-blur"
      >
        <div className="mx-auto flex max-w-[1500px] flex-wrap items-center justify-between gap-2 text-xs">
          {/* Left cluster: Compact live video thumbnail + Privacy + Status */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative h-10 w-14 shrink-0 overflow-hidden rounded-lg border border-border bg-black">
              <video
                ref={videoRef}
                playsInline
                muted
                className="h-full w-full -scale-x-100 object-cover opacity-90"
              />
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
                  !faceDetected
                    ? 'bg-destructive/80 text-white'
                    : eyesClosed
                      ? 'bg-amber-500/90 text-slate-950'
                      : 'bg-emerald-500/85 text-slate-950',
                )}
              >
                {!faceDetected
                  ? lang === 'ar'
                    ? '👤 لا يوجد وجه'
                    : '👤 No face'
                  : eyesClosed
                    ? lang === 'ar'
                      ? '😑 عين مغلقة'
                      : '😑 Eyes closed'
                    : lang === 'ar'
                      ? '✅ تم رصد العينين'
                      : '✅ Eyes locked'}
              </span>
            )}

            {devices.length > 1 && (
              <button
                type="button"
                data-eye-ignore="true"
                onClick={() => setDeviceIdx((i) => i + 1)}
                title={lang === 'ar' ? 'تبديل الكاميرا' : 'Switch camera'}
                aria-label={lang === 'ar' ? 'تبديل الكاميرا' : 'Switch camera'}
                className="inline-flex items-center gap-1 rounded-md border border-border px-1.5 py-0.5 text-[11px] text-muted-foreground hover:text-foreground"
              >
                <RefreshCw className="size-3" aria-hidden="true" />
              </button>
            )}

            <button
              type="button"
              data-eye-ignore="true"
              onClick={() => setShowPreview((v) => !v)}
              className="rounded-md border border-border px-2 py-0.5 text-[10px] text-muted-foreground hover:text-foreground"
            >
              {showPreview ? (lang === 'ar' ? 'إخفاء الفيديو' : 'Hide Cam') : lang === 'ar' ? 'تكبير الفيديو' : 'Zoom Cam'}
            </button>
          </div>

          {/* Center cluster: Live Blink Meter + Gaze Indicator + Calibrate */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
              <Eye className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
              <div className="h-2 w-20 overflow-hidden rounded-full bg-muted">
                <div
                  className={cn('h-full transition-all duration-75', blinkMeter >= 40 ? 'bg-amber-400' : 'bg-cyan-400')}
                  style={{ width: `${blinkMeter}%` }}
                />
              </div>
              <span className="w-8 font-mono text-[10px]" dir="ltr">
                {blinkMeter}%
              </span>
            </div>

            <div className="flex items-center gap-1 text-[10px] text-muted-foreground" dir="ltr">
              <span>◀</span>
              <div className="relative h-2 w-20 rounded-full bg-muted">
                <span
                  className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary transition-all duration-75"
                  style={{ left: `${Math.round((gazeOffset * 0.5 + 0.5) * 100)}%` }}
                />
              </div>
              <span>▶</span>
            </div>

            <button
              type="button"
              data-eye-ignore="true"
              onClick={() => {
                recalibrateEyeRef.current = true
                flashBadge(lang === 'ar' ? 'تمت معايرة العينين ✓' : 'Eyes Calibrated ✓')
              }}
              className="rounded-lg border border-primary/40 bg-primary/10 px-2.5 py-1 text-[11px] font-semibold text-primary hover:bg-primary/20"
            >
              {lang === 'ar' ? 'معايرة' : 'Calibrate'}
            </button>
          </div>

          {/* Right cluster: Mode Switcher + Auto/Dwell options */}
          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            <button
              type="button"
              data-eye-ignore="true"
              onClick={() => setEyeMode('eyes-only')}
              className={cn(
                'rounded-lg border px-2.5 py-1 font-semibold transition-colors',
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
                'rounded-lg border px-2.5 py-1 font-semibold transition-colors',
                eyeMode === 'head-pointer' ? 'border-primary bg-primary/20 text-primary' : 'border-border text-muted-foreground',
              )}
            >
              {lang === 'ar' ? 'مؤشر الرأس' : 'Head Pointer'}
            </button>

            {eyeMode === 'eyes-only' ? (
              <>
                <button
                  type="button"
                  data-eye-ignore="true"
                  onClick={() => setEyeSpeed((s) => (s === 'calm' ? 'normal' : 'calm'))}
                  className="rounded-lg border border-border px-2 py-1 font-medium text-foreground hover:border-primary"
                >
                  {eyeSpeed === 'calm'
                    ? lang === 'ar'
                      ? 'السرعة: هادئ'
                      : 'Speed: Calm'
                    : lang === 'ar'
                      ? 'السرعة: سريع'
                      : 'Speed: Fast'}
                </button>
                <button
                  type="button"
                  data-eye-ignore="true"
                  onClick={() => setDwellEnabled((v) => !v)}
                  className={cn(
                    'rounded-lg border px-2 py-1',
                    dwellEnabled ? 'border-cyan-400/60 bg-cyan-500/15 text-cyan-300' : 'border-border text-muted-foreground',
                  )}
                >
                  {lang === 'ar' ? (dwellEnabled ? 'تثبيت: نشط' : 'تثبيت: مغلق') : dwellEnabled ? 'Dwell: On' : 'Dwell: Off'}
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  data-eye-ignore="true"
                  onClick={() => {
                    neutralRef.current = null
                    flashBadge(lang === 'ar' ? 'تم التوسيط ✓' : 'Recentered ✓')
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-border px-2 py-1 text-foreground hover:border-primary"
                >
                  <Crosshair className="size-3" aria-hidden="true" />
                  {lang === 'ar' ? 'توسيط' : 'Center'}
                </button>
                <button
                  type="button"
                  data-eye-ignore="true"
                  onClick={() => setDwellEnabled((v) => !v)}
                  className={cn(
                    'rounded-lg border px-2 py-1',
                    dwellEnabled ? 'border-cyan-400/60 bg-cyan-500/15 text-cyan-300' : 'border-border text-muted-foreground',
                  )}
                >
                  {lang === 'ar' ? (dwellEnabled ? 'تثبيت: نشط' : 'تثبيت: مغلق') : dwellEnabled ? 'Dwell: On' : 'Dwell: Off'}
                </button>
              </>
            )}

            {eventBadge && (
              <span className="rounded-lg border border-amber-400/50 bg-amber-500/15 px-2 py-0.5 text-[11px] font-semibold text-amber-200">
                {eventBadge}
              </span>
            )}
          </div>
        </div>

        {/* Optional zoomed camera preview below the strip when user requests it */}
        {showPreview && (
          <div className="mx-auto mt-2 flex max-w-[1500px] flex-wrap items-center gap-3 border-t border-border/60 pt-2 text-[11px] text-muted-foreground">
            <span className="text-foreground">
              {lang === 'ar'
                ? 'رمشة قصيرة = نقر/اختيار · رمشة طويلة (ثانية) = إغلاق كيبورد الرمش · نظرة يمين/يسار = تنقّل دون تحريك الرأس.'
                : 'Short blink = Click · Long blink (1s) = Close Blink Keyboard · Glance Left/Right = Navigate without moving head.'}
            </span>
          </div>
        )}
      </div>

      {/* 5. Floating Eyes-Only Navigation Dock */}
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
