import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts'

export const runtime = 'nodejs'

const ARABIC_RE = /[\u0600-\u06FF]/

const escapeXml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;')

async function synthesize(text: string, voice: string): Promise<Buffer> {
  const tts = new MsEdgeTTS({ connectionTimeoutMs: 8000, synthesisTimeoutMs: 20000 })
  try {
    await tts.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3)
    const { audioStream } = tts.toStream(escapeXml(text))
    const chunks: Buffer[] = []
    for await (const chunk of audioStream) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk))
    }
    const buf = Buffer.concat(chunks)
    if (!buf.length) throw new Error('Empty audio stream')
    return buf
  } finally {
    try {
      tts.close()
    } catch {
      /* ignore */
    }
  }
}

export async function POST(req: Request) {
  let body: { text?: unknown; lang?: unknown; speaker?: unknown }
  try {
    body = (await req.json()) as { text?: unknown; lang?: unknown; speaker?: unknown }
  } catch {
    return Response.json({ error: 'Invalid JSON' }, { status: 400 })
  }

  const raw = typeof body.text === 'string' ? body.text.trim() : ''
  if (!raw) return Response.json({ error: 'Text is required' }, { status: 400 })

  const text = raw.slice(0, 1200)
  const isArabic = body.lang === 'ar' || ARABIC_RE.test(text)
  const isExpert = body.speaker === 'expert'
  const voices = isArabic
    ? isExpert
      ? ['ar-SA-HamedNeural', 'ar-SA-ZariyahNeural']
      : ['ar-SA-ZariyahNeural', 'ar-SA-HamedNeural']
    : isExpert
      ? ['en-US-GuyNeural', 'en-US-AriaNeural']
      : ['en-US-AriaNeural', 'en-US-GuyNeural']

  for (const voice of voices) {
    try {
      const audioBuffer = await synthesize(text, voice)
      return new Response(new Uint8Array(audioBuffer), {
        headers: {
          'Content-Type': 'audio/mpeg',
          'Content-Length': String(audioBuffer.length),
          'Cache-Control': 'private, max-age=3600',
        },
      })
    } catch (e) {
      console.warn(`[echolab] TTS voice ${voice} failed`, e)
    }
  }

  return Response.json({ error: 'TTS unavailable' }, { status: 502 })
}
