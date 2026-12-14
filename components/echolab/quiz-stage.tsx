'use client'

import { useEffect } from 'react'
import { ArrowRight, CheckCircle2, Eye, EyeOff, Headphones, Pause, Play, Volume2, XCircle } from 'lucide-react'
import { fmt } from '@/lib/echolab/i18n'
import { cn } from '@/lib/utils'
import { Btn } from './ui'
import { HudChip, StageShell } from './stage-shell'
import { useStore } from './store'
import { useQuiz } from './quiz-context'

function RevealVisual() {
  const { lang } = useStore()
  const { question } = useQuiz()
  const VW = 900
  const VH = 260
  const P = { l: 48, r: 48, t: 28, b: 36 }
  const w = VW - P.l - P.r
  const h = VH - P.t - P.b

  if (question.kind === 'spoken') {
    return question.imageUrl ? (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={question.imageUrl} alt={question.category[lang]} className="mx-auto max-h-52 rounded-lg object-contain" />
    ) : (
      <p className="py-4 text-sm text-muted-foreground">{question.explanation[lang]}</p>
    )
  }

  if (question.kind === 'spatial' && question.spatialCues) {
    return (
      <svg viewBox={`0 0 ${VW} ${VH}`} className="block h-52 w-full" aria-hidden="true">
        {question.spatialCues.slice(1).map((c, i) => (
          <line
            key={i}
            x1={VW / 2}
            y1={64}
            x2={P.l + ((c.pan + 1) / 2) * w}
            y2={184}
            className="stroke-muted-foreground"
            strokeWidth={2.5}
          />
        ))}
        {question.spatialCues.map((c, i) => {
          const cx = P.l + ((c.pan + 1) / 2) * w
          const cy = i === 0 ? 64 : 184
          return (
            <g key={i}>
              <circle cx={cx} cy={cy} r={26} className={i === 2 ? 'fill-primary stroke-background' : 'fill-card stroke-accent'} strokeWidth={3} />
              <text x={cx} y={cy + 46} textAnchor="middle" className="fill-foreground text-[16px] font-medium">
                {c.label[lang]}
              </text>
            </g>
          )
        })}
      </svg>
    )
  }

  if (question.kind === 'bars' && question.series) {
    const n = question.series.length
    const bw = (w / n) * 0.56
    return (
      <svg viewBox={`0 0 ${VW} ${VH}`} className="block h-52 w-full" aria-hidden="true">
        <line x1={P.l} x2={VW - P.r} y1={VH - P.b} y2={VH - P.b} className="stroke-border" strokeWidth={2} />
        {question.series.map((v, i) => {
          const cx = P.l + ((i + 0.5) * w) / n
          const bh = Math.max(8, v * h)
          const isMax = v === Math.max(...question.series!)
          return (
            <g key={i}>
              <rect x={cx - bw / 2} y={VH - P.b - bh} width={bw} height={bh} rx={6} className={isMax ? 'fill-primary' : 'fill-accent/60'} />
              <text x={cx} y={VH - 10} textAnchor="middle" className="fill-muted-foreground font-mono text-[14px]">
                #{i + 1}
              </text>
            </g>
          )
        })}
      </svg>
    )
  }

  const pts = question.series ?? []
  const toPath = (arr: number[]) =>
    arr.map((v, i) => `${i ? 'L' : 'M'}${(P.l + (i / Math.max(1, arr.length - 1)) * w).toFixed(1)},${(P.t + (1 - v) * h).toFixed(1)}`).join('')

  return (
    <svg viewBox={`0 0 ${VW} ${VH}`} className="block h-52 w-full" aria-hidden="true">
      <line x1={P.l} x2={VW - P.r} y1={VH - P.b} y2={VH - P.b} className="stroke-grid" strokeWidth={1.5} />
      <line x1={VW / 2} x2={VW / 2} y1={P.t} y2={VH - P.b} className="stroke-grid" strokeWidth={1.5} />
      {question.seriesB && (
        <path d={toPath(question.seriesB)} fill="none" className="stroke-accent" strokeWidth={3.5} strokeDasharray="10 7" strokeLinecap="round" />
      )}
      <path d={toPath(pts)} fill="none" className="stroke-primary" strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function QuizStage() {
  const { t, lang, stageApi, announce } = useStore()
  const {
    question,
    index,
    total,
    selected,
    revealed,
    completed,
    score,
    streak,
    playing,
    generating,
    playAudio,
    stopAudio,
    submitAnswer,
    toggleReveal,
    nextQuestion,
    restart,
    generateMoreQuestions,
    speakHint,
  } = useQuiz()

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === ' ') {
        if (playing) stopAudio()
        else void playAudio()
        return true
      }
      if (e.key.toLowerCase() === 'h') {
        speakHint()
        return true
      }
      if (e.key.toLowerCase() === 'p' && selected !== null) {
        toggleReveal()
        return true
      }
      if (e.key === 'Enter') {
        if (selected !== null) nextQuestion()
        else announce(question.prompt[lang])
        return true
      }
      const letterIdx = ['a', 'b', 'c', 'd'].indexOf(e.key.toLowerCase())
      if (letterIdx >= 0 && selected === null) {
        void submitAnswer(letterIdx)
        return true
      }
      const numIdx = ['1', '2', '3', '4'].indexOf(e.key)
      const inQuizOptions = !!(e.target as HTMLElement | null)?.closest('[data-quiz-options]')
      if (numIdx >= 0 && inQuizOptions && selected === null) {
        void submitAnswer(numIdx)
        return true
      }
      return false
    }
    stageApi.current = {
      onKey,
      togglePlay: () => {
        if (playing) stopAudio()
        else void playAudio()
      },
      summary: () => question.prompt[lang],
    }
    return () => {
      stageApi.current = null
    }
  }, [stageApi, playing, playAudio, stopAudio, speakHint, selected, toggleReveal, nextQuestion, announce, question, lang, submitAnswer])

  const isCorrect = selected !== null && selected === question.correctIndex

  if (completed) {
    return (
      <StageShell
        title={`${t.quizTitle} — ${question.category[lang]}`}
        label={t.quizComplete}
        hud={
          <>
            <HudChip label={t.quizScore} value={`${fmt(score, lang, 0)}/${fmt(total, lang, 0)}`} tone="primary" ltr />
            <HudChip label={t.quizStreak} value={fmt(streak, lang, 0)} tone="accent" ltr />
          </>
        }
      >
        <div dir={lang === 'ar' ? 'rtl' : 'ltr'} className="flex flex-col items-center gap-4 p-8 text-center">
          <div className="flex size-16 items-center justify-center rounded-full border-2 border-primary bg-primary/15 text-primary">
            <Headphones className="size-8" aria-hidden="true" />
          </div>
          <h3 className="text-xl font-bold text-foreground">{t.quizComplete}</h3>
          <p className="text-base text-muted-foreground">
            {t.quizScore}: <strong className="text-primary">{fmt(score, lang, 0)} / {fmt(total, lang, 0)}</strong>
          </p>
          <div className="mt-2 flex flex-wrap items-center justify-center gap-3">
            <Btn variant="primary" disabled={generating} onClick={() => void generateMoreQuestions()}>
              {generating ? (lang === 'ar' ? 'جارٍ التوليد…' : 'Generating…') : lang === 'ar' ? '✨ أسئلة جديدة مختلفة (AI)' : '✨ Generate New Questions (AI)'}
            </Btn>
            <Btn onClick={restart}>{t.quizRestart}</Btn>
          </div>
        </div>
      </StageShell>
    )
  }

  return (
    <StageShell
      title={`${t.quizTitle} — ${question.category[lang]}`}
      label={question.prompt[lang]}
      hud={
        <>
          <HudChip label={t.quizQuestionOf} value={`${fmt(index + 1, lang, 0)}/${fmt(total, lang, 0)}`} ltr />
          <HudChip label={t.quizScore} value={fmt(score, lang, 0)} tone="primary" ltr />
          <HudChip label={t.quizStreak} value={fmt(streak, lang, 0)} tone="accent" ltr />
        </>
      }
    >
      <div dir={lang === 'ar' ? 'rtl' : 'ltr'} className="flex flex-col gap-5 p-4 md:p-6">
        <div className="flex flex-col items-center justify-center gap-4 rounded-xl border border-border bg-curtain/80 p-5 text-center">
          {selected !== null && revealed ? (
            <div className="w-full">
              <RevealVisual />
            </div>
          ) : (
            <div className="flex flex-col items-center gap-3 py-4">
              <div className={cn('relative flex size-20 items-center justify-center rounded-full border-2', playing ? 'border-primary bg-primary/15' : 'border-border bg-card')}>
                {playing && <span className="echo-ring absolute inset-0 rounded-full border-2 border-primary" />}
                <Headphones className={cn('size-8', playing ? 'text-primary' : 'text-muted-foreground')} aria-hidden="true" />
              </div>
              <p className="text-xs text-muted-foreground">{t.quizSelectPrompt}</p>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-center gap-2">
            <Btn
              variant="primary"
              size="lg"
              onClick={() => (playing ? stopAudio() : void playAudio())}
            >
              {playing ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
              {playing ? t.pause : selected === null ? t.quizPlay : t.quizReplay}
            </Btn>
            <Btn onClick={speakHint}>
              <Volume2 aria-hidden="true" />
              {t.quizHint}
            </Btn>
            {selected !== null && (
              <Btn onClick={toggleReveal}>
                {revealed ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
                {revealed ? t.quizHide : t.quizPeek}
              </Btn>
            )}
          </div>
        </div>

        <p className="text-pretty text-base font-semibold leading-relaxed text-foreground md:text-lg">{question.prompt[lang]}</p>

        <div data-quiz-options className="grid gap-2.5 sm:grid-cols-2" role="group" aria-label={question.prompt[lang]}>
          {question.options.map((opt, idx) => {
            const picked = selected === idx
            const right = selected !== null && idx === question.correctIndex
            const wrongPicked = picked && !right
            return (
              <button
                key={opt.key}
                type="button"
                disabled={selected !== null}
                onClick={() => void submitAnswer(idx)}
                className={cn(
                  'flex items-center gap-3 rounded-xl border p-3.5 text-start text-sm font-medium transition-colors',
                  selected === null && 'border-border bg-card hover:border-primary hover:bg-primary/10',
                  right && 'border-primary bg-primary/15 text-foreground',
                  wrongPicked && 'border-destructive bg-destructive/15 text-foreground',
                  selected !== null && !right && !wrongPicked && 'border-border/60 opacity-60',
                )}
              >
                <kbd dir="ltr" className="flex size-7 shrink-0 items-center justify-center rounded-md border border-border bg-muted font-mono text-xs font-semibold text-foreground">
                  {opt.key}
                </kbd>
                <span className="flex-1 text-pretty">{opt.label[lang]}</span>
                {right && <CheckCircle2 className="size-5 shrink-0 text-primary" aria-hidden="true" />}
                {wrongPicked && <XCircle className="size-5 shrink-0 text-destructive" aria-hidden="true" />}
              </button>
            )
          })}
        </div>

        {selected !== null && (
          <div
            role="status"
            className={cn(
              'flex flex-col gap-3 rounded-xl border p-4 sm:flex-row sm:items-center sm:justify-between',
              isCorrect ? 'border-primary/60 bg-primary/10' : 'border-destructive/60 bg-destructive/10',
            )}
          >
            <div className="flex flex-col gap-1">
              <p className="text-sm font-semibold text-foreground">{isCorrect ? t.quizCorrect : t.quizIncorrect}</p>
              <p className="text-pretty text-sm leading-relaxed text-muted-foreground">{question.explanation[lang]}</p>
            </div>
            <Btn variant="primary" onClick={nextQuestion} className="shrink-0">
              {index + 1 >= total ? (lang === 'ar' ? 'إنهاء الاختبار' : 'Finish quiz') : t.quizNext}
              <ArrowRight aria-hidden="true" className={lang === 'ar' ? 'rotate-180' : undefined} />
            </Btn>
          </div>
        )}
      </div>
    </StageShell>
  )
}
