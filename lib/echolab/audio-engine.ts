/**
 * EchoLab sonification engine — real Web Audio synthesis.
 * X → StereoPanner (-1..1), Y → pitch (220–880 Hz), warmed by a low-pass filter.
 */

const PENTATONIC_STEPS = [0, 2, 4, 7, 9]
const MIN_FREQ = 220
const MAX_FREQ = 880

export function valueToFrequency(norm: number, pentatonic: boolean): number {
  const n = Math.min(1, Math.max(0, Number.isFinite(norm) ? norm : 0))
  if (!pentatonic) return MIN_FREQ * Math.pow(2, n * 2)
  const semis = n * 24
  const octave = Math.floor(semis / 12)
  const within = semis - octave * 12
  let best = PENTATONIC_STEPS[0]
  for (const s of [...PENTATONIC_STEPS, 12]) {
    if (Math.abs(s - within) < Math.abs(best - within)) best = s
  }
  return MIN_FREQ * Math.pow(2, (octave * 12 + best) / 12)
}

export type Timbre = 'sine' | 'triangle' | 'bell'

type Listener = (level: { active: boolean; pan: number; freq: number }) => void

class SonificationEngine {
  private ctx: AudioContext | null = null
  private master: GainNode | null = null
  private filter: BiquadFilterNode | null = null
  private voice: {
    osc: OscillatorNode
    sub: OscillatorNode
    gain: GainNode
    panner: StereoPannerNode
  } | null = null
  private listeners = new Set<Listener>()
  private stopTimer: ReturnType<typeof setTimeout> | null = null
  muted = false
  volume = 0.7
  timbre: Timbre = 'triangle'

  get ready() {
    return !!this.ctx && this.ctx.state === 'running'
  }

  /** Must be called from a user gesture to satisfy autoplay policies. */
  async ensure(): Promise<boolean> {
    if (typeof window === 'undefined') return false
    if (!this.ctx) {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      if (!Ctor) return false
      const ctx = new Ctor()
      const master = ctx.createGain()
      master.gain.value = this.volume
      const filter = ctx.createBiquadFilter()
      filter.type = 'lowpass'
      filter.frequency.value = 2400
      filter.Q.value = 0.6
      const comp = ctx.createDynamicsCompressor()
      comp.threshold.value = -18
      comp.ratio.value = 3
      filter.connect(master)
      master.connect(comp)
      comp.connect(ctx.destination)
      this.ctx = ctx
      this.master = master
      this.filter = filter
    }
    if (this.ctx.state === 'suspended') {
      try {
        await this.ctx.resume()
      } catch {
        return false
      }
    }
    return this.ctx.state === 'running'
  }

  subscribe(fn: Listener) {
    this.listeners.add(fn)
    return () => {
      this.listeners.delete(fn)
    }
  }

  private emit(active: boolean, pan: number, freq: number) {
    for (const l of this.listeners) l({ active, pan, freq })
  }

  setVolume(v: number) {
    this.volume = v
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(v, this.ctx.currentTime, 0.05)
  }

  setTimbre(t: Timbre) {
    this.timbre = t
    if (this.voice && this.ctx) {
      this.voice.osc.type = t === 'triangle' ? 'triangle' : 'sine'
      this.voice.sub.frequency.setTargetAtTime(
        t === 'bell' ? this.voice.osc.frequency.value * 2.756 : this.voice.osc.frequency.value / 2,
        this.ctx.currentTime,
        0.025,
      )
    }
  }

  /** Continuous tone that glides to the new pan/pitch — used for scrubbing and sweeps. */
  tone(pan: number, freq: number, { sustainMs = 0 }: { sustainMs?: number } = {}) {
    const ctx = this.ctx
    if (!ctx || !this.filter || this.muted) return
    const now = ctx.currentTime
    const p = Math.max(-1, Math.min(1, pan))
    const subRatio = this.timbre === 'bell' ? 2.756 : 0.5
    if (!this.voice) {
      const osc = ctx.createOscillator()
      osc.type = this.timbre === 'triangle' ? 'triangle' : 'sine'
      const sub = ctx.createOscillator()
      sub.type = 'sine'
      const subGain = ctx.createGain()
      subGain.gain.value = this.timbre === 'sine' ? 0.25 : this.timbre === 'bell' ? 0.18 : 0.35
      const gain = ctx.createGain()
      gain.gain.value = 0
      const panner = ctx.createStereoPanner()
      osc.frequency.value = freq
      sub.frequency.value = freq * subRatio
      osc.connect(gain)
      sub.connect(subGain).connect(gain)
      gain.connect(panner).connect(this.filter)
      osc.start()
      sub.start()
      panner.pan.value = p
      this.voice = { osc, sub, gain, panner }
    }
    const v = this.voice
    v.osc.frequency.setTargetAtTime(freq, now, 0.025)
    v.sub.frequency.setTargetAtTime(freq * subRatio, now, 0.025)
    v.panner.pan.setTargetAtTime(p, now, 0.03)
    v.gain.gain.setTargetAtTime(0.32, now, 0.02)
    this.emit(true, p, freq)
    if (this.stopTimer) clearTimeout(this.stopTimer)
    if (sustainMs > 0) this.stopTimer = setTimeout(() => this.release(), sustainMs)
  }

  release() {
    if (this.stopTimer) clearTimeout(this.stopTimer)
    this.stopTimer = null
    const ctx = this.ctx
    if (!ctx || !this.voice) return
    const v = this.voice
    this.voice = null
    const now = ctx.currentTime
    v.gain.gain.cancelScheduledValues(now)
    v.gain.gain.setTargetAtTime(0, now, 0.04)
    setTimeout(() => {
      try {
        v.osc.stop()
        v.sub.stop()
        v.gain.disconnect()
      } catch {
        /* already stopped */
      }
    }, 300)
    this.emit(false, 0, 0)
  }

  /** Discrete plucked note — bars, nodes, regions. */
  pluck(pan: number, freq: number, durationSec = 0.32) {
    const ctx = this.ctx
    if (!ctx || !this.filter || this.muted) return
    const now = ctx.currentTime
    const osc = ctx.createOscillator()
    osc.type = this.timbre === 'triangle' ? 'triangle' : 'sine'
    osc.frequency.value = freq
    const overtone = ctx.createOscillator()
    overtone.type = 'sine'
    overtone.frequency.value = this.timbre === 'bell' ? freq * 2.756 : freq * 2
    const og = ctx.createGain()
    og.gain.value = this.timbre === 'sine' ? 0.08 : this.timbre === 'bell' ? 0.24 : 0.15
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.exponentialRampToValueAtTime(0.38, now + 0.012)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec)
    const panner = ctx.createStereoPanner()
    panner.pan.value = Math.max(-1, Math.min(1, pan))
    osc.connect(gain)
    overtone.connect(og).connect(gain)
    gain.connect(panner).connect(this.filter)
    osc.start(now)
    overtone.start(now)
    osc.stop(now + durationSec + 0.05)
    overtone.stop(now + durationSec + 0.05)
    this.emit(true, pan, freq)
    setTimeout(() => this.emit(false, pan, freq), durationSec * 1000)
  }

  /** Soft wooden click — axis crossings. */
  click(pan = 0) {
    const ctx = this.ctx
    if (!ctx || !this.master || this.muted) return
    const now = ctx.currentTime
    const len = Math.floor(ctx.sampleRate * 0.04)
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 6)
    const noise = ctx.createBufferSource()
    noise.buffer = buffer
    const band = ctx.createBiquadFilter()
    band.type = 'bandpass'
    band.frequency.value = 1700
    band.Q.value = 4
    const body = ctx.createOscillator()
    body.type = 'sine'
    body.frequency.setValueAtTime(900, now)
    body.frequency.exponentialRampToValueAtTime(420, now + 0.05)
    const bodyGain = ctx.createGain()
    bodyGain.gain.setValueAtTime(0.25, now)
    bodyGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.07)
    const gain = ctx.createGain()
    gain.gain.value = 0.55
    const panner = ctx.createStereoPanner()
    panner.pan.value = Math.max(-1, Math.min(1, pan))
    noise.connect(band).connect(gain)
    body.connect(bodyGain).connect(gain)
    gain.connect(panner).connect(this.master)
    noise.start(now)
    body.start(now)
    body.stop(now + 0.1)
  }

  /** Gentle harmonic chime — peaks, valleys, intersections. */
  chime(pan = 0, kind: 'max' | 'min' | 'intersection' | 'other' = 'other') {
    const ctx = this.ctx
    if (!ctx || !this.master || this.muted) return
    const now = ctx.currentTime
    const base = kind === 'max' ? 1318.5 : kind === 'min' ? 659.25 : kind === 'intersection' ? 987.77 : 1174.66
    const partials = kind === 'intersection' ? [1, 1.25, 1.5] : [1, 1.5, 2.01]
    const panner = ctx.createStereoPanner()
    panner.pan.value = Math.max(-1, Math.min(1, pan))
    panner.connect(this.master)
    partials.forEach((ratio, i) => {
      const osc = ctx.createOscillator()
      osc.type = 'sine'
      osc.frequency.value = base * ratio
      const g = ctx.createGain()
      const start = now + i * 0.045
      g.gain.setValueAtTime(0.0001, start)
      g.gain.exponentialRampToValueAtTime(0.16 / (i + 1), start + 0.01)
      g.gain.exponentialRampToValueAtTime(0.0001, start + 1.1)
      osc.connect(g).connect(panner)
      osc.start(start)
      osc.stop(start + 1.2)
    })
  }

  /** Low "boundary" thud when navigation hits an edge. */
  boundary(pan = 0) {
    const ctx = this.ctx
    if (!ctx || !this.master || this.muted) return
    const now = ctx.currentTime
    const osc = ctx.createOscillator()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(140, now)
    osc.frequency.exponentialRampToValueAtTime(80, now + 0.15)
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.3, now)
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.18)
    const panner = ctx.createStereoPanner()
    panner.pan.value = pan
    osc.connect(g).connect(panner).connect(this.master)
    osc.start(now)
    osc.stop(now + 0.2)
  }

  /** Distinct earcons for Audio STEM Quiz feedback. */
  feedback(correct: boolean) {
    const ctx = this.ctx
    if (!ctx || !this.master || this.muted) return
    const now = ctx.currentTime
    const notes = correct ? [523.25, 659.25, 783.99] : [330, 261.63]
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator()
      osc.type = 'sine'
      osc.frequency.value = freq
      const g = ctx.createGain()
      const start = now + i * 0.09
      g.gain.setValueAtTime(0.0001, start)
      g.gain.exponentialRampToValueAtTime(0.2, start + 0.015)
      g.gain.exponentialRampToValueAtTime(0.0001, start + 0.28)
      osc.connect(g).connect(this.master!)
      osc.start(start)
      osc.stop(start + 0.32)
    })
  }

  /** Warm 3D stereo welcome chord for the IntroGate entrance. */
  welcomeChord() {
    const ctx = this.ctx
    if (!ctx || !this.filter || this.muted) return
    const now = ctx.currentTime
    const notes = [
      { freq: 261.63, pan: -0.75, delay: 0 },
      { freq: 329.63, pan: -0.25, delay: 0.08 },
      { freq: 392.0, pan: 0.25, delay: 0.16 },
      { freq: 523.25, pan: 0.75, delay: 0.24 },
      { freq: 659.25, pan: 0, delay: 0.34 },
    ]
    notes.forEach(({ freq, pan, delay }) => {
      const osc = ctx.createOscillator()
      osc.type = 'triangle'
      osc.frequency.value = freq
      const sub = ctx.createOscillator()
      sub.type = 'sine'
      sub.frequency.value = freq * 2
      const subG = ctx.createGain()
      subG.gain.value = 0.14
      const g = ctx.createGain()
      const start = now + delay
      g.gain.setValueAtTime(0.0001, start)
      g.gain.exponentialRampToValueAtTime(0.22, start + 0.05)
      g.gain.exponentialRampToValueAtTime(0.0001, start + 1.35)
      const panner = ctx.createStereoPanner()
      panner.pan.value = pan
      osc.connect(g)
      sub.connect(subG).connect(g)
      g.connect(panner).connect(this.filter!)
      osc.start(start)
      sub.start(start)
      osc.stop(start + 1.45)
      sub.stop(start + 1.45)
      this.emit(true, pan, freq)
      setTimeout(() => this.emit(false, 0, 0), (delay + 1.1) * 1000)
    })
  }
}

let engine: SonificationEngine | null = null
export function getAudioEngine() {
  if (!engine) engine = new SonificationEngine()
  return engine
}
export type { SonificationEngine }
