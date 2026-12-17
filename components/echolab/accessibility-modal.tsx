'use client'

import { useEffect, useRef, useState } from 'react'
import { ArrowDown, ArrowUp, Eye, KeyRound, RotateCcw, SlidersHorizontal, Volume2, Wind, X } from 'lucide-react'
import type { Timbre } from '@/lib/echolab/audio-engine'
import { Btn, Field, inputClass, Segmented } from './ui'
import { useStore, type MotionPref, type TextScale, type Theme, type Verbosity } from './store'

export function AccessibilityModal() {
  const {
    t,
    a11yOpen,
    setA11yOpen,
    theme,
    setTheme,
    dyslexia,
    setDyslexia,
    readingRuler,
    setReadingRuler,
    switchScan,
    setSwitchScan,
    eyeControl,
    setEyeControl,
    lang,
    textScale,
    setTextScale,
    motion,
    setMotion,
    timbre,
    setTimbre,
    pentatonic,
    setPentatonic,
    speechRate,
    setSpeechRate,
    verbosity,
    setVerbosity,
    resetAccessibility,
    geminiKey,
    geminiModel,
    setGeminiConfig,
  } = useStore()

  const ref = useRef<HTMLDialogElement>(null)
  const [keyDraft, setKeyDraft] = useState(geminiKey)
  const [modelDraft, setModelDraft] = useState(geminiModel)

  useEffect(() => {
    setKeyDraft(geminiKey)
    setModelDraft(geminiModel)
  }, [geminiKey, geminiModel, a11yOpen])

  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (a11yOpen && !d.open) d.showModal()
    if (!a11yOpen && d.open) d.close()
  }, [a11yOpen])

  const closeAndSave = () => {
    setGeminiConfig(keyDraft, modelDraft)
    setA11yOpen(false)
  }

  return (
    <dialog
      ref={ref}
      onClose={() => setA11yOpen(false)}
      aria-labelledby="a11y-modal-title"
      className="m-auto max-h-[90dvh] w-[min(94vw,40rem)] overflow-y-auto rounded-xl border border-border bg-card p-0 text-foreground backdrop:bg-curtain/75"
    >
      <div className="flex flex-col gap-4 p-5 pt-0">
        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-border bg-card/95 py-3.5 backdrop-blur">
          <h2 id="a11y-modal-title" className="flex items-center gap-2 text-lg font-semibold">
            <SlidersHorizontal className="size-5 text-primary" aria-hidden="true" />
            {t.a11yTitle}
          </h2>
          <div className="flex items-center gap-1.5">
            <Btn
              size="sm"
              variant="outline"
              aria-label={lang === 'ar' ? 'اصعد للأعلى' : 'Scroll up'}
              onClick={() => ref.current?.scrollBy({ top: -220, behavior: 'smooth' })}
            >
              <ArrowUp className="size-4" aria-hidden="true" />
            </Btn>
            <Btn
              size="sm"
              variant="outline"
              aria-label={lang === 'ar' ? 'انزل للأسفل' : 'Scroll down'}
              onClick={() => ref.current?.scrollBy({ top: 220, behavior: 'smooth' })}
            >
              <ArrowDown className="size-4" aria-hidden="true" />
            </Btn>
            <Btn size="sm" variant="ghost" aria-label={t.close} onClick={closeAndSave}>
              <X aria-hidden="true" />
            </Btn>
          </div>
        </div>

        {/* Visual & Reading */}
        <section className="flex flex-col gap-3 rounded-xl border border-border bg-background/60 p-4">
          <h3 className="flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-widest text-muted-foreground">
            <Eye className="size-4 text-primary" aria-hidden="true" />
            {t.a11yVisual}
          </h3>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-medium">{t.theme}</span>
            <Segmented<Theme>
              label={t.theme}
              value={theme}
              onChange={setTheme}
              options={[
                { value: 'studio', label: t.themeStudio },
                { value: 'contrast', label: t.themeContrast },
                { value: 'light', label: t.themeLight },
              ]}
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-medium">{t.textScale}</span>
            <Segmented<TextScale>
              label={t.textScale}
              value={textScale}
              onChange={setTextScale}
              options={[
                { value: 100, label: '100%' },
                { value: 115, label: '115%' },
                { value: 130, label: '130%' },
              ]}
            />
          </div>
          <label className="flex cursor-pointer items-start justify-between gap-3 rounded-lg border border-border bg-card p-3">
            <div className="flex flex-col gap-0.5">
              <span className="text-sm font-medium">{t.dyslexiaMode}</span>
              <span className="text-xs text-muted-foreground">{t.dyslexiaHint}</span>
            </div>
            <input
              type="checkbox"
              checked={dyslexia}
              onChange={(e) => setDyslexia(e.target.checked)}
              className="mt-1 size-4 accent-primary"
            />
          </label>
          <label className="flex cursor-pointer items-start justify-between gap-3 rounded-lg border border-border bg-card p-3">
            <div className="flex flex-col gap-0.5">
              <span className="text-sm font-medium">{t.readingRuler}</span>
              <span className="text-xs text-muted-foreground">{t.readingRulerHint}</span>
            </div>
            <input
              type="checkbox"
              checked={readingRuler}
              onChange={(e) => setReadingRuler(e.target.checked)}
              className="mt-1 size-4 accent-primary"
            />
          </label>
          <label className="flex cursor-pointer items-start justify-between gap-3 rounded-lg border border-primary/45 bg-primary/5 p-3">
            <div className="flex flex-col gap-0.5">
              <span className="text-sm font-semibold text-foreground">
                {lang === 'ar' ? 'التحكم بالعينين والرمش بالكاميرا (بلا حركة وبلا كلام)' : 'Eyes-Only & Head-Blink Camera Control (No Hands / No Speech)'}
              </span>
              <span className="text-xs text-muted-foreground">
                {lang === 'ar'
                  ? 'يعمل 100% محلياً على جهازك بـ MediaPipe: مسح تلقائي + نظرة يمين/يسار + رمش للنقر + كيبورد الرمش + التقاط صفحات الدرس.'
                  : 'Runs 100% on-device via MediaPipe: Auto-Scan + Eye Glance + Blink-to-Click + Row-Column Blink Keyboard + 1-Blink Page Capture.'}
              </span>
            </div>
            <input
              type="checkbox"
              checked={eyeControl}
              onChange={(e) => {
                setEyeControl(e.target.checked)
                if (e.target.checked) setA11yOpen(false)
              }}
              className="mt-1 size-4 accent-primary"
            />
          </label>
          <label className="flex cursor-pointer items-start justify-between gap-3 rounded-lg border border-border bg-card p-3">
            <div className="flex flex-col gap-0.5">
              <span className="text-sm font-medium">{t.switchScan}</span>
              <span className="text-xs text-muted-foreground">{t.switchScanHint}</span>
            </div>
            <input
              type="checkbox"
              checked={switchScan}
              onChange={(e) => setSwitchScan(e.target.checked)}
              className="mt-1 size-4 accent-primary"
            />
          </label>
        </section>

        {/* Motion */}
        <section className="flex flex-col gap-3 rounded-xl border border-border bg-background/60 p-4">
          <h3 className="flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-widest text-muted-foreground">
            <Wind className="size-4 text-accent" aria-hidden="true" />
            {t.a11yMotion}
          </h3>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-medium">{t.a11yMotion}</span>
            <Segmented<MotionPref>
              label={t.a11yMotion}
              value={motion}
              onChange={setMotion}
              options={[
                { value: 'system', label: t.motionMatch },
                { value: 'reduce', label: t.motionReduce },
              ]}
            />
          </div>
        </section>

        {/* Audio & Speech */}
        <section className="flex flex-col gap-3 rounded-xl border border-border bg-background/60 p-4">
          <h3 className="flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-widest text-muted-foreground">
            <Volume2 className="size-4 text-primary" aria-hidden="true" />
            {t.a11yAudio}
          </h3>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-medium">{t.timbre}</span>
            <Segmented<Timbre>
              label={t.timbre}
              value={timbre}
              onChange={setTimbre}
              options={[
                { value: 'triangle', label: t.timbreTriangle },
                { value: 'sine', label: t.timbreSine },
                { value: 'bell', label: t.timbreBell },
              ]}
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-medium">{t.scale}</span>
            <Segmented
              label={t.scale}
              value={pentatonic ? 'p' : 'c'}
              onChange={(v) => setPentatonic(v === 'p')}
              options={[
                { value: 'c', label: t.scaleContinuous },
                { value: 'p', label: t.scalePentatonic },
              ]}
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-medium">{t.speechRate}</span>
            <Segmented<number>
              label={t.speechRate}
              value={speechRate}
              onChange={setSpeechRate}
              options={[
                { value: 0.85, label: '0.85×' },
                { value: 1.05, label: '1×' },
                { value: 1.25, label: '1.25×' },
                { value: 1.4, label: '1.4×' },
              ]}
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-medium">{t.verbosity}</span>
            <Segmented<Verbosity>
              label={t.verbosity}
              value={verbosity}
              onChange={setVerbosity}
              options={[
                { value: 'concise', label: t.verbosityConcise },
                { value: 'detailed', label: t.verbosityDetailed },
              ]}
            />
          </div>
          <p className="rounded-lg border border-border bg-card/80 px-3 py-2 text-xs text-muted-foreground">
            {t.language === 'اللغة'
              ? 'مستخدمو NVDA أو VoiceOver أو TalkBack: يمكنك كتم النطق المدمج من الشريط العلوي مع إبقاء نغمات الصوت المكاني نشطة لمنع تعارض الأصوات. يُفضّل استخدام سماعات الرأس للصوت الستيريو.'
              : 'Using NVDA, VoiceOver, or TalkBack? Mute built-in speech in the top bar while keeping Spatial Audio tones on so voices never collide. Headphones are recommended for L/R stereo panning.'}
          </p>
        </section>

        {/* AI Tutor & Vision Key */}
        <section className="flex flex-col gap-3 rounded-xl border border-border bg-background/60 p-4">
          <h3 className="flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-widest text-muted-foreground">
            <KeyRound className="size-4 text-primary" aria-hidden="true" />
            {t.aiSettings}
          </h3>
          <Field label={t.geminiKey} htmlFor="a11y-gemini-key" hint={t.aiTutorKeyHint}>
            <input
              id="a11y-gemini-key"
              type="password"
              autoComplete="off"
              dir="ltr"
              className={inputClass}
              value={keyDraft}
              onChange={(e) => setKeyDraft(e.target.value)}
              placeholder="AIza…"
            />
          </Field>
          <Field label="Gemini Model" htmlFor="a11y-gemini-model">
            <input
              id="a11y-gemini-model"
              dir="ltr"
              className={inputClass}
              value={modelDraft}
              onChange={(e) => setModelDraft(e.target.value)}
            />
          </Field>
        </section>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
          <Btn onClick={resetAccessibility}>
            <RotateCcw aria-hidden="true" />
            {t.resetDefaults}
          </Btn>
          <div className="flex gap-2">
            {keyDraft && (
              <Btn
                onClick={() => {
                  setKeyDraft('')
                  setGeminiConfig('', modelDraft)
                }}
              >
                {t.clear}
              </Btn>
            )}
            <Btn variant="primary" onClick={closeAndSave}>
              {t.done}
            </Btn>
          </div>
        </div>
      </div>
    </dialog>
  )
}
