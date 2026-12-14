# EchoLab — Inclusive Spatial Audio & AI Learning Studio

> **Built for Ryze Hacks 2026 (Accessible Education Track)**  
> *See With Sound. Learn Without Limits.*

EchoLab turns **any PDF, textbook photo, pasted notes, equation, or scientific diagram** into **3D spatial audio**, **natural bilingual voice (Arabic & English)**, **dyslexia-friendly reading**, and **100% hands-free voice navigation & quizzes** — designed for **blind, low-vision, dyslexic, motor-impaired, and everyday learners**.

## Key Features

- **Universal Study Studio (`Learn`)**: Upload PDFs (`unpdf`), textbook/diagram photos (server-side OCR + AI vision), or type any topic across **History, Medicine, Languages, Art, and Science** — get structured lessons, **Simple (Easy Read)** vs. **Detailed (University)** modes, and **natural neural voice** (`msedge-tts` in Arabic & English).
- **Hands-Free Voice Commander (`V`)**: Navigate tabs, open lessons, scroll, stop/resume speech, generate quizzes, and answer questions completely by voice in Arabic and English.
- **Blindfold Mode (`C`)**: Full-screen accessible audio-only overlay for screen-free auditory learning.
- **Spatial Math & Data Audio (`Math Audio`)**: Explore equations and charts with real Web Audio stereo panning (`L ◀━━●━━▶ R`), pitch mapping (`220–880 Hz`), landmark jumping, and **Tactile SVG Export** (`A4` / `Letter`).
- **Offline-First PWA & Accessibility Settings**: High Contrast, Studio Dark, Clean Light, Dyslexia-friendly spacing, text scaling (`100%–130%`), reduced motion, and synth timbre/speech rate controls.

## Tech Stack

- **Framework**: Next.js 16 (App Router) + React 19 + TypeScript + Tailwind CSS
- **Audio & Voice**: Web Audio API (`StereoPannerNode`, `BiquadFilterNode`), `msedge-tts`, Web Speech Recognition
- **Document & Vision**: `unpdf`, `tesseract.js` (`ara+eng`), Groq / Gemini API (`GROQ_API_KEY` or `GEMINI_API_KEY`)

## Local Development

```bash
pnpm install
pnpm dev
```

Create `.env.local` (never commit secrets):

```env
GROQ_API_KEY=your_groq_api_key_here
```

## Deploying to Vercel

1. Push this repository to GitHub.
2. Import the project in Vercel and add `GROQ_API_KEY` (or `GEMINI_API_KEY`) in **Project Settings → Environment Variables**.
3. Deploy!
