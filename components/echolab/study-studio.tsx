'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertCircle,
  ArrowLeft,
  BookOpen,
  Code2,
  Download,
  Eye,
  EyeOff,
  FileText,
  FileUp,
  FunctionSquare,
  Headphones,
  HeartPulse,
  Languages,
  Loader2,
  Mic,
  Microscope,
  Palette,
  Sparkles,
  Square,
  Volume2,
  X as CloseIcon,
} from 'lucide-react'
import { getAudioEngine, valueToFrequency } from '@/lib/echolab/audio-engine'
import type { DiagramRegion } from '@/lib/echolab/diagrams'
import { speak, stopSpeaking } from '@/lib/echolab/speech'
import { buildLocalStudyFallback, type StudyCategory, type StudyMaterial } from '@/lib/echolab/study-presets'
import { cn } from '@/lib/utils'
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
    launcherOpen,
    setLauncherOpen,
    materials,
    material,
    setMaterialId,
    addMaterial,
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
  const handleLearnRef = useRef<() => Promise<void>>(null)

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

  const handleLearn = async () => {
    if (!attachedFile && !inputText.trim()) return
    setBusy(true)
    setErrorMsg(null)

    let studyKind: 'image' | 'text' = 'text'
    let payloadImage: string | undefined
    let payloadText = inputText.trim()

    try {
      if (attachedFile?.kind === 'pdf' && attachedFile.file) {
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

      // When using server Groq (text-only) without a Gemini Vision key, run high-contrast client OCR (ara+eng+fra) first
      if (studyKind === 'image' && payloadImage && !geminiKey.startsWith('AIza')) {
        try {
          const { extractImageOcr } = await import('@/lib/echolab/ocr')
          const ocr = await extractImageOcr(payloadImage)
          if (ocr.text.trim().length >= 8) {
            const ocrRes = await fetch('/api/study', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                kind: 'text',
                text: ocr.text.trim(),
                apiKey: geminiKey || undefined,
                model: geminiModel || undefined,
              }),
            })
            if (ocrRes.ok) {
              const data = (await ocrRes.json()) as {
                title?: { en: string; ar: string }
                subject?: { en: string; ar: string }
                category?: StudyCategory
                simpleSummary?: { en: string; ar: string }
                detailedSummary?: { en: string; ar: string }
                readingPassage?: { en: string; ar: string }
                keyTerms?: StudyMaterial['keyTerms']
                regions?: { id?: string; name: { en: string; ar: string }; desc: { en: string; ar: string }; x: number; y: number }[]
                quiz?: StudyMaterial['quiz']
              }
              const created: StudyMaterial = {
                id: `ai-ocr-${Date.now()}`,
                category: data.category ?? 'general',
                title: data.title ?? { en: 'Study Guide', ar: 'ملخص دراسي' },
                subject: data.subject ?? { en: 'Custom Lesson', ar: 'درسك المخصّص' },
                simpleSummary: data.simpleSummary ?? { en: '', ar: '' },
                detailedSummary: data.detailedSummary ?? data.simpleSummary ?? { en: '', ar: '' },
                readingPassage: data.readingPassage,
                keyTerms: Array.isArray(data.keyTerms) ? data.keyTerms : [],
                visualKind: 'image',
                imageUrl: payloadImage,
                regions: Array.isArray(data.regions)
                  ? data.regions.map((r, i) => ({
                      id: r.id || `r-${i}`,
                      name: r.name,
                      desc: r.desc,
                      x: Math.min(95, Math.max(5, Number(r.x) || 50)),
                      y: Math.min(95, Math.max(5, Number(r.y) || 50)),
                      related: [],
                    }))
                  : [],
                quiz: Array.isArray(data.quiz) ? data.quiz : [],
              }
              addMaterial(created)
              recordLesson()
              setAttachedFile(null)
              setInputText('')
              setBusy(false)
              announce(`${created.title[lang]}. ${created.simpleSummary[lang]}`)
              return
            }
          }
        } catch {
          /* fall through to server /api/study */
        }
      }

      const res = await fetch('/api/study', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: studyKind,
          image: payloadImage,
          text: studyKind === 'text' ? payloadText : undefined,
          apiKey: geminiKey && !geminiKey.startsWith('AIza') ? geminiKey : undefined,
          model: geminiModel || 'gemini-2.5-flash',
        }),
      })

      if (res.ok) {
        const data = (await res.json()) as {
          title?: { en: string; ar: string }
          subject?: { en: string; ar: string }
          category?: StudyCategory
          simpleSummary?: { en: string; ar: string }
          detailedSummary?: { en: string; ar: string }
          readingPassage?: { en: string; ar: string }
          keyTerms?: StudyMaterial['keyTerms']
          regions?: { id?: string; name: { en: string; ar: string }; desc: { en: string; ar: string }; x: number; y: number }[]
          quiz?: StudyMaterial['quiz']
        }
        const created: StudyMaterial = {
          id: `ai-${Date.now()}`,
          category: data.category ?? 'general',
          title: data.title ?? { en: 'Study Guide', ar: 'ملخص دراسي' },
          subject: data.subject ?? { en: 'Custom Lesson', ar: 'درسك المخصّص' },
          simpleSummary: data.simpleSummary ?? { en: '', ar: '' },
          detailedSummary: data.detailedSummary ?? data.simpleSummary ?? { en: '', ar: '' },
          readingPassage: data.readingPassage,
          keyTerms: Array.isArray(data.keyTerms) ? data.keyTerms : [],
          visualKind: studyKind === 'image' ? 'image' : 'text',
          imageUrl: payloadImage,
          regions: Array.isArray(data.regions)
            ? data.regions.map((r, i) => ({
                id: r.id || `r-${i}`,
                name: r.name,
                desc: r.desc,
                x: Math.min(95, Math.max(5, Number(r.x) || 50)),
                y: Math.min(95, Math.max(5, Number(r.y) || 50)),
                related: [],
              }))
            : [],
          quiz: Array.isArray(data.quiz) ? data.quiz : [],
        }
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

    // If server image OCR failed (e.g. serverless timeout), try client-side OCR + AI text analysis before offline trace
    if (studyKind === 'image' && payloadImage) {
      try {
        const { extractImageOcr } = await import('@/lib/echolab/ocr')
        const ocr = await extractImageOcr(payloadImage)
        if (ocr.text.trim().length >= 12) {
          const ocrRes = await fetch('/api/study', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              kind: 'text',
              text: ocr.text.trim(),
              apiKey: geminiKey || undefined,
              model: geminiModel || undefined,
            }),
          })
          if (ocrRes.ok) {
            const data = (await ocrRes.json()) as {
              title?: { en: string; ar: string }
              subject?: { en: string; ar: string }
              category?: StudyCategory
              simpleSummary?: { en: string; ar: string }
              detailedSummary?: { en: string; ar: string }
              readingPassage?: { en: string; ar: string }
              keyTerms?: { term: { en: string; ar: string }; definition: { en: string; ar: string } }[]
              regions?: { id?: string; name: { en: string; ar: string }; desc: { en: string; ar: string }; x: number; y: number }[]
              quiz?: StudyMaterial['quiz']
            }
            const created: StudyMaterial = {
              id: `custom-${Date.now()}`,
              category: data.category ?? 'general',
              title: data.title ?? { en: 'Study Guide', ar: 'ملخص دراسي' },
              subject: data.subject ?? { en: 'Custom Lesson', ar: 'درسك المخصّص' },
              simpleSummary: data.simpleSummary ?? { en: '', ar: '' },
              detailedSummary: data.detailedSummary ?? data.simpleSummary ?? { en: '', ar: '' },
              readingPassage: data.readingPassage,
              keyTerms: Array.isArray(data.keyTerms) ? data.keyTerms : [],
              visualKind: 'image',
              imageUrl: payloadImage,
              regions: Array.isArray(data.regions)
                ? data.regions.map((r, i) => ({
                    id: r.id || `r-${i}`,
                    name: r.name,
                    desc: r.desc,
                    x: Math.min(95, Math.max(5, Number(r.x) || 50)),
                    y: Math.min(95, Math.max(5, Number(r.y) || 50)),
                    related: [],
                  }))
                : [],
              quiz: Array.isArray(data.quiz) ? data.quiz : [],
            }
            addMaterial(created)
            recordLesson()
            setAttachedFile(null)
            setInputText('')
            setBusy(false)
            announce(`${created.title[lang]}. ${created.simpleSummary[lang]}`)
            return
          }
        }
      } catch {
        /* continue to local offline analyzer */
      }
    }

    // Graceful offline fallback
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
    const starterIds = ['blind-echolocation', 'dyslexia-reading', 'motor-voice-control']
    const starters = materials.filter((m) => starterIds.includes(m.id) || m.id.startsWith('ai-')).slice(0, 6)

    return (
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 py-4 md:py-10">
        <div className="flex flex-col gap-2 text-center">
          <h2 className="text-balance text-2xl font-bold tracking-tight text-foreground md:text-3xl">
            {lang === 'ar' ? 'استكشف المعرفة بالصوت المكاني والتركيز' : 'Explore Knowledge by Spatial Sound & Focus'}
          </h2>
          <p className="text-pretty text-sm text-muted-foreground md:text-base">
            {lang === 'ar'
              ? 'جرّب فهم منحنى رياضي بعينين مغمضتين خلال 15 ثانية، أو افتح مختبر الرسوم الدقيقة، أو ارفع درسك أدناه.'
              : 'Try interpreting a STEM graph blindfolded in 15 seconds, open the exact offline Math Audio lab, or upload study notes below.'}
          </p>
        </div>

        {/* 2-Card Signature Hero Strip (Blindfold Challenge + Offline Spatial STEM Lab) */}
        <div className="grid gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => setChallengeOpen(true)}
            className="group flex flex-col items-start gap-2 rounded-2xl border border-primary/50 bg-gradient-to-br from-primary/15 via-card to-card p-4 text-start shadow-md transition hover:border-primary hover:bg-primary/10"
          >
            <div className="flex w-full items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/40 bg-primary/15 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-primary">
                <Headphones className="size-3.5" aria-hidden="true" />
                {lang === 'ar' ? 'تجربة 15 ثانية' : '15-SECOND DEMO'}
              </span>
              <EyeOff className="size-4 text-primary transition-transform group-hover:scale-110" aria-hidden="true" />
            </div>
            <span className="text-base font-bold text-foreground">
              {lang === 'ar' ? 'تحدّي الـ 15 ثانية بعينين مغمضتين' : '15-Second Blindfold Audio Challenge'}
            </span>
            <span className="text-xs leading-relaxed text-muted-foreground">
              {lang === 'ar'
                ? 'ارتدِ سماعات الرأس واكتشف اتجاه الصوت (صاعد/هابط/موجة) بأذنيك فقط — لا يتطلب أي معرفة بالرياضيات.'
                : 'Put on headphones and identify rising, dipping, or waving sound patterns by ear — no math knowledge needed.'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setMode('lab')}
            className="group flex flex-col items-start gap-2 rounded-2xl border border-accent/45 bg-gradient-to-br from-accent/15 via-card to-card p-4 text-start shadow-md transition hover:border-accent hover:bg-accent/10"
          >
            <div className="flex w-full items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-accent/40 bg-accent/15 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-accent">
                <FunctionSquare className="size-3.5" aria-hidden="true" />
                {lang === 'ar' ? 'دقيق · دون إنترنت' : 'OFFLINE · EXACT MATH'}
              </span>
              <Sparkles className="size-4 text-accent transition-transform group-hover:scale-110" aria-hidden="true" />
            </div>
            <span className="text-base font-bold text-foreground">
              {lang === 'ar' ? 'مختبر الرسوم والمعادلات بالصوت المكاني' : 'Spatial STEM Graph & Data Lab'}
            </span>
            <span className="text-xs leading-relaxed text-muted-foreground">
              {lang === 'ar'
                ? 'حوّل أي معادلة أو جدول بيانات لصوت ستيريو مع قراءة البيانات الخام وتصدير Tactile SVG التفاعلي.'
                : 'Sonify equations & CSV charts offline with Read Raw Data verification and touchable Tactile SVG sheets.'}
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

            <Btn variant="primary" size="md" disabled={busy || (!attachedFile && !inputText.trim())} onClick={handleLearn}>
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

        {/* 3 Clean Starter Cards */}
        <div className="flex flex-col gap-2">
          <p className="text-center text-xs font-medium text-muted-foreground">
            {lang === 'ar' ? 'أو جرّب أحد الدروس التفاعلية الجاهزة:' : 'Or explore a ready interactive lesson:'}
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
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-primary">
                  <CategoryIcon category={m.category} />
                  {m.subject[lang]}
                </span>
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

        {hasVisual && (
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
              {material.visualKind === 'starry-night' && <StarryNightSvg active={studyRegionId} onPick={(id) => { const r = byId.get(id); if (r) void unlockAudio().then(() => selectRegion(r)) }} />}
              {material.visualKind === 'cell' && <CellSvg active={studyRegionId} onPick={(id) => { const r = byId.get(id); if (r) void unlockAudio().then(() => selectRegion(r)) }} />}
              {material.visualKind === 'image' && material.imageUrl && (
                <image href={material.imageUrl} x={0} y={0} width={VW} height={VH} preserveAspectRatio="xMidYMid meet" opacity={0.9} />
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
                    {(active || material.visualKind !== 'image') && (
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
                    )}
                  </g>
                )
              })}
            </svg>
          </StageShell>
        )}

        {currentRegion && hasVisual && (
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
