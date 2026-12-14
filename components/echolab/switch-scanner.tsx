'use client'

import { useEffect, useRef, useState } from 'react'
import { Hand } from 'lucide-react'
import { useStore } from './store'

function getScannableElements(): HTMLElement[] {
  const nodes = Array.from(
    document.querySelectorAll<HTMLElement>(
      'button:not(:disabled), [role="tab"]:not([aria-disabled="true"]), a[href], input:not(:disabled):not([type="hidden"])',
    ),
  )
  return nodes.filter((el) => {
    if (el.dataset.switchIgnore === 'true') return false
    const rect = el.getBoundingClientRect()
    return rect.width > 0 && rect.height > 0 && rect.bottom > 0 && rect.top < window.innerHeight
  })
}

export function SwitchScanner() {
  const { switchScan, setSwitchScan, lang, announce } = useStore()
  const [idx, setIdx] = useState(0)
  const [box, setBox] = useState<{ top: number; left: number; width: number; height: number } | null>(null)
  const activeElRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    if (!switchScan) {
      setBox(null)
      activeElRef.current = null
      return
    }

    const updateHighlight = (targetIdx: number) => {
      const list = getScannableElements()
      if (list.length === 0) {
        setBox(null)
        activeElRef.current = null
        return
      }
      const safeIdx = ((targetIdx % list.length) + list.length) % list.length
      const el = list[safeIdx]
      activeElRef.current = el
      const rect = el.getBoundingClientRect()
      setBox({ top: rect.top - 3, left: rect.left - 3, width: rect.width + 6, height: rect.height + 6 })
    }

    updateHighlight(idx)
    const timer = setInterval(() => {
      setIdx((prev) => {
        const next = prev + 1
        updateHighlight(next)
        return next
      })
    }, 1600)

    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA') return
      if (e.key === ' ' || e.key === 'Enter') {
        if (activeElRef.current) {
          e.preventDefault()
          const label = activeElRef.current.getAttribute('aria-label') || activeElRef.current.innerText?.trim() || 'button'
          announce(lang === 'ar' ? `تم اختيار: ${label}` : `Selected: ${label}`, { speak: false })
          activeElRef.current.click()
        }
      } else if (e.key === 'Escape') {
        setSwitchScan(false)
      }
    }

    window.addEventListener('keydown', onKey)
    return () => {
      clearInterval(timer)
      window.removeEventListener('keydown', onKey)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [switchScan, lang])

  if (!switchScan) return null

  return (
    <>
      {box && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed z-50 rounded-xl border-2 border-cyan-400 shadow-[0_0_20px_rgba(34,211,238,0.65)] transition-all duration-150"
          style={{ top: box.top, left: box.left, width: box.width, height: box.height }}
        />
      )}
      <div className="fixed bottom-4 start-1/2 z-50 flex -translate-x-1/2 items-center gap-3 rounded-full border border-cyan-400/50 bg-card/95 px-4 py-2 text-xs font-medium text-foreground shadow-xl backdrop-blur">
        <Hand className="size-4 text-cyan-400" aria-hidden="true" />
        <span>
          {lang === 'ar'
            ? 'المسح التلقائي نشط · اضغط Space لاختيار العنصر'
            : 'Switch Scan Active · Press Space to Select'}
        </span>
        <button
          type="button"
          data-switch-ignore="true"
          onClick={() => setSwitchScan(false)}
          className="rounded-full border border-border bg-muted px-2.5 py-0.5 text-[11px] hover:bg-background"
        >
          {lang === 'ar' ? 'إيقاف' : 'Off'}
        </button>
      </div>
    </>
  )
}
