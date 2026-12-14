import { generateText, Output } from 'ai'
import { z } from 'zod'
import { callGemini, parseGeminiJson, resolveGeminiKey } from '@/lib/echolab/gemini-server'
import { VISION_PROMPT } from '@/lib/echolab/vision'

export const maxDuration = 60

const schema = z.object({
  title_en: z.string(),
  title_ar: z.string(),
  subject_en: z.string(),
  subject_ar: z.string(),
  kind: z.enum(['graph', 'diagram']),
  summary_en: z.string(),
  summary_ar: z.string(),
  regions: z.array(
    z.object({
      name_en: z.string(),
      name_ar: z.string(),
      desc_en: z.string(),
      desc_ar: z.string(),
      x: z.number(),
      y: z.number(),
    }),
  ),
  series: z.array(z.number()),
})

const MAX_BYTES = 4 * 1024 * 1024

export async function POST(req: Request) {
  let body: { image?: unknown; apiKey?: unknown; model?: unknown }
  try {
    body = (await req.json()) as { image?: unknown; apiKey?: unknown; model?: unknown }
  } catch {
    return Response.json({ error: 'Invalid JSON' }, { status: 400 })
  }
  const image = body?.image
  if (typeof image !== 'string' || !/^data:image\/(png|jpe?g|webp|gif);base64,/.test(image)) {
    return Response.json({ error: 'Expected a PNG, JPEG, WebP or GIF data URL' }, { status: 400 })
  }
  const base64 = image.slice(image.indexOf(',') + 1)
  if (base64.length * 0.75 > MAX_BYTES) {
    return Response.json({ error: 'Image too large (max 4 MB)' }, { status: 413 })
  }

  const key = resolveGeminiKey(body.apiKey)
  if (key) {
    try {
      const mime = image.slice(5, image.indexOf(';'))
      const text = await callGemini({
        apiKey: key,
        model: typeof body.model === 'string' ? body.model : 'gemini-2.5-flash',
        parts: [{ text: VISION_PROMPT }, { inline_data: { mime_type: mime, data: base64 } }],
        jsonMode: true,
        temperature: 0.2,
      })
      return Response.json(parseGeminiJson(text))
    } catch (e) {
      console.warn('[echolab] direct Gemini vision failed', e)
    }
  }

  try {
    const { output } = await generateText({
      model: 'google/gemini-3.5-flash',
      output: Output.object({ schema }),
      messages: [
        {
          role: 'user',
          content: [
            { type: 'text', text: VISION_PROMPT },
            { type: 'file', mediaType: image.slice(5, image.indexOf(';')), data: base64 },
          ],
        },
      ],
    })
    return Response.json(output)
  } catch (e) {
    console.error('[echolab] vision analysis failed', e)
    return Response.json(
      { error: 'Vision analysis unavailable', code: key ? 'VISION_UNAVAILABLE' : 'NO_API_KEY' },
      { status: 502 },
    )
  }
}
