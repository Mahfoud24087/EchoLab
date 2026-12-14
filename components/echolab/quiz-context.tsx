'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { getAudioEngine, valueToFrequency } from '@/lib/echolab/audio-engine'
import { QUIZ_QUESTIONS, type QuizQuestion } from '@/lib/echolab/quiz'
import { speak, stopSpeaking } from '@/lib/echolab/speech'
import type { StudyQuizItem } from '@/lib/echolab/study-presets'
import { useStore } from './store'

export type QuizSource = 'material' | 'stem'

interface QuizCtx {
  source: QuizSource
  setSource: (s: QuizSource) => void
  questions: QuizQuestion[]
  question: QuizQuestion
  index: number
  total: number
  selected: number | null
  revealed: boolean
  completed: boolean
  score: number
  streak: number
  answeredCount: number
  playing: boolean
  generating: boolean
  playAudio: () => Promise<void>
  stopAudio: () => void
  submitAnswer: (optionIdx: number) => Promise<void>
  toggleReveal: () => void
  nextQuestion: () => void
  restart: () => void
  generateMoreQuestions: () => Promise<void>
  speakHint: () => void
}

const Context = createContext<QuizCtx | null>(null)

export function useQuiz() {
  const c = useContext(Context)
  if (!c) throw new Error('useQuiz must be used inside <QuizProvider>')
  return c
}

export function QuizProvider({ children }: { children: ReactNode }) {
  const { lang, t, pentatonic, speed, speechRate, material, geminiKey, geminiModel, unlockAudio, announce } = useStore()
  const [source, setSourceState] = useState<QuizSource>('stem')
  const [extraByMaterial, setExtraByMaterial] = useState<Record<string, StudyQuizItem[]>>({})
  const [index, setIndex] = useState(0)
  const [selected, setSelected] = useState<number | null>(null)
  const [revealed, setRevealed] = useState(false)
  const [completed, setCompleted] = useState(false)
  const [score, setScore] = useState(0)
  const [streak, setStreak] = useState(0)
  const [answeredCount, setAnsweredCount] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [generating, setGenerating] = useState(false)

  const rafRef = useRef<number | null>(null)
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const materialQuestions: QuizQuestion[] = useMemo(() => {
    const keys: ('A' | 'B' | 'C' | 'D')[] = ['A', 'B', 'C', 'D']
    const items = extraByMaterial[material.id] ?? material.quiz
    return items.map((q, qi) => ({
      id: `${material.id}-q-${qi}`,
      category: material.subject,
      kind: 'spoken',
      prompt: q.prompt,
      hint: material.simpleSummary,
      explanation: q.explanation,
      options: q.options.slice(0, 4).map((opt, oi) => ({ key: keys[oi], label: opt })),
      correctIndex: q.correctIndex,
      imageUrl: material.imageUrl,
    }))
  }, [material, extraByMaterial])

  useEffect(() => {
    if (material.id.startsWith('ai-') && materialQuestions.length > 0) {
      setSourceState('material')
      setIndex(0)
      setSelected(null)
      setRevealed(false)
      setCompleted(false)
      setScore(0)
      setStreak(0)
      setAnsweredCount(0)
    }
  }, [material.id, materialQuestions.length])

  const questions = source === 'material' && materialQuestions.length > 0 ? materialQuestions : QUIZ_QUESTIONS
  const safeIndex = Math.min(index, Math.max(0, questions.length - 1))
  const question = questions[safeIndex]

  const stopAudio = useCallback(() => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current)
    rafRef.current = null
    if (timerRef.current) clearInterval(timerRef.current)
    timerRef.current = null
    getAudioEngine().release()
    stopSpeaking()
    setPlaying(false)
  }, [])

  useEffect(() => () => stopAudio(), [stopAudio])

  const setSource = useCallback(
    (s: QuizSource) => {
      stopAudio()
      setSourceState(s)
      setIndex(0)
      setSelected(null)
      setRevealed(false)
      setCompleted(false)
      setScore(0)
      setStreak(0)
      setAnsweredCount(0)
    },
    [stopAudio],
  )

  const playAudio = useCallback(async () => {
    await unlockAudio()
    stopAudio()
    const engine = getAudioEngine()
    const q = question
    setPlaying(true)

    if (q.kind === 'spoken') {
      const optsText = q.options.map((o) => `${o.key}: ${o.label[lang]}`).join('. ')
      await speak(`${q.prompt[lang]}. ${optsText}`, lang, { rate: speechRate })
      setPlaying(false)
      return
    }

    if (q.kind === 'curve' && q.series?.length) {
      const series = q.series
      const seriesB = q.seriesB
      const duration = 3600 / speed
      const t0 = performance.now()
      let lastCross = -1
      const step = (now: number) => {
        const p = Math.min(1, (now - t0) / duration)
        const idx = Math.min(series.length - 1, Math.floor(p * (series.length - 1)))
        const pan = p * 2 - 1
        engine.tone(pan, valueToFrequency(series[idx], pentatonic))
        if (seriesB && Math.abs(series[idx] - seriesB[idx]) < 0.08 && Math.abs(idx - lastCross) > 4) {
          lastCross = idx
          engine.chime(pan, 'intersection')
        }
        if (p < 1) {
          rafRef.current = requestAnimationFrame(step)
        } else {
          stopAudio()
        }
      }
      rafRef.current = requestAnimationFrame(step)
      return
    }

    if (q.kind === 'bars' && q.series?.length) {
      const bars = q.series
      let i = 0
      const playBar = () => {
        const pan = bars.length > 1 ? (i / (bars.length - 1)) * 2 - 1 : 0
        engine.pluck(pan, valueToFrequency(bars[i], pentatonic), 0.45)
        i++
        if (i >= bars.length) {
          if (timerRef.current) clearInterval(timerRef.current)
          timerRef.current = null
          setTimeout(() => setPlaying(false), 450)
        }
      }
      playBar()
      timerRef.current = setInterval(playBar, 650 / speed)
      return
    }

    if (q.kind === 'spatial' && q.spatialCues?.length) {
      const cues = q.spatialCues
      let i = 0
      const playCue = () => {
        const cue = cues[i]
        engine.pluck(cue.pan, valueToFrequency(cue.norm, true), 0.55)
        announce(cue.label[lang], { speak: false })
        i++
        if (i >= cues.length) {
          if (timerRef.current) clearInterval(timerRef.current)
          timerRef.current = null
          setTimeout(() => setPlaying(false), 550)
        }
      }
      playCue()
      timerRef.current = setInterval(playCue, 900 / speed)
      return
    }

    setPlaying(false)
  }, [unlockAudio, stopAudio, question, speed, pentatonic, announce, lang, speechRate])

  const submitAnswer = useCallback(
    async (optionIdx: number) => {
      if (selected !== null) return
      await unlockAudio()
      stopAudio()
      const q = question
      const ok = optionIdx === q.correctIndex
      setSelected(optionIdx)
      setRevealed(true)
      setAnsweredCount((c) => c + 1)
      if (ok) {
        setScore((s) => s + 1)
        setStreak((s) => s + 1)
      } else {
        setStreak(0)
      }
      getAudioEngine().feedback(ok)
      const prefix = ok ? t.quizCorrect : t.quizIncorrect
      announce(`${prefix} ${q.explanation[lang]}`)
    },
    [selected, unlockAudio, stopAudio, question, t, announce, lang],
  )

  const toggleReveal = useCallback(() => {
    if (selected === null) return
    setRevealed((r) => !r)
  }, [selected])

  const nextQuestion = useCallback(() => {
    stopAudio()
    if (safeIndex + 1 >= questions.length) {
      setCompleted(true)
      announce(`${t.quizComplete} ${score} / ${questions.length}`)
      return
    }
    const nextIdx = safeIndex + 1
    setSelected(null)
    setRevealed(false)
    setIndex(nextIdx)
    announce(questions[nextIdx].prompt[lang])
  }, [stopAudio, safeIndex, questions, announce, lang, score, t.quizComplete])

  const restart = useCallback(() => {
    stopAudio()
    setIndex(0)
    setSelected(null)
    setRevealed(false)
    setCompleted(false)
    setScore(0)
    setStreak(0)
    setAnsweredCount(0)
    announce(questions[0].prompt[lang])
  }, [stopAudio, questions, announce, lang])

  const generateMoreQuestions = useCallback(async () => {
    if (generating) return
    stopAudio()
    setGenerating(true)
    try {
      const ctx = [
        `Title: ${material.title[lang]} (${material.subject[lang]})`,
        `Simple: ${material.simpleSummary[lang]}`,
        `Detailed: ${material.detailedSummary[lang]}`,
        material.readingPassage ? `Passage: ${material.readingPassage[lang]}` : '',
        material.keyTerms.map((k) => `${k.term[lang]}: ${k.definition[lang]}`).join('; '),
        material.regions.map((r) => `${r.name[lang]}: ${r.desc[lang]}`).join('; '),
      ]
        .filter(Boolean)
        .join('\n')

      const res = await fetch('/api/quiz-more', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          context: ctx,
          existingPrompts: questions.map((q) => q.prompt.en),
          apiKey: geminiKey && !geminiKey.startsWith('AIza') ? geminiKey : undefined,
          model: geminiModel || 'gemini-2.5-flash',
        }),
      })
      if (res.ok) {
        const data = (await res.json()) as { quiz?: StudyQuizItem[] }
        if (Array.isArray(data.quiz) && data.quiz.length > 0) {
          setExtraByMaterial((prev) => ({ ...prev, [material.id]: data.quiz! }))
          setSourceState('material')
          setIndex(0)
          setSelected(null)
          setRevealed(false)
          setCompleted(false)
          setScore(0)
          setStreak(0)
          setAnsweredCount(0)
          announce(data.quiz[0].prompt[lang])
        }
      }
    } finally {
      setGenerating(false)
    }
  }, [generating, stopAudio, material, lang, questions, geminiKey, geminiModel, announce])

  const speakHint = useCallback(() => {
    announce(question.hint[lang])
  }, [announce, question, lang])

  return (
    <Context.Provider
      value={{
        source,
        setSource,
        questions,
        question,
        index: safeIndex,
        total: questions.length,
        selected,
        revealed,
        completed,
        score,
        streak,
        answeredCount,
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
      }}
    >
      {children}
    </Context.Provider>
  )
}
