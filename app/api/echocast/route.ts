import { callGemini, parseGeminiJson, resolveGeminiKey } from '@/lib/echolab/gemini-server'

export const runtime = 'nodejs'
export const maxDuration = 45

export interface EchoCastTurn {
  speaker: 'host' | 'expert'
  en: string
  ar: string
}

export async function POST(req: Request) {
  let body: { context?: unknown; title?: unknown; apiKey?: unknown; model?: unknown }
  try {
    body = (await req.json()) as typeof body
  } catch {
    return Response.json({ error: 'Invalid JSON' }, { status: 400 })
  }

  const key = resolveGeminiKey(body.apiKey)
  if (!key) {
    return Response.json({ error: 'No AI key configured', code: 'NO_API_KEY' }, { status: 502 })
  }

  const context = typeof body.context === 'string' ? body.context.slice(0, 5000) : ''
  const title = typeof body.title === 'string' ? body.title.slice(0, 200) : 'Lesson'

  const prompt = `Turn the study lesson below into an engaging, crystal-clear 6-turn educational 2-host audio podcast ("EchoCast") for students (including blind and dyslexic learners).
- "host" (left ear): asks curious, relatable questions and summarizes takeaways clearly.
- "expert" (right ear): explains the core mechanism, real-world meaning, or poet/author insight vividly in 1-2 short spoken sentences.
- Preserve exact author/poet names, dates, and facts from the lesson.

Return ONLY valid JSON with this exact shape:
{
  "turns": [
    { "speaker": "host", "en": string, "ar": string },
    { "speaker": "expert", "en": string, "ar": string },
    { "speaker": "host", "en": string, "ar": string },
    { "speaker": "expert", "en": string, "ar": string },
    { "speaker": "host", "en": string, "ar": string },
    { "speaker": "expert", "en": string, "ar": string }
  ]
}

LESSON TITLE: ${title}
LESSON CONTEXT:
${context}`

  try {
    const raw = await callGemini({
      apiKey: key,
      model: typeof body.model === 'string' ? body.model : 'gemini-2.5-flash',
      parts: [{ text: prompt }],
      jsonMode: true,
      temperature: 0.55,
    })
    const parsed = parseGeminiJson<{ turns?: EchoCastTurn[] }>(raw)
    if (!Array.isArray(parsed?.turns) || parsed.turns.length === 0) {
      throw new Error('EMPTY_ECHOCAST')
    }
    return Response.json({ turns: parsed.turns.slice(0, 8) })
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'EchoCast failed'
    return Response.json({ error: msg, code: 'ECHOCAST_FAILED' }, { status: 502 })
  }
}
