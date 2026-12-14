'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowRight, CheckCircle2, HelpCircle, Loader2, MessageSquare, Mic, RotateCcw, Send, Sparkles, Trophy, Volume2, XCircle } from 'lucide-react'
import { getAudioEngine } from '@/lib/echolab/audio-engine'
import { fmt } from '@/lib/echolab/i18n'
import { answerQuestion, modeSummary } from '@/lib/echolab/qa'
import { speak, stopSpeaking } from '@/lib/echolab/speech'
import type { StudyQuizItem } from '@/lib/echolab/study-presets'
import { cn } from '@/lib/utils'
import { useStore } from './store'
import { Btn } from './ui'
import { useSnapshot } from './use-snapshot'

type Rec = { start: () => void; stop: () => void; lang: string; interimResults: boolean; onresult: (e: { results: { 0: { transcript: string } }[] }) => void; onend: () => void; onerror: () => void }

function renderInline(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g)
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**')) return <strong key={i} className="font-semibold text-foreground">{part.slice(2, -2)}</strong>
    if (part.startsWith('`') && part.endsWith('`')) return <code key={i} dir="ltr" className="rounded bg-muted px-1 py-0.5 font-mono text-xs">{part.slice(1, -1)}</code>
    return <span key={i}>{part}</span>
  })
}

function FormattedAnswer({ text }: { text: string }) {
  return (
    <div className="flex flex-col gap-1.5 text-pretty text-sm leading-relaxed text-foreground">
      {text.split('\n').map((raw, i) => {
        const line = raw.trim()
        if (!line) return null
        if (/^[-*•]\s+/.test(line)) return <p key={i} className="ps-3">• {renderInline(line.replace(/^[-*•]\s+/, ''))}</p>
        if (/^#{1,3}\s+/.test(line)) return <p key={i} className="font-semibold text-primary">{renderInline(line.replace(/^#{1,3}\s+/, ''))}</p>
        return <p key={i}>{renderInline(line)}</p>
      })}
    </div>
  )
}

export function RightStudioPanel() {
  const { t, lang, material, geminiKey, geminiModel, speechRate, announce, unlockAudio, recordQuiz } = useStore()
  const snapshot = useSnapshot()
  const [tab, setTab] = useState<'ask' | 'quiz'>('ask')

  // -------- Ask AI state --------
  const [q, setQ] = useState('')
  const [busy, setBusy] = useState(false)
  const [historyByLesson, setHistoryByLesson] = useState<Record<string, { q: string; a: string }[]>>({})
  const [listeningAsk, setListeningAsk] = useState(false)
  const askRecRef = useRef<Rec | null>(null)
  const scopeKey = `${material.id}:${lang}`
  const history = historyByLesson[scopeKey] ?? []

  // -------- Quiz Me state --------
  const [extraByLesson, setExtraByLesson] = useState<Record<string, StudyQuizItem[]>>({})
  const [qIdx, setQIdx] = useState(0)
  const [picked, setPicked] = useState<number | null>(null)
  const [score, setScore] = useState(0)
  const [completed, setCompleted] = useState(false)
  const [generatingQuiz, setGeneratingQuiz] = useState(false)
  const [quizError, setQuizError] = useState<string | null>(null)
  const [listeningQuiz, setListeningQuiz] = useState(false)
  const [heardText, setHeardText] = useState<string | null>(null)
  const quizRecRef = useRef<Rec | null>(null)

  const quizItems = useMemo(() => extraByLesson[material.id] ?? material.quiz, [extraByLesson, material.id, material.quiz])
  const activeQ = quizItems[Math.min(qIdx, Math.max(0, quizItems.length - 1))]

  useEffect(() => {
    setQIdx(0)
    setPicked(null)
    setScore(0)
    setCompleted(false)
    setHeardText(null)
  }, [material.id])

  const askRef = useRef<(s: string) => Promise<void>>(null)
  const chooseRef = useRef<(idx: number) => Promise<void>>(null)
  const matchQuizTextRef = useRef<(raw: string) => void>(null)
  const nextRef = useRef<() => void>(null)
  const regenRef = useRef<() => Promise<void>>(null)
  const readQuizRef = useRef<() => void>(null)
  const restartQuizRef = useRef<() => void>(null)
  const voiceQuizRef = useRef<() => void>(null)
  const quizCountRef = useRef(0)
  quizCountRef.current = quizItems.length

  useEffect(() => {
    const onCmd = (e: Event) => {
      const d = (e as CustomEvent<{ cmd: string; payload?: unknown }>).detail
      if (!d) return
      const scrollPanel = () =>
        document.getElementById('right-studio-panel')?.scrollIntoView({ behavior: 'smooth', block: 'center' })

      if (d.cmd === 'open-tab' && (d.payload === 'ask' || d.payload === 'quiz')) {
        setTab(d.payload)
        scrollPanel()
      }
      if (d.cmd === 'quiz-answer' && typeof d.payload === 'number') {
        setTab('quiz')
        scrollPanel()
        void chooseRef.current?.(d.payload)
      }
      if (d.cmd === 'quiz-match-text' && typeof d.payload === 'string') {
        matchQuizTextRef.current?.(d.payload)
      }
      if (d.cmd === 'quiz-next') {
        scrollPanel()
        nextRef.current?.()
      }
      if (d.cmd === 'quiz-regenerate') {
        setTab('quiz')
        scrollPanel()
        void regenRef.current?.()
      }
      if (d.cmd === 'quiz-restart') {
        setTab('quiz')
        scrollPanel()
        restartQuizRef.current?.()
      }
      if (d.cmd === 'quiz-read') {
        setTab('quiz')
        scrollPanel()
        readQuizRef.current?.()
      }
      if (d.cmd === 'quiz-start-or-read') {
        setTab('quiz')
        scrollPanel()
        if (quizCountRef.current === 0) void regenRef.current?.()
        else readQuizRef.current?.()
      }
      if (d.cmd === 'quiz-voice-answer') {
        setTab('quiz')
        scrollPanel()
        setTimeout(() => voiceQuizRef.current?.(), 80)
      }
      if (d.cmd === 'quiz-stop') {
        stopSpeaking()
        setTab('ask')
      }
      if (d.cmd === 'spoken-text' && typeof d.payload === 'string') {
        setTab('ask')
        scrollPanel()
        void askRef.current?.(d.payload)
      }
    }
    window.addEventListener('echolab:cmd', onCmd)
    return () => window.removeEventListener('echolab:cmd', onCmd)
  }, [tab])

  const buildContext = () => {
    const terms = material.keyTerms.map((k) => `${k.term[lang]}: ${k.definition[lang]}`).join('; ')
    const regs = material.regions.map((r) => `${r.name[lang]}: ${r.desc[lang]}`).join('; ')
    return [
      `Title: ${material.title[lang]} (${material.subject[lang]})`,
      `Simple: ${material.simpleSummary[lang]}`,
      `Detailed: ${material.detailedSummary[lang]}`,
      material.readingPassage ? `Passage: ${material.readingPassage[lang]}` : '',
      terms ? `Key terms: ${terms}` : '',
      regs ? `Regions: ${regs}` : '',
    ]
      .filter(Boolean)
      .join('\n')
  }

  const ask = async (question: string) => {
    const text = question.trim()
    if (!text || busy) return
    setQ('')
    setBusy(true)
    let answer = ''
    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: text,
          context: buildContext() || modeSummary(snapshot),
          history: history.slice(0, 4).reverse(),
          lang,
          apiKey: geminiKey && !geminiKey.startsWith('AIza') ? geminiKey : undefined,
          model: geminiModel || 'gemini-2.5-flash',
        }),
      })
      if (res.ok) {
        const data = (await res.json()) as { answer?: string }
        if (data.answer) answer = data.answer
      }
    } catch {
      /* offline fallback */
    }
    if (!answer) {
      answer = material.simpleSummary[lang] || answerQuestion(text, snapshot)
    }
    setHistoryByLesson((prev) => ({ ...prev, [scopeKey]: [{ q: text, a: answer }, ...(prev[scopeKey] ?? [])].slice(0, 8) }))
    setBusy(false)
    announce(answer)
  }
  askRef.current = ask

  const startAskVoice = () => {
    const W = window as unknown as { SpeechRecognition?: new () => Rec; webkitSpeechRecognition?: new () => Rec }
    const Ctor = W.SpeechRecognition ?? W.webkitSpeechRecognition
    if (!Ctor) return announce(t.micUnsupported)
    if (listeningAsk) return askRecRef.current?.stop()
    stopSpeaking()
    const rec = new Ctor()
    rec.lang = lang === 'ar' ? 'ar-SA' : 'en-US'
    rec.interimResults = false
    rec.onresult = (e) => void ask(e.results[0][0].transcript)
    rec.onend = () => setListeningAsk(false)
    rec.onerror = () => setListeningAsk(false)
    askRecRef.current = rec
    setListeningAsk(true)
    rec.start()
  }

  const chooseQuizOption = async (optIdx: number) => {
    if (!activeQ || picked !== null) return
    await unlockAudio()
    stopSpeaking()
    setPicked(optIdx)
    const ok = optIdx === activeQ.correctIndex
    if (ok) setScore((s) => s + 1)
    recordQuiz(ok)
    getAudioEngine().feedback(ok)
    announce(`${ok ? t.quizCorrect : t.quizIncorrect} ${activeQ.explanation[lang]}`)
  }
  chooseRef.current = chooseQuizOption
  matchQuizTextRef.current = (raw: string) => {
    if (tab !== 'quiz' || !activeQ || picked !== null) return
    const tokens = raw
      .toLowerCase()
      .replace(/[\u064B-\u065F\u0670]/g, '')
      .replace(/[أإآ]/g, 'ا')
      .replace(/[.,!?،؛:"'()[\]{}]/g, ' ')
      .split(/\s+/)
      .filter((tok) => tok.length >= 3)
    if (tokens.length === 0) return
    let bestIdx = -1
    let bestHits = 0
    activeQ.options.forEach((opt, oi) => {
      const txt = `${opt.ar} ${opt.en}`
        .toLowerCase()
        .replace(/[\u064B-\u065F\u0670]/g, '')
        .replace(/[أإآ]/g, 'ا')
      const hits = tokens.filter((tok) => txt.includes(tok)).length
      if (hits > bestHits) {
        bestHits = hits
        bestIdx = oi
      }
    })
    if (bestIdx >= 0 && bestHits >= 1) {
      setHeardText(raw)
      void chooseQuizOption(bestIdx)
    }
  }
  nextRef.current = () => {
    if (qIdx + 1 >= quizItems.length) {
      setCompleted(true)
      announce(`${t.quizComplete}. ${t.quizScore}: ${score} / ${quizItems.length}`)
    } else {
      const nextIdx = qIdx + 1
      setQIdx(nextIdx)
      setPicked(null)
      setHeardText(null)
      const nq = quizItems[nextIdx]
      if (nq) {
        const opts = nq.options.map((o, i) => `${['A', 'B', 'C', 'D'][i]}: ${o[lang]}`).join('. ')
        void speak(`${nq.prompt[lang]}. ${opts}`, lang, { rate: speechRate })
      }
    }
  }

  const startQuizVoice = () => {
    const W = window as unknown as { SpeechRecognition?: new () => Rec; webkitSpeechRecognition?: new () => Rec }
    const Ctor = W.SpeechRecognition ?? W.webkitSpeechRecognition
    if (!Ctor) return announce(t.micUnsupported)
    if (listeningQuiz) return quizRecRef.current?.stop()
    stopSpeaking()
    setHeardText(null)
    const rec = new Ctor()
    rec.lang = lang === 'ar' ? 'ar-SA' : 'en-US'
    rec.interimResults = false
    rec.onresult = (e) => {
      const raw = e.results[0][0].transcript.trim()
      const spoken = raw
        .toLowerCase()
        .replace(/[\u064B-\u065F\u0670]/g, '')
        .replace(/[أإآ]/g, 'ا')
        .replace(/ة/g, 'ه')
        .replace(/ى/g, 'ي')
        .replace(/[.,!?،؛:"'()[\]{}]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
      setHeardText(raw)
      const patterns = [
        ['a', 'ay', '1', 'one', 'first', 'option a', 'answer a', 'ا', 'الف', 'ايه', 'اي', 'الاول', 'الاولي', 'واحد', '١'],
        ['b', 'be', 'bee', '2', 'two', 'second', 'option b', 'answer b', 'ب', 'باء', 'بي', 'الثاني', 'الثانيه', 'التاني', 'اثنين', 'اتنين', '٢'],
        ['c', 'see', 'sea', '3', 'three', 'third', 'option c', 'answer c', 'ج', 'جيم', 'سي', 'الثالث', 'الثالثه', 'التالت', 'ثلاثه', 'تلاته', '٣'],
        ['d', 'dee', '4', 'four', 'fourth', 'option d', 'answer d', 'د', 'دال', 'دي', 'الرابع', 'الرابعه', 'اربعه', '٤'],
      ]
      const words = spoken.split(' ')
      let idx = patterns.findIndex((keys) =>
        keys.some((k) => spoken === k || words.includes(k) || (k.length > 2 && spoken.includes(k))),
      )
      if (idx < 0 && activeQ) {
        const tokens = words.filter((tok) => tok.length >= 2)
        let best = 0
        activeQ.options.forEach((opt, oi) => {
          const txt = `${opt.ar} ${opt.en}`
            .toLowerCase()
            .replace(/[\u064B-\u065F\u0670]/g, '')
            .replace(/[أإآ]/g, 'ا')
          const hits = tokens.filter((tok) => txt.includes(tok)).length
          if (hits > best) {
            best = hits
            idx = oi
          }
        })
      }
      if (idx >= 0) {
        void chooseRef.current?.(idx)
      } else {
        announce(
          lang === 'ar'
            ? `سمعت "${raw}". قل أ أو ب أو ج أو د للاختيار.`
            : `Heard "${raw}". Say A, B, C, or D to choose.`,
          { speak: false },
        )
      }
    }
    rec.onend = () => setListeningQuiz(false)
    rec.onerror = () => {
      setListeningQuiz(false)
    }
    quizRecRef.current = rec
    setListeningQuiz(true)
    rec.start()
  }
  voiceQuizRef.current = startQuizVoice

  const generateNewQuiz = async () => {
    if (generatingQuiz) return
    setGeneratingQuiz(true)
    setQuizError(null)
    try {
      const res = await fetch('/api/quiz-more', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          context: buildContext(),
          existingPrompts: quizItems.map((item) => item.prompt.en),
          apiKey: geminiKey && !geminiKey.startsWith('AIza') ? geminiKey : undefined,
          model: geminiModel || 'gemini-2.5-flash',
        }),
      })
      if (res.ok) {
        const data = (await res.json()) as { quiz?: StudyQuizItem[] }
        if (Array.isArray(data.quiz) && data.quiz.length > 0) {
          setExtraByLesson((prev) => ({ ...prev, [material.id]: data.quiz! }))
          setQIdx(0)
          setPicked(null)
          setScore(0)
          setCompleted(false)
          setHeardText(null)
          announce(lang === 'ar' ? 'تم توليد أسئلة جديدة.' : 'New quiz questions generated.', { speak: false })
          return
        }
      }
      setQuizError(
        lang === 'ar' ? 'تعذّر توليد أسئلة جديدة الآن. حاول مرة أخرى.' : 'Could not generate new questions right now. Please try again.',
      )
    } catch {
      setQuizError(
        lang === 'ar' ? 'تعذّر الاتصال لتوليد أسئلة جديدة.' : 'Network error while generating new questions.',
      )
    } finally {
      setGeneratingQuiz(false)
    }
  }
  regenRef.current = generateNewQuiz
  restartQuizRef.current = () => {
    setQIdx(0)
    setPicked(null)
    setScore(0)
    setCompleted(false)
    setHeardText(null)
  }
  readQuizRef.current = () => {
    if (!activeQ) {
      announce(lang === 'ar' ? 'لا توجد أسئلة لهذا الدرس بعد. قل توليد أسئلة لإنشائها.' : 'No quiz questions yet. Say generate questions to create them.')
      return
    }
    const opts = activeQ.options.map((o, i) => `${['A', 'B', 'C', 'D'][i]}: ${o[lang]}`).join('. ')
    void speak(`${activeQ.prompt[lang]}. ${opts}`, lang, { rate: speechRate })
  }

  return (
    <section id="right-studio-panel" className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-4">
      <div className="grid grid-cols-2 gap-1 rounded-xl bg-muted p-1">
        <button
          type="button"
          onClick={() => setTab('ask')}
          className={cn(
            'flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition-colors sm:text-sm',
            tab === 'ask' ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground',
          )}
        >
          <MessageSquare className="size-4" aria-hidden="true" />
          {lang === 'ar' ? 'اسأل المعلّم' : 'Ask AI'}
        </button>
        <button
          type="button"
          onClick={() => setTab('quiz')}
          className={cn(
            'flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition-colors sm:text-sm',
            tab === 'quiz' ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground',
          )}
        >
          <HelpCircle className="size-4" aria-hidden="true" />
          {lang === 'ar' ? 'اختبرني' : 'Quiz Me'}
        </button>
      </div>

      {tab === 'ask' ? (
        <div className="flex flex-col gap-3">
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault()
              void ask(q)
            }}
          >
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={t.aiTutorPlaceholder}
              className="h-10 min-w-0 flex-1 rounded-xl border border-input bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground"
            />
            <Btn aria-label={listeningAsk ? t.listening : t.listen} aria-pressed={listeningAsk} onClick={startAskVoice} className={cn(listeningAsk && 'border-primary text-primary')}>
              <Mic aria-hidden="true" />
            </Btn>
            <Btn type="submit" variant="primary" disabled={busy || !q.trim()} aria-label={t.ask}>
              {busy ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Send aria-hidden="true" />}
            </Btn>
          </form>

          <div className="flex flex-wrap gap-1.5">
            {[t.aiTutorQuickSimple, t.aiTutorQuickTerms, t.aiTutorQuickExample].map((s) => (
              <button
                key={s}
                type="button"
                disabled={busy}
                onClick={() => void ask(s)}
                className="rounded-full border border-border px-2.5 py-1 text-xs text-muted-foreground hover:border-primary hover:text-foreground"
              >
                {s}
              </button>
            ))}
          </div>

          {history.length > 0 && (
            <ol className="flex max-h-96 flex-col gap-2.5 overflow-y-auto">
              {history.map((h, i) => (
                <li key={i} className={cn('flex flex-col gap-1.5 rounded-xl border border-border p-3', i === 0 && 'border-primary/40 bg-primary/5')}>
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-medium text-muted-foreground">{h.q}</p>
                    <button type="button" onClick={() => void speak(h.a, lang, { rate: speechRate })} aria-label={t.readAloud} className="text-muted-foreground hover:text-primary">
                      <Volume2 className="size-3.5" aria-hidden="true" />
                    </button>
                  </div>
                  <FormattedAnswer text={h.a} />
                </li>
              ))}
            </ol>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {quizItems.length === 0 ? (
            <div className="flex flex-col items-center gap-3 py-6 text-center">
              <p className="text-sm text-muted-foreground">{lang === 'ar' ? 'لا توجد أسئلة لهذا الدرس بعد.' : 'No quiz questions generated for this lesson yet.'}</p>
              <Btn variant="primary" disabled={generatingQuiz} onClick={() => void generateNewQuiz()}>
                {generatingQuiz ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Sparkles aria-hidden="true" />}
                {lang === 'ar' ? 'توليد أسئلة الآن' : 'Generate Quiz Now'}
              </Btn>
            </div>
          ) : completed ? (
            <div className="flex flex-col items-center gap-3 rounded-xl border border-border bg-background/60 p-5 text-center">
              <Trophy className="size-8 text-primary" aria-hidden="true" />
              <p className="text-base font-bold text-foreground">{t.quizComplete}</p>
              <p className="text-sm text-muted-foreground">
                {t.quizScore}: <strong className="text-primary">{fmt(score, lang, 0)} / {fmt(quizItems.length, lang, 0)}</strong>
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                <Btn size="sm" variant="primary" disabled={generatingQuiz} onClick={() => void generateNewQuiz()}>
                  {generatingQuiz ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Sparkles aria-hidden="true" />}
                  {lang === 'ar' ? 'أسئلة جديدة مختلفة' : 'New Questions'}
                </Btn>
                <Btn size="sm" onClick={() => { setQIdx(0); setPicked(null); setScore(0); setCompleted(false) }}>
                  <RotateCcw aria-hidden="true" />
                  {t.quizRestart}
                </Btn>
              </div>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>
                  {t.quizQuestionOf} {fmt(qIdx + 1, lang, 0)} / {fmt(quizItems.length, lang, 0)}
                </span>
                <span className="font-mono text-primary">
                  {t.quizScore}: {fmt(score, lang, 0)}
                </span>
              </div>

              <div className="flex items-start justify-between gap-2 rounded-xl border border-border bg-background/70 p-3">
                <p className="text-sm font-semibold leading-relaxed text-foreground">{activeQ.prompt[lang]}</p>
                <button
                  type="button"
                  aria-label={t.readAloud}
                  onClick={() => {
                    const opts = activeQ.options.map((o, i) => `${['A', 'B', 'C', 'D'][i]}: ${o[lang]}`).join('. ')
                    void speak(`${activeQ.prompt[lang]}. ${opts}`, lang, { rate: speechRate })
                  }}
                  className="shrink-0 rounded-lg border border-border p-1.5 text-primary hover:bg-primary/10"
                >
                  <Volume2 className="size-4" aria-hidden="true" />
                </button>
              </div>

              <div className="flex flex-col gap-2">
                {activeQ.options.map((opt, idx) => {
                  const key = ['A', 'B', 'C', 'D'][idx]
                  const isRight = picked !== null && idx === activeQ.correctIndex
                  const isWrong = picked === idx && idx !== activeQ.correctIndex
                  return (
                    <button
                      key={key}
                      type="button"
                      disabled={picked !== null}
                      onClick={() => void chooseQuizOption(idx)}
                      className={cn(
                        'flex items-center gap-2.5 rounded-xl border p-2.5 text-start text-xs font-medium transition-colors sm:text-sm',
                        picked === null && 'border-border bg-background hover:border-primary',
                        isRight && 'border-primary bg-primary/15 text-foreground',
                        isWrong && 'border-destructive bg-destructive/15 text-foreground',
                      )}
                    >
                      <kbd dir="ltr" className="flex size-6 shrink-0 items-center justify-center rounded border border-border bg-muted font-mono text-[11px]">
                        {key}
                      </kbd>
                      <span className="flex-1">{opt[lang]}</span>
                      {isRight && <CheckCircle2 className="size-4 shrink-0 text-primary" aria-hidden="true" />}
                      {isWrong && <XCircle className="size-4 shrink-0 text-destructive" aria-hidden="true" />}
                    </button>
                  )
                })}
              </div>

              {picked !== null && (
                <div className="flex flex-col gap-2 rounded-xl border border-border bg-background/70 p-3">
                  <p className="text-xs leading-relaxed text-muted-foreground">{activeQ.explanation[lang]}</p>
                  <Btn
                    size="sm"
                    variant="primary"
                    onClick={() => {
                      if (qIdx + 1 >= quizItems.length) setCompleted(true)
                      else {
                        setQIdx((i) => i + 1)
                        setPicked(null)
                        setHeardText(null)
                      }
                    }}
                  >
                    {qIdx + 1 >= quizItems.length ? (lang === 'ar' ? 'عرض النتيجة' : 'See Results') : t.quizNext}
                    <ArrowRight aria-hidden="true" className={lang === 'ar' ? 'rotate-180' : undefined} />
                  </Btn>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2">
                <Btn size="sm" variant="ghost" onClick={startQuizVoice} disabled={picked !== null}>
                  <Mic aria-hidden="true" />
                  {listeningQuiz ? t.listening : lang === 'ar' ? 'أجب بالصوت' : 'Voice Answer'}
                </Btn>
                <Btn size="sm" variant="ghost" disabled={generatingQuiz} onClick={() => void generateNewQuiz()}>
                  {generatingQuiz ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Sparkles aria-hidden="true" />}
                  {lang === 'ar' ? 'أسئلة جديدة' : 'New Questions'}
                </Btn>
              </div>
              {heardText && <p className="text-[11px] text-muted-foreground">{lang === 'ar' ? `سمعتُ: "${heardText}"` : `Heard: "${heardText}"`}</p>}
              {quizError && <p role="alert" className="text-xs text-destructive">{quizError}</p>}
            </>
          )}
        </div>
      )}
    </section>
  )
}
