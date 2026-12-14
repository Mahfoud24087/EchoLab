# Ryze Hacks 2026 — EchoLab Submission Pack

- **Track:** Accessible Education
- **Division:** Undergraduate (19–22)
- **Live Demo:** https://0echolab.vercel.app *(remember to disable Vercel Authentication in Project Settings → Deployment Protection so judges can open it publicly)*
- **GitHub Repository:** https://github.com/Mahfoud24087/EchoLab
- **Submission Deadline:** December 17, 2026 at 11:45 PM PST

---

## 1. Devpost Submission Copy

### Project Name
**EchoLab — Inclusive Spatial Audio & AI Learning Studio**

### Tagline
*See With Sound. Learn Without Limits.* Turn any PDF, textbook photo, equation, or diagram into 3D spatial audio, natural bilingual voice, dyslexia-friendly reading, and 100% hands-free quizzes.

### Inspiration
Over 2.2 billion people live with vision impairment, and millions more navigate dyslexia or motor disabilities every day in classrooms built almost exclusively around dense visual textbooks and mouse-driven interfaces. Existing tools are fragmented: screen readers fail on math curves and scientific diagrams, PDF readers choke on Arabic/bilingual layouts, and standard study apps require constant clicking or typing. We built **EchoLab** so blind, low-vision, dyslexic, motor-impaired, and everyday students can learn **any subject in any language** together in one calm, inclusive studio.

### What It Does
1. **Universal Study Studio (`Learn`)**: Upload any **PDF**, **photo of a textbook/diagram**, or **pasted/spoken notes** across History, Medicine, Languages, Arts, or Science. EchoLab extracts content via server-side PDF parsing (`unpdf`) and bilingual OCR (`tesseract.js` Arabic + English), then generates:
   - **Simple (Easy Read)** vs. **Detailed (University)** explanations.
   - **Natural Bilingual Neural Voice** (`msedge-tts` in Arabic & English, never robotic browser-default voices).
   - **Interactive Spatial Maps** for visual diagrams (Human Heart, Van Gogh's *The Starry Night*, Animal Cell, uploaded images).
   - **AI Study Tutor & Dynamic Quizzes** tailored directly to the uploaded lesson with randomized A–D answer options.
2. **Hands-Free Voice Commander (`V`)**: Motor-impaired and blind learners can open lessons, switch tabs, scroll, stop/resume speech, generate quizzes, and answer multiple-choice questions completely by voice in English or Arabic.
3. **Blindfold Curtain (`C`)**: Screen-free auditory mode for blind users and empathy testing.
4. **Dyslexia & Severe Motor Accessibility**: Includes a **Dyslexia Reading Ruler** (horizontal focus band tracking pointer/focus), **Dyslexia-friendly spacing**, **100%–130% text scaling**, **WCAG AAA High Contrast theme**, and **Switch-Access Auto-Scan** (`Space` to select sequentially highlighted controls).
5. **Spatial Math & Data Audio (`Math Audio`)**: Real Web Audio stereo panning (`L ◀━━●━━▶ R`) and pitch mapping (`220–880 Hz`) for equations and charts, plus interactive **Tactile SVG Export** (`A4` / `Letter`) ready for embossers/swell paper.

### How We Built It
- **Frontend**: Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS, PWA Service Worker (`public/sw.js`) for offline resilience.
- **Spatial Audio & Neural Speech**: Web Audio API (`StereoPannerNode`, `BiquadFilterNode`, pentatonic/continuous quantization) + `msedge-tts` API route (`/api/tts`) + Web Speech Recognition.
- **Document & Vision Pipeline**: `/api/extract-pdf` (`unpdf`), `/api/study`, `/api/chat`, `/api/quiz-more`, and `/api/vision` powered by Groq (`openai/gpt-oss-120b`) / Gemini fallback + server-side `tesseract.js` (`ara+eng`).

### Challenges We Ran Into
- Balancing **rich accessibility** (Blindfold, Voice Control, Reading Ruler, Switch Access, Tactile SVG) with a **calm, uncluttered UI** so students aren't overwhelmed.
- Handling **browser security policies** (e.g. `User Activation` blocking programmatic file-picker clicks from async voice callbacks) cleanly by focusing the upload control for single-key `Space`/`Enter` activation.
- Fixing **Arabic RTL / BiDi** numeric rendering and building a reliable **bilingual neural TTS** endpoint (`ar-SA-ZariyahNeural` / `en-US-AriaNeural`).

### Accomplishments That We're Proud Of
- Built a truly **universal** assistive studio—not limited to math—tested with real Arabic History PDFs/images, Medicine, Art, and Languages.
- Zero-jank **3D acoustic & real-student intro experience** showcasing all four disability pillars (`Blind`, `Dyslexia`, `Motor`, `Multilingual`).
- Live **Student Progress & Mastery Tracker** (`Lessons studied`, `Quiz accuracy`, `Voice commands`) persisted locally.

### What's Next
- Direct Bluetooth Braille display (HID) output for tactile equations and quiz feedback.
- Teacher dashboard for exporting accessible lesson packs and class mastery reports.

---

## 2. Demo Video Script (< 3 Minutes — Target ~2:35)

- **0:00 – 0:25 | Opening Hook & Living Intro (`0echolab.vercel.app`)**
  - *Visual:* Open `https://0echolab.vercel.app`. Click through the 4 student pillars (`Blind`, `Dyslexia`, `Motor-Impaired`, `All Subjects`) and click **Hear Spatial Sound**.
  - *Voiceover:* *"2.2 billion people face vision impairment, alongside millions navigating dyslexia and motor disabilities—yet modern education is still locked behind visual PDFs and mouse clicks. Meet EchoLab: an inclusive spatial audio and AI studio built so every student learns without barriers."*
- **0:25 – 0:55 | Universal Upload (Any Subject, Any Language)**
  - *Visual:* Click **Enter EchoLab**. Upload a real PDF or textbook photo (e.g. Arabic History *House of Wisdom*), click **Start Learning**, and play the natural **Arabic/English Neural Voice**. Toggle **Simple (Easy Read)** vs. **Detailed**.
  - *Voiceover:* *"Upload any PDF, textbook photo, or notes—from Islamic History to Medicine. EchoLab extracts the text, translates it seamlessly, and reads it aloud with natural neural speech and Easy-Read spacing."*
- **0:55 – 1:30 | Dyslexia Reading Ruler & Blindfold + Voice Control**
  - *Visual:* Open **Accessibility Settings**, toggle **Dyslexia Reading Ruler**, move cursor over text. Then enable **Voice Nav (`V`)** and say `"Open quiz"` / `"Start quiz"` / `"Blindfold"` (or press `C`).
  - *Voiceover:* *"For dyslexic learners, our Reading Ruler keeps focus locked line by line. For blind and motor-impaired students, Voice Commander and Blindfold Mode turn the entire studio 100% hands-free and screen-free—plus Switch-Access Auto-Scan for single-key control."*
- **1:30 – 2:10 | Spatial Math & Tactile SVG Export**
  - *Visual:* Switch to **Math Audio**, play the stereo sweep (`sin(x)`), show the live frequency/pan indicator, and open **Export Tactile SVG** preview (`A4`, high-contrast).
  - *Voiceover:* *"In STEM, EchoLab maps equations and data charts into real 3D stereo sound—left-to-right panning and pitch—and exports embosser-ready Tactile SVG sheets."*
- **2:10 – 2:35 | AI Tutor, Dynamic Quiz & Closing**
  - *Visual:* Ask a question in **Ask AI**, answer a generated quiz question, and show the **Progress & Mastery Strip** updating on the launcher.
  - *Voiceover:* *"With built-in AI tutoring, dynamic quizzes, and offline PWA support, EchoLab turns accessibility from an afterthought into a superpower. Thank you."*
