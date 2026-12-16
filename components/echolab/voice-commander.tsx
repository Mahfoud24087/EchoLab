'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { HelpCircle, Mic, MicOff, X } from 'lucide-react'
import { stopSpeaking } from '@/lib/echolab/speech'
import { useStore } from './store'
import { Btn } from './ui'

type Rec = {
  continuous: boolean
  interimResults: boolean
  lang: string
  start: () => void
  stop: () => void
  onresult: (e: { resultIndex: number; results: { isFinal: boolean; 0: { transcript: string } }[] }) => void
  onend: () => void
  onerror: () => void
}

export function emitAppCommand(cmd: string, payload?: unknown) {
  window.dispatchEvent(new CustomEvent('echolab:cmd', { detail: { cmd, payload } }))
}

const normalizeVoice = (raw: string) =>
  raw
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .trim()

export function VoiceCommander() {
  const {
    t,
    lang,
    setLang,
    setMode,
    setLabSubMode,
    setLauncherOpen,
    setMaterialId,
    toggleCurtain,
    setA11yOpen,
    setExportOpen,
    setSpeechMuted,
    setEyeControl,
    recordVoiceCommand,
    isSpeaking,
    announce,
    stageApi,
  } = useStore()

  const [active, setActive] = useState(false)
  const [lastCmd, setLastCmd] = useState<string | null>(null)
  const activeRef = useRef(false)
  activeRef.current = active
  const recRef = useRef<Rec | null>(null)
  const [voiceErr, setVoiceErr] = useState<string | null>(null)
  const [guideOpen, setGuideOpen] = useState(false)

  const handleTranscript = useCallback(
    (raw: string) => {
      const s = normalizeVoice(raw)
      if (!s) return
      const has = (...words: string[]) => words.some((w) => s.includes(normalizeVoice(w)))

      // 1. Stop / Pause / Close always works immediately
      if (has('stop quiz', 'close quiz', 'exit quiz', 'اوقف الاختبار', 'اغلق الاختبار', 'انهي الاختبار')) {
        setLastCmd(raw)
        stopSpeaking()
        window.dispatchEvent(new CustomEvent('echolab:stop-echocast'))
        emitAppCommand('quiz-stop')
        return
      }
      if (has('stop voice', 'stop reading', 'stop ai', 'stop podcast', 'stop bodcast', 'stop', 'quiet', 'pause', 'توقف', 'اوقف', 'ايقاف', 'اسكت', 'بس')) {
        setLastCmd(raw)
        stopSpeaking()
        window.dispatchEvent(new CustomEvent('echolab:stop-echocast'))
        if (stageApi.current && isSpeaking) return
        stageApi.current?.togglePlay()
        return
      }

      setLastCmd(raw)
      recordVoiceCommand()

      // 2. Scrolling (hands-free page navigation)
      if (has('scroll down', 'page down', 'انزل', 'للاسفل', 'تحت', 'اسفل')) {
        window.scrollBy({ top: 380, behavior: 'smooth' })
        return
      }
      if (has('scroll up', 'page up', 'اصعد', 'للاعلى', 'فوق', 'اعلى')) {
        window.scrollBy({ top: -380, behavior: 'smooth' })
        return
      }
      if (has('top of page', 'go to top', 'اول الصفحة', 'بداية الصفحة')) {
        window.scrollTo({ top: 0, behavior: 'smooth' })
        return
      }
      if (has('bottom of page', 'go to bottom', 'اخر الصفحة', 'نهاية الصفحة')) {
        window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' })
        return
      }

      // 3. Quiz & Tutor specific commands (must come BEFORE generic 'start')
      if (has('regenerate', 'generate', 'new quiz', 'new question', 'more question', 'توليد', 'ولد', 'انشئ', 'اصنع', 'اسئله جديده', 'جدد الاختبار', 'غير الاسئله')) {
        setMode('study')
        setLauncherOpen(false)
        emitAppCommand('open-tab', 'quiz')
        setTimeout(() => emitAppCommand('quiz-regenerate'), 80)
        return
      }
      if (has('restart quiz', 'اعاده الاختبار', 'اعد الاختبار')) {
        setMode('study')
        setLauncherOpen(false)
        emitAppCommand('open-tab', 'quiz')
        setTimeout(() => emitAppCommand('quiz-restart'), 80)
        return
      }
      if (has('read question', 'read quiz', 'اقرا السؤال', 'اسمع السؤال')) {
        setMode('study')
        setLauncherOpen(false)
        emitAppCommand('open-tab', 'quiz')
        setTimeout(() => emitAppCommand('quiz-read'), 80)
        return
      }
      if (has('eye control', 'camera control', 'blink control', 'شغل الكاميرا', 'تحكم بالعين', 'التحكم بالعين', 'افتح الكاميرا')) {
        setEyeControl(true)
        announce(lang === 'ar' ? 'تم تفعيل التحكم بالعينين والرمش بالكاميرا.' : 'Eyes-only and blink camera control enabled.')
        return
      }
      if (has('stop camera', 'close camera', 'disable eye', 'اوقف الكاميرا', 'اغلق الكاميرا', 'اطفئ الكاميرا')) {
        setEyeControl(false)
        announce(lang === 'ar' ? 'تم إيقاف التحكم بالكاميرا.' : 'Camera control disabled.')
        return
      }
      if (has('open quiz', 'start quiz', 'quiz me', 'افتح الاختبار', 'ابدا الاختبار', 'اختبرني', 'الاختبار')) {
        setMode('study')
        setLauncherOpen(false)
        emitAppCommand('open-tab', 'quiz')
        setTimeout(() => emitAppCommand('quiz-start-or-read'), 80)
        return
      }
      if (has('podcast', 'bodcast', 'echocast', 'بودكاست', 'حوار')) {
        setMode('study')
        setLauncherOpen(false)
        setTimeout(() => emitAppCommand('echocast-play'), 100)
        return
      }
      if (has('key terms', 'vocabulary', 'vocab', 'المصطلحات', 'المفردات')) {
        setMode('study')
        setLauncherOpen(false)
        setTimeout(() => emitAppCommand('go-key-terms'), 100)
        return
      }
      if (
        has(
          'answer by voice',
          'voice answer',
          'اجب بالصوت',
          'الاجابه بالصوت',
          'اجابه بالصوت',
          'الاجابه الصوتيه',
          'اجابه صوتيه',
          'جاوب بالصوت',
          'جواب بالصوت',
        )
      ) {
        setMode('study')
        setLauncherOpen(false)
        emitAppCommand('open-tab', 'quiz')
        announce(
          lang === 'ar'
            ? 'الميكروفون جاهز للاختبار. قل أ أو ب أو ج أو د أو الأول أو الثاني للإجابة.'
            : 'Quiz voice ready. Say A, B, C, or D to answer.',
        )
        return
      }
      if (has('open ask', 'ask ai', 'open tutor', 'افتح المعلم', 'اسال المعلم', 'اسال الذكاء')) {
        setMode('study')
        setLauncherOpen(false)
        stopSpeaking()
        window.dispatchEvent(new CustomEvent('echolab:stop-echocast'))
        emitAppCommand('open-tab', 'ask')
        const stripped = raw
          .replace(/^(open\s+ask|ask\s+ai|open\s+tutor|افتح\s+المعلم|اس[أإآ]?ل\s+المعلم|اس[أإآ]?ل\s+الذكاء)\s*/i, '')
          .trim()
        if (stripped.split(/\s+/).filter(Boolean).length >= 2) {
          setTimeout(() => emitAppCommand('spoken-text', stripped), 120)
        } else {
          announce(lang === 'ar' ? 'تم فتح المعلّم الذكي. اكتب أو قل: اسأل المعلم متبوعاً بسؤالك.' : 'Opened Ask AI. Type or say Ask AI followed by your question.')
        }
        return
      }
      if (has('next question', 'next', 'السؤال التالي', 'التالي')) {
        emitAppCommand('quiz-next')
        return
      }
      const words = s.split(/\s+/)
      const exactAnswerMap: [string[], number][] = [
        [['a', 'ay', '1', 'one', 'first', 'option a', 'answer a', 'ا', 'الف', 'ايه', 'اي', 'الاول', 'الاولي', 'واحد', 'خيار ا', 'اختر ا', 'الجواب ا', 'اجابه ا'], 0],
        [['b', 'be', 'bee', '2', 'two', 'second', 'option b', 'answer b', 'ب', 'باء', 'بي', 'الثاني', 'الثانيه', 'التاني', 'اثنين', 'اتنين', 'خيار ب', 'اختر ب', 'الجواب ب', 'اجابه ب'], 1],
        [['c', 'see', 'sea', '3', 'three', 'third', 'option c', 'answer c', 'ج', 'جيم', 'سي', 'الثالث', 'الثالثه', 'التالت', 'ثلاثه', 'تلاته', 'خيار ج', 'اختر ج', 'الجواب ج', 'اجابه ج'], 2],
        [['d', 'dee', '4', 'four', 'fourth', 'option d', 'answer d', 'د', 'دال', 'دي', 'الرابع', 'الرابعه', 'اربعه', 'خيار د', 'اختر د', 'الجواب د', 'اجابه د'], 3],
      ]
      for (const [keys, ansIdx] of exactAnswerMap) {
        if (keys.some((k) => s === k || (k.length >= 2 && words.includes(k)) || (k.includes(' ') && s.includes(k)))) {
          emitAppCommand('quiz-answer', ansIdx)
          return
        }
      }

      // 4. Launcher & File actions
      if (has('start learning', 'begin learning', 'ابدا التعلم', 'اشرح الدرس', 'انطلق', 'يلا')) {
        emitAppCommand('start-learning')
        return
      }
      if (has('upload', 'attach', 'open file', 'pdf', 'ارفع', 'رفع', 'ملف', 'صوره')) {
        setMode('study')
        setLauncherOpen(true)
        setTimeout(() => emitAppCommand('open-file-picker'), 120)
        announce(lang === 'ar' ? 'تم تحديد زر رفع الملف — اضغط مسافة لفتحه' : 'Upload button focused — press Space to open')
        return
      }

      // 5. Mode & Lesson Navigation
      if (has('math', 'equations', 'الرياضيات', 'معادلات', 'صوت الرياضيات')) {
        setMode('lab')
        setLabSubMode('equations')
        announce(lang === 'ar' ? 'تم فتح مختبر الرياضيات' : 'Opened Math Audio')
        return
      }
      if (has('chart', 'data', 'الرسوم', 'بيانات')) {
        setMode('lab')
        setLabSubMode('charts')
        announce(lang === 'ar' ? 'تم فتح الرسوم والبيانات' : 'Opened Charts & Data')
        return
      }
      if (has('learn', 'home', 'new lesson', 'الدراسه', 'الرئيسيه', 'درس جديد')) {
        setMode('study')
        setLauncherOpen(true)
        announce(lang === 'ar' ? 'تم فتح شاشة الدراسة' : 'Opened Learn screen')
        return
      }
      if (has('heart', 'medicine', 'القلب', 'الطب')) {
        setMode('study')
        setMaterialId('medicine-heart')
        announce(lang === 'ar' ? 'تم فتح درس القلب' : 'Opened Human Heart lesson')
        return
      }
      if (has('starry', 'art', 'فان جوخ', 'الفنون', 'لوحه')) {
        setMode('study')
        setMaterialId('arts-starry')
        announce(lang === 'ar' ? 'تم فتح درس ليلة مرصعة بالنجوم' : 'Opened Starry Night lesson')
        return
      }
      if (has('language', 'reading', 'اللغات', 'القراءه')) {
        setMode('study')
        setMaterialId('lang-reading')
        announce(lang === 'ar' ? 'تم فتح مختبر اللغات' : 'Opened Language Lab')
        return
      }

      // 6. Reading, Export & Accessibility
      if (has('start the lesson', 'start lesson', 'listen', 'read aloud', 'read lesson', 'play', 'continue', 'resume', 'ابدا الدرس', 'اقرا الدرس', 'واصل', 'كمل', 'استمر', 'استمع', 'اقرا', 'شغل', 'تشغيل')) {
        if (stageApi.current) {
          stageApi.current.togglePlay()
        } else {
          announce(
            lang === 'ar'
              ? 'افتح درساً أولاً بقول: القلب، أو اللغات، أو الفنون'
              : 'Open a lesson first by saying Heart, Starry Night, or Language Lab',
          )
        }
        return
      }
      if (has('explain simple', 'simple', 'easy', 'اشرح ببساطه', 'مبسط', 'سهل')) {
        setMode('study')
        setLauncherOpen(false)
        setTimeout(() => emitAppCommand('set-level', 'simple'), 80)
        return
      }
      if (has('explain detailed', 'detailed', 'university', 'شرح جامعي', 'مفصل', 'جامعي')) {
        setMode('study')
        setLauncherOpen(false)
        setTimeout(() => emitAppCommand('set-level', 'detailed'), 80)
        return
      }
      if (has('export', 'tactile', 'تصدير', 'لمسي')) {
        setExportOpen(true)
        return
      }
      if (has('close', 'exit', 'اغلاق', 'اقفل', 'اخرج')) {
        document.querySelectorAll('dialog[open]').forEach((d) => (d as HTMLDialogElement).close())
        return
      }
      if (has('blindfold', 'curtain', 'العصابه', 'ستار')) {
        toggleCurtain()
        return
      }
      if (has('accessibility', 'settings', 'الاعدادات', 'وصول')) {
        setA11yOpen(true)
        return
      }
      if (has('mute', 'اكتم', 'كتم')) {
        setSpeechMuted(true)
        return
      }
      if (has('unmute', 'فعل الصوت')) {
        setSpeechMuted(false)
        return
      }
      if (has('arabic', 'عربي', 'العربيه')) {
        setLang('ar')
        return
      }
      if (has('english', 'انجليزي', 'الانجليزيه')) {
        setLang('en')
        return
      }

      // 7. Forward unmatched speech to launcher textarea OR active quiz option text matcher
      emitAppCommand('spoken-text-launcher-only', raw)
      emitAppCommand('quiz-match-text', raw)
      announce(
        lang === 'ar'
          ? `سمعت "${raw}". قل أمراً مثل: افتح الاختبار، بودكاست، أو اسأل المعلم...`
          : `Heard "${raw}". Say a command like Open Quiz, Podcast, or Ask AI...`,
        { speak: false },
      )
    },
    [
      setMode,
      setLabSubMode,
      setLauncherOpen,
      setMaterialId,
      toggleCurtain,
      setA11yOpen,
      setExportOpen,
      setSpeechMuted,
      setLang,
      announce,
      lang,
      stageApi,
    ],
  )

  const handleTranscriptRef = useRef(handleTranscript)
  handleTranscriptRef.current = handleTranscript

  const startLoop = useCallback(() => {
    const W = window as unknown as { SpeechRecognition?: new () => Rec; webkitSpeechRecognition?: new () => Rec }
    const Ctor = W.SpeechRecognition ?? W.webkitSpeechRecognition
    if (!Ctor) {
      const msg = lang === 'ar' ? 'المتصفح لا يدعم التعرّف الصوتي. استخدم Chrome أو Edge.' : t.micUnsupported
      setVoiceErr(msg)
      announce(msg, { speak: false })
      activeRef.current = false
      setActive(false)
      return
    }
    setVoiceErr(null)
    try {
      recRef.current?.stop()
    } catch {
      /* ignore */
    }
    const rec = new Ctor()
    rec.continuous = true
    rec.interimResults = false
    rec.lang = lang === 'ar' ? 'ar-SA' : 'en-US'
    rec.onresult = (e) => {
      for (let i = e.resultIndex; i < e.results.length; i++) {
        if (e.results[i].isFinal) handleTranscriptRef.current(e.results[i][0].transcript)
      }
    }
    rec.onend = () => {
      if (activeRef.current) {
        setTimeout(() => {
          if (activeRef.current) startLoop()
        }, 250)
      }
    }
    ;(rec as unknown as { onerror: (ev: { error?: string }) => void }).onerror = (ev) => {
      const err = ev?.error ?? ''
      if (err === 'no-speech' || err === 'aborted') return
      const msg =
        err === 'not-allowed' || err === 'service-not-allowed'
          ? lang === 'ar'
            ? 'تم رفض إذن الميكروفون أو حظر المتصفح خدمة الصوت (استخدم Chrome أو Edge).'
            : 'Microphone blocked or Speech API disabled (use Chrome or Edge).'
          : err === 'network'
            ? lang === 'ar'
              ? 'تعذّر اتصال التعرّف الصوتي (متصفح Brave يحظر خدمة الصوت — استخدم Chrome أو Edge).'
              : 'Speech service network error (Brave blocks Web Speech — use Chrome or Edge).'
            : lang === 'ar'
              ? `خطأ في الميكروفون: ${err}`
              : `Mic error: ${err}`
      setVoiceErr(msg)
      announce(msg, { speak: false })
      activeRef.current = false
      setActive(false)
    }
    recRef.current = rec
    try {
      rec.start()
    } catch {
      /* ignore */
    }
  }, [announce, lang, t.micUnsupported])

  const toggle = useCallback(() => {
    if (activeRef.current) {
      activeRef.current = false
      setActive(false)
      try {
        recRef.current?.stop()
      } catch {
        /* ignore */
      }
      announce(t.voiceControlOff, { speak: false })
    } else {
      activeRef.current = true
      setActive(true)
      startLoop()
      announce(t.voiceControlOn, { speak: false })
    }
  }, [announce, startLoop, t.voiceControlOff, t.voiceControlOn])

  const toggleRef = useRef(toggle)
  toggleRef.current = toggle

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return
      const tag = (e.target as HTMLElement | null)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
      if (e.key.toLowerCase() === 'v' && !e.shiftKey) {
        e.preventDefault()
        toggleRef.current()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      activeRef.current = false
      try {
        recRef.current?.stop()
      } catch {
        /* ignore */
      }
    }
  }, [])

  const voiceGuideItems =
    lang === 'ar'
      ? [
          { group: 'الدرس والقراءة', cmds: ['ابدأ الدرس', 'اشرح ببساطة', 'شرح جامعي', 'المصطلحات', 'بودكاست'] },
          { group: 'الاختبار', cmds: ['افتح الاختبار', 'أجب بالصوت', 'أ / ب / ج / د', 'أسئلة جديدة', 'أوقف الاختبار'] },
          { group: 'المعلّم الذكي والتحكم', cmds: ['اسأل المعلم [سؤالك]', 'انزل / اصعد', 'توقف / اسكت'] },
        ]
      : [
          { group: 'Lesson & Audio', cmds: ['Start the lesson', 'Explain simple', 'Explain detailed', 'Key terms', 'Podcast'] },
          { group: 'Quiz', cmds: ['Open quiz', 'Answer by voice', 'A / B / C / D', 'New questions', 'Stop quiz'] },
          { group: 'AI Tutor & Control', cmds: ['Ask AI [question]', 'Scroll down / up', 'Stop / Stop AI'] },
        ]

  return (
    <div className="relative flex items-center gap-1.5">
      <Btn size="sm" variant={active ? 'primary' : 'outline'} aria-pressed={active} onClick={toggle} title={voiceErr ?? lastCmd ?? t.voiceControl}>
        {active ? <Mic className="animate-pulse" aria-hidden="true" /> : <MicOff aria-hidden="true" />}
        <span className="hidden lg:inline">{t.voiceControl}</span>
      </Btn>
      <Btn
        size="sm"
        variant={guideOpen ? 'primary' : 'ghost'}
        aria-expanded={guideOpen}
        aria-label={lang === 'ar' ? 'دليل الأوامر الصوتية' : 'Voice commands guide'}
        title={lang === 'ar' ? 'دليل الأوامر الصوتية' : 'Voice commands guide'}
        onClick={() => setGuideOpen((o) => !o)}
      >
        <HelpCircle className="size-4" aria-hidden="true" />
      </Btn>
      {voiceErr && (
        <span role="alert" className="max-w-52 truncate rounded-md border border-destructive/50 bg-destructive/10 px-2 py-1 text-[11px] text-destructive" title={voiceErr}>
          {voiceErr}
        </span>
      )}
      {!voiceErr && active && lastCmd && (
        <span className="hidden max-w-32 truncate rounded-md border border-primary/40 bg-primary/10 px-2 py-1 text-[11px] text-primary xl:inline" title={lastCmd}>
          {lastCmd}
        </span>
      )}

      {guideOpen && (
        <div
          role="region"
          aria-label={lang === 'ar' ? 'الأوامر الصوتية المتاحة' : 'Available voice commands'}
          className="fixed end-4 top-16 z-50 w-[min(92vw,24rem)] rounded-2xl border border-border bg-card p-4 text-start shadow-2xl"
        >
          <div className="mb-3 flex items-center justify-between border-b border-border pb-2">
            <span className="text-sm font-bold text-foreground">
              {lang === 'ar' ? 'ماذا يمكنك أن تقول؟' : 'Voice Commands You Can Say'}
            </span>
            <button
              type="button"
              onClick={() => setGuideOpen(false)}
              aria-label={t.close}
              className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          </div>
          <div className="flex flex-col gap-3">
            {voiceGuideItems.map((sec) => (
              <div key={sec.group} className="flex flex-col gap-1.5">
                <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-primary">{sec.group}</span>
                <div className="flex flex-wrap gap-1.5">
                  {sec.cmds.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => {
                        if (!c.includes('[') && !c.includes('/')) {
                          handleTranscriptRef.current(c)
                        }
                      }}
                      className="rounded-full border border-border bg-background px-2.5 py-1 text-xs text-foreground transition hover:border-primary hover:bg-primary/10"
                    >
                      “{c}”
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
