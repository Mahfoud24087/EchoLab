# Ryze Hacks 2026 — EchoLab Submission Pack

- **Track:** Accessible Education (Sustainable & Inclusive Learning)
- **Division:** Undergraduate (19–22)
- **Live Demo:** https://0echolab.vercel.app
- **GitHub Repository:** https://github.com/Mahfoud24087/EchoLab
- **Submission Deadline:** December 17, 2026 at 11:45 PM PST

---

## 1. Devpost Submission Copy

### Project Name
**EchoLab — Eyes-Only, Dyslexia-First & Adaptive Accessible Learning Studio**

### Tagline
*Learn Without Barriers — By Eyes, Sound & Focus.* A free, zero-install, privacy-first web studio replacing \$10,000 eye-tracking AAC hardware and inaccessible textbooks with on-device Eyes-Only Blink Navigation, Row-Column Blink Typing, Dyslexia Reading Tools, and an Adaptive Subject Studio.

### Inspiration & Sustainability (UN SDG 4 & SDG 10)
In under-resourced classrooms across **Mauritania, North/West Africa, and developing regions**, eye-tracking AAC devices (like Tobii Dynavox, \$5,000–\$15,000) and specialized dyslexia/Braille software are unaffordable. Students who cannot move their hands or speak—or who struggle with dyslexia—are left behind.

**EchoLab** advances **UN SDG 4 (Quality Education)** and **UN SDG 10 (Reduced Inequalities)**:
- **Zero-Cost & Zero-Install:** Works in any browser on an ordinary laptop or phone webcam with **100% on-device MediaPipe processing** (zero video uploaded, zero subscription).
- **Reusable by Teachers & Families:** Teachers can upload PDFs/photos into a student's persistent **My Saved Lessons Locker** or sketch shapes on the **Draw-to-Sound Pad**, enabling independent revision anytime.

### Flagship Production-Ready Pillars
1. **Eyes-Only & Blink Camera Control (No Hands · No Head Movement · No Speech):**
   - **Eyes-Only Mode:** Uses `@mediapipe/tasks-vision` FaceLandmarker locally in WebAssembly/WebGL for calm auto-scan, **iris eye-glance stepping** (`Look Right → Next`, `Look Left → Previous`), and **deliberate blink-to-click (`0.21s–0.92s`)** that safely filters out natural fast blinks and resting eye closure.
   - **Head/Face Pointer Mode:** Smooth cursor + Blink/Dwell (`1.2s`) click + edge auto-scroll + **hands-free drawing** on the Draw-to-Sound Pad.
   - **Solving the OS File Picker Trap:** Because web apps cannot control Windows/macOS file dialogs via webcam, EchoLab provides 3 trap-free eyes-only study paths: **(1) Persistent My Saved Lessons Locker**, **(2) 1-Blink Camera Page Capture** straight from the webcam, and **(3) Stephen-Hawking-Style Row-Column Eye-Blink Keyboard** (AR + EN + quick phrases + `Speak for Me` voice output).
   - Paired with **Voice Commander (`V`)** and single-key **Switch-Access Auto-Scan (`Space`)**.
2. **Dyslexia-Friendly Reading & Universal Adaptive Study Studio (`Learn`):**
   - **Dyslexia Suite:** WCAG AAA High Contrast, `100%–130%` text scale, dyslexia spacing, **Easy Read** vs. **Detailed** toggle, live **Dyslexia Reading Ruler**, and **EchoCast** 2-voice spatial podcast.
   - **Adaptive Blueprints (Beyond Generic AI Chat):** Uploading a graph photo (`x² - y = 0`) triggers real browser pixel-vision curve extraction (`Image-to-Sound`); asking about anatomy renders an interactive **6-Lobe Human Brain SVG** (or custom vector diagram); coding launches a line-numbered **Audio Code Walkthrough Studio**; literature preserves poets/authors verbatim in a line-by-line breakdown.
3. **Spatial Audio & Tactile Braille Track *(Honest Active Beta)*:**
   - Clearly labeled **`Beta`** inside EchoLab so judges see our engineering discipline: includes the **15-Second Blindfold Spatial Challenge**, **Draw-to-Sound & Tactile Pad**, and offline **`Math Audio` Lab** with **`Read raw data`** and **Touchable Tactile SVG Export**. Full professional screen-reader validation (NVDA/VoiceOver/TalkBack) is explicitly on our active roadmap.

---

## 2. Demo Video Script (< 3 Minutes — Target ~2:45)

- **0:00 – 0:25 | The Real Problem (SDG 4 & SDG 10)**
  - *Visual:* Open `https://0echolab.vercel.app`. Show `EN ⇄ عربي` toggle and enter workspace.
  - *Voiceover:* *"For a student who cannot move or speak, a single Tobii eye-tracking system costs up to \$15,000—making inclusive education impossible in low-resource schools across Mauritania and the world. EchoLab turns any standard browser and laptop webcam into a free, private, adaptive learning studio."*
- **0:25 – 1:25 | Showstopper: Eyes-Only & Blink Control (Zero Hands, Zero Speech, Zero Traps)**
  - *Visual:* Click **Eye Nav** (`تحكم بالعين`) — show **`🔒 100% On-Device`** mini preview & live blink meter. Demonstrate Eyes-Only Auto-Scan + Blink-to-Click opening **Row-Column Blink Keyboard** (`كيبورد الرمش`) to send a lesson request + show **My Saved Lessons Locker** and **1-Blink Camera Page Snap** (solving the OS file picker trap!). Briefly toggle **Head Pointer** to draw a curve hands-free on **Draw-to-Sound Pad**.
  - *Voiceover:* *"Using on-device MediaPipe—with zero video ever leaving the computer—students navigate by eye glance and deliberate blinks, type with a Stephen-Hawking-style Row-Column Blink Keyboard, and revise saved or camera-snapped lessons without ever getting trapped in an OS file dialog."*
- **1:25 – 2:15 | Universal Adaptive Studio & Dyslexia Suite**
  - *Visual:* Upload the `x² - y = 0` parabola image → hear pixel-extracted stereo curve; then show the designed **6-Lobe Human Brain SVG** and **Audio Code Walkthrough Studio**; toggle **Dyslexia Reading Ruler** and play **EchoCast** 2-voice podcast.
  - *Voiceover:* *"Unlike generic AI chatbots, EchoLab adapts to every subject: math photos become audible curves, anatomy becomes an interactive tactile brain, code narrates step-by-step, and dyslexic learners read calmly with Easy Read, Reading Ruler, and EchoCast."*
- **2:15 – 2:45 | Honest Beta Spatial Audio Track & Closing**
  - *Visual:* Briefly open **15-Second Blindfold Challenge (`Beta`)** and **Tactile Braille SVG** preview, then close on the private on-device stats strip.
  - *Voiceover:* *"And our active Beta spatial audio track brings offline math graphs and printable Braille SVGs—free, private, and built for UN SDG 4 and SDG 10."*
