import { callGemini, parseGeminiJson, resolveGeminiKey, shuffleQuizOptions, type GeminiPart } from '@/lib/echolab/gemini-server'

export const runtime = 'nodejs'
export const maxDuration = 60

const STUDY_PROMPT = `You are EchoLab, a universal accessible learning assistant helping BOTH students with disabilities (blind, low-vision, dyslexia) AND everyday university/school students across ANY field (Medicine, Computer Science, Arts, Languages, History, Biology, Chemistry, Physics, Economics, Math).

Analyze the provided study material (image or text) and return ONLY valid JSON with this exact shape:
{
  "title": { "en": string, "ar": string },
  "subject": { "en": string, "ar": string },
  "category": "medicine" | "cs" | "arts" | "languages" | "science" | "general",
  "simpleSummary": { "en": string, "ar": string },
  "detailedSummary": { "en": string, "ar": string },
  "readingPassage": { "en": string, "ar": string },
  "keyTerms": [
    { "term": { "en": string, "ar": string }, "definition": { "en": string, "ar": string } }
  ],
  "regions": [
    { "id": string, "name": { "en": string, "ar": string }, "desc": { "en": string, "ar": string }, "x": number, "y": number }
  ],
  "quiz": [
    {
      "prompt": { "en": string, "ar": string },
      "options": [{ "en": string, "ar": string }, { "en": string, "ar": string }, { "en": string, "ar": string }, { "en": string, "ar": string }],
      "correctIndex": number,
      "explanation": { "en": string, "ar": string }
    }
  ]
}

Rules:
- Arabic must be clear, natural Modern Standard Arabic (العربية الفصحى الميسرة).
- "simpleSummary": 2–4 plain, crystal-clear sentences easy for beginners or dyslexic readers.
- "detailedSummary": 3–5 rigorous university-level sentences covering mechanisms, context, or significance.
- "readingPassage": clean readable study text (or vivid sensory description if an image/painting/diagram). CRITICAL: Preserve ALL author/poet names, historical figures, dates, titles, and exact names from the source verbatim so follow-up questions can always identify them.
- "keyTerms": 4 to 6 essential bilingual terms with concise 1-sentence definitions.
- "regions": For images, provide 4 to 8 spatial regions on a 0–100 grid (x=0 left, y=0 top) naming real anatomical parts, artworks, code blocks, chart landmarks, or text sections. For plain text, return 3–5 logical section markers or [].
- "quiz": 6 varied multiple-choice questions (4 options each, correctIndex 0..3) directly testing understanding of different facts, cause-and-effect, and concepts in this material.`

const MAX_BYTES = 4 * 1024 * 1024

export async function POST(req: Request) {
  let body: { kind?: unknown; image?: unknown; text?: unknown; apiKey?: unknown; model?: unknown }
  try {
    body = (await req.json()) as { kind?: unknown; image?: unknown; text?: unknown; apiKey?: unknown; model?: unknown }
  } catch {
    return Response.json({ error: 'Invalid JSON' }, { status: 400 })
  }

  const key = resolveGeminiKey(body.apiKey)
  if (!key) {
    return Response.json({ error: 'Gemini API key required for AI study transformation', code: 'NO_API_KEY' }, { status: 502 })
  }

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
    const usingGroq = key.startsWith('gsk_') || !!process.env.GROQ_API_KEY
    if (usingGroq && !key.startsWith('AIza')) {
      try {
        const { createWorker } = await import('tesseract.js')
        const worker = await createWorker(['ara', 'eng'], 1, { cachePath: '/tmp' })
        try {
          const buf = Buffer.from(base64, 'base64')
          const ocr = await worker.recognize(buf, {}, { blocks: true })
          const text = (ocr.data.text ?? '').trim()
          const blocks = (ocr.data.blocks ?? [])
            .map((b) => (b.text ?? '').replace(/\s+/g, ' ').trim())
            .filter((t) => t.length >= 3)
            .slice(0, 10)
          if (!text) {
            return Response.json({ error: 'No readable text found in image', code: 'OCR_EMPTY' }, { status: 502 })
          }
          parts.push({
            text: `Extracted text from uploaded study image (Arabic/English OCR):\n${text}\n\nVisual text blocks:\n${blocks.map((b, i) => `${i + 1}. ${b}`).join('\n')}`,
          })
        } finally {
          await worker.terminate()
        }
      } catch (e) {
        console.error('[echolab] server OCR failed', e)
        return Response.json({ error: 'Server OCR failed', code: 'OCR_FAILED' }, { status: 502 })
      }
    } else {
      parts.push({ inline_data: { mime_type: mime, data: base64 } })
    }
  } else {
    const text = typeof body.text === 'string' ? body.text.trim() : ''
    if (!text) return Response.json({ error: 'Study text or topic is required' }, { status: 400 })
    const isShortTopic = text.length < 140 && !text.includes('\n')
    parts.push({
      text: isShortTopic
        ? `The student asked to learn about this topic. Teach it clearly and create a complete accessible bilingual study guide:\n\nTopic: ${text}`
        : `Study material to transform into an accessible bilingual study guide:\n\n${text.slice(0, 10000)}`,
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
    return Response.json(shuffleQuizOptions(parseGeminiJson(raw)))
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'AI study transformation failed'
    console.error('[echolab] /api/study failed', e)
    return Response.json({ error: msg, code: 'STUDY_FAILED' }, { status: 502 })
  }
}
