'use client'

import { useEffect, useRef, useState } from 'react'
import { Bot, Download, Loader2, Mic, Send, Sparkles, Volume2 } from 'lucide-react'
import { speak } from '@/lib/echolab/speech'
import { answerQuestion, modeSummary } from '@/lib/echolab/qa'
import { cn } from '@/lib/utils'
import { Btn, Panel } from './ui'
import { useStore } from './store'
import { useSnapshot } from './use-snapshot'

type Rec = { start: () => void; stop: () => void; lang: string; interimResults: boolean; onresult: (e: { results: { 0: { transcript: string } }[] }) => void; onend: () => void; onerror: () => void }

function renderInline(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g)
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return <strong key={i} className="font-semibold text-foreground">{part.slice(2, -2)}</strong>
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return <code key={i} dir="ltr" className="rounded bg-muted px-1 py-0.5 font-mono text-xs">{part.slice(1, -1)}</code>
    }
    return <span key={i}>{part}</span>
  })
}

function FormattedAnswer({ text }: { text: string }) {
  const lines = text.split('\n')
  return (
    <div className="flex flex-col gap-1.5 text-pretty text-sm leading-relaxed text-foreground">
      {lines.map((raw, i) => {
        const line = raw.trim()
        if (!line) return null
        if (/^[-*•]\s+/.test(line)) {
          return (
            <p key={i} className="ps-3">
              • {renderInline(line.replace(/^[-*•]\s+/, ''))}
            </p>
          )
        }
        if (/^#{1,3}\s+/.test(line)) {
          return (
            <p key={i} className="font-semibold text-primary">
              {renderInline(line.replace(/^#{1,3}\s+/, ''))}
            </p>
          )
        }
        return <p key={i}>{renderInline(line)}</p>
      })}
    </div>
  )
}

export function AiTutorPanel() {
  const { t, lang, mode, labSubMode, material, geminiKey, geminiModel, serverAiReady, speechRate, setExportOpen, announce } = useStore()
  const snapshot = useSnapshot()
  const [q, setQ] = useState('')
  const [busy, setBusy] = useState(false)
  const [usedCloud, setUsedCloud] = useState<boolean | null>(null)
  const [historyByScope, setHistoryByScope] = useState<Record<string, { q: string; a: string; cloud?: boolean }[]>>({})
  const [listening, setListening] = useState(false)
  const recRef = useRef<Rec | null>(null)

  const scopeKey = `${mode}:${mode === 'lab' ? labSubMode : material.id}:${lang}`
  const history = historyByScope[scopeKey] ?? []

  useEffect(() => {
    setQ('')
  }, [scopeKey])

  const activeContext = () => {
    if (mode === 'study') {
      const terms = material.keyTerms.map((k) => `${k.term[lang]}: ${k.definition[lang]}`).join('; ')
      const regs = material.regions.map((r) => `${r.name[lang]} — ${r.desc[lang]}`).join('; ')
      return [
        `Title: ${material.title[lang]} (${material.subject[lang]})`,
        `Simple summary: ${material.simpleSummary[lang]}`,
        `Detailed summary: ${material.detailedSummary[lang]}`,
        material.readingPassage ? `Passage: ${material.readingPassage[lang]}` : '',
        terms ? `Key terms: ${terms}` : '',
        regs ? `Regions: ${regs}` : '',
      ]
        .filter(Boolean)
        .join('\n')
    }
    return modeSummary(snapshot)
  }

  const ask = async (question: string) => {
    const text = question.trim()
    if (!text || busy) return
    setQ('')
    setBusy(true)

    let answer = ''
    let cloud = false

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: text,
          context: activeContext(),
          history: history.slice(0, 4).reverse(),
          lang,
          apiKey: geminiKey || undefined,
          model: geminiModel || 'gemini-2.5-flash',
        }),
      })
      if (res.ok) {
        const data = (await res.json()) as { answer?: string }
        if (data.answer) {
          answer = data.answer
          cloud = true
        }
      }
    } catch {
      /* offline or unconfigured */
    }

    if (!answer) {
      if (mode === 'study') {
        const lower = text.toLowerCase()
        if (lower.includes('simple') || lower.includes('ببساط') || lower.includes('مبسط')) {
          answer = material.simpleSummary[lang]
        } else if (lower.includes('term') || lower.includes('نقاط') || lower.includes('مصطلح')) {
          answer = material.keyTerms.length
            ? material.keyTerms.map((k) => `${k.term[lang]}: ${k.definition[lang]}`).join(' — ')
            : material.detailedSummary[lang]
        } else {
          answer = `${material.simpleSummary[lang]} (${lang === 'ar' ? 'أضف مفتاح Gemini مجاني من إعدادات الذكاء الاصطناعي للإجابة عن الأسئلة الحرة في كل المواد.' : 'Add a free Gemini API key in AI Settings for open-ended AI answers across any subject.'})`
        }
      } else {
        answer = answerQuestion(text, snapshot)
      }
    }

    setUsedCloud(cloud)
    setHistoryByScope((prev) => ({
      ...prev,
      [scopeKey]: [{ q: text, a: answer, cloud }, ...(prev[scopeKey] ?? [])].slice(0, 8),
    }))
    setBusy(false)
    announce(answer)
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
    rec.onresult = (e) => void ask(e.results[0][0].transcript)
    rec.onend = () => setListening(false)
    rec.onerror = () => setListening(false)
    recRef.current = rec
    setListening(true)
    rec.start()
  }

  const quickPrompts = [
    t.aiTutorQuickSimple,
    t.aiTutorQuickTerms,
    t.aiTutorQuickExample,
    t.aiTutorQuickQuiz,
  ]

  const cloudReady = usedCloud || serverAiReady || !!geminiKey

  return (
    <>
      <Panel title={t.aiTutorTitle} id="ai-tutor">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <span
            className={cn(
              'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono',
              cloudReady ? 'border-primary/50 bg-primary/10 text-primary' : 'border-border text-muted-foreground',
            )}
          >
            {cloudReady ? <Sparkles className="size-3" aria-hidden="true" /> : <Bot className="size-3" aria-hidden="true" />}
            {cloudReady ? (lang === 'ar' ? 'الذكاء الاصطناعي جاهز' : 'Cloud AI Ready') : t.aiTutorLocalBadge}
          </span>
        </div>

        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            void ask(q)
          }}
        >
          <label htmlFor="tutor-input" className="sr-only">
            {t.aiTutorTitle}
          </label>
          <input
            id="tutor-input"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.nativeEvent.isComposing || e.keyCode === 229)) e.preventDefault()
            }}
            placeholder={t.aiTutorPlaceholder}
            className="h-10 min-w-0 flex-1 rounded-lg border border-input bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground"
          />
          <Btn aria-label={listening ? t.listening : t.listen} aria-pressed={listening} onClick={voice} className={cn(listening && 'border-primary text-primary')}>
            <Mic aria-hidden="true" />
          </Btn>
          <Btn type="submit" variant="primary" disabled={busy || !q.trim()} aria-label={t.ask}>
            {busy ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Send aria-hidden="true" />}
          </Btn>
        </form>

        <div className="flex flex-wrap gap-1.5" aria-label={t.suggestions}>
          {quickPrompts.map((s) => (
            <button
              key={s}
              type="button"
              disabled={busy}
              onClick={() => void ask(s)}
              className="rounded-full border border-border px-2.5 py-1 text-xs text-muted-foreground hover:border-primary hover:text-foreground disabled:opacity-50"
            >
              {s}
            </button>
          ))}
        </div>

        {history.length > 0 && (
          <ol className="flex max-h-72 flex-col gap-2 overflow-y-auto" aria-label={t.aiTutorTitle}>
            {history.map((h, i) => (
              <li key={i} className={cn('flex flex-col gap-1.5 rounded-lg border border-border p-3', i === 0 && 'border-primary/50 bg-primary/5')}>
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
      </Panel>

      {mode === 'lab' && (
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
