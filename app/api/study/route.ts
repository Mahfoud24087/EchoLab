import { callGemini, parseGeminiJson, resolveGeminiKey, shuffleQuizOptions, type GeminiPart } from '@/lib/echolab/gemini-server'
import { tryCompile } from '@/lib/echolab/math-eval'
import type { CustomSvgShape, MathGraphBlueprint } from '@/lib/echolab/study-presets'

export const runtime = 'nodejs'
export const maxDuration = 60

const STUDY_PROMPT = `You are EchoLab, a world-class adaptive & accessible learning studio designed for blind, low-vision, dyslexic, motor-impaired, and everyday students across EVERY academic subject.

Your job is NOT to produce a generic one-size-fits-all summary. First identify WHAT the student uploaded or asked about, choose the exact matching "lessonType", and build a RICH, ACCURATE, DOMAIN-TAILORED interactive learning blueprint in valid JSON ONLY:

{
  "lessonType": "math" | "diagram" | "code" | "language" | "general",
  "category": "medicine" | "cs" | "arts" | "languages" | "science" | "general",
  "title": { "en": string, "ar": string },
  "subject": { "en": string, "ar": string },
  "simpleSummary": { "en": string, "ar": string },
  "detailedSummary": { "en": string, "ar": string },
  "readingPassage": { "en": string, "ar": string },
  "keyTerms": [
    { "term": { "en": string, "ar": string }, "definition": { "en": string, "ar": string } }
  ],
  "regions": [
    { "id": string, "name": { "en": string, "ar": string }, "desc": { "en": string, "ar": string }, "x": number, "y": number }
  ],
  "mathGraph": {
    "fExpr": string,
    "gExpr": string,
    "xMin": number,
    "xMax": number,
    "fLabel": { "en": string, "ar": string },
    "gLabel": { "en": string, "ar": string }
  },
  "customDiagram": {
    "preset": "brain" | "heart" | "cell" | "none",
    "subtitle": { "en": string, "ar": string },
    "shapes": [
      {
        "type": "path" | "ellipse" | "circle" | "rect" | "line" | "polygon",
        "regionId": string,
        "d": string,
        "cx": number, "cy": number, "r": number, "rx": number, "ry": number,
        "x": number, "y": number, "width": number, "height": number,
        "x1": number, "y1": number, "x2": number, "y2": number,
        "points": string,
        "fill": string, "stroke": string, "strokeWidth": number, "dash": string
      }
    ]
  },
  "codeLab": {
    "language": string,
    "title": { "en": string, "ar": string },
    "code": string,
    "sampleOutput": string,
    "steps": [
      { "lineStart": number, "lineEnd": number, "title": { "en": string, "ar": string }, "explanation": { "en": string, "ar": string } }
    ]
  },
  "languageLab": {
    "authorOrSource": { "en": string, "ar": string },
    "lines": [
      { "original": string, "meaning": { "en": string, "ar": string }, "note": { "en": string, "ar": string } }
    ]
  },
  "quiz": [
    {
      "prompt": { "en": string, "ar": string },
      "options": [{ "en": string, "ar": string }, { "en": string, "ar": string }, { "en": string, "ar": string }, { "en": string, "ar": string }],
      "correctIndex": number,
      "explanation": { "en": string, "ar": string }
    }
  ]
}

CRITICAL DOMAIN-SPECIFIC RULES:
1. Choose "lessonType" carefully and include ONLY the domain field that matches (omit irrelevant ones):
   - "math": For equations, parabolas, functions, calculus, geometry graphs, or physics curves.
     * MUST include "mathGraph" with clean JS-math-evaluator syntax using explicit * for multiplication (e.g. for "x² - y = 0" with directrix d, fExpr: "x^2", gExpr: "-0.25", xMin: -2.5, xMax: 2.5; for "0.25x² - 2", fExpr: "0.25*x^2 - 2"). Supported functions: sin, cos, tan, sqrt, abs, exp, ln, log, pi, e.
     * MUST include 4–6 accurate "regions" positioned at the EXACT (x, y) 0–100 coordinates reported in the Visual Pixel Analysis & OCR blocks (e.g. Vertex, Focus F, Directrix d, Left Branch, Right Branch, Equation Label). Explain the full mathematical meaning in detail!
   - "diagram": For anatomy (brain, heart, lungs, eye, skeleton), biology (cell, photosynthesis, DNA), physics/engineering (circuit, optics, atom), geography/earth science (volcano, water cycle, solar system), or uploaded diagrams/maps/art.
     * If the subject is the HUMAN BRAIN / NEUROLOGY: set customDiagram.preset = "brain" and provide 6 detailed brain "regions" using ids "frontal" (x:28, y:36), "parietal" (x:58, y:24), "occipital" (x:80, y:44), "temporal" (x:52, y:56), "cerebellum" (x:72, y:74), "brainstem" (x:54, y:86) tailored specifically to the user's question/material!
     * If the subject is the HEART: set customDiagram.preset = "heart" with ids "ra", "rv", "pa", "lv", "aorta".
     * If the subject is a CELL: set customDiagram.preset = "cell" with ids "membrane", "nucleus", "mitochondria", "golgi", "er", "ribosome".
     * For ANY OTHER visual subject (e.g. lungs, atom, volcano, solar system, electric circuit, water cycle, digestive system, neural network): set customDiagram.preset = "none" and design 6–12 clean, well-proportioned vector shapes inside a 1000x540 viewBox (use calm accessible colors like #f59e0b, #38bdf8, #34d399, #a78bfa, #fb7185, #94a3b8 with translucent fills like rgba(56,189,248,0.18)), linking shapes via regionId to your 4–7 "regions" (where region x = shapeCenterX/10, y = shapeCenterY/5.4)!
   - "code": For programming, algorithms, Python, JavaScript/TypeScript, C++, Java, SQL, recursion, data structures, web dev, or code screenshots.
     * MUST include "codeLab" with clean, well-indented, realistic code (8–22 lines) directly teaching or explaining the uploaded/asked topic, "sampleOutput", and 4–6 "steps" with accurate 1-based lineStart/lineEnd numbers explaining step-by-step how the code executes!
     * Set "regions": [] unless an image was uploaded with visual areas.
   - "language": For poetry, literature, Arabic/French/English reading passages, grammar, vocabulary, or history texts.
     * MUST include "languageLab" with verbatim "authorOrSource" (NEVER invent "unknown" if a poet/author/title appears anywhere in the input!) and 3–6 "lines" breaking down key verses/sentences with clear bilingual meanings and literary/grammatical notes.
   - "general": Only when none of the above 4 fits.

2. QUALITY & BILINGUAL EXCELLENCE:
   - Arabic MUST be fluent, accurate Modern Standard Arabic (العربية الفصحى السليمة).
   - "simpleSummary": 3–4 crystal-clear plain sentences ideal for beginners and dyslexic readers.
   - "detailedSummary": 4–6 rigorous, deeply informative university-level sentences directly answering every detail of what the student uploaded or asked.
   - "readingPassage": Rich study walkthrough or sensory description. Preserve ALL names, formulas, dates, authors, and symbols verbatim.
   - "keyTerms": 4–6 essential bilingual terms directly from this material.
   - "quiz": 5–6 varied multiple-choice questions (4 options each, correctIndex 0..3) strictly testing concepts from THIS material.`

const MAX_BYTES = 4 * 1024 * 1024

function sanitizeMathGraph(raw: unknown): MathGraphBlueprint | undefined {
  if (!raw || typeof raw !== 'object') return undefined
  const m = raw as Record<string, unknown>
  const fExpr = typeof m.fExpr === 'string' ? m.fExpr.trim() : ''
  if (!fExpr) return undefined
  const compiledF = tryCompile(fExpr)
  if (!compiledF.fn) return undefined

  let gExpr: string | undefined
  if (typeof m.gExpr === 'string' && m.gExpr.trim()) {
    const cg = tryCompile(m.gExpr.trim())
    if (cg.fn) gExpr = m.gExpr.trim()
  }

  const rawMin = Number(m.xMin)
  const rawMax = Number(m.xMax)
  const xMin = Number.isFinite(rawMin) ? Math.max(-50, Math.min(40, rawMin)) : -5
  const xMax = Number.isFinite(rawMax) && rawMax > xMin ? Math.min(50, rawMax) : xMin + 10

  const fLabel =
    m.fLabel && typeof m.fLabel === 'object' ? (m.fLabel as { en: string; ar: string }) : undefined
  const gLabel =
    m.gLabel && typeof m.gLabel === 'object' ? (m.gLabel as { en: string; ar: string }) : undefined

  return { fExpr, gExpr, xMin, xMax, fLabel, gLabel }
}

const ALLOWED_SHAPE_TYPES = new Set(['path', 'ellipse', 'circle', 'rect', 'line', 'polygon'])
const SAFE_COLOR = /^(#[0-9a-fA-F]{3,8}|rgba?\([0-9.,\s%]+\)|none|transparent)$/

function sanitizeShapes(raw: unknown): CustomSvgShape[] {
  if (!Array.isArray(raw)) return []
  const out: CustomSvgShape[] = []
  for (const item of raw.slice(0, 24)) {
    if (!item || typeof item !== 'object') continue
    const s = item as Record<string, unknown>
    if (typeof s.type !== 'string' || !ALLOWED_SHAPE_TYPES.has(s.type)) continue
    const shape: CustomSvgShape = { type: s.type as CustomSvgShape['type'] }
    if (typeof s.regionId === 'string') shape.regionId = s.regionId.slice(0, 40)
    if (typeof s.d === 'string' && /^[MmLlHhVvCcSsQqTtAaZz0-9.,\s\-+eE]+$/.test(s.d)) shape.d = s.d.slice(0, 900)
    if (typeof s.points === 'string' && /^[0-9.,\s\-]+$/.test(s.points)) shape.points = s.points.slice(0, 400)
    for (const k of ['cx', 'cy', 'r', 'rx', 'ry', 'x', 'y', 'width', 'height', 'x1', 'y1', 'x2', 'y2', 'strokeWidth'] as const) {
      const n = Number(s[k])
      if (Number.isFinite(n)) shape[k] = n
    }
    if (typeof s.fill === 'string' && SAFE_COLOR.test(s.fill.trim())) shape.fill = s.fill.trim()
    if (typeof s.stroke === 'string' && SAFE_COLOR.test(s.stroke.trim())) shape.stroke = s.stroke.trim()
    if (typeof s.dash === 'string' && /^[0-9.\s,]+$/.test(s.dash.trim())) shape.dash = s.dash.trim()
    out.push(shape)
  }
  return out
}

export async function POST(req: Request) {
  let body: {
    kind?: unknown
    image?: unknown
    text?: unknown
    userPrompt?: unknown
    visualReport?: unknown
    ocrBlocks?: unknown
    apiKey?: unknown
    model?: unknown
  }
  try {
    body = (await req.json()) as typeof body
  } catch {
    return Response.json({ error: 'Invalid JSON' }, { status: 400 })
  }

  const key = resolveGeminiKey(body.apiKey)
  if (!key) {
    return Response.json({ error: 'API key required for AI study transformation', code: 'NO_API_KEY' }, { status: 502 })
  }

  const userPrompt = typeof body.userPrompt === 'string' ? body.userPrompt.trim().slice(0, 1200) : ''
  const visualReport = typeof body.visualReport === 'string' ? body.visualReport.trim().slice(0, 2000) : ''
  const ocrBlocks = Array.isArray(body.ocrBlocks)
    ? (body.ocrBlocks as { text?: unknown; x?: unknown; y?: unknown }[])
        .filter((b) => typeof b.text === 'string' && b.text.trim())
        .slice(0, 14)
        .map((b) => `"${String(b.text).trim()}" at (x=${Number(b.x) || 50}%, y=${Number(b.y) || 50}%)`)
    : []

  const parts: GeminiPart[] = [{ text: STUDY_PROMPT }]

  if (body.kind === 'image') {
    const image = body.image
    if (typeof image !== 'string' || !/^data:image\/(png|jpe?g|webp|gif);base64,/.test(image)) {
      return Response.json({ error: 'Invalid image data URL' }, { status: 400 })
    }
    const base64 = image.slice(image.indexOf(',') + 1)
    if (base64.length * 0.75 > MAX_BYTES) {
      return Response.json({ error: 'Image too large (max 4 MB)' }, { status: 413 })
    }
    const mime = image.slice(5, image.indexOf(';'))
    const usingGroq = key.startsWith('gsk_') || (!!process.env.GROQ_API_KEY && !key.startsWith('AIza'))

    if (usingGroq) {
      const clientText = typeof body.text === 'string' ? body.text.trim() : ''
      let extractedText = clientText
      let serverBlocks: string[] = ocrBlocks

      if (!extractedText && !visualReport) {
        try {
          const { createWorker } = await import('tesseract.js')
          const worker = await createWorker(['ara', 'eng'], 1, { cachePath: '/tmp' })
          try {
            const buf = Buffer.from(base64, 'base64')
            const ocr = await worker.recognize(buf, {}, { blocks: true })
            extractedText = (ocr.data.text ?? '').trim()
            serverBlocks = (ocr.data.blocks ?? [])
              .map((b) => (b.text ?? '').replace(/\s+/g, ' ').trim())
              .filter((t) => t.length >= 1)
              .slice(0, 12)
          } finally {
            await worker.terminate()
          }
        } catch (e) {
          console.error('[echolab] server OCR failed', e)
        }
      }

      if (!extractedText && !visualReport && !userPrompt) {
        return Response.json({ error: 'No readable text or visual structure found in image', code: 'OCR_EMPTY' }, { status: 502 })
      }

      const combinedSections = [
        'UPLOADED STUDY IMAGE ANALYSIS:',
        userPrompt ? `Student question / request: ${userPrompt}` : '',
        extractedText ? `Extracted OCR text from image:\n${extractedText.slice(0, 6000)}` : 'OCR text: (minimal or pure visual diagram)',
        serverBlocks.length ? `Detected text/label positions (0-100% grid):\n${serverBlocks.map((b, i) => `${i + 1}. ${b}`).join('\n')}` : '',
        visualReport ? `Deterministic Pixel Geometry Analysis (measured directly from image pixels):\n${visualReport}` : '',
      ]
        .filter(Boolean)
        .join('\n\n')

      parts.push({ text: combinedSections })
    } else {
      parts.push({ inline_data: { mime_type: mime, data: base64 } })
      const extraNotes = [
        userPrompt ? `Student question / request: ${userPrompt}` : '',
        visualReport ? `Measured pixel coordinates on image (0-100%):\n${visualReport}` : '',
      ]
        .filter(Boolean)
        .join('\n\n')
      if (extraNotes) parts.push({ text: extraNotes })
    }
  } else {
    const text = typeof body.text === 'string' ? body.text.trim() : ''
    const combined = [userPrompt && text !== userPrompt ? `Student request: ${userPrompt}` : '', text].filter(Boolean).join('\n\n')
    if (!combined) return Response.json({ error: 'Study text or topic is required' }, { status: 400 })
    const isShortTopic = combined.length < 180 && !combined.includes('\n')
    parts.push({
      text: isShortTopic
        ? `The student asked to learn about this topic. Choose the best lessonType (math, diagram, code, or language) and build a complete, deeply detailed, adaptive interactive bilingual lesson:\n\nTopic / Request: ${combined}`
        : `Study material to transform into an adaptive, deeply detailed accessible bilingual lesson:\n\n${combined.slice(0, 10000)}`,
    })
  }

  try {
    const raw = await callGemini({
      apiKey: key,
      model: typeof body.model === 'string' ? body.model : 'gemini-2.5-flash',
      parts,
      jsonMode: true,
      temperature: 0.25,
    })
    const parsed = parseGeminiJson<Record<string, unknown>>(raw)

    // Sanitize adaptive blueprints cleanly before returning
    const safeMath = sanitizeMathGraph(parsed.mathGraph)
    if (safeMath) parsed.mathGraph = safeMath
    else delete parsed.mathGraph

    if (parsed.customDiagram && typeof parsed.customDiagram === 'object') {
      const cd = parsed.customDiagram as Record<string, unknown>
      const preset =
        cd.preset === 'brain' || cd.preset === 'heart' || cd.preset === 'cell' ? cd.preset : 'none'
      parsed.customDiagram = {
        preset,
        subtitle: cd.subtitle && typeof cd.subtitle === 'object' ? cd.subtitle : undefined,
        shapes: sanitizeShapes(cd.shapes),
      }
    }

    return Response.json(shuffleQuizOptions(parsed as { quiz?: { options?: unknown[]; correctIndex?: number }[] }))
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'AI study transformation failed'
    console.error('[echolab] /api/study failed', e)
    return Response.json({ error: msg, code: 'STUDY_FAILED' }, { status: 502 })
  }
}
