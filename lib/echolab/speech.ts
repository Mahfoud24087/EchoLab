import type { Lang } from './i18n'

let cachedVoices: SpeechSynthesisVoice[] = []
let activeAudio: HTMLAudioElement | null = null
let activeAbort: AbortController | null = null
let speakSeq = 0
const audioCache = new Map<string, string>()
const MAX_CACHE = 40
const stateListeners = new Set<(speaking: boolean) => void>()

function emitSpeaking(speaking: boolean) {
  for (const fn of stateListeners) fn(speaking)
}

export function subscribeSpeaking(fn: (speaking: boolean) => void) {
  stateListeners.add(fn)
  return () => {
    stateListeners.delete(fn)
  }
}

function loadVoices() {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return []
  const v = window.speechSynthesis.getVoices()
  if (v.length) cachedVoices = v
  return cachedVoices
}

if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  loadVoices()
  window.speechSynthesis.addEventListener?.('voiceschanged', loadVoices)
}

export function speechSupported() {
  return typeof window !== 'undefined' && ('Audio' in window || 'speechSynthesis' in window)
}

function browserSpeak(text: string, lang: Lang, rate: number) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    emitSpeaking(false)
    return
  }
  const synth = window.speechSynthesis
  synth.cancel()
  const utter = new SpeechSynthesisUtterance(text)
  const tag = lang === 'ar' ? 'ar-SA' : 'en-US'
  utter.lang = tag
  utter.rate = rate
  const voices = loadVoices()
  const voice =
    voices.find((v) => v.lang === tag) ?? voices.find((v) => v.lang.toLowerCase().startsWith(lang))
  if (voice) utter.voice = voice
  utter.onend = () => emitSpeaking(false)
  utter.onerror = () => emitSpeaking(false)
  emitSpeaking(true)
  synth.speak(utter)
}

function playBlobUrl(url: string, rate: number, seq: number): Promise<boolean> {
  return new Promise((resolve) => {
    if (seq !== speakSeq) return resolve(true)
    const audio = new Audio(url)
    audio.playbackRate = rate
    activeAudio = audio
    audio.onended = () => {
      if (activeAudio === audio) activeAudio = null
      if (seq === speakSeq) emitSpeaking(false)
      resolve(true)
    }
    audio.onerror = () => {
      if (activeAudio === audio) activeAudio = null
      resolve(false)
    }
    emitSpeaking(true)
    audio.play().catch(() => {
      if (activeAudio === audio) activeAudio = null
      resolve(false)
    })
  })
}

export function stopSpeaking() {
  speakSeq++
  if (activeAbort) {
    activeAbort.abort()
    activeAbort = null
  }
  if (activeAudio) {
    try {
      activeAudio.pause()
      activeAudio.currentTime = 0
    } catch {
      /* ignore */
    }
    activeAudio = null
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel()
  }
  emitSpeaking(false)
}

export async function speak(
  text: string,
  lang: Lang,
  { interrupt = true, rate = 1.05, preferNeural = true }: { interrupt?: boolean; rate?: number; preferNeural?: boolean } = {},
) {
  if (typeof window === 'undefined' || !text.trim()) return
  window.dispatchEvent(new CustomEvent('echolab:stop-echocast'))
  const clean = text.replace(/\*{1,3}|#{1,6}\s?|`/g, '').trim().slice(0, 1200)
  if (!clean) return
  const clampedRate = Math.min(1.6, Math.max(0.6, rate))
  if (interrupt) stopSpeaking()
  const seq = speakSeq
  emitSpeaking(true)

  const cacheKey = `${lang}:${clean}`
  const cachedUrl = audioCache.get(cacheKey)
  if (cachedUrl && preferNeural) {
    const ok = await playBlobUrl(cachedUrl, clampedRate, seq)
    if (ok || seq !== speakSeq) return
  }

  if (preferNeural && navigator.onLine) {
    const ctrl = new AbortController()
    activeAbort = ctrl
    try {
      const res = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: clean, lang }),
        signal: ctrl.signal,
      })
      if (seq !== speakSeq) return
      if (res.ok) {
        const blob = await res.blob()
        if (blob.size > 100) {
          const url = URL.createObjectURL(blob)
          if (audioCache.size >= MAX_CACHE) {
            const oldestKey = audioCache.keys().next().value
            if (oldestKey) {
              const oldUrl = audioCache.get(oldestKey)
              audioCache.delete(oldestKey)
              if (oldUrl) URL.revokeObjectURL(oldUrl)
            }
          }
          audioCache.set(cacheKey, url)
          const ok = await playBlobUrl(url, clampedRate, seq)
          if (ok || seq !== speakSeq) return
        }
      }
    } catch {
      if (ctrl.signal.aborted || seq !== speakSeq) return
    } finally {
      if (activeAbort === ctrl) activeAbort = null
    }
  }

  if (seq === speakSeq) {
    browserSpeak(clean, lang, clampedRate)
  } else {
    emitSpeaking(false)
  }
}
