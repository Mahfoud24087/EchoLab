'use client'

import { useSyncExternalStore } from 'react'
import { AudioWaveform, BookOpen, Eye, FunctionSquare, Moon, SlidersHorizontal, Sparkles, Sun, Volume2, VolumeX, WifiOff } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Btn, Segmented } from './ui'
import { useStore, type Mode } from './store'
import { VoiceCommander } from './voice-commander'

const subscribe = (cb: () => void) => {
  window.addEventListener('online', cb)
  window.addEventListener('offline', cb)
  return () => {
    window.removeEventListener('online', cb)
    window.removeEventListener('offline', cb)
  }
}

export function TopBar({ onShowIntro }: { onShowIntro?: () => void }) {
  const { t, mode, setMode, theme, setTheme, speechMuted, setSpeechMuted, lang, setLang, setA11yOpen, setLauncherOpen, eyeControl, setEyeControl } = useStore()
  const online = useSyncExternalStore(subscribe, () => navigator.onLine, () => true)

  const modes: { id: Mode; label: string; icon: typeof BookOpen }[] = [
    { id: 'study', label: t.modeStudy, icon: BookOpen },
    { id: 'lab', label: t.modeLab, icon: FunctionSquare },
  ]

  return (
    <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-card/95 px-3 py-2 backdrop-blur xl:flex-nowrap">
      <button
        type="button"
        data-eye-ignore="true"
        onClick={() => {
          setMode('study')
          setLauncherOpen(true)
        }}
        className="flex items-center gap-2.5 text-start"
      >
        <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
          <AudioWaveform className="size-4" aria-hidden="true" />
        </span>
        <span className="text-base font-semibold tracking-tight text-foreground">EchoLab</span>
        {!online && (
          <span className="inline-flex items-center gap-1 rounded-full border border-primary/50 bg-primary/10 px-2 py-0.5 font-mono text-[10px] text-primary">
            <WifiOff className="size-3" aria-hidden="true" />
            {t.offline}
          </span>
        )}
      </button>

      <nav aria-label={t.modesLabel}>
        <div role="tablist" aria-label={t.modesLabel} className="inline-flex gap-1 rounded-lg bg-muted p-1">
          {modes.map((m, i) => {
            const Icon = m.icon
            const active = mode === m.id
            return (
              <button
                key={m.id}
                type="button"
                role="tab"
                id={`tab-${m.id}`}
                aria-selected={active}
                aria-controls="workspace"
                tabIndex={active ? 0 : -1}
                onClick={() => setMode(m.id)}
                onKeyDown={(e) => {
                  if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
                  e.preventDefault()
                  const dir = (e.key === 'ArrowRight') === (lang !== 'ar') ? 1 : -1
                  const next = modes[(i + dir + modes.length) % modes.length]
                  setMode(next.id)
                  requestAnimationFrame(() => document.getElementById(`tab-${next.id}`)?.focus())
                }}
                className={cn(
                  'flex items-center gap-1.5 whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors sm:text-sm',
                  active ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground',
                )}
              >
                <Icon className="size-4 shrink-0" aria-hidden="true" />
                <span>{m.label}</span>
              </button>
            )
          })}
        </div>
      </nav>

      <div className="flex max-w-full flex-wrap items-center justify-end gap-1.5 sm:gap-2">
        <Btn
          size="sm"
          variant={eyeControl ? 'primary' : 'outline'}
          aria-pressed={eyeControl}
          onClick={() => setEyeControl(!eyeControl)}
          aria-label={lang === 'ar' ? 'مؤشر الرأس والرمش بالكاميرا' : 'Head Pointer & Blink Camera Control'}
        >
          <Eye className="size-4" aria-hidden="true" />
          <span className="hidden md:inline">{lang === 'ar' ? 'مؤشر الرأس' : 'Head Nav'}</span>
        </Btn>
        <VoiceCommander />
        <Btn
          size="sm"
          variant={!speechMuted ? 'outline' : 'ghost'}
          aria-pressed={!speechMuted}
          onClick={() => setSpeechMuted(!speechMuted)}
          aria-label={speechMuted ? t.speechOff : t.speechOn}
        >
          {speechMuted ? <VolumeX aria-hidden="true" /> : <Volume2 aria-hidden="true" />}
          <span className="hidden md:inline">{speechMuted ? t.speechOff : t.speechOn}</span>
        </Btn>
        <Btn size="sm" onClick={() => setA11yOpen(true)} aria-label={t.a11yTitle}>
          <SlidersHorizontal aria-hidden="true" />
          <span className="hidden sm:inline">{t.a11ySettings}</span>
        </Btn>
        <Btn
          size="sm"
          variant={theme === 'light' ? 'primary' : 'outline'}
          onClick={() => setTheme(theme === 'light' ? 'studio' : 'light')}
          aria-pressed={theme === 'light'}
          aria-label={theme === 'light' ? (lang === 'ar' ? 'الوضع الداكن' : 'Dark mode') : lang === 'ar' ? 'الوضع الأبيض الفاتح' : 'White / Light mode'}
          title={theme === 'light' ? (lang === 'ar' ? 'الوضع الداكن' : 'Dark mode') : lang === 'ar' ? 'الوضع الأبيض الفاتح' : 'White / Light mode'}
        >
          {theme === 'light' ? <Moon className="size-4" aria-hidden="true" /> : <Sun className="size-4" aria-hidden="true" />}
          <span className="hidden xl:inline">{theme === 'light' ? (lang === 'ar' ? 'داكن' : 'Dark') : lang === 'ar' ? 'أبيض' : 'White'}</span>
        </Btn>
        {onShowIntro && (
          <Btn
            size="sm"
            variant="ghost"
            onClick={onShowIntro}
            aria-label={lang === 'ar' ? 'العودة إلى شاشة البداية' : 'Show intro showcase'}
          >
            <Sparkles className="size-4 text-primary" aria-hidden="true" />
            <span className="hidden lg:inline">{lang === 'ar' ? 'البداية' : 'Intro'}</span>
          </Btn>
        )}
        <Segmented
          label={t.language}
          value={lang}
          onChange={setLang}
          options={[
            { value: 'en', label: 'EN' },
            { value: 'ar', label: 'عربي' },
          ]}
        />
      </div>
    </header>
  )
}
