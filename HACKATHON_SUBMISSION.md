# Ryze Hacks 2026 — EchoLab Submission Pack

- **Track:** Accessible Education (Sustainable & Inclusive Learning)
- **Division:** Undergraduate (19–22)
- **Live Demo:** https://0echolab.vercel.app
- **GitHub Repository:** https://github.com/Mahfoud24087/EchoLab
- **Submission Deadline:** December 17, 2026 at 11:45 PM PST

---

## 1. Devpost Submission Copy

### Project Name
**EchoLab — Offline-First Spatial Audio STEM & Accessible Learning Studio**

### Tagline
*Learn Without Barriers. By Sound & Focus.* A free, zero-install, offline-ready web studio that turns STEM graphs, equations, and study notes into exact spatial audio, touchable Tactile SVGs, dyslexia-friendly reading, and voice/switch-assisted learning.

### Inspiration & Sustainability (UN SDG 4 & SDG 10)
In under-resourced schools across **Mauritania, North/West Africa, and developing regions**, assistive hardware like refreshable Braille displays ($2,000–$5,000) and proprietary screen-reader STEM add-ons are out of reach. As a result, blind, low-vision, dyslexic, and motor-impaired students are locked out of graphs, physics curves, and modern digital classrooms.

**EchoLab** directly advances **UN SDG 4 (Quality Education)** and **UN SDG 10 (Reduced Inequalities)**:
- **Zero-Cost & Zero-Install:** Runs in any modern browser on low-end phones or school laptops, with PWA offline caching (`public/sw.js`) and low-bandwidth (`Save-Data` / 2G) image skipping.
- **Replaces Expensive Hardware:** Standard headphones become a 3D spatial graph explorer, and standard printers/swell paper receive embosser-ready **Tactile SVG** sheets.
- **Reusable by Teachers:** Educators can paste custom equations, CSV datasets, or lesson notes and export printable tactile sheets or reusable accessible quizzes.

### Core Signature Experience (Depth Over Hype)
1. **Exact Offline STEM Spatial Audio (`Math Audio`):**
   - Evaluates mathematical functions (`f(x)`, `g(x)`) and data charts **deterministically offline** — no AI hallucination on numbers.
   - Maps horizontal position `X` to stereo panning (`L ◀━━●━━▶ R`, headphones recommended) and `Y` to pitch (`220–880 Hz`).
   - Includes **`Read raw data`** (`اقرأ البيانات الخام`) so blind students can inspect and hear exact computed coordinates and landmarks directly, plus **Touchable Tactile SVG Export** (`A4` / `Letter`) that sonifies peaks, valleys, intersections, and zeros on hover/tap before printing.
2. **Adaptive Accessible Study Studio (`Learn`):**
   - **Dyslexia Support:** WCAG AAA High Contrast, `100%–130%` text scale, dyslexia-friendly spacing, **Easy Read** mode, and a live **Dyslexia Reading Ruler** tracking cursor/focus.
   - **Motor Accessibility:** Keyboard-first navigation, **Voice Commander (`V`)** with an interactive `?` command guide and auto-scrolling to active sections (Chrome/Edge), plus **Switch-Access Auto-Scan** (`Space` single-key selection).
   - **EchoCast (2-Voice Spatial Podcast):** Turns lessons into a 6-turn bilingual dialogue (Host Left ear · Expert Right ear) with synchronized visual highlighting and automatic voice-overlap prevention.
   - **Trust, Accuracy & Privacy:** Clear separation between **Computed Mathematically (Offline Exact)** and **AI-Generated (Verify Critical Details)** badges, explicit **Educational Notice** on anatomy content, strict file-size guards (`10 MB` PDF / `6 MB` image), and **device-only private localStorage progress** with one-click reset.

### Honest Limitations & Roadmap
- **OCR & Scans:** Client-side Tesseract OCR (`ara+eng+fra` with high-contrast preprocessing) works well on clean printed pages, while blurry photos, stylized Arabic calligraphy, or complex handwritten equations remain challenging — we surface honest fallback notices rather than fabricating readings.
- **Voice & TTS:** Neural Arabic/English speech (`/api/tts`) requires an internet connection and gracefully falls back to device browser speech offline (whose Arabic voice quality varies across Android/iOS/Windows). Continuous Web Speech Recognition (`Voice Nav`) works best on **Chrome and Edge** (Brave blocks Google's Web Speech API by default — EchoLab detects and warns the user clearly).
- **Screen Readers (NVDA / VoiceOver / TalkBack):** Users can mute EchoLab's built-in TTS in the top bar while keeping Spatial Audio tones active so voices never collide, and the Welcome overlay places **`Skip to App`** first in DOM focus order.
- **Roadmap:** Direct Bluetooth HID Braille display output, offline Whisper-WASM speech recognition, classroom teacher packs, and structured user-study benchmarks (*time & accuracy to interpret a function graph with vs. without EchoLab*).

---

## 2. Demo Video Script (< 3 Minutes — Target ~2:35)

- **0:00 – 0:25 | The Problem & SDG 4 / 10 Hook (`0echolab.vercel.app`)**
  - *Visual:* Open `https://0echolab.vercel.app`. Show `Skip to App` focused first, toggle `EN ⇄ عربي`, click **Hear Spatial Sound**.
  - *Voiceover:* *"In low-resource classrooms from Mauritania to around the world, a single Braille display costs thousands of dollars—locking disabled students out of STEM graphs and modern textbooks. EchoLab is a free, zero-install, offline-ready web studio built for SDG 4 and SDG 10."*
- **0:25 – 1:10 | Core Strength: Exact Offline STEM Spatial Audio & Touchable Tactile SVG**
  - *Visual:* Click **Math Audio**, show the **`Computed mathematically · Offline exact`** badge, press **Play sweep** on `f(x)`/`g(x)`, click **`Read raw data`** to verify exact coordinates, then open **Export tactile SVG** and hover/click landmarks to hear them chime before printing.
  - *Voiceover:* *"For a blind learner, an AI hallucination on a graph is worse than no description at all. EchoLab computes math curves deterministically offline, maps X to left-right stereo headphones and Y to pitch, reads raw coordinates on demand, and lets students touch and hear Tactile SVG sheets before printing."*
- **1:10 – 1:55 | Dyslexia Reading Ruler, Voice Auto-Scroll & Switch-Access Auto-Scan**
  - *Visual:* Switch to **Learn**, open Accessibility Settings, demonstrate **Dyslexia Reading Ruler** and **Switch-Access Auto-Scan (`Space`)**, then open the `?` **Voice Guide** and show hands-free navigation scrolling cleanly to sections.
  - *Voiceover:* *"Beyond vision, EchoLab adapts to dyslexia with Easy Read and a line-tracking Reading Ruler, and to motor disabilities with Voice Navigation and single-key Switch-Access scanning."*
- **1:55 – 2:35 | EchoCast 2-Voice Spatial Podcast, Privacy & Closing**
  - *Visual:* Click **Play Spatial Podcast** (`EchoCast` L/R dialogue with live highlight), show the **AI-Generated** provenance badge and device-only privacy progress strip.
  - *Voiceover:* *"And with EchoCast—our bilingual left-and-right spatial audio podcast—any lesson becomes an engaging dialogue, with zero external tracking. Free, offline-capable, and built for every learner."*
