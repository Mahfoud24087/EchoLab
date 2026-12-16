'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertCircle,
  ArrowLeft,
  BookOpen,
  Camera,
  Code2,
  Download,
  Eye,
  EyeOff,
  FileText,
  FileUp,
  FolderOpen,
  FunctionSquare,
  Headphones,
  HeartPulse,
  Keyboard,
  Languages,
  Loader2,
  Mic,
  Microscope,
  Palette,
  Pencil,
  Sparkles,
  Square,
  Trash2,
  Volume2,
  X as CloseIcon,
} from 'lucide-react'
import { getAudioEngine, valueToFrequency } from '@/lib/echolab/audio-engine'
import type { DiagramRegion } from '@/lib/echolab/diagrams'
import type { ImageAnalysisResult } from '@/lib/echolab/image-vision'
import { speak, stopSpeaking } from '@/lib/echolab/speech'
import {
  buildLocalStudyFallback,
  type CodeLabBlueprint,
  type CustomDiagramBlueprint,
  type LanguageLabBlueprint,
  type LessonType,
  type MathGraphBlueprint,
  type StudyCategory,
  type StudyMaterial,
  type VisualKind,
} from '@/lib/echolab/study-presets'
import { cn } from '@/lib/utils'
import {
  BrainSvg,
  CodeStudioCard,
  CustomVectorSvg,
  InteractiveImageCanvas,
  LanguageStudioCard,
  MathBridgeCard,
} from './adaptive-lesson-views'
import { BlindfoldChallengeModal } from './blindfold-challenge'
import { EchoCastPlayer } from './echocast-player'
import { StageShell, HudChip } from './stage-shell'
import { useStore } from './store'
import { Btn, Segmented } from './ui'

const VW = 1000
const VH = 540
const X = (x: number) => (x / 100) * VW
const Y = (y: number) => (y / 100) * VH

type Rec = { start: () => void; stop: () => void; lang: string; interimResults: boolean; onresult: (e: { results: { 0: { transcript: string } }[] }) => void; onend: () => void; onerror: () => void }

async function fileToDataUrl(file: File, maxSide = 1400): Promise<string> {
  const raw = await new Promise<string>((res, rej) => {
    const r = new FileReader()
    r.onload = () => res(String(r.result))
    r.onerror = rej
    r.readAsDataURL(file)
  })
  const img = new Image()
  img.src = raw
  await img.decode()
  const scale = Math.min(1, maxSide / Math.max(img.width, img.height))
  const c = document.createElement('canvas')
  c.width = Math.round(img.width * scale)
  c.height = Math.round(img.height * scale)
  c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
  return c.toDataURL('image/jpeg', 0.88)
}

function CategoryIcon({ category }: { category: StudyCategory }) {
  if (category === 'medicine') return <HeartPulse className="size-4 shrink-0" aria-hidden="true" />
  if (category === 'cs') return <Code2 className="size-4 shrink-0" aria-hidden="true" />
  if (category === 'arts') return <Palette className="size-4 shrink-0" aria-hidden="true" />
  if (category === 'languages') return <Languages className="size-4 shrink-0" aria-hidden="true" />
  if (category === 'science') return <Microscope className="size-4 shrink-0" aria-hidden="true" />
  return <BookOpen className="size-4 shrink-0" aria-hidden="true" />
}

function HeartSvg({ active, onPick }: { active: string; onPick: (id: string) => void }) {
  const cls = (id: string) => cn('cursor-pointer transition-colors', active === id ? 'stroke-primary fill-primary/20' : 'stroke-muted-foreground fill-card/70')
  return (
    <g>
      <path d="M510,210 C510,70 670,60 690,175" fill="none" className={active === 'aorta' ? 'stroke-primary' : 'stroke-accent'} strokeWidth={24} strokeLinecap="round" onPointerDown={() => onPick('aorta')} />
      <path d="M460,220 C460,115 535,90 595,120" fill="none" className={active === 'pa' ? 'stroke-primary' : 'stroke-muted-foreground'} strokeWidth={18} strokeLinecap="round" onPointerDown={() => onPick('pa')} />
      <path d="M500,470 C310,380 230,260 280,170 C325,95 435,120 495,195 C555,115 675,95 725,175 C775,265 690,385 500,470 Z" className="fill-primary/5 stroke-border" strokeWidth={4} />
      <ellipse cx={350} cy={205} rx={65} ry={58} className={cls('ra')} strokeWidth={3} onPointerDown={() => onPick('ra')} />
      <path d="M315,270 C315,355 405,415 485,435 L485,265 Z" className={cls('rv')} strokeWidth={3} onPointerDown={() => onPick('rv')} />
      <path d="M515,265 L515,435 C615,410 695,345 685,250 Z" className={cls('lv')} strokeWidth={5} onPointerDown={() => onPick('lv')} />
    </g>
  )
}

function StarryNightSvg({ active, onPick }: { active: string; onPick: (id: string) => void }) {
  return (
    <g>
      <defs>
        <linearGradient id="nightGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#0f2347" />
          <stop offset="70%" stopColor="#1c3f75" />
          <stop offset="100%" stopColor="#0b1320" />
        </linearGradient>
      </defs>
      <rect x={0} y={0} width={VW} height={VH} fill="url(#nightGrad)" />
      <g onPointerDown={() => onPick('sky')} className="cursor-pointer">
        <path d="M240,170 C330,100 450,115 510,175 C570,235 660,130 725,175" fill="none" stroke={active === 'sky' ? '#f59e0b' : '#60a5fa'} strokeWidth={12} strokeLinecap="round" opacity={0.85} />
        <path d="M290,225 C380,170 470,260 565,205 C640,165 710,225 760,210" fill="none" stroke={active === 'sky' ? '#fbbf24' : '#93c5fd'} strokeWidth={8} strokeLinecap="round" opacity={0.75} />
        <circle cx={475} cy={155} r={42} fill="none" stroke="#93c5fd" strokeWidth={5} strokeDasharray="16 10" />
      </g>
      <g onPointerDown={() => onPick('moon')} className="cursor-pointer">
        <circle cx={830} cy={120} r={62} fill="#f59e0b" opacity={active === 'moon' ? 0.35 : 0.2} />
        <circle cx={830} cy={120} r={42} fill="#fbbf24" opacity={0.35} />
        <path d="M842,88 A34,34 0 1,0 842,152 A25,25 0 1,1 842,88 Z" fill="#fde047" />
      </g>
      <g onPointerDown={() => onPick('village')} className="cursor-pointer">
        <path d="M0,410 Q280,340 540,390 T1000,370 L1000,540 L0,540 Z" fill="#111827" />
        {[580, 635, 695, 760].map((hx, idx) => (
          <g key={hx}>
            <rect x={hx} y={415 - (idx % 2) * 14} width={38} height={44} fill="#1f2937" stroke={active === 'village' ? '#f59e0b' : '#4b5563'} strokeWidth={2} />
            <rect x={hx + 14} y={428} width={10} height={12} fill="#fbbf24" />
          </g>
        ))}
        <polygon points="732,330 744,410 720,410" fill="#1f2937" stroke={active === 'village' ? '#f59e0b' : '#6b7280'} strokeWidth={2} />
      </g>
      <g onPointerDown={() => onPick('cypress')} className="cursor-pointer">
        <path d="M150,540 C135,410 140,260 185,120 C210,210 220,380 225,540 Z" fill="#090d14" stroke={active === 'cypress' ? '#f59e0b' : '#334155'} strokeWidth={active === 'cypress' ? 5 : 2} />
      </g>
    </g>
  )
}

function CellSvg({ active, onPick }: { active: string; onPick: (id: string) => void }) {
  const cls = (id: string) => cn('cursor-pointer transition-all', active === id ? 'stroke-primary' : 'stroke-muted-foreground')
  return (
    <g>
      <ellipse cx={500} cy={270} rx={440} ry={245} className={cn(cls('membrane'), 'fill-primary/5')} strokeWidth={active === 'membrane' ? 7 : 3.5} onPointerDown={() => onPick('membrane')} />
      <g onPointerDown={() => onPick('ribosome')} className="cursor-pointer">
        {[[220, 140], [255, 165], [285, 148], [235, 200], [275, 210]].map(([cx, cy], i) => (
          <circle key={i} cx={cx} cy={cy} r={active === 'ribosome' ? 10 : 7} className={active === 'ribosome' ? 'fill-primary' : 'fill-muted-foreground'} />
        ))}
      </g>
      <g onPointerDown={() => onPick('er')} className="cursor-pointer">
        {[0, 1, 2].map((k) => (
          <path key={k} d={`M${155 + k * 28},${320 + k * 24} q38,-34 76,0 t76,0`} fill="none" className={cls('er')} strokeWidth={4} strokeLinecap="round" />
        ))}
      </g>
      <g onPointerDown={() => onPick('nucleus')} className="cursor-pointer">
        <circle cx={500} cy={270} r={92} className={cn(cls('nucleus'), 'fill-accent/15')} strokeWidth={3.5} />
        <circle cx={516} cy={255} r={28} className={active === 'nucleus' ? 'fill-primary' : 'fill-accent/60'} />
      </g>
      <g onPointerDown={() => onPick('golgi')} className="cursor-pointer">
        {[0, 1, 2, 3].map((k) => (
          <path key={k} d={`M665,${125 + k * 20} q72,-26 144,0`} fill="none" className={cls('golgi')} strokeWidth={4} strokeLinecap="round" />
        ))}
      </g>
      <g onPointerDown={() => onPick('mitochondria')} className="cursor-pointer">
        {[[735, 360, -14], [795, 412, 18]].map(([cx, cy, rot], i) => (
          <g key={i} transform={`rotate(${rot} ${cx} ${cy})`}>
            <ellipse cx={cx} cy={cy} rx={62} ry={26} className={cn(cls('mitochondria'), 'fill-primary/10')} strokeWidth={3} />
          </g>
        ))}
      </g>
    </g>
  )
}

export function StudyStudio() {
  const {
    t,
    lang,
    setMode,
    setLabSubMode,
    launcherOpen,
    setLauncherOpen,
    materials,
    material,
    setMaterialId,
    addMaterial,
    deleteMaterial,
    eyeControl,
    setEyeControl,
    setBlinkKeyboardOpen,
    studyRegionId,
    setStudyRegionId,
    speechRate,
    isSpeaking,
    curtain,
    toggleCurtain,
    unlockAudio,
    announce,
    stageApi,
    geminiKey,
    geminiModel,
    setExportOpen,
    progress,
    recordLesson,
    resetProgress,
  } = useStore()

  const [level, setLevel] = useState<'simple' | 'detailed'>('simple')
  const [inputText, setInputText] = useState('')
  const [attachedFile, setAttachedFile] = useState<{ name: string; kind: 'pdf' | 'image' | 'text'; dataUrl?: string; text?: string; file?: File } | null>(null)
  const [dragOver, setDragOver] = useState(false)
  const [busy, setBusy] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [listening, setListening] = useState(false)
  const [challengeOpen, setChallengeOpen] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const materialRef = useRef(material)
  materialRef.current = material
  const attachBtnRef = useRef<HTMLButtonElement>(null)
  const recRef = useRef<Rec | null>(null)
  const handleLearnRef = useRef<(override?: { text?: string; imageDataUrl?: string }) => Promise<void>>(null)

  useEffect(() => {
    const onCameraSnap = (e: Event) => {
      const dataUrl = (e as CustomEvent<{ dataUrl?: string }>).detail?.dataUrl
      if (dataUrl) void handleLearnRef.current?.({ imageDataUrl: dataUrl })
    }
    const onBlinkLearn = (e: Event) => {
      const text = (e as CustomEvent<{ text?: string }>).detail?.text
      if (text) {
        setInputText(text)
        void handleLearnRef.current?.({ text })
      }
    }
    window.addEventListener('echolab:camera-snap', onCameraSnap)
    window.addEventListener('echolab:blink-learn', onBlinkLearn)
    return () => {
      window.removeEventListener('echolab:camera-snap', onCameraSnap)
      window.removeEventListener('echolab:blink-learn', onBlinkLearn)
    }
  }, [])

  useEffect(() => {
    const onCmd = (e: Event) => {
      const detail = (e as CustomEvent<{ cmd: string; payload?: unknown }>).detail
      if (!detail) return
      if (detail.cmd === 'open-file-picker') {
        attachBtnRef.current?.focus()
        try {
          fileRef.current?.click()
        } catch {
          /* browser requires direct user gesture */
        }
      }
      if (detail.cmd === 'start-learning') {
        void handleLearnRef.current?.()
      }
      if (detail.cmd === 'set-level' && (detail.payload === 'simple' || detail.payload === 'detailed')) {
        setLevel(detail.payload)
        document.getElementById('lesson-header-section')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
        const text =
          detail.payload === 'simple' ? materialRef.current.simpleSummary[lang] : materialRef.current.detailedSummary[lang]
        void speak(`${materialRef.current.title[lang]}. ${text}`, lang, { rate: speechRate })
      }
      if (detail.cmd === 'go-key-terms') {
        const el = document.getElementById('key-terms-section')
        el?.scrollIntoView({ behavior: 'smooth', block: 'center' })
        const termsText = materialRef.current.keyTerms
          .map((kt) => `${kt.term[lang]}: ${kt.definition[lang]}`)
          .join('. ')
        if (termsText) void speak(termsText, lang, { rate: speechRate })
      }
      if ((detail.cmd === 'spoken-text' || detail.cmd === 'spoken-text-launcher-only') && launcherOpen && typeof detail.payload === 'string') {
        setInputText(detail.payload)
      }
    }
    window.addEventListener('echolab:cmd', onCmd)
    return () => window.removeEventListener('echolab:cmd', onCmd)
  }, [launcherOpen])

  const handleFilePick = async (file?: File) => {
    if (!file) return
    setErrorMsg(null)
    if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
      if (file.size > 10 * 1024 * 1024) {
        setErrorMsg(
          lang === 'ar'
            ? 'ملف PDF كبير جداً (الحد الأقصى 10 ميغابايت للحفاظ على سرعة الأجهزة الضعيفة).'
            : 'PDF file is too large (max 10 MB to keep low-end devices responsive).',
        )
        return
      }
      setAttachedFile({ name: file.name, kind: 'pdf', file })
      return
    }
    if (file.type.startsWith('image/')) {
      if (file.size > 6 * 1024 * 1024) {
        setErrorMsg(lang === 'ar' ? 'الصورة كبيرة جداً (الحد الأقصى 6 ميغابايت).' : 'Image file is too large (max 6 MB).')
        return
      }
      const dataUrl = await fileToDataUrl(file)
      setAttachedFile({ name: file.name, kind: 'image', dataUrl })
      return
    }
    if (file.type.startsWith('text/') || /\.(txt|md|csv)$/i.test(file.name)) {
      if (file.size > 1024 * 1024) {
        setErrorMsg(lang === 'ar' ? 'الملف النصي كبير جداً (الحد الأقصى 1 ميغابايت).' : 'Text file is too large (max 1 MB).')
        return
      }
      const text = await file.text()
      setAttachedFile({ name: file.name, kind: 'text', text })
      return
    }
    setErrorMsg(lang === 'ar' ? 'يرجى رفع ملف PDF أو صورة أو ملف نصي.' : 'Please upload a PDF, image, or text file.')
  }

  const startVoiceInput = () => {
    const W = window as unknown as { SpeechRecognition?: new () => Rec; webkitSpeechRecognition?: new () => Rec }
    const Ctor = W.SpeechRecognition ?? W.webkitSpeechRecognition
    if (!Ctor) {
      announce(t.micUnsupported)
      return
    }
    if (listening) {
      recRef.current?.stop()
      return
    }
    const rec = new Ctor()
    rec.lang = lang === 'ar' ? 'ar-SA' : 'en-US'
    rec.interimResults = false
    rec.onresult = (e) => setInputText((prev) => (prev ? `${prev} ${e.results[0][0].transcript}` : e.results[0][0].transcript))
    rec.onend = () => setListening(false)
    rec.onerror = () => setListening(false)
    recRef.current = rec
    setListening(true)
    rec.start()
  }

  const buildMaterialFromAi = (
    data: {
      lessonType?: LessonType
      title?: { en: string; ar: string }
      subject?: { en: string; ar: string }
      category?: StudyCategory
      simpleSummary?: { en: string; ar: string }
      detailedSummary?: { en: string; ar: string }
      readingPassage?: { en: string; ar: string }
      keyTerms?: StudyMaterial['keyTerms']
      regions?: { id?: string; name: { en: string; ar: string }; desc: { en: string; ar: string }; x: number; y: number }[]
      mathGraph?: MathGraphBlueprint
      customDiagram?: CustomDiagramBlueprint
      codeLab?: CodeLabBlueprint
      languageLab?: LanguageLabBlueprint
      quiz?: StudyMaterial['quiz']
    },
    opts: { imageUrl?: string; imageAnalysis?: ImageAnalysisResult },
  ): StudyMaterial => {
    const preset = data.customDiagram?.preset
    const hasCustomShapes = Array.isArray(data.customDiagram?.shapes) && data.customDiagram!.shapes!.length > 0
    let visualKind: VisualKind = 'text'
    if (opts.imageUrl) {
      visualKind = 'image'
    } else if (preset === 'brain') {
      visualKind = 'brain'
    } else if (preset === 'heart') {
      visualKind = 'heart'
    } else if (preset === 'cell') {
      visualKind = 'cell'
    } else if (hasCustomShapes) {
      visualKind = 'custom-svg'
    } else if (data.lessonType === 'language') {
      visualKind = 'language'
    }

    return {
      id: `ai-${Date.now()}`,
      category: data.category ?? 'general',
      lessonType: data.lessonType,
      title: data.title ?? { en: 'Study Guide', ar: 'ملخص دراسي' },
      subject: data.subject ?? { en: 'Custom Lesson', ar: 'درسك المخصّص' },
      simpleSummary: data.simpleSummary ?? { en: '', ar: '' },
      detailedSummary: data.detailedSummary ?? data.simpleSummary ?? { en: '', ar: '' },
      readingPassage: data.readingPassage,
      keyTerms: Array.isArray(data.keyTerms) ? data.keyTerms : [],
      visualKind,
      imageUrl: opts.imageUrl,
      imageAnalysis: opts.imageAnalysis,
      mathGraph: data.mathGraph,
      customDiagram: data.customDiagram,
      codeLab: data.codeLab?.code ? data.codeLab : undefined,
      languageLab: data.languageLab?.lines?.length ? data.languageLab : undefined,
      regions: Array.isArray(data.regions)
        ? data.regions.map((r, i) => ({
            id: r.id || `r-${i}`,
            name: r.name,
            desc: r.desc,
            x: Math.min(96, Math.max(4, Number(r.x) || 50)),
            y: Math.min(96, Math.max(4, Number(r.y) || 50)),
            related: [],
          }))
        : [],
      quiz: Array.isArray(data.quiz) ? data.quiz : [],
    }
  }

  const handleLearn = async (override?: { text?: string; imageDataUrl?: string }) => {
    const overrideText = override?.text?.trim()
    const overrideImg = override?.imageDataUrl
    if (!overrideImg && !overrideText && !attachedFile && !inputText.trim()) return
    setBusy(true)
    setErrorMsg(null)

    let studyKind: 'image' | 'text' = 'text'
    let payloadImage: string | undefined
    let payloadText = overrideText ?? inputText.trim()
    let pixelAnalysis: ImageAnalysisResult | undefined

    try {
      if (overrideImg) {
        studyKind = 'image'
        payloadImage = overrideImg
      } else if (overrideText) {
        studyKind = 'text'
        payloadText = overrideText
      } else if (attachedFile?.kind === 'pdf' && attachedFile.file) {
        const fd = new FormData()
        fd.append('file', attachedFile.file)
        const pdfRes = await fetch('/api/extract-pdf', { method: 'POST', body: fd })
        const pdfJson = (await pdfRes.json().catch(() => ({}))) as { text?: string; error?: string }
        if (!pdfRes.ok || !pdfJson.text) {
          setErrorMsg(pdfJson.error ?? (lang === 'ar' ? 'تعذرت قراءة ملف PDF.' : 'Could not read PDF file.'))
          setBusy(false)
          return
        }
        payloadText = [pdfJson.text, payloadText].filter(Boolean).join('\n\n')
      } else if (attachedFile?.kind === 'text' && attachedFile.text) {
        payloadText = [attachedFile.text, payloadText].filter(Boolean).join('\n\n')
      } else if (attachedFile?.kind === 'image' && attachedFile.dataUrl) {
        studyKind = 'image'
        payloadImage = attachedFile.dataUrl
      }

      let clientOcrText = ''
      let clientOcrBlocks: { text: string; x: number; y: number }[] = []

      if (studyKind === 'image' && payloadImage) {
        // Run deterministic pixel-vision curve/color analyzer + client OCR in parallel!
        const [{ analyzeImagePixels }, ocrResult] = await Promise.all([
          import('@/lib/echolab/image-vision'),
          !geminiKey.startsWith('AIza')
            ? import('@/lib/echolab/ocr')
                .then(({ extractImageOcr }) => extractImageOcr(payloadImage!))
                .catch(() => ({ text: '', blocks: [] }))
            : Promise.resolve({ text: '', blocks: [] }),
        ])
        pixelAnalysis = await analyzeImagePixels(payloadImage).catch(() => undefined)
        clientOcrText = ocrResult.text
        clientOcrBlocks = ocrResult.blocks
      }

      const res = await fetch('/api/study', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: studyKind,
          image: payloadImage,
          text: studyKind === 'image' ? clientOcrText : payloadText,
          ocrBlocks: studyKind === 'image' ? clientOcrBlocks : undefined,
          visualReport: studyKind === 'image' ? pixelAnalysis?.visualReport : undefined,
          userPrompt: inputText.trim() || undefined,
          apiKey: geminiKey || undefined,
          model: geminiModel || 'gemini-2.5-flash',
        }),
      })

      if (res.ok) {
        const data = (await res.json()) as Parameters<typeof buildMaterialFromAi>[0]
        const created = buildMaterialFromAi(data, { imageUrl: payloadImage, imageAnalysis: pixelAnalysis })
        addMaterial(created)
        recordLesson()
        setAttachedFile(null)
        setInputText('')
        setBusy(false)
        announce(`${created.title[lang]}. ${created.simpleSummary[lang]}`)
        return
      }
    } catch {
      /* offline fallback below */
    }

    // Graceful offline fallback (still includes real Image-to-Sound & Touch-to-Hear Ink!)
    if (studyKind === 'text' && payloadText) {
      const fb = buildLocalStudyFallback(payloadText, lang)
      addMaterial(fb)
      setAttachedFile(null)
      setInputText('')
      setBusy(false)
      announce(fb.simpleSummary[lang])
      return
    }
    if (studyKind === 'image' && payloadImage) {
      const { analyzeLocally } = await import('@/lib/echolab/vision')
      const local = await analyzeLocally(payloadImage)
      addMaterial({
        id: `img-local-${Date.now()}`,
        category: 'general',
        title: { en: local.title_en, ar: local.title_ar },
        subject: { en: local.subject_en, ar: local.subject_ar },
        simpleSummary: { en: local.summary_en, ar: local.summary_ar },
        detailedSummary: { en: local.summary_en, ar: local.summary_ar },
        keyTerms: [],
        visualKind: 'image',
        imageUrl: payloadImage,
        imageAnalysis: pixelAnalysis,
        regions: local.regions.map((r, i) => ({
          id: `loc-${i}`,
          name: { en: r.name_en, ar: r.name_ar },
          desc: { en: r.desc_en, ar: r.desc_ar },
          x: r.x,
          y: r.y,
          related: [],
        })),
        quiz: [],
      })
      setAttachedFile(null)
      setInputText('')
    }
    setBusy(false)
  }
  handleLearnRef.current = handleLearn

  const regions = material.regions
  const byId = useMemo(() => new Map(regions.map((r) => [r.id, r])), [regions])
  const currentRegion = byId.get(studyRegionId) ?? regions[0]

  const selectRegion = useCallback(
    (r: DiagramRegion) => {
      const pan = (r.x / 100) * 2 - 1
      const norm = 1 - r.y / 100
      getAudioEngine().pluck(pan, valueToFrequency(norm, true), 0.48)
      setStudyRegionId(r.id)
      announce(`${r.name[lang]}. ${r.desc[lang]}`)
    },
    [setStudyRegionId, announce, lang],
  )

  useEffect(() => {
    if (launcherOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (!regions.length) return false
      const idx = Math.max(0, regions.findIndex((r) => r.id === studyRegionId))
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        selectRegion(regions[(idx + 1) % regions.length])
        return true
      }
      if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        selectRegion(regions[(idx - 1 + regions.length) % regions.length])
        return true
      }
      if (e.key === 'Enter') {
        announce(level === 'simple' ? material.simpleSummary[lang] : material.detailedSummary[lang])
        return true
      }
      return false
    }
    stageApi.current = {
      onKey,
      togglePlay: () => {
        if (isSpeaking) stopSpeaking()
        else {
          const txt = `${material.title[lang]}. ${level === 'simple' ? material.simpleSummary[lang] : material.detailedSummary[lang]}${material.readingPassage ? ` ${material.readingPassage[lang]}` : ''}`
          void speak(txt, lang, { rate: speechRate })
        }
      },
      summary: () => material.simpleSummary[lang],
    }
    return () => {
      stageApi.current = null
    }
  }, [launcherOpen, regions, studyRegionId, selectRegion, level, material, lang, announce, stageApi, isSpeaking, speechRate])

  // ==================== 1. CALM WELCOME LAUNCHER ====================
  if (launcherOpen) {
    const starterIds = ['motor-voice-control', 'dyslexia-reading', 'blind-echolocation']
    const starters = starterIds
      .map((id) => materials.find((m) => m.id === id))
      .filter((m): m is StudyMaterial => Boolean(m))
    const savedLessons = materials.filter(
      (m) => m.id.startsWith('ai-') || m.id.startsWith('custom-') || m.id.startsWith('img-'),
    )

    return (
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 py-4 md:py-8">
        <div className="flex flex-col gap-2 text-center">
          <h2 className="text-balance text-2xl font-bold tracking-tight text-foreground md:text-3xl">
            {lang === 'ar' ? 'تعلّم بلا حواجز — بالعينين والصوت والتركيز' : 'Learn Without Barriers — By Eyes, Sound & Focus'}
          </h2>
          <p className="text-pretty text-sm text-muted-foreground md:text-base">
            {lang === 'ar'
              ? 'تحكّم بالتطبيق بالعينين والرمش دون حركة ودون كلام، أو اقرأ بأريحية لعُسر القراءة، أو ارفع أي درس لتتكيّف المنصة معه.'
              : 'Navigate & revise with Eyes-Only Blink Control (no hands, no speech), read calmly with Dyslexia focus tools, or upload any lesson below.'}
          </p>
        </div>

        {/* 3-Card Signature Hero Strip: Eyes-Only Control + Draw-to-Sound Pad + Blindfold Challenge (Beta) */}
        <div className="grid gap-3 sm:grid-cols-3">
          <button
            type="button"
            onClick={() => setEyeControl(!eyeControl)}
            className={cn(
              'group flex flex-col items-start gap-2 rounded-2xl border p-4 text-start shadow-md transition',
              eyeControl
                ? 'border-primary bg-primary/20'
                : 'border-primary/50 bg-gradient-to-br from-primary/15 via-card to-card hover:border-primary hover:bg-primary/10',
            )}
          >
            <div className="flex w-full items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/40 bg-primary/15 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-primary">
                <Eye className="size-3.5" aria-hidden="true" />
                {lang === 'ar' ? 'بلا حركة وبلا كلام' : 'NO HANDS · NO SPEECH'}
              </span>
              <Camera className="size-4 text-primary transition-transform group-hover:scale-110" aria-hidden="true" />
            </div>
            <span className="text-sm font-bold text-foreground sm:text-base">
              {lang === 'ar' ? 'التحكم بالعينين والرمش بالكاميرا' : 'Eyes-Only & Blink Camera Control'}
            </span>
            <span className="text-xs leading-relaxed text-muted-foreground">
              {lang === 'ar'
                ? 'محلي 100%: تنقّل بنظرة العين، انقر بالرمش، اكتب بكيبورد الرمش، والتقط صفحة كتابك برمشة!'
                : '100% on-device: eye-glance & blink navigation, Row-Column Blink Keyboard, and 1-blink camera page snap.'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setLabSubMode('draw')
              setMode('lab')
            }}
            className="group flex flex-col items-start gap-2 rounded-2xl border border-emerald-500/45 bg-gradient-to-br from-emerald-500/15 via-card to-card p-4 text-start shadow-md transition hover:border-emerald-400 hover:bg-emerald-500/10"
          >
            <div className="flex w-full items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-emerald-400">
                <Pencil className="size-3.5" aria-hidden="true" />
                {lang === 'ar' ? 'ارسم · المس · اطبع' : 'DRAW · TOUCH · PRINT'}
              </span>
              <Sparkles className="size-4 text-emerald-400 transition-transform group-hover:scale-110" aria-hidden="true" />
            </div>
            <span className="text-sm font-bold text-foreground sm:text-base">
              {lang === 'ar' ? 'ارسم لتسمع وتطبع لبرايل' : 'Draw-to-Sound & Tactile Pad'}
            </span>
            <span className="text-xs leading-relaxed text-muted-foreground">
              {lang === 'ar'
                ? 'ارسم أي منحنى أو شكل أو حرف (بيدك أو بحركة رأسك)، اسمعه فوراً، واطبعه لمسياً.'
                : 'Sketch curves, shapes, or letters (by hand or head pointer) — hear live stereo & print for Braille.'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setChallengeOpen(true)}
            className="group flex flex-col items-start gap-2 rounded-2xl border border-accent/45 bg-gradient-to-br from-accent/15 via-card to-card p-4 text-start shadow-md transition hover:border-accent hover:bg-accent/10"
          >
            <div className="flex w-full items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-amber-300">
                {lang === 'ar' ? 'مسار المكفوفين · تجريبي Beta' : 'BLIND TRACK · BETA'}
              </span>
              <Headphones className="size-4 text-accent transition-transform group-hover:scale-110" aria-hidden="true" />
            </div>
            <span className="text-sm font-bold text-foreground sm:text-base">
              {lang === 'ar' ? 'تحدّي الـ 15 ثانية بالصوت المكاني' : '15-Second Blindfold Challenge'}
            </span>
            <span className="text-xs leading-relaxed text-muted-foreground">
              {lang === 'ar'
                ? 'تجربة صوتية مبكرة (قيد التطوير المستمر): اكتشف شكل المنحنى بالأذن فقط دون رؤية.'
                : 'Active beta prototype: hear & identify hidden STEM curves by stereo sound alone.'}
            </span>
          </button>
        </div>

        <BlindfoldChallengeModal open={challengeOpen} onClose={() => setChallengeOpen(false)} />

        {/* Unified Prompt + File Dropzone */}
        <div
          onDragOver={(e) => {
            e.preventDefault()
            setDragOver(true)
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault()
            setDragOver(false)
            void handleFilePick(e.dataTransfer.files[0])
          }}
          className={cn(
            'flex flex-col gap-3 rounded-2xl border-2 bg-card p-4 shadow-sm transition-colors',
            dragOver ? 'border-primary bg-primary/5' : 'border-border',
          )}
        >
          {attachedFile && (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-primary/40 bg-primary/10 px-3 py-2 text-xs">
              <span className="flex items-center gap-2 truncate font-medium text-foreground">
                <FileText className="size-4 shrink-0 text-primary" aria-hidden="true" />
                {attachedFile.name}
              </span>
              <button type="button" aria-label={t.close} onClick={() => setAttachedFile(null)} className="text-muted-foreground hover:text-foreground">
                <CloseIcon className="size-4" aria-hidden="true" />
              </button>
            </div>
          )}

          <label htmlFor="launcher-input" className="sr-only">
            {t.pasteTextLabel}
          </label>
          <textarea
            id="launcher-input"
            rows={3}
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder={
              lang === 'ar'
                ? 'اكتب موضوعاً (مثلاً: اشرح لي الجهاز العصبي) أو الصق نص محاضرة، أو أسقط ملف PDF / صورة هنا…'
                : 'Type any topic (e.g. Explain photosynthesis), paste lecture notes, or drop a PDF / photo here…'
            }
            className="w-full resize-none rounded-xl bg-transparent p-1 text-base text-foreground placeholder:text-muted-foreground focus:outline-none"
          />

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
            <div className="flex flex-wrap items-center gap-2">
              <Btn ref={attachBtnRef} size="sm" variant="outline" onClick={() => fileRef.current?.click()}>
                <FileUp aria-hidden="true" />
                {lang === 'ar' ? 'رفع PDF / صورة / نص' : 'Attach PDF / Image / Text'}
              </Btn>
              <Btn size="sm" variant="outline" onClick={startVoiceInput} aria-pressed={listening} className={cn(listening && 'border-primary text-primary')}>
                <Mic aria-hidden="true" />
                {listening ? t.listening : lang === 'ar' ? 'تحدّث بالصوت' : 'Speak'}
              </Btn>
              <Btn size="sm" variant="outline" onClick={() => setBlinkKeyboardOpen(true)}>
                <Keyboard aria-hidden="true" />
                {lang === 'ar' ? 'كيبورد الرمش' : 'Blink Keyboard'}
              </Btn>
              <input
                ref={fileRef}
                type="file"
                accept=".pdf,application/pdf,image/*,.txt,.md,text/plain"
                className="sr-only"
                tabIndex={-1}
                aria-hidden="true"
                onChange={(e) => {
                  void handleFilePick(e.target.files?.[0])
                  e.target.value = ''
                }}
              />
            </div>

            <Btn variant="primary" size="md" disabled={busy || (!attachedFile && !inputText.trim())} onClick={() => void handleLearn()}>
              {busy ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Sparkles aria-hidden="true" />}
              {busy ? t.transforming : lang === 'ar' ? 'ابدأ التعلّم' : 'Start Learning'}
            </Btn>
          </div>
        </div>

        {errorMsg && (
          <p role="alert" className="flex items-center gap-2 rounded-xl border border-destructive/50 bg-destructive/10 px-4 py-2.5 text-sm text-foreground">
            <AlertCircle className="size-4 shrink-0 text-destructive" aria-hidden="true" />
            {errorMsg}
          </p>
        )}

        {/* Persistent My Saved Lessons Locker (zero OS file picker needed for Eyes-Only revision!) */}
        <section id="saved-lessons-locker" className="flex flex-col gap-2 rounded-2xl border border-border bg-card/70 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 text-sm font-bold text-foreground">
              <FolderOpen className="size-4 text-primary" aria-hidden="true" />
              <span>{lang === 'ar' ? 'خزانة دروسي المحفوظة (للمراجعة بالعينين فقط)' : 'My Saved Lessons Locker (Eyes-Only Revision)'}</span>
            </h3>
            <span className="font-mono text-[11px] text-muted-foreground">
              {savedLessons.length} {lang === 'ar' ? 'محفوظ محلياً' : 'saved on device'}
            </span>
          </div>
          {savedLessons.length === 0 ? (
            <p className="text-xs leading-relaxed text-muted-foreground">
              {lang === 'ar'
                ? 'أي ملف PDF أو صورة أو درس ترفعه (أو يجهّزه المعلّم لك) يُحفظ هنا تلقائياً لتراجعه لاحقاً بالعينين فقط دون الحاجة لنافذة ملفات النظام.'
                : 'Any PDF, photo, or custom lesson uploaded by you or a teacher saves here automatically so you can open and revise it later with Eyes-Only Blink Control—no OS file picker needed.'}
            </p>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2 md:grid-cols-3">
              {savedLessons.map((m) => (
                <div key={m.id} className="group relative flex items-stretch gap-1 rounded-xl border border-primary/35 bg-background/80 p-1">
                  <button
                    type="button"
                    onClick={() => {
                      setMaterialId(m.id)
                      recordLesson()
                    }}
                    className="flex flex-1 flex-col items-start gap-1 rounded-lg p-2.5 text-start transition-colors hover:bg-primary/10"
                  >
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-primary">
                      <CategoryIcon category={m.category} />
                      {m.subject[lang]}
                    </span>
                    <span className="line-clamp-2 text-xs font-semibold text-foreground sm:text-sm">{m.title[lang]}</span>
                  </button>
                  <button
                    type="button"
                    data-eye-ignore="true"
                    aria-label={lang === 'ar' ? `حذف ${m.title.ar}` : `Delete ${m.title.en}`}
                    onClick={() => deleteMaterial(m.id)}
                    className="self-start rounded-lg p-1.5 text-muted-foreground opacity-70 hover:bg-destructive/15 hover:text-destructive hover:opacity-100"
                  >
                    <Trash2 className="size-3.5" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* 3 Clean Starter Cards */}
        <div className="flex flex-col gap-2">
          <p className="text-center text-xs font-medium text-muted-foreground">
            {lang === 'ar' ? 'أو جرّب أحد مسارات التعلّم الجاهزة:' : 'Or explore a ready accessibility track:'}
          </p>
          <div className="grid gap-3 sm:grid-cols-3">
            {starters.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  setMaterialId(m.id)
                  recordLesson()
                }}
                className="flex flex-col items-start gap-1.5 rounded-xl border border-border bg-card p-4 text-start transition-colors hover:border-primary hover:bg-primary/5"
              >
                <div className="flex w-full items-center justify-between gap-1.5">
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-primary">
                    <CategoryIcon category={m.category} />
                    {m.subject[lang]}
                  </span>
                  {m.id === 'blind-echolocation' && (
                    <span className="rounded-full border border-amber-500/40 bg-amber-500/10 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-amber-300">
                      {lang === 'ar' ? 'تجريبي Beta' : 'Beta'}
                    </span>
                  )}
                </div>
                <span className="text-sm font-semibold text-foreground">{m.title[lang]}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Compact Student Mastery & Accessibility Progress Strip (100% local privacy) */}
        <div className="flex flex-col gap-2 rounded-xl border border-border bg-card/60 p-3">
          <div
            aria-label={lang === 'ar' ? 'تقدّم التعلّم' : 'Learning progress'}
            className="grid grid-cols-3 gap-2 text-center"
          >
            <div>
              <div className="font-mono text-lg font-bold text-primary" dir="ltr">
                {progress.lessonsStudied}
              </div>
              <div className="text-[11px] text-muted-foreground">{t.progressLessons}</div>
            </div>
            <div>
              <div className="font-mono text-lg font-bold text-accent" dir="ltr">
                {progress.quizzesAnswered > 0
                  ? `${Math.round((progress.quizzesCorrect / progress.quizzesAnswered) * 100)}%`
                  : '—'}
              </div>
              <div className="text-[11px] text-muted-foreground">{t.progressQuiz}</div>
            </div>
            <div>
              <div className="font-mono text-lg font-bold text-foreground" dir="ltr">
                {progress.voiceCommandsUsed}
              </div>
              <div className="text-[11px] text-muted-foreground">{t.progressVoice}</div>
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-2 text-[11px] text-muted-foreground">
            <span>
              {lang === 'ar'
                ? '🔒 تُحفظ إحصاءاتك محلياً على جهازك فقط (لا تتبّع خارجي).'
                : '🔒 Saved privately on your device only (zero external tracking).'}
            </span>
            {(progress.lessonsStudied > 0 || progress.quizzesAnswered > 0 || progress.voiceCommandsUsed > 0) && (
              <button
                type="button"
                onClick={resetProgress}
                className="underline hover:text-foreground"
              >
                {lang === 'ar' ? 'مسح الإحصاءات' : 'Reset stats'}
              </button>
            )}
          </div>
        </div>
      </div>
    )
  }

  // ==================== 2. CLEAN ACTIVE LESSON VIEW ====================
  const hasVisual = material.visualKind !== 'language' && material.visualKind !== 'text'

  const handleReadAloud = async () => {
    await unlockAudio()
    if (isSpeaking) {
      stopSpeaking()
      return
    }
    const text = [
      material.title[lang],
      level === 'simple' ? material.simpleSummary[lang] : material.detailedSummary[lang],
      material.readingPassage?.[lang] ?? '',
    ]
      .filter(Boolean)
      .join('. ')
    void speak(text, lang, { rate: speechRate })
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Btn size="sm" variant="outline" onClick={() => { stopSpeaking(); setLauncherOpen(true) }}>
          <ArrowLeft aria-hidden="true" className={lang === 'ar' ? 'rotate-180' : undefined} />
          {lang === 'ar' ? 'درس جديد / رفع ملف' : 'New lesson / Upload'}
        </Btn>
        {hasVisual && (
          <Btn size="sm" variant={curtain ? 'primary' : 'outline'} aria-pressed={curtain} onClick={toggleCurtain}>
            {curtain ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
            {t.curtain}
          </Btn>
        )}
      </div>

      <section id="lesson-header-section" className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-4 md:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
          <div className="flex flex-col gap-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex w-fit items-center gap-1.5 font-mono text-xs uppercase tracking-wider text-primary">
                <CategoryIcon category={material.category} />
                {material.subject[lang]}
              </span>
              <span
                className={cn(
                  'rounded-full border px-2 py-0.5 text-[10px] font-medium',
                  material.id.startsWith('ai-') || material.id.startsWith('custom-')
                    ? 'border-amber-500/40 bg-amber-500/10 text-amber-300'
                    : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-400',
                )}
              >
                {material.id.startsWith('ai-') || material.id.startsWith('custom-')
                  ? lang === 'ar'
                    ? 'ملخص بالذكاء الاصطناعي · يُنصح بالتحقق من التفاصيل الحساسة'
                    : 'AI-Generated Summary · Verify critical details'
                  : lang === 'ar'
                    ? 'درس تعليمي مُراجَع · يعمل دون إنترنت'
                    : 'Curated Offline Lesson'}
              </span>
            </div>
            <h2 className="text-xl font-bold text-foreground md:text-2xl">{material.title[lang]}</h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Btn variant={isSpeaking ? 'accent' : 'primary'} size="md" onClick={handleReadAloud}>
              {isSpeaking ? <Square aria-hidden="true" /> : <Volume2 aria-hidden="true" />}
              {isSpeaking ? t.stopReading : t.readAloud}
            </Btn>
            <Segmented<'simple' | 'detailed'>
              label={t.readingCard}
              value={level}
              onChange={setLevel}
              options={[
                { value: 'simple', label: t.simpleMode },
                { value: 'detailed', label: t.detailedMode },
              ]}
            />
          </div>
        </div>

        {material.category === 'medicine' && (
          <p role="note" className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-3.5 py-2 text-xs text-amber-200">
            {lang === 'ar'
              ? 'تنبيه تعليمي: هذا المحتوى التشريحي لأغراض الدراسة المبسّطة فقط ولا يُعدّ استشارة طبية.'
              : 'Educational Notice: This anatomy overview is for study purposes only and is not medical advice.'}
          </p>
        )}

        <div className="rounded-xl border border-border bg-background/60 p-4">
          <p className="text-pretty text-base leading-relaxed text-foreground">
            {level === 'simple' ? material.simpleSummary[lang] : material.detailedSummary[lang]}
          </p>
          {material.readingPassage && (
            <p className="mt-3 border-t border-border pt-3 text-pretty text-sm leading-relaxed text-muted-foreground">
              {material.readingPassage[lang]}
            </p>
          )}
        </div>

        <EchoCastPlayer material={material} />

        {/* Adaptive Domain Studio: Math Graph Bridge, Uploaded Image-to-Sound, Designed Brain/Custom SVG, Code Studio, or Language Lab */}
        {material.visualKind === 'image' && material.imageUrl && (
          <InteractiveImageCanvas
            imageUrl={material.imageUrl}
            analysis={material.imageAnalysis}
            regions={regions}
            activeRegionId={studyRegionId}
            onSelectRegion={selectRegion}
            onExportTactile={() => setExportOpen(true)}
          />
        )}

        {material.mathGraph && <MathBridgeCard graph={material.mathGraph} />}

        {material.codeLab && <CodeStudioCard codeLab={material.codeLab} />}

        {material.languageLab && <LanguageStudioCard languageLab={material.languageLab} />}

        {hasVisual && material.visualKind !== 'image' && (
          <StageShell
            title={t.exploreRegions}
            label={`${material.title[lang]}. ${t.tapToHear}`}
            hud={currentRegion && <HudChip label={material.subject[lang]} value={currentRegion.name[lang]} tone="primary" />}
            footer={
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1.5">
                  {regions.map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={async () => {
                        await unlockAudio()
                        selectRegion(r)
                      }}
                      className={cn(
                        'rounded-md border px-2.5 py-1 text-xs font-medium transition-colors',
                        studyRegionId === r.id ? 'border-primary bg-primary/15 text-primary' : 'border-border text-foreground hover:border-primary',
                      )}
                    >
                      {r.name[lang]}
                    </button>
                  ))}
                </div>
                <Btn size="sm" variant="ghost" onClick={() => setExportOpen(true)}>
                  <Download aria-hidden="true" />
                  {t.exportTactile}
                </Btn>
              </div>
            }
          >
            <svg viewBox={`0 0 ${VW} ${VH}`} className="block aspect-[1000/540] w-full touch-none select-none" aria-hidden="true">
              {material.visualKind === 'heart' && <HeartSvg active={studyRegionId} onPick={(id) => { const r = byId.get(id); if (r) void unlockAudio().then(() => selectRegion(r)) }} />}
              {material.visualKind === 'brain' && <BrainSvg active={studyRegionId} onPick={(id) => { const r = byId.get(id); if (r) void unlockAudio().then(() => selectRegion(r)) }} />}
              {material.visualKind === 'starry-night' && <StarryNightSvg active={studyRegionId} onPick={(id) => { const r = byId.get(id); if (r) void unlockAudio().then(() => selectRegion(r)) }} />}
              {material.visualKind === 'cell' && <CellSvg active={studyRegionId} onPick={(id) => { const r = byId.get(id); if (r) void unlockAudio().then(() => selectRegion(r)) }} />}
              {material.visualKind === 'custom-svg' && material.customDiagram?.shapes && (
                <CustomVectorSvg
                  shapes={material.customDiagram.shapes}
                  active={studyRegionId}
                  onPick={(id) => {
                    const r = byId.get(id)
                    if (r) void unlockAudio().then(() => selectRegion(r))
                  }}
                />
              )}
              {regions.map((r) => {
                const active = studyRegionId === r.id
                const heartOffset: Record<string, [number, number]> = {
                  pa: [-32, -22],
                  aorta: [36, -22],
                  ra: [-24, 34],
                  rv: [-16, 36],
                  lv: [24, 36],
                }
                const [dx, dy] = material.visualKind === 'heart' && heartOffset[r.id] ? heartOffset[r.id] : [0, r.y > 75 ? -22 : 34]
                return (
                  <g key={r.id} onPointerDown={() => void unlockAudio().then(() => selectRegion(r))} className="cursor-pointer">
                    <circle cx={X(r.x)} cy={Y(r.y)} r={active ? 15 : 10} className={active ? 'fill-primary stroke-background' : 'fill-foreground/80 stroke-background'} strokeWidth={3} />
                    {active && <circle cx={X(r.x)} cy={Y(r.y)} r={25} fill="none" className="stroke-primary" strokeWidth={2.5} />}
                    <text
                      x={X(r.x) + dx}
                      y={Y(r.y) + dy}
                      textAnchor="middle"
                      className={cn('text-[18px] font-semibold', active ? 'fill-primary' : 'fill-foreground')}
                      style={{ paintOrder: 'stroke' }}
                      stroke="var(--background)"
                      strokeWidth={5}
                    >
                      {r.name[lang]}
                    </text>
                  </g>
                )
              })}
            </svg>
          </StageShell>
        )}

        {currentRegion && (hasVisual || regions.length > 0) && (
          <div className="rounded-xl border border-primary/40 bg-primary/5 px-4 py-3">
            <p className="text-sm font-semibold text-primary">{currentRegion.name[lang]}</p>
            <p className="mt-0.5 text-sm leading-relaxed text-foreground">{currentRegion.desc[lang]}</p>
          </div>
        )}

        {material.keyTerms.length > 0 && (
          <div id="key-terms-section" className="flex flex-col gap-2">
            <h3 className="font-mono text-xs font-semibold uppercase tracking-widest text-muted-foreground">{t.glossary}</h3>
            <div className="grid gap-2 sm:grid-cols-2">
              {material.keyTerms.map((item, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={async () => {
                    await unlockAudio()
                    void speak(`${item.term[lang]}. ${item.definition[lang]}`, lang, { rate: speechRate })
                  }}
                  className="flex flex-col items-start gap-1 rounded-xl border border-border bg-background/70 p-3 text-start transition-colors hover:border-primary"
                >
                  <span className="flex w-full items-center justify-between gap-2 text-sm font-semibold text-primary">
                    <span>{item.term[lang]}</span>
                    <Volume2 className="size-3.5 shrink-0 opacity-75" aria-hidden="true" />
                  </span>
                  <span className="text-xs leading-relaxed text-muted-foreground">{item.definition[lang]}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  )
}
