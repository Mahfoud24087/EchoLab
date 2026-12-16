# Ryze Hacks 2026 — EchoLab Submission Pack

- **Track:** Accessible Education (Sustainable & Inclusive Learning)
- **Division:** Undergraduate (19–22)
- **Live Demo:** https://0echolab.vercel.app
- **GitHub Repository:** https://github.com/Mahfoud24087/EchoLab
- **Submission Deadline:** December 17, 2026 at 11:45 PM PST

---

## 1. Devpost Submission Copy

### Project Name
**EchoLab — Offline-First Spatial Audio STEM & Adaptive Accessible Learning Studio**

### Tagline
*Learn Without Barriers. By Sound & Focus.* A free, zero-install, offline-capable web studio that turns equations, hand-drawn sketches, uploaded graphs, anatomy diagrams, code, and literature into real spatial audio, touchable Braille Tactile SVGs, dyslexia-friendly reading, and voice/switch-assisted learning.

### Inspiration & Sustainability (UN SDG 4 & SDG 10)
In under-resourced schools across **Mauritania, North/West Africa, and developing regions**, assistive hardware like refreshable Braille displays ($2,000–$5,000) and proprietary screen-reader STEM add-ons are out of reach. Blind, low-vision, dyslexic, and motor-impaired students are routinely excluded from graphs, science diagrams, and coding labs.

**EchoLab** directly advances **UN SDG 4 (Quality Education)** and **UN SDG 10 (Reduced Inequalities)**:
- **Zero-Cost & Zero-Install:** Runs in any modern browser on low-end phones or school laptops, with PWA offline caching (`public/sw.js`) and low-bandwidth (`Save-Data` / `2G`) image skipping.
- **Replaces Expensive Hardware:** Everyday headphones become a 3D spatial graph explorer, and standard printers/swell paper receive embosser-ready **Tactile SVG** sheets (including Brain anatomy, equations, and freehand teacher sketches).
- **Reusable by Teachers:** Educators can sketch any shape on the **Draw-to-Sound Pad**, upload a textbook photo, or paste equations/CSV data and immediately generate audible, touchable, and Braille-printable learning materials.

### Core Signature Innovations (Why EchoLab ≠ Generic AI Chat)
1. **15-Second Blindfold Spatial Challenge (Offline):**
   - Judges close their eyes and identify real curves (`0.25x² − 2`, `0.6x`, `sin(x)`) purely from continuous gliding stereo audio (`L ◀━━●━━▶ R`, `220–880 Hz`), axis clicks, and valley/peak chimes—measuring comprehension speed in seconds and revealing a synced live curve trace.
2. **Draw-to-Sound & Tactile Pad (Offline):**
   - Teachers or learners draw any freehand curve, shape, or tactile letter (`Wave`, `Mountain & Valley`, `Heart`, `Letter A`) with **live stereo pitch while drawing**, switch to **Touch-to-Hear** mode (blank canvas silent, strokes play distinct solid/dashed tactile audio + vibration), export/print directly as a **Braille Tactile SVG sheet**, or click **Explain My Drawing with AI**.
3. **Exact Offline Spatial STEM Lab (`Math Audio`) & Pixel-Exact Tactile SVG:**
   - Evaluates functions (`f(x)`, `g(x)`) and data charts deterministically offline with **`Read raw data`** verification.
   - Inside **Tactile SVG Export Preview**, blank paper stays silent, solid curves glide continuously, dashed lines produce bumpy tactile ticks, and landmarks (`■`, `▽`, `▲`, `○`) snap pixel-accurately with double `"tac-tac"` clicks and chimes before printing.
4. **Universal Adaptive Study Studio (`Learn`) + Client-Side Pixel Vision:**
   - **Image-to-Sound & Touch-to-Hear Ink:** Uploading a graph photo (like `x² - y = 0` with Focus `F` and Directrix `d`) extracts the curve and colored markers directly from image pixels in `< 20 ms`, allowing direct stereo curve sweeping over the photo, touch-to-hear ink tracing, and one-click transfer into `Math Audio` & Braille SVG export.
   - **Adaptive Subject Blueprints:** Anatomy topics render an interactive 6-lobe **Human Brain SVG** or AI-designed custom vector diagram (also exportable to Braille SVG); Programming topics launch a line-numbered **Audio Code Walkthrough Studio**; Literature/Language uploads launch a line-by-line breakdown preserving poets/authors verbatim.
   - **EchoCast (2-Voice Spatial Podcast), Dyslexia Reading Ruler, Voice Commander (`V`), & Switch-Access Auto-Scan (`Space`):** Built end-to-end for blind, dyslexic, motor-impaired, and multilingual Arabic/English learners—with device-only private progress stats and zero external tracking.

### Honest Limitations & Roadmap
- **OCR & Scans:** Client-side Tesseract OCR (`ara+eng+fra` with adaptive contrast scaling) paired with pixel-vision geometry handles clean graphs and printed pages reliably; blurry scans or dense handwriting remain challenging and surface clear fallback notices.
- **Voice & Screen Readers:** Neural Arabic/English TTS (`/api/tts`) requires internet access and gracefully falls back to browser speech offline; continuous `Voice Nav` works best on **Chrome and Edge** (Brave blocks Google's Web Speech API by default—EchoLab detects and warns the user). Screen-reader users (NVDA/VoiceOver/TalkBack) can mute EchoLab's TTS in the top bar while keeping Spatial Audio active.
- **Roadmap:** Direct Bluetooth HID Braille display output, offline Whisper-WASM speech input, classroom teacher packs, and controlled blind-student comprehension benchmarks.

---

## 2. Demo Video Script (< 3 Minutes — Target ~2:45)

- **0:00 – 0:25 | The Problem & 15-Second Blindfold Hook (`0echolab.vercel.app`)**
  - *Visual:* Open `https://0echolab.vercel.app`, show `Skip to App` focused first, enter workspace, and launch **15-Second Blindfold Challenge** (`Play Mystery Graph` → reveal synced curve).
  - *Voiceover:* *"In schools from Mauritania to around the world, a $3,000 Braille display locks disabled students out of STEM graphs and modern classrooms. Watch how EchoLab lets anyone interpret a hidden curve in 15 seconds using only ordinary headphones—offline and free."*
- **0:25 – 1:10 | Draw-to-Sound Pad & Pixel-Exact Touchable Tactile SVG**
  - *Visual:* Open **Draw-to-Sound & Tactile Pad**, draw a mountain wave hearing live stereo pitch, switch to **Touch-to-Hear** showing silence on blank space vs sound on the line, click **Print Braille Sheet**, then show **Math Audio** (`Read raw data` + Tactile SVG preview snapping on intersection `■`).
  - *Voiceover:* *"A teacher can sketch any curve, shape, or letter in three seconds, hand the screen to a blind student to explore by touch and sound, and print a Braille-ready swell-paper sheet—all deterministically offline."*
- **1:10 – 2:05 | Universal Adaptive AI Studio (Parabola Photo → Brain Anatomy → Python Code)**
  - *Visual:* Upload the `x² - y = 0` parabola image → click **Hear This Graph in Stereo** directly on the uploaded photo + show **Math & Braille Bridge**; then briefly show the designed **6-Lobe Human Brain SVG** and **Audio Code Walkthrough Studio** highlighting Python lines as it speaks.
  - *Voiceover:* *"Unlike generic AI chatbots that only output walls of text, EchoLab adapts to every subject: graph photos become audible curves you can touch and print, anatomy topics become interactive tactile diagrams like this 6-lobe brain, and coding lessons narrate step-by-step."*
- **2:05 – 2:45 | Dyslexia, Motor Accessibility, EchoCast & SDG 4 / 10 Closing**
  - *Visual:* Toggle **Dyslexia Reading Ruler** and **Switch-Access Auto-Scan (`Space`)**, trigger **EchoCast** 2-voice spatial podcast (`Host` left / `Expert` right), and show the private on-device progress strip.
  - *Voiceover:* *"With a Reading Ruler for dyslexia, Voice and Switch-Access control for motor disabilities, and bilingual EchoCast podcasts, EchoLab brings SDG 4 and SDG 10 to every browser—free, private, and built for every mind."*
