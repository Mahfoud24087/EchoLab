# EchoLab — Offline-First Spatial Audio STEM & Accessible Learning Studio

> **Built for Ryze Hacks 2026 (Accessible Education Track · UN SDG 4 & SDG 10)**  
> *Learn Without Barriers. By Sound & Focus.*

**Live Demo:** https://0echolab.vercel.app

EchoLab is a **free, zero-install, offline-capable web studio** designed to make STEM graphs, equations, diagrams, and classroom lessons accessible to **blind, low-vision, dyslexic, motor-impaired, and everyday students**—especially in low-resource schools (such as Mauritania and the MENA/Africa region) where proprietary Braille displays and paid assistive software are unaffordable.

## Core Experience & Trust Architecture

- **Exact Offline Spatial STEM Audio (`Math Audio`):** Deterministically computes mathematical curves (`f(x)`, `g(x)`) and charts offline—mapping `X` to stereo panning (`L ◀━━●━━▶ R`, headphones recommended) and `Y` to pitch (`220–880 Hz`). Includes **`Read raw data`** for direct coordinate verification and **Touchable Tactile SVG Export** (`A4` / `Letter`) that chimes on landmarks before printing.
- **Dyslexia & Reading Focus (`Learn`):** WCAG AAA High Contrast, `100%–130%` text scaling, dyslexia-friendly spacing, **Simple (Easy Read)** vs. **Detailed** summaries, and a **Dyslexia Reading Ruler** tracking pointer/focus.
- **Motor Accessibility:** Keyboard-first shortcuts, **Voice Commander (`V`)** with an interactive `?` guide and smooth auto-scrolling to active sections (Chrome/Edge), plus **Switch-Access Auto-Scan** (`Space` single-key control).
- **EchoCast (2-Voice Spatial Podcast):** Generates a 6-turn bilingual dialogue (`Host` Left ear · `Expert` Right ear) with live transcript highlighting and voice-overlap prevention.
- **Transparency & Privacy:** Clearly distinguishes **Computed Mathematically (Offline Exact)** from **AI-Generated (Verify Critical Details)** content, includes educational disclaimers on anatomy lessons, guards against oversized files (`10 MB` PDF / `6 MB` image), skips heavy intro images on `2G / Save-Data` connections, and stores learning stats **locally on-device only** with one-click reset.

## Honest Limitations & Roadmap

- **OCR:** Client-side Tesseract OCR (`ara+eng+fra` with grayscale contrast boost) handles clean printed documents well; blurry scans, stylized calligraphy, or complex math photos remain limited and surface honest notices.
- **Speech & Voice:** Neural AR/EN TTS (`/api/tts` via `msedge-tts`) works online and falls back to browser speech offline; Web Speech Recognition works best on **Chrome / Edge**. Screen-reader users (NVDA/VoiceOver/TalkBack) can mute EchoLab's speech in the top bar while keeping Spatial Audio tones active.
- **Roadmap:** Bluetooth HID Braille display output, offline Whisper-WASM speech input, teacher classroom packs, and controlled student comprehension benchmarks.

## Local Development

```bash
pnpm install
pnpm dev
```

Create `.env.local` (gitignored):

```env
GROQ_API_KEY=your_groq_api_key_here
```
