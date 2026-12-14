import { callGemini, parseGeminiJson, resolveGeminiKey, shuffleQuizOptions } from '@/lib/echolab/gemini-server'

export const runtime = 'nodejs'
export const maxDuration = 45

export async function POST(req: Request) {
  let body: { context?: unknown; existingPrompts?: unknown; apiKey?: unknown; model?: unknown }
  try {
    body = (await req.json()) as typeof body
  } catch {
    return Response.json({ error: 'Invalid JSON' }, { status: 400 })
  }

  const key = resolveGeminiKey(body.apiKey)
  if (!key) return Response.json({ error: 'No AI key configured', code: 'NO_API_KEY' }, { status: 502 })

  const context = typeof body.context === 'string' ? body.context.slice(0, 6000) : ''
  const existing = Array.isArray(body.existingPrompts)
    ? body.existingPrompts.filter((p): p is string => typeof p === 'string').slice(0, 20)
    : []

  const prompt = `Generate 6 BRAND-NEW, diverse bilingual (English + Arabic) multiple-choice quiz questions based on the lesson below.
Do NOT repeat or rephrase any of these previously asked questions:
${existing.length ? existing.map((q, i) => `${i + 1}. ${q}`).join('\n') : '(none yet)'}

Return ONLY valid JSON with this exact shape:
{
  "quiz": [
    {
      "prompt": { "en": string, "ar": string },
      "options": [{ "en": string, "ar": string }, { "en": string, "ar": string }, { "en": string, "ar": string }, { "en": string, "ar": string }],
      "correctIndex": number,
      "explanation": { "en": string, "ar": string }
    }
  ]
}

LESSON CONTEXT:
${context}`

  try {
    const raw = await callGemini({
      apiKey: key,
      model: typeof body.model === 'string' ? body.model : 'gemini-2.5-flash',
      parts: [{ text: prompt }],
      jsonMode: true,
      temperature: 0.65,
    })
    return Response.json(shuffleQuizOptions(parseGeminiJson(raw)))
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Quiz generation failed'
    return Response.json({ error: msg, code: 'QUIZ_GEN_FAILED' }, { status: 502 })
  }
}
