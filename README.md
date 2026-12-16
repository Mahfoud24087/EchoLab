# EchoLab — Offline-First Spatial Audio STEM & Adaptive Accessible Learning Studio

> **Built for Ryze Hacks 2026 (Accessible Education Track · UN SDG 4 & SDG 10)**  
> *Learn Without Barriers. By Sound & Focus.*

**Live Demo:** https://0echolab.vercel.app

EchoLab is a **free, zero-install, offline-capable web studio** designed to make STEM graphs, equations, anatomy diagrams, code, and literature accessible to **blind, low-vision, dyslexic, motor-impaired, and everyday students**—especially in low-resource schools (such as Mauritania and the MENA/Africa region) where proprietary $3,000 Braille displays and paid assistive software are unaffordable.

## What Makes EchoLab Different From Generic AI Chatbots

1. **15-Second Blindfold Spatial Challenge (Offline):** Judges and learners close their eyes, listen to continuous gliding Web Audio curves (`f(x)` mapped to L→R stereo pan + 220–880 Hz pitch + axis clicks + valley/peak chimes), measure comprehension time to the tenth of a second, and verify with a live synced curve trace.
2. **Draw-to-Sound & Tactile Pad (Offline):** Teachers, parents, or students sketch any curve, shape, or tactile letter (`Wave`, `Mountain`, `Heart`, `Letter A`, or freehand) and hear real-time stereo pitch while drawing, hand the screen to a blind learner for **Touch-to-Hear** exploration (blank canvas silent, solid/dashed strokes play distinct acoustic textures), print as a **Braille-ready Tactile SVG sheet**, or click **Explain My Drawing with AI**.
3. **Exact Offline Spatial STEM Lab (`Math Audio`):** Deterministically computes mathematical curves (`f(x)`, `g(x)`) and CSV charts offline with zero AI hallucination—featuring **`Read raw data`** verification and pixel-exact **Touchable Tactile SVG Export** (`A4` / `Letter`) where blank paper stays silent, solid curves glide continuously, dashed lines click rhythmically, and intersections/valleys/peaks ring with double `"tac-tac"` + harmonic chimes before printing.
4. **Universal Adaptive Study Studio (`Learn`) + Client-Side Pixel Vision:**
   - **Image-to-Sound & Touch-to-Hear Ink:** Uploading a graph photo (e.g., `x² - y = 0` with Focus `F` and Directrix `d`) runs a deterministic browser pixel-vision pass (`< 20 ms`) to extract the curve trace, colored lines, and focal markers—letting students sweep the uploaded photo directly into stereo audio, touch ink lines with silence on blank space, and jump in one click into `Math Audio` & Braille SVG export.
   - **Subject-Specific Interactive Blueprints:** Asking about or uploading **Anatomy/Science** generates an interactive 6-lobe **Human Brain SVG** or custom vector diagram (also Braille-printable); **Programming/CS** opens a line-numbered **Audio Code Walkthrough Studio**; **Languages/Poetry** opens a line-by-line literature spotlight preserving authors verbatim.
   - **EchoCast (2-Voice Spatial Podcast):** Turns any lesson into a 6-turn bilingual dialogue (`Host` Left ear · `Expert` Right ear) with live transcript highlight and automatic voice-overlap prevention.
5. **Dyslexia, Motor & Screen-Reader Accommodations:** WCAG AAA High Contrast, `100%–130%` text scaling, **Easy Read** vs. **Detailed** summaries, a live **Dyslexia Reading Ruler**, **Voice Commander (`V`)** with an interactive `?` guide and smooth auto-scrolling, and single-key **Switch-Access Auto-Scan (`Space`)**.

## Trust, Privacy & Honest Limitations

- **Provenance & Privacy:** Clearly separates **Computed Mathematically (Offline Exact)** from **AI-Generated (Verify Critical Details)** badges, shows an educational notice on anatomy lessons, guards file sizes (`10 MB` PDF / `6 MB` image), skips heavy intro images on `2G / Save-Data`, and stores learning stats **on-device only** with one-click reset.
- **OCR & Scans:** Client-side Tesseract OCR (`ara+eng+fra` with adaptive contrast scaling) paired with pixel-vision geometry handles clean graphs and printed pages well; blurry photos or dense handwritten notes remain limited and fall back honestly.
- **Speech & Screen Readers:** Neural AR/EN TTS (`/api/tts` via `msedge-tts`) works online with automatic browser-speech fallback offline; Web Speech Recognition (`Voice Nav`) works best on **Chrome / Edge**. NVDA/VoiceOver/TalkBack users can mute EchoLab's TTS in the top bar while keeping Spatial Audio tones active.

## Local Development

```bash
pnpm install
pnpm dev
```

Create `.env.local` (gitignored):

```env
GROQ_API_KEY=your_groq_api_key_here
```
