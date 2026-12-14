'use client'

import { useEffect, useRef, useState } from 'react'
import { AlertCircle, ImageUp, KeyRound, LineChart, Loader2, Sparkles, X } from 'lucide-react'
import { analyzeLocally, analyzeWithGemini, toDiagram } from '@/lib/echolab/vision'
import type { Localized } from '@/lib/echolab/i18n'
import { cn } from '@/lib/utils'
import { Btn, Field, inputClass, Panel } from './ui'
import { useStore } from './store'

const KEY_STORAGE = 'echolab:gemini'

async function fileToDataUrl(file: File, maxSide = 1400): Promise<string> {
  const raw = await new Promise<string>((res, rej) => {
    const r = new FileReader()
    r.onload = () => res(String(r.result))
    r.onerror = rej
    r.readAsDataURL(file)
  })
  const img = new Image()
  img.src = raw
  await img.decode()
  const scale = Math.min(1, maxSide / Math.max(img.width, img.height))
  const c = document.createElement('canvas')
  c.width = Math.round(img.width * scale)
  c.height = Math.round(img.height * scale)
  c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
  return c.toDataURL('image/jpeg', 0.88)
}

function SettingsDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useStore()
  const ref = useRef<HTMLDialogElement>(null)
  const [key, setKey] = useState('')
  const [model, setModel] = useState('gemini-2.5-flash')

  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) {
      try {
        const saved = JSON.parse(sessionStorage.getItem(KEY_STORAGE) ?? '{}')
        setKey(saved.key ?? '')
        setModel(saved.model ?? 'gemini-2.5-flash')
      } catch {
        /* ignore */
      }
      d.showModal()
    }
    if (!open && d.open) d.close()
  }, [open])

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      aria-labelledby="ai-settings-title"
      className="m-auto w-[min(92vw,28rem)] rounded-xl border border-border bg-card p-0 text-foreground backdrop:bg-curtain/70"
    >
      <form
        method="dialog"
        className="flex flex-col gap-4 p-5"
        onSubmit={() => {
          if (key.trim()) sessionStorage.setItem(KEY_STORAGE, JSON.stringify({ key: key.trim(), model: model.trim() || 'gemini-2.5-flash' }))
          else sessionStorage.removeItem(KEY_STORAGE)
        }}
      >
        <div className="flex items-center justify-between gap-2">
          <h2 id="ai-settings-title" className="flex items-center gap-2 text-lg font-semibold">
            <KeyRound className="size-5 text-primary" aria-hidden="true" />
            {t.aiSettings}
          </h2>
          <Btn size="sm" variant="ghost" aria-label={t.close} onClick={() => ref.current?.close()}>
            <X aria-hidden="true" />
          </Btn>
        </div>
        <Field label={t.geminiKey} htmlFor="gemini-key" hint={t.geminiKeyHelp}>
          <input id="gemini-key" type="password" autoComplete="off" dir="ltr" className={inputClass} value={key} onChange={(e) => setKey(e.target.value)} placeholder="AIza…" />
        </Field>
        <Field label="Model" htmlFor="gemini-model">
          <input id="gemini-model" dir="ltr" className={inputClass} value={model} onChange={(e) => setModel(e.target.value)} />
        </Field>
        <div className="flex flex-wrap justify-end gap-2">
          <Btn
            onClick={() => {
              setKey('')
              sessionStorage.removeItem(KEY_STORAGE)
            }}
          >
            {t.clear}
          </Btn>
          <Btn onClick={() => ref.current?.close()}>{t.cancel}</Btn>
          <Btn type="submit" variant="primary">
            {t.save}
          </Btn>
        </div>
      </form>
    </dialog>
  )
}

export function DiagramControls() {
  const { diagrams, diagram, setDiagramId, addDiagram, addDataset, setMode, setLabSubMode, regionId, setRegionId, t, lang, announce } = useStore()
  const [image, setImage] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [dragOver, setDragOver] = useState(false)
  const [visionNotice, setVisionNotice] = useState<'fallback' | 'gemini_error' | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const onFile = async (file?: File) => {
    if (!file || !file.type.startsWith('image/')) return
    setImage(await fileToDataUrl(file))
    setVisionNotice(null)
  }

  const analyze = async () => {
    if (!image) return
    setBusy(true)
    setVisionNotice(null)
    announce(t.analyzing)
    let saved: { key?: string; model?: string } = {}
    try {
      saved = JSON.parse(sessionStorage.getItem(KEY_STORAGE) ?? '{}')
    } catch {
      /* ignore */
    }
    let raw: unknown = null
    let source: Localized = { en: 'On-device analyzer', ar: 'محلّل على الجهاز' }
    let geminiFailed = false

    try {
      if (saved.key) {
        raw = await analyzeWithGemini(image, saved.key, saved.model || 'gemini-2.5-flash')
        source = { en: 'Google Gemini (your key)', ar: 'Google Gemini (مفتاحك)' }
      }
    } catch (e) {
      geminiFailed = true
      console.warn('[echolab] Gemini failed, trying gateway', e)
    }

    if (!raw) {
      try {
        const res = await fetch('/api/vision', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ image }) })
        if (res.ok) {
          raw = await res.json()
          source = { en: 'Vercel AI Gateway', ar: 'بوابة Vercel AI' }
        }
      } catch {
        /* offline */
      }
    }

    if (!raw) {
      raw = await analyzeLocally(image)
      source = { en: 'On-device analyzer', ar: 'محلّل على الجهاز' }
      setVisionNotice(geminiFailed ? 'gemini_error' : 'fallback')
    }

    const d = toDiagram(raw, image, source)
    addDiagram(d)
    setBusy(false)
    const noticeMsg = !raw ? '' : geminiFailed ? `${t.visionGeminiErrorNotice} ` : source.en === 'On-device analyzer' ? `${t.visionFallbackNotice} ` : ''
    announce(`${noticeMsg}${d.title[lang]}. ${d.summary[lang]}`)
  }

  return (
    <>
      <Panel title={t.diagrams} id="diag-presets">
        <div className="flex flex-col gap-2">
          {diagrams.map((d) => (
            <button
              key={d.id}
              type="button"
              aria-pressed={diagram.id === d.id}
              onClick={() => {
                setDiagramId(d.id)
                announce(`${d.title[lang]}. ${d.summary[lang]}`)
              }}
              className={cn(
                'flex items-center justify-between gap-2 rounded-lg border px-3 py-2.5 text-start text-sm transition-colors',
                diagram.id === d.id ? 'border-primary bg-primary/10' : 'border-border hover:bg-muted',
              )}
            >
              <span className="font-medium text-foreground">{d.title[lang]}</span>
              <span className="text-xs text-muted-foreground">{d.subject[lang]}</span>
            </button>
          ))}
        </div>
      </Panel>

      <Panel title={t.regions} id="diag-regions">
        <ul className="flex flex-wrap gap-1.5">
          {diagram.regions.map((r) => (
            <li key={r.id}>
              <button
                type="button"
                aria-pressed={regionId === r.id}
                onClick={() => {
                  setRegionId(r.id)
                  announce(`${r.name[lang]}. ${r.desc[lang]}`)
                }}
                className={cn(
                  'rounded-md border px-2 py-1 text-xs',
                  regionId === r.id ? 'border-primary text-primary' : 'border-border text-foreground hover:border-primary',
                )}
              >
                {r.name[lang]}
              </button>
            </li>
          ))}
        </ul>
        {diagram.source && (
          <p className="text-xs text-muted-foreground">
            {t.analysisSource}: {diagram.source[lang]}
          </p>
        )}
        {diagram.series && (
          <Btn
            size="sm"
            onClick={() => {
              addDataset({
                id: `trace-${diagram.id}`,
                title: diagram.title,
                type: 'line',
                unit: '',
                yLabel: { en: 'Relative height', ar: 'الارتفاع النسبي' },
                points: diagram.series!.map((v, i) => ({ label: String(i + 1), value: +(v * 100).toFixed(1) })),
              })
              setMode('lab')
              setLabSubMode('charts')
            }}
          >
            <LineChart aria-hidden="true" />
            {t.openAsChart}
          </Btn>
        )}
      </Panel>

      <Panel title={t.uploadDiagram} id="diag-upload">
        <button
          type="button"
          aria-label={image ? t.changeUploadedImage : t.dropHere}
          onClick={() => fileRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault()
            setDragOver(true)
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault()
            setDragOver(false)
            void onFile(e.dataTransfer.files[0])
          }}
          className={cn(
            'flex min-h-28 flex-col items-center justify-center gap-2 overflow-hidden rounded-lg border-2 border-dashed p-3 text-sm text-muted-foreground transition-colors',
            dragOver ? 'border-primary bg-primary/10' : 'border-border hover:border-primary',
          )}
        >
          {image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={image} alt={t.changeUploadedImage} className="max-h-32 rounded object-contain" />
          ) : (
            <>
              <ImageUp className="size-6" aria-hidden="true" />
              {t.dropHere}
            </>
          )}
        </button>
        <input ref={fileRef} type="file" accept="image/*" className="sr-only" tabIndex={-1} aria-hidden="true" onChange={(e) => void onFile(e.target.files?.[0])} />
        <div className="flex gap-2">
          <Btn variant="primary" className="flex-1" disabled={!image || busy} onClick={analyze}>
            {busy ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Sparkles aria-hidden="true" />}
            {busy ? t.analyzing : t.analyze}
          </Btn>
          <Btn aria-label={t.aiSettings} onClick={() => setSettingsOpen(true)}>
            <KeyRound aria-hidden="true" />
          </Btn>
        </div>
        {visionNotice && (
          <div role="status" className="flex flex-col gap-2 rounded-lg border border-primary/50 bg-primary/10 p-3 text-xs leading-relaxed text-foreground">
            <div className="flex items-start gap-2">
              <AlertCircle className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
              <p>{visionNotice === 'gemini_error' ? t.visionGeminiErrorNotice : t.visionFallbackNotice}</p>
            </div>
            <div className="flex justify-end">
              <Btn size="sm" onClick={() => setSettingsOpen(true)}>
                <KeyRound aria-hidden="true" />
                {t.aiSettings}
              </Btn>
            </div>
          </div>
        )}
      </Panel>
      <SettingsDialog open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </>
  )
}
