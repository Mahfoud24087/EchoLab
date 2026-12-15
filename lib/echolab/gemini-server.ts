export type GeminiPart =
  | { text: string }
  | { inline_data: { mime_type: string; data: string } }

export function resolveGeminiKey(explicitKey?: unknown): string {
  if (typeof explicitKey === 'string' && explicitKey.trim()) return explicitKey.trim()
  return (process.env.GEMINI_API_KEY ?? process.env.GOOGLE_GENERATIVE_AI_API_KEY ?? process.env.GROQ_API_KEY ?? '').trim()
}

async function callGroq({
  apiKey,
  parts,
  systemInstruction,
  jsonMode = false,
  temperature = 0.25,
}: {
  apiKey: string
  parts: GeminiPart[]
  systemInstruction?: string
  jsonMode?: boolean
  temperature?: number
}): Promise<string> {
  const groqModel = 'openai/gpt-oss-120b'

  const textParts = parts
    .filter((p): p is { text: string } => 'text' in p)
    .map((p) => p.text)
    .join('\n\n')

  const messages = [
    ...(systemInstruction ? [{ role: 'system', content: systemInstruction }] : []),
    { role: 'user', content: textParts },
  ]

  const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      model: groqModel,
      messages,
      temperature,
      max_tokens: 6144,
    }),
  })

  if (!res.ok) {
    const errText = await res.text().catch(() => '')
    throw new Error(`GROQ_HTTP_${res.status}: ${errText.slice(0, 220)}`)
  }

  const json = (await res.json()) as { choices?: { message?: { content?: string } }[] }
  const text = json?.choices?.[0]?.message?.content ?? ''
  if (!text.trim()) throw new Error('GROQ_EMPTY_RESPONSE')
  return text.trim()
}

export async function callGemini({
  apiKey,
  model = 'gemini-2.5-flash',
  parts,
  systemInstruction,
  jsonMode = false,
  temperature = 0.25,
}: {
  apiKey?: unknown
  model?: string
  parts: GeminiPart[]
  systemInstruction?: string
  jsonMode?: boolean
  temperature?: number
}): Promise<string> {
  const key = resolveGeminiKey(apiKey)
  if (!key) throw new Error('NO_API_KEY')

  if (key.startsWith('gsk_')) {
    return callGroq({ apiKey: key, parts, systemInstruction, jsonMode, temperature })
  }

  const safeModel = model.trim() || 'gemini-2.5-flash'
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(safeModel)}:generateContent`

  const payload: Record<string, unknown> = {
    contents: [{ role: 'user', parts }],
    generationConfig: {
      temperature,
      ...(jsonMode ? { responseMimeType: 'application/json' } : {}),
    },
  }
  if (systemInstruction) {
    payload.systemInstruction = { parts: [{ text: systemInstruction }] }
  }

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify(payload),
  })

  if (!res.ok) {
    const errText = await res.text().catch(() => '')
    const groqFallback = (process.env.GROQ_API_KEY ?? '').trim()
    if (groqFallback && groqFallback !== key) {
      return callGroq({ apiKey: groqFallback, parts, systemInstruction, jsonMode, temperature })
    }
    throw new Error(`GEMINI_HTTP_${res.status}: ${errText.slice(0, 200)}`)
  }

  const json = (await res.json()) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[]
  }
  const text = json?.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? ''
  if (!text.trim()) throw new Error('GEMINI_EMPTY_RESPONSE')
  return text.trim()
}

export function parseGeminiJson<T = unknown>(raw: string): T {
  const cleaned = raw.replace(/^```json\s*/i, '').replace(/```$/i, '').trim()
  const firstBrace = cleaned.indexOf('{')
  const lastBrace = cleaned.lastIndexOf('}')
  const slice = firstBrace >= 0 && lastBrace > firstBrace ? cleaned.slice(firstBrace, lastBrace + 1) : cleaned
  return JSON.parse(slice) as T
}

export function shuffleQuizOptions<T extends { quiz?: { options?: unknown[]; correctIndex?: number }[] }>(data: T): T {
  if (!Array.isArray(data?.quiz)) return data
  data.quiz.forEach((q) => {
    if (!Array.isArray(q.options) || q.options.length < 2) return
    const correctIdx = typeof q.correctIndex === 'number' && q.correctIndex >= 0 && q.correctIndex < q.options.length ? q.correctIndex : 0
    const tagged = q.options.map((opt, idx) => ({ opt, isCorrect: idx === correctIdx }))
    for (let i = tagged.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[tagged[i], tagged[j]] = [tagged[j], tagged[i]]
    }
    q.options = tagged.map((t) => t.opt)
    q.correctIndex = tagged.findIndex((t) => t.isCorrect)
  })
  return data
}
