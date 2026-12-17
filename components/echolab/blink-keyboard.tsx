'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Delete, Keyboard, Send, Volume2, X } from 'lucide-react'
import { getAudioEngine } from '@/lib/echolab/audio-engine'
import { speak } from '@/lib/echolab/speech'
import { cn } from '@/lib/utils'
import { useStore } from './store'

interface KeyDef {
  id: string
  label: string
  action: 'char' | 'phrase' | 'space' | 'backspace' | 'clear' | 'speak' | 'send' | 'back-row' | 'close'
  value?: string
}

export function BlinkKeyboardOverlay() {
  const {
    lang,
    mode,
    launcherOpen,
    blinkKeyboardOpen,
    setBlinkKeyboardOpen,
    speechRate,
    unlockAudio,
    announce,
  } = useStore()

  const [draft, setDraft] = useState('')
  const [phase, setPhase] = useState<'row' | 'col'>('row')
  const [rowIdx, setRowIdx] = useState(0)
  const [colIdx, setColIdx] = useState(0)
  const [autoScan, setAutoScan] = useState(false)

  // Always reset to 1/2 Pick Row on Row 0 whenever Blink Keyboard opens
  useEffect(() => {
    if (blinkKeyboardOpen) {
      setPhase('row')
      setRowIdx(0)
      setColIdx(0)
    }
  }, [blinkKeyboardOpen])

  const rows = useMemo<KeyDef[][]>(() => {
    const isAr = lang === 'ar'
    const quickRow: KeyDef[] = isAr
      ? [
          { id: 'q1', label: 'اشرح الدماغ البشري', action: 'phrase', value: 'اشرح لي الدماغ البشري وفصوصه ووظيفة كل فص' },
          { id: 'q2', label: 'اشرح البرمجة ببايثون', action: 'phrase', value: 'اشرح لي أساسيات البرمجة بلغة Python مع مثال' },
          { id: 'q3', label: 'اشرح ببساطة', action: 'phrase', value: 'اشرح لي هذا الدرس بأبسط طريقة ممكنة' },
          { id: 'q4', label: 'أعطني مثالاً', action: 'phrase', value: 'أعطني مثالاً واقعياً لتثبيت الفهم' },
          { id: 'q5', label: 'لخّص في 3 نقاط', action: 'phrase', value: 'لخّص أهم الأفكار في 3 نقاط واضحة' },
          { id: 'back-q', label: '↩ صف آخر', action: 'back-row' },
        ]
      : [
          { id: 'q1', label: 'Human Brain', action: 'phrase', value: 'Explain the human brain and its main lobes' },
          { id: 'q2', label: 'Python Coding', action: 'phrase', value: 'Explain Python loops with a clear example' },
          { id: 'q3', label: 'Explain Simply', action: 'phrase', value: 'Explain this lesson in the simplest terms' },
          { id: 'q4', label: 'Real Example', action: 'phrase', value: 'Give me a real-life example' },
          { id: 'q5', label: '3 Key Points', action: 'phrase', value: 'Summarize this lesson in 3 clear points' },
          { id: 'back-q', label: '↩ Rows', action: 'back-row' },
        ]

    const actionRow: KeyDef[] = [
      { id: 'act-close', label: isAr ? '✕ إغلاق' : '✕ Close', action: 'close' },
      { id: 'act-send', label: isAr ? '✨ أرسل الآن' : '✨ Send Now', action: 'send' },
      { id: 'act-speak', label: isAr ? '🔊 انطق لي' : '🔊 Speak for Me', action: 'speak' },
      { id: 'act-space', label: isAr ? 'مسافة' : 'Space', action: 'space' },
      { id: 'act-back', label: isAr ? '⌫ حذف' : '⌫ Delete', action: 'backspace' },
      { id: 'act-clear', label: isAr ? 'مسح الكل' : 'Clear', action: 'clear' },
      { id: 'back-act', label: isAr ? '↩ صف آخر' : '↩ Rows', action: 'back-row' },
    ]

    const alphaRows: string[][] = isAr
      ? [
          ['ا', 'ل', 'م', 'ن', 'ر', 'و', 'ي', 'ه', 'ب', 'ت'],
          ['س', 'ع', 'د', 'ف', 'ق', 'ك', 'ح', 'ج', 'خ', 'ش'],
          ['أ', 'إ', 'ة', 'ص', 'ض', 'ط', 'ظ', 'غ', 'ز', 'ذ', 'ث', '؟'],
        ]
      : [
          ['E', 'T', 'A', 'O', 'I', 'N', 'S', 'R', 'H'],
          ['L', 'D', 'C', 'U', 'M', 'F', 'P', 'G', 'W'],
          ['Y', 'B', 'V', 'K', 'X', 'J', 'Q', 'Z', '?'],
        ]

    const mappedAlpha: KeyDef[][] = alphaRows.map((chars, ri) => [
      ...chars.map((ch, ci) => ({ id: `k-${ri}-${ci}`, label: ch, action: 'char' as const, value: ch })),
      { id: `back-${ri}`, label: isAr ? '↩ صف آخر' : '↩ Rows', action: 'back-row' as const },
    ])

    return [quickRow, actionRow, ...mappedAlpha]
  }, [lang])

  const submitText = useCallback(
    (textToSend: string) => {
      const clean = textToSend.trim()
      if (!clean) return
      setDraft('')
      setBlinkKeyboardOpen(false)
      if (mode === 'study' && launcherOpen) {
        window.dispatchEvent(new CustomEvent('echolab:blink-learn', { detail: { text: clean } }))
      } else {
        window.dispatchEvent(new CustomEvent('echolab:cmd', { detail: { cmd: 'spoken-text', payload: clean } }))
      }
      announce(lang === 'ar' ? `تم إرسال: ${clean}` : `Sent: ${clean}`, { speak: false })
    },
    [mode, launcherOpen, setBlinkKeyboardOpen, announce, lang],
  )

  const activateKey = useCallback(
    (key: KeyDef) => {
      void unlockAudio().then(() => getAudioEngine().click(0))
      if (key.action === 'char' && key.value) {
        setDraft((prev) => prev + (lang === 'en' ? key.value!.toLowerCase() : key.value!))
      } else if (key.action === 'phrase' && key.value) {
        submitText(key.value)
        return
      } else if (key.action === 'space') {
        setDraft((prev) => (prev.endsWith(' ') ? prev : `${prev} `))
      } else if (key.action === 'backspace') {
        setDraft((prev) => prev.slice(0, -1))
      } else if (key.action === 'clear') {
        setDraft('')
      } else if (key.action === 'speak') {
        if (draft.trim()) void speak(draft.trim(), lang, { rate: speechRate })
      } else if (key.action === 'send') {
        submitText(draft)
        return
      } else if (key.action === 'close') {
        setBlinkKeyboardOpen(false)
        return
      }
      setPhase('row')
      setColIdx(0)
    },
    [unlockAudio, lang, submitText, draft, speechRate, setBlinkKeyboardOpen],
  )

  const handleSelect = useCallback(() => {
    void unlockAudio().then(() => getAudioEngine().click(0))
    if (phase === 'row') {
      setPhase('col')
      setColIdx(0)
    } else {
      const key = rows[rowIdx]?.[colIdx]
      if (key) activateKey(key)
    }
  }, [phase, rowIdx, colIdx, rows, activateKey, unlockAudio])

  const handleStep = useCallback(
    (dir: 1 | -1) => {
      if (phase === 'row') {
        setRowIdx((r) => (r + dir + rows.length) % rows.length)
      } else {
        const len = rows[rowIdx]?.length ?? 1
        setColIdx((c) => (c + dir + len) % len)
      }
    },
    [phase, rowIdx, rows],
  )

  const handleSelectRef = useRef(handleSelect)
  handleSelectRef.current = handleSelect
  const handleStepRef = useRef(handleStep)
  handleStepRef.current = handleStep

  // Auto-scan timer for Row-Column Stephen-Hawking scanning
  useEffect(() => {
    if (!blinkKeyboardOpen || !autoScan) return
    const ms = phase === 'row' ? 1850 : 1450
    const id = setInterval(() => {
      handleStepRef.current(1)
    }, ms)
    return () => clearInterval(id)
  }, [blinkKeyboardOpen, autoScan, phase, rowIdx])

  // Listen to eye blinks / glances from EyeBlinkController + Space/Arrow keys for easy demoing
  useEffect(() => {
    if (!blinkKeyboardOpen) return
    const onBlink = () => handleSelectRef.current()
    const onStep = (e: Event) => {
      const dir = (e as CustomEvent<{ dir: 1 | -1 }>).detail?.dir ?? 1
      handleStepRef.current(dir)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        setBlinkKeyboardOpen(false)
      } else if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault()
        handleSelectRef.current()
      } else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        e.preventDefault()
        handleStepRef.current(1)
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        e.preventDefault()
        handleStepRef.current(-1)
      }
    }
    const onBack = () => setBlinkKeyboardOpen(false)
    window.addEventListener('echolab:eye-blink', onBlink)
    window.addEventListener('echolab:eye-step', onStep)
    window.addEventListener('echolab:eye-back', onBack)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('echolab:eye-blink', onBlink)
      window.removeEventListener('echolab:eye-step', onStep)
      window.removeEventListener('echolab:eye-back', onBack)
      window.removeEventListener('keydown', onKey)
    }
  }, [blinkKeyboardOpen, setBlinkKeyboardOpen])

  if (!blinkKeyboardOpen) return null

  return (
    <div
      role="dialog"
      aria-label={lang === 'ar' ? 'لوحة مفاتيح الرمش (صف وعمود)' : 'Row-Column Eye-Blink Keyboard'}
      data-eye-keyboard="true"
      className="fixed inset-x-2 bottom-20 z-[70] mx-auto max-w-4xl rounded-2xl border-2 border-primary bg-card/98 p-3 shadow-[0_20px_60px_rgba(0,0,0,0.85)] backdrop-blur sm:p-4"
    >
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2">
        <div className="flex items-center gap-2">
          <Keyboard className="size-4 text-primary" aria-hidden="true" />
          <span className="text-xs font-bold text-foreground sm:text-sm">
            {lang === 'ar'
              ? 'كيبورد الرمش (صف ثم حرف) — ارمش أو اضغط Space للاختيار'
              : 'Row-Column Eye-Blink Keyboard — Blink or Press Space to Select'}
          </span>
          <span className="rounded-full border border-primary/40 bg-primary/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-primary">
            {phase === 'row'
              ? lang === 'ar'
                ? '1/2 اختر الصف'
                : '1/2 Pick Row'
              : lang === 'ar'
                ? '2/2 اختر الزر'
                : '2/2 Pick Key'}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setAutoScan((v) => !v)}
            className={cn(
              'rounded-lg border px-2.5 py-1 text-[11px] font-medium',
              autoScan ? 'border-primary bg-primary/15 text-primary' : 'border-border text-muted-foreground',
            )}
          >
            {autoScan ? (lang === 'ar' ? 'المسح: تلقائي' : 'Scan: Auto') : lang === 'ar' ? 'المسح: بالنظرة' : 'Scan: Manual'}
          </button>
          <button
            type="button"
            onClick={() => setBlinkKeyboardOpen(false)}
            aria-label={lang === 'ar' ? 'إغلاق كيبورد الرمش' : 'Close Blink Keyboard'}
            className="rounded-lg border border-border p-1 text-muted-foreground hover:text-foreground"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Live composed sentence preview */}
      <div className="mb-3 flex items-center justify-between gap-2 rounded-xl border border-border bg-background px-3 py-2">
        <p className="min-h-[1.5rem] flex-1 text-sm font-semibold text-foreground sm:text-base">
          {draft || (
            <span className="font-normal text-muted-foreground">
              {lang === 'ar'
                ? 'اختر عبارة سريعة برمشة واحدة، أو كوّن جملتك حرفاً بحرف...'
                : 'Blink once on a quick phrase, or compose your message letter by letter...'}
            </span>
          )}
        </p>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={!draft.trim()}
            onClick={() => void speak(draft.trim(), lang, { rate: speechRate })}
            aria-label={lang === 'ar' ? 'انطق ما كتبت' : 'Speak text'}
            className="rounded-lg border border-border px-2 py-1 text-xs text-primary hover:border-primary disabled:opacity-40"
          >
            <Volume2 className="size-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            disabled={!draft.trim()}
            onClick={() => setDraft((d) => d.slice(0, -1))}
            aria-label={lang === 'ar' ? 'حذف حرف' : 'Backspace'}
            className="rounded-lg border border-border px-2 py-1 text-xs text-muted-foreground hover:text-foreground disabled:opacity-40"
          >
            <Delete className="size-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            disabled={!draft.trim()}
            onClick={() => submitText(draft)}
            className="inline-flex items-center gap-1 rounded-lg bg-primary px-3 py-1 text-xs font-bold text-primary-foreground disabled:opacity-40"
          >
            <Send className="size-3.5" aria-hidden="true" />
            <span>{lang === 'ar' ? 'إرسال' : 'Send'}</span>
          </button>
        </div>
      </div>

      {/* Row-Column Scanned Grid */}
      <div className="flex flex-col gap-1.5">
        {rows.map((row, ri) => {
          const isRowActive = ri === rowIdx
          return (
            <div
              key={ri}
              className={cn(
                'flex flex-wrap gap-1.5 rounded-xl border p-1.5 transition-all',
                isRowActive && phase === 'row'
                  ? 'border-2 border-amber-400 bg-amber-500/15 shadow-[0_0_18px_rgba(245,158,11,0.35)]'
                  : isRowActive && phase === 'col'
                    ? 'border-cyan-400/70 bg-cyan-500/10'
                    : 'border-border/60 bg-background/40 opacity-75',
              )}
            >
              {row.map((k, ci) => {
                const isKeyActive = isRowActive && phase === 'col' && ci === colIdx
                return (
                  <button
                    key={k.id}
                    type="button"
                    onClick={() => activateKey(k)}
                    className={cn(
                      'min-w-[2.4rem] flex-1 rounded-lg border px-2 py-1.5 text-center text-xs font-semibold transition-all sm:text-sm',
                      isKeyActive
                        ? 'scale-105 border-2 border-amber-400 bg-amber-500 text-slate-950 shadow-[0_0_16px_rgba(245,158,11,0.85)]'
                        : k.action === 'send'
                          ? 'border-primary/50 bg-primary/15 text-primary hover:bg-primary/25'
                          : k.action === 'phrase'
                            ? 'border-accent/40 bg-accent/10 text-foreground hover:border-accent'
                            : 'border-border bg-card text-foreground hover:border-primary',
                    )}
                  >
                    {k.label}
                  </button>
                )
              })}
            </div>
          )
        })}
      </div>
    </div>
  )
}
