'use client'

import { useEffect, useState } from 'react'
import { useStore } from './store'

export function ReadingRulerOverlay() {
  const { readingRuler } = useStore()
  const [y, setY] = useState(260)

  useEffect(() => {
    if (!readingRuler) return
    const onMove = (e: PointerEvent) => {
      setY(e.clientY)
    }
    const onFocus = (e: FocusEvent) => {
      const target = e.target
      if (target instanceof HTMLElement) {
        const rect = target.getBoundingClientRect()
        if (rect.height > 0) setY(rect.top + rect.height / 2)
      }
    }
    window.addEventListener('pointermove', onMove, { passive: true })
    window.addEventListener('focusin', onFocus, { passive: true })
    return () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('focusin', onFocus)
    }
  }, [readingRuler])

  if (!readingRuler) return null

  const bandHalf = 26
  const topHeight = Math.max(0, y - bandHalf)
  const bottomTop = y + bandHalf

  return (
    <div className="pointer-events-none fixed inset-0 z-40" aria-hidden="true">
      <div className="absolute inset-x-0 top-0 bg-black/45 transition-[height] duration-75" style={{ height: topHeight }} />
      <div
        className="absolute inset-x-0 border-y-2 border-amber-400/75 bg-amber-400/5 shadow-[0_0_24px_rgba(245,158,11,0.18)]"
        style={{ top: topHeight, height: bandHalf * 2 }}
      />
      <div className="absolute inset-x-0 bottom-0 bg-black/45" style={{ top: bottomTop }} />
    </div>
  )
}
