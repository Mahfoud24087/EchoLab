'use client'

import { useEffect, useState } from 'react'
import { BarChart3, Download, Eye, EyeOff, FunctionSquare } from 'lucide-react'
import { AccessibilityModal } from './accessibility-modal'
import { BlindfoldCurtain } from './blindfold-curtain'
import { ChartControls } from './chart-controls'
import { ChartStage } from './chart-stage'
import { EquationControls } from './equation-controls'
import { EquationStage } from './equation-stage'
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
  const { mode, launcherOpen, labSubMode, setLabSubMode, curtain, toggleCurtain, setExportOpen, t, liveMessage } = useStore()
  const [entered, setEntered] = useState(false)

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
      <main id="workspace" role="tabpanel" aria-labelledby={`tab-${mode}`} className="flex-1 p-3 md:p-6">
        {showSingleColumnLauncher ? (
          <StudyStudio />
        ) : (
          <div className="mx-auto flex max-w-[1500px] flex-col gap-4">
            {mode === 'lab' && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card px-3.5 py-2.5">
                <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                  {labSubMode === 'equations' ? <FunctionSquare className="size-4 text-primary" aria-hidden="true" /> : <BarChart3 className="size-4 text-primary" aria-hidden="true" />}
                  <span>{labSubMode === 'equations' ? t.modeEquations : t.modeCharts}</span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Segmented<'equations' | 'charts'>
                    label={t.modeLab}
                    value={labSubMode}
                    onChange={setLabSubMode}
                    options={[
                      { value: 'equations', label: t.modeEquations },
                      { value: 'charts', label: t.modeCharts },
                    ]}
                  />
                  <Btn size="sm" variant={curtain ? 'primary' : 'outline'} aria-pressed={curtain} onClick={toggleCurtain}>
                    {curtain ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
                    {t.curtain}
                  </Btn>
                  <Btn size="sm" variant="outline" onClick={() => setExportOpen(true)}>
                    <Download aria-hidden="true" />
                    {t.exportTactile}
                  </Btn>
                </div>
              </div>
            )}

            <div className="grid gap-4 lg:grid-cols-[minmax(0,64fr)_minmax(0,36fr)]">
              <div className="flex min-w-0 flex-col gap-3">
                {mode === 'study' && <StudyStudio />}
                {mode === 'lab' && labSubMode === 'equations' && <EquationStage />}
                {mode === 'lab' && labSubMode === 'charts' && <ChartStage />}
                {mode === 'lab' && <TransportBar />}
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
      <BlindfoldCurtain />
      <ReadingRulerOverlay />
      <SwitchScanner />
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
