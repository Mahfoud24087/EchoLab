'use client'

import { useEffect, useState } from 'react'
import { ChevronDown, ChevronUp } from 'lucide-react'
import { EQUATION_PRESETS, landmarkLabel } from '@/lib/echolab/equations'
import { getAudioEngine } from '@/lib/echolab/audio-engine'
import { cn } from '@/lib/utils'
import { Btn, Field, inputClass, Panel } from './ui'
import { useStore } from './store'

export function EquationControls() {
  const { equation, setEquation, fError, gError, t, lang, landmarks, setEqCursor, announce, unlockAudio } = useStore()
  const [draft, setDraft] = useState(equation)
  const [showCustom, setShowCustom] = useState(false)
  useEffect(() => setDraft(equation), [equation])

  const apply = () => {
    const xMin = Number(draft.xMin)
    const xMax = Number(draft.xMax)
    if (!Number.isFinite(xMin) || !Number.isFinite(xMax) || xMax <= xMin) return
    setEquation({ ...draft, xMin, xMax, presetId: null })
    setEqCursor({ x: xMin, series: 'f' })
  }

  return (
    <>
      <Panel title={t.presets} id="eq-presets">
        <div className="flex flex-col gap-2">
          {EQUATION_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              aria-pressed={equation.presetId === p.id}
              onClick={() => {
                setEquation({ fExpr: p.f, gExpr: p.g, xMin: p.xMin, xMax: p.xMax, presetId: p.id })
                setEqCursor({ x: p.xMin, series: 'f' })
                announce(p.title[lang])
              }}
              className={cn(
                'flex flex-col items-start gap-0.5 rounded-lg border px-3 py-2.5 text-start transition-colors',
                equation.presetId === p.id ? 'border-primary bg-primary/10' : 'border-border hover:bg-muted',
              )}
            >
              <span className="text-sm font-medium text-foreground">{p.title[lang]}</span>
              <span dir="ltr" className="font-mono text-xs text-muted-foreground">
                f = {p.f}
                {p.g && `  ·  g = ${p.g}`}
              </span>
            </button>
          ))}
        </div>
      </Panel>

      <Panel title={t.custom} id="eq-custom">
        <Btn size="sm" variant="outline" onClick={() => setShowCustom((s) => !s)} aria-expanded={showCustom}>
          {showCustom ? <ChevronUp aria-hidden="true" /> : <ChevronDown aria-hidden="true" />}
          {t.customize}
        </Btn>
        {showCustom && (
          <form
            className="flex flex-col gap-3"
            onSubmit={(e) => {
              e.preventDefault()
              apply()
            }}
          >
            <Field label={t.primaryCurve} htmlFor="f-expr" hint={fError ?? undefined}>
              <input
                id="f-expr"
                dir="ltr"
                className={inputClass}
                value={draft.fExpr}
                aria-invalid={!!fError}
                spellCheck={false}
                onChange={(e) => setDraft({ ...draft, fExpr: e.target.value })}
              />
            </Field>
            <Field label={t.secondaryCurve} htmlFor="g-expr" hint={gError ?? undefined}>
              <input
                id="g-expr"
                dir="ltr"
                className={inputClass}
                value={draft.gExpr}
                aria-invalid={!!gError}
                spellCheck={false}
                placeholder="e.g. cos(x)"
                onChange={(e) => setDraft({ ...draft, gExpr: e.target.value })}
              />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label={t.xMin} htmlFor="x-min">
                <input id="x-min" type="number" dir="ltr" className={inputClass} value={draft.xMin} onChange={(e) => setDraft({ ...draft, xMin: e.target.value as unknown as number })} />
              </Field>
              <Field label={t.xMax} htmlFor="x-max">
                <input id="x-max" type="number" dir="ltr" className={inputClass} value={draft.xMax} onChange={(e) => setDraft({ ...draft, xMax: e.target.value as unknown as number })} />
              </Field>
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">{t.supportedFns}</p>
            <Btn type="submit" variant="primary">
              {t.apply}
            </Btn>
          </form>
        )}
      </Panel>

      <Panel title={t.landmarks} id="eq-landmarks">
        {landmarks.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t.noLandmarks}</p>
        ) : (
          <ul className="flex max-h-48 flex-wrap gap-1.5 overflow-y-auto">
            {landmarks.map((l) => (
              <li key={l.id}>
                <button
                  type="button"
                  className="rounded-md border border-border px-2 py-1 font-mono text-xs text-foreground hover:border-primary hover:text-primary"
                  onClick={async () => {
                    await unlockAudio()
                    const series = l.series === 'both' ? 'f' : l.series
                    setEqCursor({ x: l.x, series })
                    getAudioEngine().chime(((l.x - equation.xMin) / (equation.xMax - equation.xMin)) * 2 - 1, l.kind === 'max' || l.kind === 'min' || l.kind === 'intersection' ? l.kind : 'other')
                    announce(landmarkLabel(l, t, lang))
                  }}
                >
                  {landmarkLabel(l, t, lang)}
                </button>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </>
  )
}
