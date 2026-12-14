'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { Mic, MicOff } from 'lucide-react'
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
  const speakingRef = useRef(isSpeaking)
  speakingRef.current = isSpeaking

  const handleTranscript = useCallback(
    (raw: string) => {
      const s = normalizeVoice(raw)
      if (!s) return
      const has = (...words: string[]) => words.some((w) => s.includes(normalizeVoice(w)))

      // 1. ALWAYS allow Stop / Pause / Close even while the app is speaking!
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
        if (stageApi.current && speakingRef.current) return
        stageApi.current?.togglePlay()
        return
      }

      // Ignore app's own voice bleed for non-stop commands while speaking
      if (speakingRef.current) return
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
      if (has('answer by voice', 'voice answer', 'اجب بالصوت', 'الاجابه بالصوت', 'جاوب بالصوت')) {
        setMode('study')
        setLauncherOpen(false)
        emitAppCommand('open-tab', 'quiz')
        setTimeout(() => emitAppCommand('quiz-voice-answer'), 100)
        return
      }
      if (has('open ask', 'ask ai', 'open tutor', 'افتح المعلم', 'اسال المعلم', 'المعلم')) {
        setMode('study')
        setLauncherOpen(false)
        emitAppCommand('open-tab', 'ask')
        if (raw.split(/\s+/).length >= 3) {
          setTimeout(() => emitAppCommand('spoken-text', raw), 120)
        } else {
          announce(lang === 'ar' ? 'تم فتح المعلّم الذكي' : 'Opened Ask AI')
        }
        return
      }
      if (has('next question', 'next', 'السؤال التالي', 'التالي')) {
        emitAppCommand('quiz-next')
        return
      }
      if (has('answer a', 'option a', 'اختر ا', 'الجواب ا', 'الخيار ا')) {
        emitAppCommand('quiz-answer', 0)
        return
      }
      if (has('answer b', 'option b', 'اختر ب', 'الجواب ب', 'الخيار ب')) {
        emitAppCommand('quiz-answer', 1)
        return
      }
      if (has('answer c', 'option c', 'اختر ج', 'الجواب ج', 'الخيار ج')) {
        emitAppCommand('quiz-answer', 2)
        return
      }
      if (has('answer d', 'option d', 'اختر د', 'الجواب د', 'الخيار د')) {
        emitAppCommand('quiz-answer', 3)
        return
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

      // 7. Forward free speech to launcher textarea or Ask AI
      emitAppCommand('spoken-text', raw)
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

  const startLoop = useCallback(() => {
    const W = window as unknown as { SpeechRecognition?: new () => Rec; webkitSpeechRecognition?: new () => Rec }
    const Ctor = W.SpeechRecognition ?? W.webkitSpeechRecognition
    if (!Ctor) {
      announce(t.micUnsupported)
      setActive(false)
      return
    }
    const rec = new Ctor()
    rec.continuous = true
    rec.interimResults = false
    rec.lang = lang === 'ar' ? 'ar-SA' : 'en-US'
    rec.onresult = (e) => {
      for (let i = e.resultIndex; i < e.results.length; i++) {
        if (e.results[i].isFinal) handleTranscript(e.results[i][0].transcript)
      }
    }
    rec.onend = () => {
      if (activeRef.current) {
        setTimeout(() => {
          if (activeRef.current) {
            try {
              rec.start()
            } catch {
              /* ignore */
            }
          }
        }, 250)
      }
    }
    rec.onerror = () => {
      /* handled by onend if still active */
    }
    recRef.current = rec
    try {
      rec.start()
    } catch {
      /* ignore */
    }
  }, [announce, handleTranscript, lang, t.micUnsupported])

  const toggle = useCallback(() => {
    if (activeRef.current) {
      activeRef.current = false
      setActive(false)
      try {
        recRef.current?.stop()
      } catch {
        /* ignore */
      }
      announce(t.voiceControlOff)
    } else {
      activeRef.current = true
      setActive(true)
      startLoop()
      announce(t.voiceControlOn)
    }
  }, [announce, startLoop, t.voiceControlOff, t.voiceControlOn])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return
      const tag = (e.target as HTMLElement | null)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
      if (e.key.toLowerCase() === 'v' && !e.shiftKey) {
        e.preventDefault()
        toggle()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      try {
        recRef.current?.stop()
      } catch {
        /* ignore */
      }
    }
  }, [toggle])

  return (
    <div className="flex items-center gap-1.5">
      <Btn size="sm" variant={active ? 'primary' : 'outline'} aria-pressed={active} onClick={toggle} title={lastCmd ?? t.voiceControl}>
        {active ? <Mic className="animate-pulse" aria-hidden="true" /> : <MicOff aria-hidden="true" />}
        <span className="hidden lg:inline">{t.voiceControl}</span>
      </Btn>
      {active && lastCmd && (
        <span className="hidden max-w-32 truncate rounded-md border border-primary/40 bg-primary/10 px-2 py-1 text-[11px] text-primary xl:inline" title={lastCmd}>
          {lastCmd}
        </span>
      )}
    </div>
  )
}
