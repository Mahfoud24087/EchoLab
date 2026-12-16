# EchoLab — Eyes-Only, Dyslexia-First & Adaptive Accessible Learning Studio

> **Built for Ryze Hacks 2026 (Accessible Education Track · UN SDG 4 & SDG 10)**  
> *Learn Without Barriers — By Eyes, Sound & Focus.*

**Live Demo:** https://0echolab.vercel.app

EchoLab is a **free, zero-install, privacy-first web studio** built to break down learning barriers for students with **severe motor disabilities (including non-speaking, eyes-only learners)**, **dyslexia**, and **multilingual needs**—especially in low-resource classrooms (such as Mauritania and the MENA/Africa region) where \$5,000–\$15,000 eye-tracking AAC systems and proprietary assistive software are completely out of reach.

## Production-Ready Flagship Pillars

### 1. Eyes-Only & Blink Camera Control (No Hands · No Head Movement · No Speech)
- **100% On-Device MediaPipe Face Landmarker (`@mediapipe/tasks-vision`):** Runs completely inside the browser—**zero camera video ever leaves the student's device**.
- **Two Adaptive Camera Modes:**
  - **Eyes-Only Mode (`العينان فقط` — for ALS / quadriplegia / locked-in syndrome):** Combines calm auto-scanning, **iris eye-glance stepping** (glance right → next, glance left → previous), and **deliberate blink-to-click (`0.21s–0.92s`)** that safely ignores both fast involuntary blinks (`< 0.21s`) and extended eye rest (`> 0.92s`).
  - **Head/Face Pointer Mode (`مؤشر الرأس`):** Butter-smooth smoothed cursor with blink-click, optional `1.2s` Dwell-to-Click, edge auto-scroll, and **hands-free drawing on the Draw-to-Sound Pad**.
- **Solving the OS File Picker Trap (3 Real Eyes-Only Study Workflows):** Because web pages cannot drive native Windows/macOS file dialogs via webcam, EchoLab gives eyes-only learners 3 trap-free ways to load & revise lessons:
  1. **Persistent My Saved Lessons Locker (`خزانة دروسي المحفوظة`):** Teachers/parents upload PDFs or photos once; lessons stay saved on-device for 1-blink independent revision.
  2. **1-Blink Camera Page Capture (`📷 التقط صفحة درس`):** Captures a textbook page straight from the open webcam without opening Windows Explorer.
  3. **Stephen-Hawking-Style Row-Column Eye-Blink Keyboard (Arabic & English):** Composes any question or topic with 2-step row→column blinks, includes 1-blink quick study phrases, and features **Speak for Me (`🔊 انطق لي`)** so non-speaking students can also voice messages aloud.
- Complemented by **Voice Commander (`V`)** (with `?` guide and auto-scrolling) and single-key **Switch-Access Auto-Scan (`Space`)**.

### 2. Dyslexia-Friendly Reading & Universal Adaptive Study Studio (`Learn`)
- **WCAG AAA Accommodations:** High-Contrast & Light/Dark themes, `100%–130%` text scaling, dyslexia-friendly spacing, **Simple (Easy Read)** vs. **Detailed** summaries, live **Dyslexia Reading Ruler**, and **EchoCast** (2-voice bilingual spatial podcast with synchronized highlighting).
- **Adaptive Subject Blueprints (Not Generic ChatGPT Text):**
  - **Math/Graph Photos (`Image-to-Sound`):** Client-side deterministic pixel-vision (`< 20 ms`) traces curves and colored features (`x² - y = 0`, Focus `F`, Directrix `d`) straight from uploaded photos and bridges them into `Math Audio` & Braille SVG.
  - **Anatomy & Science:** Renders an interactive 6-lobe **Human Brain SVG** or AI-designed custom vector diagram.
  - **Programming / CS:** Opens a line-numbered **Audio Code Walkthrough Studio** narrating execution step-by-step.
  - **Languages & Literature:** Breaks down poems and passages line-by-line while preserving poets/authors verbatim.

### 3. Spatial Audio & Tactile Braille Track *(Active Beta — In Continuous Development)*
- Clearly marked **`Beta · تجريبي`** throughout the app so evaluators know what is production-ready vs. actively evolving:
  - **15-Second Blindfold Spatial Challenge** (continuous Web Audio curve sweeps + live synced curve reveal).
  - **Draw-to-Sound & Tactile Pad** (sketch curves, shapes, or tactile letters with live stereo pitch, Touch-to-Hear exploration, and Braille SVG printing).
  - **Exact Offline `Math Audio` Lab** with **`Read raw data`** verification and pixel-exact **Touchable Tactile SVG Export**.
- *Honest Beta Roadmap:* Deep native testing and refinement with NVDA, VoiceOver, and TalkBack, plus Bluetooth HID Braille output and offline Whisper-WASM speech.

## Local Development

```bash
pnpm install
pnpm dev
```

Create `.env.local` (gitignored):

```env
GROQ_API_KEY=your_groq_api_key_here
```
