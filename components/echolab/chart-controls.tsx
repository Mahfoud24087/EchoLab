'use client'

import { useRef, useState } from 'react'
import { ChevronDown, ChevronUp, Upload } from 'lucide-react'
import { parseCsv } from '@/lib/echolab/charts'
import { cn } from '@/lib/utils'
import { Btn, Field, Panel, Segmented } from './ui'
import { useStore } from './store'

export function ChartControls() {
  const { datasets, dataset, setDatasetId, addDataset, t, lang, announce } = useStore()
  const [csv, setCsv] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [showCsv, setShowCsv] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  const load = (text: string, title: string | { en: string; ar: string }) => {
    const points = parseCsv(text)
    if (!points) {
      setError(t.csvError)
      announce(t.csvError)
      return
    }
    const localizedTitle = typeof title === 'string' ? { en: title, ar: title } : title
    setError(null)
    addDataset({
      id: `csv-${Date.now()}`,
      title: localizedTitle,
      type: points.length > 14 ? 'line' : 'bar',
      unit: '',
      yLabel: { en: 'Value', ar: 'القيمة' },
      points,
    })
    announce(`${t.datasetLoaded}: ${localizedTitle[lang]}, ${points.length}`)
  }

  return (
    <>
      <Panel title={t.presets} id="chart-presets">
        <div className="flex flex-col gap-2">
          {datasets.map((d) => (
            <button
              key={d.id}
              type="button"
              aria-pressed={dataset.id === d.id}
              onClick={() => {
                setDatasetId(d.id)
                announce(d.title[lang])
              }}
              className={cn(
                'flex items-center justify-between gap-2 rounded-lg border px-3 py-2.5 text-start text-sm transition-colors',
                dataset.id === d.id ? 'border-primary bg-primary/10 text-foreground' : 'border-border text-foreground hover:bg-muted',
              )}
            >
              <span className="font-medium">{d.title[lang]}</span>
              <span className="font-mono text-xs text-muted-foreground">{d.points.length}</span>
            </button>
          ))}
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm text-muted-foreground">{t.chartType}</span>
          <Segmented
            label={t.chartType}
            value={dataset.type}
            options={[
              { value: 'line', label: t.line },
              { value: 'bar', label: t.bar },
            ]}
            onChange={(type) => addDataset({ ...dataset, type })}
          />
        </div>
      </Panel>

      <Panel title={t.loadCsv} id="chart-csv">
        <Btn size="sm" variant="outline" onClick={() => setShowCsv((s) => !s)} aria-expanded={showCsv}>
          {showCsv ? <ChevronUp aria-hidden="true" /> : <ChevronDown aria-hidden="true" />}
          {t.customize}
        </Btn>
        {showCsv && (
          <>
            <Field label={t.pasteCsv} htmlFor="csv-input" hint={error ?? undefined}>
              <textarea
                id="csv-input"
                dir="ltr"
                rows={5}
                value={csv}
                aria-invalid={!!error}
                onChange={(e) => setCsv(e.target.value)}
                placeholder={'Jan,12\nFeb,18\nMar,9'}
                className="w-full rounded-lg border border-input bg-background px-3 py-2 font-mono text-sm leading-relaxed text-foreground placeholder:text-muted-foreground"
              />
            </Field>
            <div className="flex gap-2">
              <Btn variant="primary" className="flex-1" onClick={() => load(csv, { en: 'Pasted data', ar: 'بيانات ملصقة' })} disabled={!csv.trim()}>
                {t.loadCsv}
              </Btn>
              <Btn onClick={() => fileRef.current?.click()}>
                <Upload aria-hidden="true" />
                {t.uploadCsv}
              </Btn>
              <input
                ref={fileRef}
                type="file"
                accept=".csv,text/csv,text/plain"
                className="sr-only"
                tabIndex={-1}
                aria-hidden="true"
                onChange={async (e) => {
                  const file = e.target.files?.[0]
                  if (!file) return
                  if (file.size > 1_000_000) {
                    setError(t.csvError)
                    return
                  }
                  load(await file.text(), file.name.replace(/\.[^.]+$/, ''))
                  e.target.value = ''
                }}
              />
            </div>
          </>
        )}
      </Panel>
    </>
  )
}
