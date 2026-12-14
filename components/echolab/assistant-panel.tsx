'use client'

import { useEffect, useRef, useState } from 'react'
import { Download, Mic, Send } from 'lucide-react'
import { answerQuestion, suggestedQuestions } from '@/lib/echolab/qa'
import { cn } from '@/lib/utils'
import { Btn, Panel } from './ui'
import { useStore } from './store'
import { useSnapshot } from './use-snapshot'

type Rec = { start: () => void; stop: () => void; lang: string; interimResults: boolean; onresult: (e: { results: { 0: { transcript: string } }[] }) => void; onend: () => void; onerror: () => void }

export function AssistantPanel() {
  const { t, lang, mode, gFn, diagram, announce, setExportOpen } = useStore()
  const snapshot = useSnapshot()
  const [q, setQ] = useState('')
  const [historyByScope, setHistoryByScope] = useState<Record<string, { q: string; a: string }[]>>({})
  const [listening, setListening] = useState(false)
  const recRef = useRef<Rec | null>(null)

  const scopeKey = `${mode}:${lang}`
  const history = historyByScope[scopeKey] ?? []

  useEffect(() => {
    setQ('')
  }, [scopeKey])

  const placeholder =
    snapshot.mode === 'charts' ? t.askPlaceholderCharts : snapshot.mode === 'diagrams' ? t.askPlaceholderDiagrams : t.askPlaceholderEquations

  const ask = (question: string) => {
    const text = question.trim()
    if (!text) return
    const a = answerQuestion(text, snapshot)
    setHistoryByScope((prev) => ({
      ...prev,
      [scopeKey]: [{ q: text, a }, ...(prev[scopeKey] ?? [])].slice(0, 6),
    }))
    announce(a)
    setQ('')
  }

  const voice = () => {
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
    rec.onresult = (e) => ask(e.results[0][0].transcript)
    rec.onend = () => setListening(false)
    rec.onerror = () => setListening(false)
    recRef.current = rec
    setListening(true)
    rec.start()
  }

  return (
    <>
      {snapshot.mode !== 'quiz' && (
        <Panel title={t.assistant} id="assistant">
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault()
              ask(q)
            }}
          >
            <label htmlFor="qa-input" className="sr-only">
              {t.assistant}
            </label>
            <input
              id="qa-input"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && (e.nativeEvent.isComposing || e.keyCode === 229)) e.preventDefault()
              }}
              placeholder={placeholder}
              className="h-10 min-w-0 flex-1 rounded-lg border border-input bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground"
            />
            <Btn aria-label={listening ? t.listening : t.listen} aria-pressed={listening} onClick={voice} className={cn(listening && 'border-primary text-primary')}>
              <Mic aria-hidden="true" />
            </Btn>
            <Btn type="submit" variant="primary" aria-label={t.ask}>
              <Send aria-hidden="true" />
            </Btn>
          </form>
          <div className="flex flex-wrap gap-1.5" aria-label={t.suggestions}>
            {suggestedQuestions({ mode: snapshot.mode, lang, hasG: !!gFn, kind: diagram.kind }).map((s) => (
              <button key={s} type="button" onClick={() => ask(s)} className="rounded-full border border-border px-2.5 py-1 text-xs text-muted-foreground hover:border-primary hover:text-foreground">
                {s}
              </button>
            ))}
          </div>
          {history.length > 0 && (
            <ol className="flex max-h-64 flex-col gap-2 overflow-y-auto" aria-label={t.assistant}>
              {history.map((h, i) => (
                <li key={i} className={cn('flex flex-col gap-1 rounded-lg border border-border p-3', i === 0 && 'border-primary/50 bg-primary/5')}>
                  <p className="text-xs font-medium text-muted-foreground">{h.q}</p>
                  <p className="text-pretty text-sm leading-relaxed text-foreground">{h.a}</p>
                </li>
              ))}
            </ol>
          )}
        </Panel>
      )}

      {snapshot.mode !== 'quiz' && (
        <Panel title={t.exportTactile} id="export">
          <p className="text-xs leading-relaxed text-muted-foreground">{t.exportHelp}</p>
          <Btn onClick={() => setExportOpen(true)}>
            <Download aria-hidden="true" />
            {t.exportTactile}
          </Btn>
        </Panel>
      )}
    </>
  )
}
