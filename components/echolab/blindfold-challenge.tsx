'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowRight, CheckCircle2, Eye, EyeOff, Headphones, Play, RotateCcw, Timer, Trophy, X } from 'lucide-react'
import { getAudioEngine, valueToFrequency } from '@/lib/echolab/audio-engine'
import { cn } from '@/lib/utils'
import { useStore } from './store'
import { Btn } from './ui'

interface ChallengeRound {
  id: string
  formula: string
  fn: (x: number) => number
  xMin: number
  xMax: number
  prompt: { en: string; ar: string }
  options: { en: string; ar: string }[]
  correctIndex: number
  revealNote: { en: string; ar: string }
}

const ROUNDS: ChallengeRound[] = [
  {
    id: 'parabola',
    formula: 'f(x) = 0.25x² − 2',
    fn: (x) => 0.25 * x * x - 2,
    xMin: -4,
    xMax: 4,
    prompt: {
      en: 'Eyes closed: where is the lowest point (valley) of this curve?',
      ar: 'بعينين مغمضتين: أين تقع أدنى نقطة (القاع) في هذا المنحنى؟',
    },
    options: [
      { en: 'Far left', ar: 'أقصى اليسار' },
      { en: 'Center (middle)', ar: 'في المنتصف' },
      { en: 'Far right', ar: 'أقصى اليمين' },
      { en: 'Flat constant line', ar: 'خط أفقي ثابت' },
    ],
    correctIndex: 1,
    revealNote: {
      en: 'Pitch started high in your left ear, dipped to its lowest note dead-center, then rose symmetrically in your right ear.',
      ar: 'بدأت النغمة مرتفعة في الأذن اليسرى، وهبطت لأدنى درجة في المنتصف تماماً، ثم ارتفعت بتماثل في الأذن اليمنى.',
    },
  },
  {
    id: 'linear-rise',
    formula: 'f(x) = 0.6x',
    fn: (x) => 0.6 * x,
    xMin: -4,
    xMax: 4,
    prompt: {
      en: 'What overall trend did you hear from left ear to right ear?',
      ar: 'ما الاتجاه العام الذي سمعته من الأذن اليسرى إلى اليمنى؟',
    },
    options: [
      { en: 'Steadily rising', ar: 'صعود مستمر وثابت' },
      { en: 'Steadily falling', ar: 'هبوط مستمر وثابت' },
      { en: 'Peak in the center', ar: 'قمة مرتفعة في المنتصف' },
      { en: 'Flat horizontal line', ar: 'خط أفقي بلا تغيّر' },
    ],
    correctIndex: 0,
    revealNote: {
      en: 'A smooth, constant climb in pitch from left to right ear encodes a positive linear slope.',
      ar: 'ارتفاع النغمة بسلاسة وثبات من اليسار إلى اليمين يمثّل خطاً مستقيماً ذا ميل موجب.',
    },
  },
  {
    id: 'sine-wave',
    formula: 'f(x) = sin(x)',
    fn: (x) => Math.sin(x),
    xMin: -Math.PI,
    xMax: Math.PI,
    prompt: {
      en: 'Which shape matches the spatial sound sweep you heard?',
      ar: 'أي شكل رياضي يطابق الصوت المكاني الذي سمعته؟',
    },
    options: [
      { en: 'Flat horizontal line', ar: 'خط أفقي ثابت' },
      { en: 'Single straight drop', ar: 'هبوط مستقيم واحد' },
      { en: 'Wave (valley left, peak right)', ar: 'موجة متذبذبة (قاع يساراً وقمة يميناً)' },
      { en: 'U-shaped bowl', ar: 'قطع مكافئ على شكل حرف U' },
    ],
    correctIndex: 2,
    revealNote: {
      en: 'The tone dipped low on the left, crossed zero in the center, and peaked high in your right ear — a classic sine wave.',
      ar: 'انخفضت النغمة يساراً ثم عبرت المنتصف وبلغت القمة في الأذن اليمنى — موجة جيبية كاملة.',
    },
  },
]

function RevealCurveSvg({ round, cursorU }: { round: ChallengeRound; cursorU: number | null }) {
  const w = 440
  const h = 150
  const pad = 20
  const samples = 120
  const pts: { x: number; y: number }[] = []
  let yMin = Infinity
  let yMax = -Infinity
  for (let i = 0; i <= samples; i++) {
    const x = round.xMin + (i / samples) * (round.xMax - round.xMin)
    const y = round.fn(x)
    pts.push({ x, y })
    if (y < yMin) yMin = y
    if (y > yMax) yMax = y
  }
  const ySpan = Math.max(0.001, yMax - yMin)
  const xToSvg = (x: number) => pad + ((x - round.xMin) / (round.xMax - round.xMin)) * (w - pad * 2)
  const yToSvg = (y: number) => h - pad - ((y - yMin) / ySpan) * (h - pad * 2)
  const d = pts
    .map((p, i) => `${i === 0 ? 'M' : 'L'}${xToSvg(p.x).toFixed(1)},${yToSvg(p.y).toFixed(1)}`)
    .join(' ')

  const zeroX = round.xMin <= 0 && round.xMax >= 0 ? xToSvg(0) : w / 2
  const zeroY = yMin <= 0 && yMax >= 0 ? yToSvg(0) : h / 2

  const curX = cursorU !== null ? round.xMin + cursorU * (round.xMax - round.xMin) : null
  const curY = curX !== null ? round.fn(curX) : null

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-36 w-full rounded-xl border border-primary/40 bg-[#050812]" aria-hidden="true">
      <line x1={pad} y1={zeroY} x2={w - pad} y2={zeroY} stroke="rgba(255,255,255,0.16)" strokeDasharray="4 4" />
      <line x1={zeroX} y1={pad} x2={zeroX} y2={h - pad} stroke="rgba(255,255,255,0.16)" strokeDasharray="4 4" />
      <path d={d} fill="none" stroke="#f59e0b" strokeWidth="3.5" strokeLinecap="round" />
      {curX !== null && curY !== null && Number.isFinite(curY) && (
        <>
          <line x1={xToSvg(curX)} y1={pad} x2={xToSvg(curX)} y2={h - pad} stroke="rgba(245,158,11,0.35)" strokeDasharray="3 3" />
          <circle cx={xToSvg(curX)} cy={yToSvg(curY)} r="6.5" fill="#f59e0b" stroke="#ffffff" strokeWidth="2" />
        </>
      )}
    </svg>
  )
}

export function BlindfoldChallengeModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { lang, unlockAudio, announce } = useStore()
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [roundIdx, setRoundIdx] = useState(0)
  const [picked, setPicked] = useState<number | null>(null)
  const [sweeping, setSweeping] = useState(false)
  const [panPct, setPanPct] = useState(50)
  const [sweepU, setSweepU] = useState<number | null>(null)
  const [liveHz, setLiveHz] = useState<number | null>(null)
  const [hasPlayed, setHasPlayed] = useState(false)
  const [results, setResults] = useState<{ ok: boolean; ms: number }[]>([])
  const startMsRef = useRef<number | null>(null)
  const rafRef = useRef<number | null>(null)

  const round = ROUNDS[roundIdx]
  const finished = results.length === ROUNDS.length && picked === null && roundIdx >= ROUNDS.length

  const stopSweep = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current)
      rafRef.current = null
    }
    getAudioEngine().release()
    setSweeping(false)
    setLiveHz(null)
  }, [])

  useEffect(() => {
    const d = dialogRef.current
    if (!d) return
    if (open && !d.open) d.showModal()
    if (!open && d.open) {
      stopSweep()
      d.close()
    }
  }, [open, stopSweep])

  useEffect(() => () => stopSweep(), [stopSweep])

  const playMysterySweep = useCallback(async () => {
    if (!round) return
    await unlockAudio()
    stopSweep()
    const eng = getAudioEngine()

    // Precompute exact y range and landmarks (zeros, peaks, valleys) densely across [xMin, xMax]
    const samples = 400
    let minY = Infinity
    let maxY = -Infinity
    const xs: number[] = []
    const ys: number[] = []
    for (let i = 0; i <= samples; i++) {
      const x = round.xMin + (i / samples) * (round.xMax - round.xMin)
      const y = round.fn(x)
      xs.push(x)
      ys.push(y)
      if (y < minY) minY = y
      if (y > maxY) maxY = y
    }
    const span = Math.max(0.001, maxY - minY)

    // Detect exact local extrema (min/max) strictly inside the domain
    const extrema: { x: number; kind: 'min' | 'max'; fired: boolean }[] = []
    for (let i = 2; i < samples - 1; i++) {
      const dPrev = ys[i] - ys[i - 1]
      const dNext = ys[i + 1] - ys[i]
      if (dPrev < -1e-6 && dNext > 1e-6) {
        extrema.push({ x: xs[i], kind: 'min', fired: false })
      } else if (dPrev > 1e-6 && dNext < -1e-6) {
        extrema.push({ x: xs[i], kind: 'max', fired: false })
      }
    }

    setSweeping(true)
    setHasPlayed(true)
    if (startMsRef.current === null) startMsRef.current = performance.now()

    const durationMs = 4200
    const t0 = performance.now()
    let prevX = round.xMin
    let prevY = round.fn(round.xMin)
    let crossedXAxisZero = false

    const frame = (now: number) => {
      const u = Math.max(0, Math.min(1, (now - t0) / durationMs))
      const x = round.xMin + u * (round.xMax - round.xMin)
      const y = round.fn(x)
      const pan = u * 2 - 1
      const normY = (y - minY) / span
      // Continuous gliding tone — identical acoustic fidelity to EquationStage
      const freq = valueToFrequency(normY, false)
      eng.tone(pan, freq, { sustainMs: 220 })

      // Axis crossing clicks (y = 0 or x = 0)
      if (u > 0.01 && u < 0.99) {
        const crossedYZero = prevY !== 0 && Math.sign(prevY) !== Math.sign(y)
        const crossedXZero = !crossedXAxisZero && prevX < 0 && x >= 0
        if (crossedYZero) {
          eng.click(pan)
          if (Math.abs(x) < 0.15) crossedXAxisZero = true
        } else if (crossedXZero) {
          crossedXAxisZero = true
          eng.click(0)
        }
        // Chime precisely at local valleys and peaks
        for (const ex of extrema) {
          if (!ex.fired && prevX < ex.x && x >= ex.x) {
            ex.fired = true
            eng.chime(pan, ex.kind)
          }
        }
      }

      prevX = x
      prevY = y
      setPanPct(Math.round(u * 100))
      setSweepU(u)
      setLiveHz(Math.round(freq))

      if (u < 1) {
        rafRef.current = requestAnimationFrame(frame)
      } else {
        rafRef.current = null
        eng.release()
        setSweeping(false)
        setLiveHz(null)
      }
    }

    rafRef.current = requestAnimationFrame(frame)
  }, [round, unlockAudio, stopSweep])

  const choose = useCallback(
    async (optIdx: number) => {
      if (!round || picked !== null) return
      await unlockAudio()
      stopSweep()
      const elapsed = startMsRef.current ? Math.max(800, Math.round(performance.now() - startMsRef.current)) : 3500
      const ok = optIdx === round.correctIndex
      setPicked(optIdx)
      setResults((prev) => [...prev, { ok, ms: elapsed }])
      getAudioEngine().feedback(ok)
      announce(
        ok
          ? lang === 'ar'
            ? `إجابة صحيحة خلال ${(elapsed / 1000).toFixed(1)} ثانية! ${round.revealNote.ar}`
            : `Correct in ${(elapsed / 1000).toFixed(1)} seconds! ${round.revealNote.en}`
          : lang === 'ar'
            ? `إجابة غير صحيحة. ${round.revealNote.ar}`
            : `Not quite. ${round.revealNote.en}`,
      )
    },
    [round, picked, unlockAudio, stopSweep, announce, lang],
  )

  const nextRound = () => {
    stopSweep()
    startMsRef.current = null
    setPicked(null)
    setHasPlayed(false)
    setPanPct(50)
    setSweepU(null)
    setRoundIdx((i) => i + 1)
  }

  const restart = () => {
    stopSweep()
    startMsRef.current = null
    setRoundIdx(0)
    setPicked(null)
    setHasPlayed(false)
    setPanPct(50)
    setSweepU(null)
    setResults([])
  }

  useEffect(() => {
    if (!open || finished) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === ' ') {
        e.preventDefault()
        void playMysterySweep()
      } else if (['1', '2', '3', '4'].includes(e.key) && picked === null) {
        e.preventDefault()
        void choose(Number(e.key) - 1)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, finished, picked, playMysterySweep, choose])

  const correctCount = results.filter((r) => r.ok).length
  const avgSec = results.length ? (results.reduce((a, b) => a + b.ms, 0) / results.length / 1000).toFixed(1) : '0.0'

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      aria-labelledby="blindfold-challenge-title"
      className="m-auto max-h-[92dvh] w-[min(94vw,42rem)] overflow-y-auto rounded-2xl border border-primary/40 bg-card p-0 text-foreground backdrop:bg-black/80"
    >
      <div className="flex flex-col gap-4 p-5">
        <div className="flex items-center justify-between gap-3 border-b border-border pb-3">
          <div className="flex items-center gap-2.5">
            <span className="flex size-9 items-center justify-center rounded-xl bg-primary/20 text-primary">
              <EyeOff className="size-5" aria-hidden="true" />
            </span>
            <div>
              <h2 id="blindfold-challenge-title" className="flex flex-wrap items-center gap-2 text-base font-bold sm:text-lg">
                <span>{lang === 'ar' ? 'تحدّي الـ 15 ثانية بالصوت المكاني' : '15-Second Blindfold Spatial Challenge'}</span>
                <span className="rounded-full border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-amber-300">
                  {lang === 'ar' ? 'مسار المكفوفين · تجريبي Beta' : 'Blind Track · Beta'}
                </span>
              </h2>
              <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Headphones className="size-3.5 text-primary" aria-hidden="true" />
                {lang === 'ar'
                  ? 'ارتدِ سماعات الرأس واكتشف شكل المنحنى الرياضي بالصوت فقط (يعمل دون إنترنت)'
                  : 'Put on headphones · Hear & identify hidden STEM graphs by sound alone (offline)'}
              </p>
            </div>
          </div>
          <Btn size="sm" variant="ghost" aria-label={lang === 'ar' ? 'إغلاق' : 'Close'} onClick={onClose}>
            <X aria-hidden="true" />
          </Btn>
        </div>

        {finished ? (
          <div className="flex flex-col items-center gap-4 rounded-2xl border border-primary/40 bg-primary/5 p-6 text-center">
            <Trophy className="size-10 text-primary" aria-hidden="true" />
            <h3 className="text-xl font-extrabold text-foreground">
              {lang === 'ar' ? 'لقد «رأيت» الرسوم البيانية بأذنيك!' : 'You Just Interpreted STEM Graphs by Sound!'}
            </h3>
            <div className="grid w-full max-w-sm grid-cols-2 gap-3">
              <div className="rounded-xl border border-border bg-card p-3">
                <div className="font-mono text-2xl font-bold text-primary" dir="ltr">
                  {correctCount} / {ROUNDS.length}
                </div>
                <div className="text-xs text-muted-foreground">{lang === 'ar' ? 'الدقة' : 'Accuracy'}</div>
              </div>
              <div className="rounded-xl border border-border bg-card p-3">
                <div className="font-mono text-2xl font-bold text-accent" dir="ltr">
                  {avgSec}s
                </div>
                <div className="text-xs text-muted-foreground">{lang === 'ar' ? 'متوسط زمن الفهم' : 'Avg. comprehension time'}</div>
              </div>
            </div>
            <p className="max-w-md text-xs leading-relaxed text-muted-foreground">
              {lang === 'ar'
                ? 'تم كل ذلك دون رؤية بصرية، ودون جهاز برايل باهظ الثمن، ودون اتصال بالإنترنت — نموذج عملي لتعليم STEM المستدام (SDG 4 & SDG 10).'
                : 'Achieved with zero vision, zero $3,000 Braille hardware, and offline deterministic math — built for UN SDG 4 & SDG 10.'}
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              <Btn variant="outline" onClick={restart}>
                <RotateCcw aria-hidden="true" />
                {lang === 'ar' ? 'إعادة التحدّي' : 'Replay Challenge'}
              </Btn>
              <Btn variant="primary" onClick={onClose}>
                {lang === 'ar' ? 'العودة إلى EchoLab' : 'Back to EchoLab'}
              </Btn>
            </div>
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span className="font-mono">
                {lang === 'ar' ? `الجولة ${roundIdx + 1} / ${ROUNDS.length}` : `Round ${roundIdx + 1} / ${ROUNDS.length}`}
              </span>
              <span className="inline-flex items-center gap-1 font-mono text-emerald-400">
                <CheckCircle2 className="size-3.5" aria-hidden="true" />
                {lang === 'ar' ? 'محسوب رياضياً · دون إنترنت' : 'Computed mathematically · Offline'}
              </span>
            </div>

            {picked === null ? (
              <div className="flex flex-col items-center justify-center gap-4 rounded-2xl border border-border bg-[#050812] p-6 text-center">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-amber-300">
                  <EyeOff className="size-4" aria-hidden="true" />
                  <span>{lang === 'ar' ? 'المنحنى مخفي — استمع للصوت المكاني' : 'Curve Hidden — Listen in Stereo'}</span>
                </div>

                <div className="flex w-full max-w-xs items-center gap-3 font-mono text-xs text-slate-400" dir="ltr">
                  <span>L</span>
                  <div className="relative h-2 flex-1 overflow-hidden rounded-full bg-slate-800">
                    <div
                      className={cn(
                        'absolute top-0 h-2 w-4 -translate-x-1/2 rounded-full transition-all duration-75',
                        sweeping ? 'bg-amber-400 shadow-[0_0_12px_rgba(245,158,11,0.9)]' : 'bg-cyan-400/60',
                      )}
                      style={{ left: `${panPct}%` }}
                    />
                  </div>
                  <span>R</span>
                </div>

                <Btn variant="primary" size="md" onClick={() => void playMysterySweep()} className="gap-2 px-6">
                  <Play className="size-4" aria-hidden="true" />
                  <span>
                    {sweeping
                      ? lang === 'ar'
                        ? 'جاري المسح الصوتي...'
                        : 'Sweeping left → right...'
                      : hasPlayed
                        ? lang === 'ar'
                          ? 'إعادة الاستماع (Space)'
                          : 'Replay Spatial Sound (Space)'
                        : lang === 'ar'
                          ? 'تشغيل الصوت الغامض (Space)'
                          : 'Play Mystery Graph (Space)'}
                  </span>
                </Btn>
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-primary">
                    <Eye className="size-4" aria-hidden="true" />
                    {lang === 'ar' ? 'كشف المنحنى المخفي:' : 'Hidden Curve Revealed:'} <code dir="ltr">{round.formula}</code>
                  </span>
                  <div className="flex items-center gap-2">
                    {liveHz !== null && (
                      <span className="rounded-md border border-primary/40 bg-primary/10 px-2 py-0.5 font-mono text-[11px] text-primary" dir="ltr">
                        {liveHz} Hz
                      </span>
                    )}
                    <Btn size="sm" variant="outline" onClick={() => void playMysterySweep()} className="h-7 gap-1.5 px-2.5 text-xs">
                      <Play className="size-3.5" aria-hidden="true" />
                      <span>
                        {sweeping
                          ? lang === 'ar'
                            ? 'يتتبّع المنحنى...'
                            : 'Tracing curve...'
                          : lang === 'ar'
                            ? 'تتبّع الصوت مع المنحنى'
                            : 'Hear synced with curve'}
                      </span>
                    </Btn>
                    <span className="inline-flex items-center gap-1 font-mono text-accent" dir="ltr">
                      <Timer className="size-3.5" aria-hidden="true" />
                      {((results[results.length - 1]?.ms ?? 0) / 1000).toFixed(1)}s
                    </span>
                  </div>
                </div>
                <RevealCurveSvg round={round} cursorU={sweeping ? sweepU : null} />
                <p className="rounded-lg border border-primary/35 bg-primary/5 px-3 py-2 text-xs text-foreground">
                  {round.revealNote[lang]}
                </p>
              </div>
            )}

            <p className="text-sm font-semibold text-foreground">{round.prompt[lang]}</p>

            <div className="grid gap-2 sm:grid-cols-2">
              {round.options.map((opt, idx) => {
                const isRight = picked !== null && idx === round.correctIndex
                const isWrong = picked === idx && idx !== round.correctIndex
                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={picked !== null}
                    onClick={() => void choose(idx)}
                    className={cn(
                      'flex items-center gap-2.5 rounded-xl border p-3 text-start text-xs font-medium transition-colors sm:text-sm',
                      picked === null && 'border-border bg-background hover:border-primary',
                      isRight && 'border-emerald-400 bg-emerald-500/15 text-foreground',
                      isWrong && 'border-destructive bg-destructive/15 text-foreground',
                    )}
                  >
                    <span className="flex size-6 shrink-0 items-center justify-center rounded-md border border-border font-mono text-xs">
                      {idx + 1}
                    </span>
                    <span>{opt[lang]}</span>
                  </button>
                )
              })}
            </div>

            {picked !== null && (
              <div className="flex justify-end">
                <Btn variant="primary" onClick={nextRound}>
                  <span>
                    {roundIdx + 1 >= ROUNDS.length
                      ? lang === 'ar'
                        ? 'عرض نتيجة التحدّي'
                        : 'See Challenge Impact'
                      : lang === 'ar'
                        ? 'الجولة التالية'
                        : 'Next Round'}
                  </span>
                  <ArrowRight className={cn('size-4', lang === 'ar' && 'rotate-180')} aria-hidden="true" />
                </Btn>
              </div>
            )}
          </>
        )}
      </div>
    </dialog>
  )
}
