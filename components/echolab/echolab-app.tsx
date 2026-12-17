'use client'

import { useEffect, useState } from 'react'
import { ArrowLeft, BarChart3, CheckCircle2, Download, FunctionSquare, Headphones, Pencil, Table2 } from 'lucide-react'
import { AccessibilityModal } from './accessibility-modal'
import { cn } from '@/lib/utils'
import { BlindfoldCurtain } from './blindfold-curtain'
import { BlinkKeyboardOverlay } from './blink-keyboard'
import { ChartControls } from './chart-controls'
import { ChartStage } from './chart-stage'
import { DrawPadStage } from './draw-pad-stage'
import { EquationControls } from './equation-controls'
import { EquationStage } from './equation-stage'
import { EyeBlinkController } from './eye-blink-controller'
import { IntroGate } from './intro-gate'
import { PwaRegister } from './pwa-register'
import { ReadingRulerOverlay } from './reading-ruler'
import { RightStudioPanel } from './right-studio-panel'
import { EchoLabProvider, useStore } from './store'
import { StudyStudio } from './study-studio'
import { SwitchScanner } from './switch-scanner'
import { TactileExportModal } from './tactile-export-modal'
import { TopBar } from './top-bar'
import { TransportBar } from './transport-bar'
import { Btn, Segmented } from './ui'

function Workspace() {
  const {
    mode,
    setMode,
    setLauncherOpen,
    lang,
    launcherOpen,
    labSubMode,
    setLabSubMode,
    setExportOpen,
    equation,
    landmarks,
    dataset,
    announce,
    t,
    liveMessage,
    eyeControl,
  } = useStore()
  const [entered, setEntered] = useState(false)
  const [rawOpen, setRawOpen] = useState(false)

  // Support browser / phone Back button cleanly between pages
  useEffect(() => {
    if (!entered) return
    const inSubView = mode === 'lab' || !launcherOpen
    if (inSubView) {
      try {
        window.history.pushState({ echolabSub: true }, '')
      } catch {
        /* ignore */
      }
    }
  }, [entered, mode, launcherOpen])

  useEffect(() => {
    const onPop = () => {
      if (mode === 'lab') {
        setMode('study')
      } else if (!launcherOpen) {
        setLauncherOpen(true)
      }
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [mode, launcherOpen, setMode, setLauncherOpen])

  useEffect(() => {
    try {
      if (sessionStorage.getItem('echolab:entered') === '1') {
        setEntered(true)
      }
    } catch {
      /* ignore */
    }
  }, [])

  const handleEnter = () => {
    try {
      sessionStorage.setItem('echolab:entered', '1')
    } catch {
      /* ignore */
    }
    setEntered(true)
  }

  const handleShowIntro = () => {
    try {
      sessionStorage.removeItem('echolab:entered')
    } catch {
      /* ignore */
    }
    setEntered(false)
  }

  const showSingleColumnLauncher = mode === 'study' && launcherOpen

  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground">
      <PwaRegister />
      {!entered && <IntroGate onEnter={handleEnter} />}
      <TopBar onShowIntro={handleShowIntro} />
      <EyeBlinkController />
      <main id="workspace" role="tabpanel" aria-labelledby={`tab-${mode}`} className={cn('flex-1 p-3 md:p-6', eyeControl && 'pb-24')}>
        {showSingleColumnLauncher ? (
          <StudyStudio />
        ) : (
          <div className="mx-auto flex max-w-[1500px] flex-col gap-4">
            {mode === 'lab' && (
              <div className="flex flex-col gap-2 rounded-xl border border-border bg-card px-3.5 py-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-foreground">
                    <Btn
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setMode('study')
                        setLauncherOpen(true)
                      }}
                    >
                      <ArrowLeft className={lang === 'ar' ? 'rotate-180' : undefined} aria-hidden="true" />
                      <span>{lang === 'ar' ? 'رجوع' : 'Back'}</span>
                    </Btn>
                    {labSubMode === 'equations' ? (
                      <FunctionSquare className="size-4 text-primary" aria-hidden="true" />
                    ) : labSubMode === 'charts' ? (
                      <BarChart3 className="size-4 text-primary" aria-hidden="true" />
                    ) : (
                      <Pencil className="size-4 text-primary" aria-hidden="true" />
                    )}
                    <span>
                      {labSubMode === 'equations'
                        ? t.modeEquations
                        : labSubMode === 'charts'
                          ? t.modeCharts
                          : lang === 'ar'
                            ? 'لوحة ارسم لتسمع وتطبع لبرايل'
                            : 'Draw-to-Sound & Tactile Pad'}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/40 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-400">
                      <CheckCircle2 className="size-3" aria-hidden="true" />
                      {lang === 'ar' ? 'محسوب بدقة · يعمل دون إنترنت' : 'Offline exact · Zero latency'}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-[10px] font-semibold text-amber-300">
                      {lang === 'ar' ? 'مسار المكفوفين · تجريبي Beta' : 'Blind Track · Beta'}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] font-normal text-muted-foreground">
                      <Headphones className="size-3 text-primary" aria-hidden="true" />
                      {lang === 'ar' ? 'سماعات الرأس مفضّلة للصوت المكاني' : 'Headphones recommended for stereo pan'}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Segmented<'equations' | 'charts' | 'draw'>
                      label={t.modeLab}
                      value={labSubMode}
                      onChange={setLabSubMode}
                      options={[
                        { value: 'equations', label: t.modeEquations },
                        { value: 'charts', label: t.modeCharts },
                        { value: 'draw', label: lang === 'ar' ? 'ارسم لتسمع' : 'Draw-to-Sound' },
                      ]}
                    />
                    {labSubMode !== 'draw' && (
                      <Btn
                        size="sm"
                        variant={rawOpen ? 'primary' : 'outline'}
                        aria-expanded={rawOpen}
                        onClick={() => {
                          const next = !rawOpen
                          setRawOpen(next)
                          if (next) {
                            const summary =
                              labSubMode === 'equations'
                                ? lang === 'ar'
                                  ? `البيانات الخام: الدالة f(x) = ${equation.fExpr}. عدد النقاط المرجعية ${landmarks.length}. ` +
                                    landmarks.slice(0, 6).map((l) => `${l.kind} عند x يساوي ${l.x.toFixed(2)} و y يساوي ${l.y.toFixed(2)}`).join('، ')
                                  : `Raw computed data: f(x) = ${equation.fExpr}. ${landmarks.length} landmarks: ` +
                                    landmarks.slice(0, 6).map((l) => `${l.kind} at x=${l.x.toFixed(2)}, y=${l.y.toFixed(2)}`).join('; ')
                                : lang === 'ar'
                                  ? `البيانات الخام لجدول ${dataset.title.ar}: ` +
                                    dataset.points.slice(0, 8).map((p) => `${p.label}: ${p.value} ${dataset.unit}`).join('، ')
                                  : `Raw data for ${dataset.title.en}: ` +
                                    dataset.points.slice(0, 8).map((p) => `${p.label}: ${p.value} ${dataset.unit}`).join('; ')
                            announce(summary)
                          }
                        }}
                      >
                        <Table2 aria-hidden="true" />
                        {lang === 'ar' ? 'اقرأ البيانات الخام' : 'Read raw data'}
                      </Btn>
                    )}
                    {labSubMode !== 'draw' && (
                      <Btn size="sm" variant="outline" onClick={() => setExportOpen(true)}>
                        <Download aria-hidden="true" />
                        {t.exportTactile}
                      </Btn>
                    )}
                  </div>
                </div>
                {rawOpen && (
                  <div className="max-h-44 overflow-auto rounded-lg border border-border bg-background/80 p-3 font-mono text-xs text-foreground">
                    {labSubMode === 'equations' ? (
                      <div className="flex flex-col gap-1" dir="ltr">
                        <div>f(x) = {equation.fExpr} {equation.gExpr ? `| g(x) = ${equation.gExpr}` : ''} | domain [{equation.xMin}, {equation.xMax}]</div>
                        <div className="flex flex-wrap gap-2 pt-1">
                          {landmarks.map((l, idx) => (
                            <span key={idx} className="rounded border border-border bg-card px-2 py-0.5">
                              {l.kind}: ({l.x.toFixed(2)}, {l.y.toFixed(2)})
                            </span>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-wrap gap-2" dir="ltr">
                        {dataset.points.map((p, idx) => (
                          <span key={idx} className="rounded border border-border bg-card px-2 py-0.5">
                            {p.label}: {p.value}{dataset.unit ? ` ${dataset.unit}` : ''}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            <div className="grid gap-4 lg:grid-cols-[minmax(0,64fr)_minmax(0,36fr)]">
              <div className="flex min-w-0 flex-col gap-3">
                {mode === 'study' && <StudyStudio />}
                {mode === 'lab' && labSubMode === 'equations' && <EquationStage />}
                {mode === 'lab' && labSubMode === 'charts' && <ChartStage />}
                {mode === 'lab' && labSubMode === 'draw' && <DrawPadStage />}
                {mode === 'lab' && labSubMode !== 'draw' && <TransportBar />}
              </div>
              <aside className="flex min-w-0 flex-col gap-3">
                {mode === 'lab' && labSubMode === 'equations' && <EquationControls />}
                {mode === 'lab' && labSubMode === 'charts' && <ChartControls />}
                <RightStudioPanel />
              </aside>
            </div>
          </div>
        )}
      </main>
      <AccessibilityModal />
      <TactileExportModal />
      <ReadingRulerOverlay />
      <SwitchScanner />
      <BlinkKeyboardOverlay />
      <div aria-live="polite" aria-atomic="true" className="sr-only">
        {liveMessage}
      </div>
    </div>
  )
}

export function EchoLabApp() {
  return (
    <EchoLabProvider>
      <Workspace />
    </EchoLabProvider>
  )
}
