'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { Download, Printer, X } from 'lucide-react'
import { DEFAULT_TACTILE_OPTIONS, downloadSvg, tactileSvg, type TactileOptions } from '@/lib/echolab/tactile'
import { Btn, Segmented } from './ui'
import { useStore } from './store'
import { useSnapshot } from './use-snapshot'

export function TactileExportModal() {
  const { t, mode, exportOpen, setExportOpen, announce } = useStore()
  const snapshot = useSnapshot()
  const ref = useRef<HTMLDialogElement>(null)
  const [opts, setOpts] = useState<TactileOptions>(DEFAULT_TACTILE_OPTIONS)

  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (exportOpen && !d.open) d.showModal()
    if (!exportOpen && d.open) d.close()
  }, [exportOpen])

  const svg = useMemo(() => (exportOpen ? tactileSvg(snapshot, opts) : ''), [exportOpen, snapshot, opts])
  const previewSrc = useMemo(() => (svg ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}` : ''), [svg])

  const handlePrint = () => {
    if (!svg) return
    const win = window.open('', '_blank', 'width=1000,height=800')
    if (!win) return
    win.document.write(
      `<!doctype html><html><head><title>${t.tactilePreviewTitle}</title><style>body{margin:0;display:flex;justify-content:center;align-items:center;min-height:100vh;background:#fff}svg{max-width:100%;height:auto}</style></head><body>${svg}</body></html>`,
    )
    win.document.close()
    win.focus()
    setTimeout(() => win.print(), 200)
  }

  return (
    <dialog
      ref={ref}
      onClose={() => setExportOpen(false)}
      aria-labelledby="tactile-modal-title"
      className="m-auto max-h-[92dvh] w-[min(94vw,46rem)] overflow-y-auto rounded-xl border border-border bg-card p-0 text-foreground backdrop:bg-curtain/75"
    >
      <div className="flex flex-col gap-4 p-5">
        <div className="flex items-center justify-between gap-3 border-b border-border pb-3">
          <h2 id="tactile-modal-title" className="text-lg font-semibold">
            {t.tactilePreviewTitle}
          </h2>
          <Btn size="sm" variant="ghost" aria-label={t.close} onClick={() => setExportOpen(false)}>
            <X aria-hidden="true" />
          </Btn>
        </div>

        <div className="overflow-hidden rounded-xl border border-border bg-white p-2">
          {previewSrc && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={previewSrc} alt={t.tactilePreviewTitle} className="mx-auto max-h-[48dvh] w-auto object-contain" />
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="flex items-center justify-between gap-2 rounded-lg border border-border bg-background/60 px-3 py-2">
            <span className="text-xs font-medium text-foreground">{t.paperSize}</span>
            <Segmented<'a4' | 'letter'>
              label={t.paperSize}
              value={opts.paper}
              onChange={(paper) => setOpts((o) => ({ ...o, paper }))}
              options={[
                { value: 'a4', label: t.paperA4 },
                { value: 'letter', label: t.paperLetter },
              ]}
            />
          </div>
          <div className="flex items-center justify-between gap-2 rounded-lg border border-border bg-background/60 px-3 py-2">
            <span className="text-xs font-medium text-foreground">{t.markerSize}</span>
            <Segmented<'standard' | 'large'>
              label={t.markerSize}
              value={opts.markerSize}
              onChange={(markerSize) => setOpts((o) => ({ ...o, markerSize }))}
              options={[
                { value: 'standard', label: t.markerStandard },
                { value: 'large', label: t.markerLarge },
              ]}
            />
          </div>
          <label className="flex cursor-pointer items-center justify-between gap-2 rounded-lg border border-border bg-background/60 px-3 py-2 text-xs font-medium">
            <span>{t.showGrid}</span>
            <input type="checkbox" checked={opts.showGrid} onChange={(e) => setOpts((o) => ({ ...o, showGrid: e.target.checked }))} className="size-4 accent-primary" />
          </label>
          <label className="flex cursor-pointer items-center justify-between gap-2 rounded-lg border border-border bg-background/60 px-3 py-2 text-xs font-medium">
            <span>{t.showLabels}</span>
            <input type="checkbox" checked={opts.showLabels} onChange={(e) => setOpts((o) => ({ ...o, showLabels: e.target.checked }))} className="size-4 accent-primary" />
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border pt-3">
          <Btn onClick={() => setExportOpen(false)}>{t.cancel}</Btn>
          <Btn onClick={handlePrint}>
            <Printer aria-hidden="true" />
            {t.printTactile}
          </Btn>
          <Btn
            variant="primary"
            onClick={() => {
              downloadSvg(`echolab-${mode}-tactile.svg`, svg)
              announce(t.exported)
            }}
          >
            <Download aria-hidden="true" />
            {t.downloadSvg}
          </Btn>
        </div>
      </div>
    </dialog>
  )
}
