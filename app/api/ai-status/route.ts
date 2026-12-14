import { resolveGeminiKey } from '@/lib/echolab/gemini-server'

export const dynamic = 'force-dynamic'

export async function GET() {
  return Response.json({ cloudAi: Boolean(resolveGeminiKey()) })
}
