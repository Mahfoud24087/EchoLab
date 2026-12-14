'use client'

import { useRef, useState } from 'react'
import { BookOpen, ImageUp, Lightbulb, Loader2, Mic, RotateCcw, Sparkles, Trophy } from 'lucide-react'
import { fmt } from '@/lib/echolab/i18n'
import type { StudyCategory, StudyMaterial } from '@/lib/echolab/study-presets'
import { cn } from '@/lib/utils'
import { Btn, Panel, Segmented } from './ui'
import { useStore } from './store'
import { useQuiz, type QuizSource } from './quiz-context'

type Rec = { start: () => void; stop: () => void; lang: string; interimResults: boolean; onresult: (e: { results: { 0: { transcript: string } }[] }) => void; onend: () => void; onerror: () => void }

export function QuizControls() {
  const { t, lang, material, addMaterial, geminiKey, geminiModel, announce } = useStore()
  const {
    source,
    setSource,
    questions,
    question,
    index,
    total,
    score,
    streak,
    answeredCount,
    selected,
    generating,
    speakHint,
    restart,
    generateMoreQuestions,
    submitAnswer,
    stopAudio,
  } = useQuiz()
  const [listening, setListening] = useState(false)
  const [heardText, setHeardText] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)
  const recRef = useRef<Rec | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const handleQuickUpload = async (file?: File) => {
    if (!file || !file.type.startsWith('image/')) return
    setUploading(true)
    try {
      const raw = await new Promise<string>((res, rej) => {
        const r = new FileReader()
        r.onload = () => res(String(r.result))
        r.onerror = rej
        r.readAsDataURL(file)
      })
      const img = new Image()
      img.src = raw
      await img.decode()
      const scale = Math.min(1, 1400 / Math.max(img.width, img.height))
      const c = document.createElement('canvas')
      c.width = Math.round(img.width * scale)
      c.height = Math.round(img.height * scale)
      c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
      const dataUrl = c.toDataURL('image/jpeg', 0.88)

      const res = await fetch('/api/study', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: 'image',
          image: dataUrl,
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
        addMaterial({
          id: `ai-${Date.now()}`,
          category: data.category ?? 'general',
          title: data.title ?? { en: 'Uploaded Quiz', ar: 'اختبار من صورتك' },
          subject: data.subject ?? { en: 'Custom Lesson', ar: 'درسك المرفوع' },
          simpleSummary: data.simpleSummary ?? { en: '', ar: '' },
          detailedSummary: data.detailedSummary ?? data.simpleSummary ?? { en: '', ar: '' },
          readingPassage: data.readingPassage,
          keyTerms: Array.isArray(data.keyTerms) ? data.keyTerms : [],
          visualKind: 'image',
          imageUrl: dataUrl,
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
          source: { en: 'OCR + Cloud AI', ar: 'قراءة الصورة + الذكاء السحابي' },
        })
        setSource('material')
      }
    } finally {
      setUploading(false)
    }
  }

  const voiceAnswer = () => {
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
    stopAudio()
    setHeardText(null)
    const rec = new Ctor()
    rec.lang = lang === 'ar' ? 'ar-SA' : 'en-US'
    rec.interimResults = false
    rec.onresult = (e) => {
      const rawSpoken = e.results[0][0].transcript.trim()
      const spoken = rawSpoken.toLowerCase()
      setHeardText(rawSpoken)

      const patterns = [
        ['a', 'ay', '1', 'one', 'first', 'أ', 'ا', 'ألف', 'الف', 'ايه', 'إيه', 'الأول', 'الاول', 'الأولى', 'الاولى', 'واحد'],
        ['b', 'be', 'bee', '2', 'two', 'second', 'ب', 'باء', 'بي', 'الثاني', 'التاني', 'الثانية', 'التانية', 'اثنين', 'اتنين'],
        ['c', 'see', 'sea', '3', 'three', 'third', 'ج', 'جيم', 'سي', 'الثالث', 'التالت', 'الثالثة', 'التالتة', 'ثلاثة', 'تلاتة'],
        ['d', 'dee', '4', 'four', 'fourth', 'د', 'دال', 'دي', 'الرابع', 'الرابعة', 'أربعة', 'اربعة'],
      ]

      let idx = patterns.findIndex((words) => words.some((w) => spoken === w || spoken.split(/\s+/).includes(w)))

      // Also match against actual option words spoken by the user!
      if (idx < 0 && question?.options) {
        const tokens = spoken.split(/\s+/).filter((tok) => tok.length >= 3)
        let bestHits = 0
        question.options.forEach((opt, oi) => {
          const optText = `${opt.label.ar} ${opt.label.en}`.toLowerCase()
          const hits = tokens.filter((tok) => optText.includes(tok)).length
          if (hits > bestHits) {
            bestHits = hits
            idx = oi
          }
        })
      }

      if (idx >= 0 && selected === null) void submitAnswer(idx)
      else announce(lang === 'ar' ? `سمعت ${rawSpoken}. قل أ أو ب أو ج أو د أو رقم الخيار.` : `Heard ${rawSpoken}. Say A, B, C, or D.`)
    }
    rec.onend = () => setListening(false)
    rec.onerror = () => setListening(false)
    recRef.current = rec
    setListening(true)
    rec.start()
  }

  const pct = Math.round(((index + (selected !== null ? 1 : 0)) / total) * 100)

  return (
    <>
      <Panel title={lang === 'ar' ? 'مصدر الاختبار' : 'Quiz source'} id="quiz-source">
        <Segmented<QuizSource>
          label={lang === 'ar' ? 'مصدر الاختبار' : 'Quiz source'}
          value={source}
          onChange={setSource}
          options={[
            { value: 'material', label: lang === 'ar' ? 'درسك / ملفك المرفوع' : 'Your Lesson / File' },
            { value: 'stem', label: lang === 'ar' ? 'تحديات الصوت المكاني' : 'Spatial Audio STEM' },
          ]}
        />
        {source === 'material' && (
          <div className="flex items-center gap-2 rounded-lg border border-primary/40 bg-primary/5 px-3 py-2 text-xs">
            <BookOpen className="size-4 shrink-0 text-primary" aria-hidden="true" />
            <span className="truncate font-medium text-foreground">{material.title[lang]}</span>
          </div>
        )}
        <Btn size="sm" variant="outline" disabled={uploading} onClick={() => fileRef.current?.click()}>
          {uploading ? <Loader2 className="animate-spin" aria-hidden="true" /> : <ImageUp aria-hidden="true" />}
          {uploading
            ? lang === 'ar'
              ? 'جارٍ إنشاء اختبار من الصورة…'
              : 'Generating quiz from image…'
            : lang === 'ar'
              ? 'ارفع صورة لعمل اختبار منها'
              : 'Upload image to quiz on'}
        </Btn>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="sr-only"
          tabIndex={-1}
          aria-hidden="true"
          onChange={(e) => {
            void handleQuickUpload(e.target.files?.[0])
            e.target.value = ''
          }}
        />
      </Panel>

      <Panel title={t.quizTitle} id="quiz-progress">
        <p className="text-xs leading-relaxed text-muted-foreground">{t.quizInstructions}</p>
        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-lg border border-border bg-background p-2.5 text-center">
            <p className="text-[11px] text-muted-foreground">{t.quizScore}</p>
            <p dir="ltr" className="font-mono text-lg font-semibold text-primary">
              {fmt(score, lang, 0)}/{fmt(answeredCount, lang, 0)}
            </p>
          </div>
          <div className="rounded-lg border border-border bg-background p-2.5 text-center">
            <p className="text-[11px] text-muted-foreground">{t.quizStreak}</p>
            <p dir="ltr" className="font-mono text-lg font-semibold text-accent">
              {fmt(streak, lang, 0)}
            </p>
          </div>
          <div className="rounded-lg border border-border bg-background p-2.5 text-center">
            <p className="text-[11px] text-muted-foreground">{t.quizQuestionOf}</p>
            <p dir="ltr" className="font-mono text-lg font-semibold text-foreground">
              {fmt(index + 1, lang, 0)}/{fmt(total, lang, 0)}
            </p>
          </div>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
          <div className="h-full bg-primary transition-all duration-300" style={{ width: `${pct}%` }} />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {questions.map((q, i) => (
            <span
              key={q.id}
              className={cn(
                'rounded-md border px-2 py-0.5 text-[11px]',
                i === index ? 'border-primary bg-primary/15 text-primary' : 'border-border text-muted-foreground',
              )}
            >
              {fmt(i + 1, lang, 0)}. {q.category[lang]}
            </span>
          ))}
        </div>
      </Panel>

      <Panel title={lang === 'ar' ? 'أدوات الاختبار' : 'Quiz tools'} id="quiz-actions">
        <div className="flex flex-col gap-2">
          <Btn variant="primary" disabled={generating} onClick={() => void generateMoreQuestions()}>
            {generating ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Sparkles aria-hidden="true" />}
            {generating
              ? lang === 'ar'
                ? 'جارٍ توليد أسئلة جديدة…'
                : 'Generating new questions…'
              : lang === 'ar'
                ? 'أسئلة جديدة مختلفة (AI)'
                : 'New AI Questions'}
          </Btn>
          <Btn onClick={speakHint}>
            <Lightbulb aria-hidden="true" />
            {t.quizHint}
          </Btn>
          <Btn onClick={voiceAnswer} disabled={selected !== null} className={cn(listening && 'border-primary text-primary')}>
            <Mic aria-hidden="true" />
            {listening ? t.listening : t.quizVoiceAnswer}
          </Btn>
          {heardText && (
            <p className="text-xs text-muted-foreground">
              {lang === 'ar' ? `سمعتُ: "${heardText}"` : `Heard: "${heardText}"`}
            </p>
          )}
          <Btn onClick={restart}>
            <RotateCcw aria-hidden="true" />
            {t.quizRestart}
          </Btn>
        </div>
        {answeredCount === total && (
          <div className="flex items-center gap-2 rounded-lg border border-primary/50 bg-primary/10 p-3 text-xs font-medium text-foreground">
            <Trophy className="size-4 shrink-0 text-primary" aria-hidden="true" />
            <span>
              {t.quizComplete} {fmt(score, lang, 0)} / {fmt(total, lang, 0)}
            </span>
          </div>
        )}
      </Panel>
    </>
  )
}
