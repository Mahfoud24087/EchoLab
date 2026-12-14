'use client'

import { useEffect } from 'react'
import { useStore } from './store'

export function PwaRegister() {
  const { setSwReady } = useStore()

  useEffect(() => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return
    navigator.serviceWorker
      .register('/sw.js')
      .then(() => setSwReady(true))
      .catch(() => {
        /* ignore registration failure in restricted environments */
      })
  }, [setSwReady])

  return null
}
