'use client'

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { getAudioEngine, type Timbre } from '@/lib/echolab/audio-engine'
import { dictionaries, type Dict, type Lang } from '@/lib/echolab/i18n'
import { speak, stopSpeaking, subscribeSpeaking } from '@/lib/echolab/speech'
import { tryCompile } from '@/lib/echolab/math-eval'
import {
  EQUATION_PRESETS,
  findLandmarks,
  sampleCurves,
  type Landmark,
  type Sampled,
  type SeriesId,
} from '@/lib/echolab/equations'
import { CHART_PRESETS, type Dataset } from '@/lib/echolab/charts'
import { DIAGRAM_PRESETS, type Diagram } from '@/lib/echolab/diagrams'
import { STUDY_PRESETS, type StudyMaterial } from '@/lib/echolab/study-presets'
import type { CompiledFn } from '@/lib/echolab/math-eval'

export type Theme = 'studio' | 'contrast' | 'light'
export type Mode = 'study' | 'lab'
export type LabSubMode = 'equations' | 'charts' | 'draw'
export type EyeControlMode = 'eyes-only' | 'head-pointer'
export type Speed = 0.5 | 1 | 1.5
export type TextScale = 100 | 115 | 130
export type MotionPref = 'system' | 'reduce'
export type Verbosity = 'concise' | 'detailed'

const KEY_STORAGE = 'echolab:gemini'
const SAVED_LESSONS_KEY = 'echolab:saved-lessons'
const PRESET_IDS = new Set(STUDY_PRESETS.map((p) => p.id))

function serializeLessons(all: StudyMaterial[]): string {
  const custom = all
    .filter((m) => !PRESET_IDS.has(m.id))
    .slice(0, 10)
    .map((m) => ({
      ...m,
      // Omit binary Uint8Array inkGrid & huge dataUrls (> 450KB) to keep localStorage fast & reliable
      imageAnalysis: undefined,
      imageUrl: m.imageUrl && m.imageUrl.length > 450_000 ? undefined : m.imageUrl,
    }))
  return JSON.stringify(custom)
}

export interface EquationState {
  fExpr: string
  gExpr: string
  xMin: number
  xMax: number
  presetId: string | null
}

export interface StageApi {
  onKey: (e: KeyboardEvent) => boolean
  togglePlay: () => void
  summary: () => string
}

interface Store {
  t: Dict
  lang: Lang
  setLang: (l: Lang) => void
  theme: Theme
  setTheme: (t: Theme) => void
  mode: Mode
  setMode: (m: Mode) => void
  labSubMode: LabSubMode
  setLabSubMode: (sub: LabSubMode) => void
  curtain: boolean
  toggleCurtain: () => void
  speechMuted: boolean
  setSpeechMuted: (m: boolean) => void
  isSpeaking: boolean
  speed: Speed
  setSpeed: (s: Speed) => void
  pentatonic: boolean
  setPentatonic: (p: boolean) => void
  playing: boolean
  setPlaying: (p: boolean) => void
  audioReady: boolean
  unlockAudio: () => Promise<void>
  caption: string
  liveMessage: string
  announce: (text: string, opts?: { speak?: boolean }) => void
  // accessibility & AI config
  dyslexia: boolean
  setDyslexia: (d: boolean) => void
  readingRuler: boolean
  setReadingRuler: (r: boolean) => void
  switchScan: boolean
  setSwitchScan: (s: boolean) => void
  eyeControl: boolean
  setEyeControl: (v: boolean) => void
  eyeMode: EyeControlMode
  setEyeMode: (m: EyeControlMode) => void
  blinkKeyboardOpen: boolean
  setBlinkKeyboardOpen: (open: boolean) => void
  progress: {
    lessonsStudied: number
    quizzesAnswered: number
    quizzesCorrect: number
    voiceCommandsUsed: number
  }
  recordLesson: () => void
  recordQuiz: (correct: boolean) => void
  recordVoiceCommand: () => void
  resetProgress: () => void
  textScale: TextScale
  setTextScale: (s: TextScale) => void
  motion: MotionPref
  setMotion: (m: MotionPref) => void
  timbre: Timbre
  setTimbre: (tb: Timbre) => void
  speechRate: number
  setSpeechRate: (r: number) => void
  verbosity: Verbosity
  setVerbosity: (v: Verbosity) => void
  resetAccessibility: () => void
  geminiKey: string
  geminiModel: string
  setGeminiConfig: (key: string, model: string) => void
  serverAiReady: boolean
  a11yOpen: boolean
  setA11yOpen: (open: boolean) => void
  exportOpen: boolean
  setExportOpen: (open: boolean) => void
  swReady: boolean
  setSwReady: (ready: boolean) => void
  // study studio
  launcherOpen: boolean
  setLauncherOpen: (open: boolean) => void
  materials: StudyMaterial[]
  material: StudyMaterial
  setMaterialId: (id: string) => void
  addMaterial: (m: StudyMaterial) => void
  deleteMaterial: (id: string) => void
  studyRegionId: string
  setStudyRegionId: (id: string) => void
  // equations
  equation: EquationState
  setEquation: (e: EquationState) => void
  fFn: CompiledFn | null
  gFn: CompiledFn | null
  fError: string | null
  gError: string | null
  sampled: Sampled | null
  landmarks: Landmark[]
  eqCursor: { x: number; series: SeriesId }
  setEqCursor: (c: { x: number; series: SeriesId }) => void
  // charts
  datasets: Dataset[]
  dataset: Dataset
  setDatasetId: (id: string) => void
  addDataset: (d: Dataset) => void
  chartIndex: number
  setChartIndex: (i: number) => void
  // diagrams (legacy support for snapshot)
  diagrams: Diagram[]
  diagram: Diagram
  setDiagramId: (id: string) => void
  addDiagram: (d: Diagram) => void
  regionId: string
  setRegionId: (id: string) => void
  // stage bridge
  stageApi: React.MutableRefObject<StageApi | null>
}

const StoreContext = createContext<Store | null>(null)

export function useStore() {
  const ctx = useContext(StoreContext)
  if (!ctx) throw new Error('useStore must be used inside <EchoLabProvider>')
  return ctx
}

function isTypingTarget(el: EventTarget | null) {
  if (!(el instanceof HTMLElement)) return false
  const tag = el.tagName
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable
}

export function EchoLabProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>('en')
  const [theme, setThemeState] = useState<Theme>('studio')
  const [mode, setModeState] = useState<Mode>('study')
  const [labSubMode, setLabSubModeState] = useState<LabSubMode>('equations')
  const [curtain, setCurtain] = useState(false)
  const [speechMuted, setSpeechMutedState] = useState(false)
  const [isSpeaking, setIsSpeaking] = useState(false)
  const [speed, setSpeed] = useState<Speed>(1)
  const [pentatonic, setPentatonic] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [audioReady, setAudioReady] = useState(false)
  const [caption, setCaption] = useState('')
  const [liveMessage, setLiveMessage] = useState('')

  const [dyslexia, setDyslexia] = useState(false)
  const [readingRuler, setReadingRuler] = useState(false)
  const [switchScan, setSwitchScan] = useState(false)
  const [eyeControl, setEyeControlState] = useState(false)
  const [eyeMode, setEyeMode] = useState<EyeControlMode>('head-pointer')
  const [blinkKeyboardOpen, setBlinkKeyboardOpen] = useState(false)
  const setEyeControl = useCallback((v: boolean) => {
    setEyeControlState(v)
    if (!v) setBlinkKeyboardOpen(false)
  }, [])
  const [progress, setProgress] = useState({
    lessonsStudied: 0,
    quizzesAnswered: 0,
    quizzesCorrect: 0,
    voiceCommandsUsed: 0,
  })
  const [textScale, setTextScale] = useState<TextScale>(100)
  const [motion, setMotion] = useState<MotionPref>('system')
  const [timbre, setTimbreState] = useState<Timbre>('triangle')
  const [speechRate, setSpeechRate] = useState(1.05)
  const [verbosity, setVerbosity] = useState<Verbosity>('detailed')
  const [geminiKey, setGeminiKey] = useState('')
  const [geminiModel, setGeminiModel] = useState('gemini-2.5-flash')
  const [serverAiReady, setServerAiReady] = useState(false)
  const [a11yOpen, setA11yOpen] = useState(false)
  const [exportOpen, setExportOpen] = useState(false)
  const [swReady, setSwReady] = useState(false)

  const stageApi = useRef<StageApi | null>(null)

  const t = dictionaries[lang]
  const speechMutedRef = useRef(speechMuted)
  speechMutedRef.current = speechMuted
  const langRef = useRef(lang)
  langRef.current = lang
  const speechRateRef = useRef(speechRate)
  speechRateRef.current = speechRate

  useEffect(() => subscribeSpeaking(setIsSpeaking), [])

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('echolab:prefs') ?? '{}')
      if (saved.lang === 'en' || saved.lang === 'ar') setLangState(saved.lang)
      if (['studio', 'contrast', 'light'].includes(saved.theme)) setThemeState(saved.theme)
      if (typeof saved.pentatonic === 'boolean') setPentatonic(saved.pentatonic)
      if (typeof saved.dyslexia === 'boolean') setDyslexia(saved.dyslexia)
      if (typeof saved.readingRuler === 'boolean') setReadingRuler(saved.readingRuler)
      if (typeof saved.switchScan === 'boolean') setSwitchScan(saved.switchScan)
      if ([100, 115, 130].includes(saved.textScale)) setTextScale(saved.textScale)
      if (saved.motion === 'system' || saved.motion === 'reduce') setMotion(saved.motion)
      if (['sine', 'triangle', 'bell'].includes(saved.timbre)) {
        setTimbreState(saved.timbre)
        getAudioEngine().setTimbre(saved.timbre)
      }
      if (typeof saved.speechRate === 'number' && Number.isFinite(saved.speechRate)) {
        setSpeechRate(Math.min(1.5, Math.max(0.75, saved.speechRate)))
      }
      if (saved.verbosity === 'concise' || saved.verbosity === 'detailed') setVerbosity(saved.verbosity)
    } catch {
      /* ignore */
    }
    try {
      const p = JSON.parse(localStorage.getItem('echolab:progress') ?? '{}')
      setProgress({
        lessonsStudied: Number(p.lessonsStudied) || 0,
        quizzesAnswered: Number(p.quizzesAnswered) || 0,
        quizzesCorrect: Number(p.quizzesCorrect) || 0,
        voiceCommandsUsed: Number(p.voiceCommandsUsed) || 0,
      })
    } catch {
      /* ignore */
    }
    try {
      const g = JSON.parse(sessionStorage.getItem(KEY_STORAGE) ?? '{}')
      if (typeof g.key === 'string') setGeminiKey(g.key)
      if (typeof g.model === 'string' && g.model.trim()) setGeminiModel(g.model.trim())
    } catch {
      /* ignore */
    }
    fetch('/api/ai-status')
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { cloudAi?: boolean } | null) => {
        if (d?.cloudAi) setServerAiReady(true)
      })
      .catch(() => {
        /* offline */
      })
  }, [])

  useEffect(() => {
    const html = document.documentElement
    html.dataset.theme = theme
    html.lang = lang
    html.dir = lang === 'ar' ? 'rtl' : 'ltr'
    html.dataset.dyslexia = dyslexia ? 'true' : 'false'
    html.dataset.textScale = String(textScale)
    html.dataset.motion = motion
    localStorage.setItem(
      'echolab:prefs',
      JSON.stringify({
        lang,
        theme,
        pentatonic,
        dyslexia,
        readingRuler,
        switchScan,
        textScale,
        motion,
        timbre,
        speechRate,
        verbosity,
      }),
    )
  }, [theme, lang, pentatonic, dyslexia, readingRuler, switchScan, textScale, motion, timbre, speechRate, verbosity])

  const setGeminiConfig = useCallback((key: string, model: string) => {
    const k = key.trim()
    const m = model.trim() || 'gemini-2.5-flash'
    setGeminiKey(k)
    setGeminiModel(m)
    if (k) sessionStorage.setItem(KEY_STORAGE, JSON.stringify({ key: k, model: m }))
    else sessionStorage.removeItem(KEY_STORAGE)
  }, [])

  const setTimbre = useCallback((tb: Timbre) => {
    setTimbreState(tb)
    getAudioEngine().setTimbre(tb)
  }, [])

  const resetAccessibility = useCallback(() => {
    setThemeState('studio')
    setDyslexia(false)
    setReadingRuler(false)
    setSwitchScan(false)
    setTextScale(100)
    setMotion('system')
    setPentatonic(false)
    setTimbre('triangle')
    setSpeechRate(1.05)
    setVerbosity('detailed')
  }, [setTimbre])

  const recordLesson = useCallback(() => {
    setProgress((prev) => {
      const next = { ...prev, lessonsStudied: prev.lessonsStudied + 1 }
      try {
        localStorage.setItem('echolab:progress', JSON.stringify(next))
      } catch {
        /* ignore */
      }
      return next
    })
  }, [])

  const recordQuiz = useCallback((correct: boolean) => {
    setProgress((prev) => {
      const next = {
        ...prev,
        quizzesAnswered: prev.quizzesAnswered + 1,
        quizzesCorrect: prev.quizzesCorrect + (correct ? 1 : 0),
      }
      try {
        localStorage.setItem('echolab:progress', JSON.stringify(next))
      } catch {
        /* ignore */
      }
      return next
    })
  }, [])

  const recordVoiceCommand = useCallback(() => {
    setProgress((prev) => {
      const next = { ...prev, voiceCommandsUsed: prev.voiceCommandsUsed + 1 }
      try {
        localStorage.setItem('echolab:progress', JSON.stringify(next))
      } catch {
        /* ignore */
      }
      return next
    })
  }, [])

  const resetProgress = useCallback(() => {
    const empty = { lessonsStudied: 0, quizzesAnswered: 0, quizzesCorrect: 0, voiceCommandsUsed: 0 }
    setProgress(empty)
    try {
      localStorage.removeItem('echolab:progress')
    } catch {
      /* ignore */
    }
  }, [])

  const announce = useCallback((text: string, opts?: { speak?: boolean }) => {
    setCaption(text)
    setLiveMessage(text)
    if (opts?.speak !== false && !speechMutedRef.current) {
      void speak(text, langRef.current, { rate: speechRateRef.current })
    }
  }, [])

  const unlockAudio = useCallback(async () => {
    const ok = await getAudioEngine().ensure()
    setAudioReady(ok)
  }, [])

  useEffect(() => {
    const handler = () => {
      void unlockAudio()
    }
    window.addEventListener('pointerdown', handler, { once: true })
    window.addEventListener('keydown', handler, { once: true })
    return () => {
      window.removeEventListener('pointerdown', handler)
      window.removeEventListener('keydown', handler)
    }
  }, [unlockAudio])

  const setLang = useCallback((l: Lang) => {
    stopSpeaking()
    setLangState(l)
  }, [])
  const setTheme = useCallback((th: Theme) => setThemeState(th), [])
  const setMode = useCallback((m: Mode) => {
    getAudioEngine().release()
    stopSpeaking()
    setPlaying(false)
    setModeState(m)
  }, [])
  const setLabSubMode = useCallback((sub: LabSubMode) => {
    getAudioEngine().release()
    setPlaying(false)
    setLabSubModeState(sub)
  }, [])
  const setSpeechMuted = useCallback((m: boolean) => {
    if (m) stopSpeaking()
    setSpeechMutedState(m)
  }, [])

  const curtainRef = useRef(curtain)
  curtainRef.current = curtain
  const toggleCurtain = useCallback(() => {
    const next = !curtainRef.current
    setCurtain(next)
    announce(next ? dictionaries[langRef.current].curtainOn : dictionaries[langRef.current].curtainOff)
  }, [announce])

  // ---------- study studio ----------
  const [launcherOpen, setLauncherOpen] = useState(true)
  const [materials, setMaterials] = useState<StudyMaterial[]>(STUDY_PRESETS)
  const [materialId, setMaterialIdState] = useState(STUDY_PRESETS[0].id)
  const material = materials.find((m) => m.id === materialId) ?? materials[0]
  const [studyRegionId, setStudyRegionId] = useState(material.regions[0]?.id ?? '')

  // Hydrate persistent My Saved Lessons locker on mount (client-only)
  useEffect(() => {
    try {
      const raw = localStorage.getItem(SAVED_LESSONS_KEY)
      if (!raw) return
      const parsed = JSON.parse(raw) as StudyMaterial[]
      if (Array.isArray(parsed) && parsed.length > 0) {
        const valid = parsed.filter((m) => m && typeof m.id === 'string' && m.title?.en && !PRESET_IDS.has(m.id))
        if (valid.length > 0) {
          setMaterials((prev) => [...valid, ...prev.filter((x) => !valid.some((v) => v.id === x.id))])
        }
      }
    } catch {
      /* ignore corrupt storage */
    }
  }, [])

  const setMaterialId = useCallback(
    (id: string) => {
      stopSpeaking()
      setMaterialIdState(id)
      setLauncherOpen(false)
      const found = materials.find((m) => m.id === id)
      setStudyRegionId(found?.regions[0]?.id ?? '')
    },
    [materials],
  )
  const addMaterial = useCallback((m: StudyMaterial) => {
    stopSpeaking()
    setMaterials((prev) => {
      const next = [m, ...prev.filter((x) => x.id !== m.id)]
      try {
        localStorage.setItem(SAVED_LESSONS_KEY, serializeLessons(next))
      } catch {
        /* storage quota full */
      }
      return next
    })
    setMaterialIdState(m.id)
    setLauncherOpen(false)
    setStudyRegionId(m.regions[0]?.id ?? '')
  }, [])
  const deleteMaterial = useCallback((id: string) => {
    if (PRESET_IDS.has(id)) return
    setMaterials((prev) => {
      const next = prev.filter((x) => x.id !== id)
      try {
        localStorage.setItem(SAVED_LESSONS_KEY, serializeLessons(next))
      } catch {
        /* ignore */
      }
      return next
    })
  }, [])

  // ---------- equations ----------
  const first = EQUATION_PRESETS[0]
  const [equation, setEquation] = useState<EquationState>({
    fExpr: first.f,
    gExpr: first.g,
    xMin: first.xMin,
    xMax: first.xMax,
    presetId: first.id,
  })
  const [eqCursor, setEqCursor] = useState<{ x: number; series: SeriesId }>({ x: first.xMin, series: 'f' })

  const { fn: fFn, error: fError } = useMemo(() => tryCompile(equation.fExpr), [equation.fExpr])
  const { fn: gFn, error: gError } = useMemo(() => tryCompile(equation.gExpr), [equation.gExpr])
  const sampled = useMemo(
    () => (fFn && equation.xMax > equation.xMin ? sampleCurves(fFn, gFn, equation.xMin, equation.xMax) : null),
    [fFn, gFn, equation.xMin, equation.xMax],
  )
  const landmarks = useMemo(() => (sampled && fFn ? findLandmarks(sampled, fFn, gFn) : []), [sampled, fFn, gFn])

  // ---------- charts ----------
  const [datasets, setDatasets] = useState<Dataset[]>(CHART_PRESETS)
  const [datasetId, setDatasetIdState] = useState(CHART_PRESETS[0].id)
  const [chartIndex, setChartIndex] = useState(0)
  const dataset = datasets.find((d) => d.id === datasetId) ?? datasets[0]
  const setDatasetId = useCallback((id: string) => {
    setDatasetIdState(id)
    setChartIndex(0)
  }, [])
  const addDataset = useCallback((d: Dataset) => {
    setDatasets((ds) => (ds.some((x) => x.id === d.id) ? ds.map((x) => (x.id === d.id ? d : x)) : [...ds, d]))
    setDatasetIdState(d.id)
    setChartIndex(0)
  }, [])

  // ---------- diagrams ----------
  const [diagrams, setDiagrams] = useState<Diagram[]>(DIAGRAM_PRESETS)
  const [diagramId, setDiagramIdState] = useState(DIAGRAM_PRESETS[0].id)
  const diagram = diagrams.find((d) => d.id === diagramId) ?? diagrams[0]
  const [regionId, setRegionId] = useState(diagram.regions[0]?.id ?? '')
  const setDiagramId = useCallback(
    (id: string) => {
      setDiagramIdState(id)
      const d = diagrams.find((x) => x.id === id)
      const start = d?.kind === 'bst' ? d.regions.find((r) => r.tree?.depth === 0) : d?.regions[0]
      setRegionId(start?.id ?? '')
    },
    [diagrams],
  )
  const addDiagram = useCallback((d: Diagram) => {
    setDiagrams((ds) => [...ds.filter((x) => x.id !== d.id), d])
    setDiagramIdState(d.id)
    setRegionId(d.regions[0]?.id ?? '')
  }, [])

  const modeRef = useRef(mode)
  modeRef.current = mode

  // ---------- global shortcuts ----------
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return
      if (document.querySelector('dialog[open]')) return
      if (isTypingTarget(e.target)) return
      const target = e.target as HTMLElement | null
      const onControl = !!target?.closest('button, a, [role="tab"], [role="radio"], [role="option"], [role="dialog"]')
      const inQuizOptions = !!target?.closest('[data-quiz-options]')
      const key = e.key
      if (key.toLowerCase() === 'c' && !e.shiftKey) {
        e.preventDefault()
        toggleCurtain()
        return
      }
      if (key.toLowerCase() === 'm' && !e.shiftKey) {
        e.preventDefault()
        setSpeechMuted(!speechMutedRef.current)
        return
      }
      if ((key === '1' || key === '2') && !inQuizOptions) {
        setMode((['study', 'lab'] as Mode[])[Number(key) - 1])
        return
      }
      if (onControl && (key === ' ' || key === 'Enter' || key.startsWith('Arrow'))) return
      if (stageApi.current?.onKey(e)) e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [toggleCurtain, setSpeechMuted, setMode])

  const value: Store = {
    t,
    lang,
    setLang,
    theme,
    setTheme,
    mode,
    setMode,
    labSubMode,
    setLabSubMode,
    curtain,
    toggleCurtain,
    speechMuted,
    setSpeechMuted,
    isSpeaking,
    speed,
    setSpeed,
    pentatonic,
    setPentatonic,
    playing,
    setPlaying,
    audioReady,
    unlockAudio,
    caption,
    liveMessage,
    announce,
    dyslexia,
    setDyslexia,
    readingRuler,
    setReadingRuler,
    switchScan,
    setSwitchScan,
    eyeControl,
    setEyeControl,
    eyeMode,
    setEyeMode,
    blinkKeyboardOpen,
    setBlinkKeyboardOpen,
    progress,
    recordLesson,
    recordQuiz,
    recordVoiceCommand,
    resetProgress,
    textScale,
    setTextScale,
    motion,
    setMotion,
    timbre,
    setTimbre,
    speechRate,
    setSpeechRate,
    verbosity,
    setVerbosity,
    resetAccessibility,
    geminiKey,
    geminiModel,
    setGeminiConfig,
    serverAiReady,
    a11yOpen,
    setA11yOpen,
    exportOpen,
    setExportOpen,
    swReady,
    setSwReady,
    launcherOpen,
    setLauncherOpen,
    materials,
    material,
    setMaterialId,
    addMaterial,
    deleteMaterial,
    studyRegionId,
    setStudyRegionId,
    equation,
    setEquation,
    fFn,
    gFn,
    fError,
    gError,
    sampled,
    landmarks,
    eqCursor,
    setEqCursor,
    datasets,
    dataset,
    setDatasetId,
    addDataset,
    chartIndex,
    setChartIndex,
    diagrams,
    diagram,
    setDiagramId,
    addDiagram,
    regionId,
    setRegionId,
    stageApi,
  }

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}
