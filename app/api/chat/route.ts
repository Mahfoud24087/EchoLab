import { callGemini, resolveGeminiKey } from '@/lib/echolab/gemini-server'

export const maxDuration = 45

export async function POST(req: Request) {
  let body: {
    question?: unknown
    context?: unknown
    history?: unknown
    lang?: unknown
    apiKey?: unknown
    model?: unknown
  }
  try {
    body = (await req.json()) as typeof body
  } catch {
    return Response.json({ error: 'Invalid JSON' }, { status: 400 })
  }

  const question = typeof body.question === 'string' ? body.question.trim() : ''
  if (!question) return Response.json({ error: 'Question is required' }, { status: 400 })

  const key = resolveGeminiKey(body.apiKey)
  if (!key) {
    return Response.json({ error: 'No Gemini API key configured', code: 'NO_API_KEY' }, { status: 502 })
  }

  const lang = body.lang === 'ar' ? 'ar' : 'en'
  const context = typeof body.context === 'string' ? body.context.slice(0, 6000) : ''
  const history = Array.isArray(body.history)
    ? body.history
        .slice(-6)
        .map((m) => {
          const item = m as { q?: unknown; a?: unknown }
          return typeof item.q === 'string' && typeof item.a === 'string'
            ? `Student: ${item.q}\nTutor: ${item.a}`
            : ''
        })
        .filter(Boolean)
        .join('\n\n')
    : ''

  const systemInstruction =
    lang === 'ar'
      ? `أنت معلّم ذكي ومتفهم في منصة EchoLab للتعليم الميسّر للجميع (تساعد الطلاب من ذوي الإعاقة البصرية وعسر القراءة وكذلك الطلاب العاديين في جميع التخصصات: الطب، علوم الحاسوب، الفنون، اللغات، الأحياء، والرياضيات).
أجب دائماً باللغة العربية الفصحى الواضحة والبسيطة، في فقرات قصيرة أو نقاط مرتبة يسهل الاستماع إليها صوتياً (تجنب الرموز المعقدة غير المقروءة إلا للضرورة). استخدم سياق الدرس المفتوح أولاً، وإن سأل الطالب سؤالاً معرفياً عاماً أو مرتبطاً بالمادة فأجبه بدقة ووضوح.`
      : `You are EchoLab's friendly AI Study Tutor built for BOTH students with disabilities (blind, low-vision, dyslexic) AND everyday students across all majors (Medicine, Computer Science, Arts, Languages, Biology, Math & Data).
Respond in clear, spoken-friendly English using short, structured paragraphs (avoid ASCII art or unreadable markdown noise so screen readers and TTS sound great). Ground answers in the active study material context when relevant, and answer broader academic questions accurately.`

  const prompt = [
    context ? `ACTIVE STUDY CONTEXT:\n${context}` : '',
    history ? `RECENT CONVERSATION:\n${history}` : '',
    `STUDENT QUESTION:\n${question}`,
  ]
    .filter(Boolean)
    .join('\n\n')

  try {
    const answer = await callGemini({
      apiKey: key,
      model: typeof body.model === 'string' ? body.model : 'gemini-2.5-flash',
      parts: [{ text: prompt }],
      systemInstruction,
      temperature: 0.35,
    })
    return Response.json({ answer, source: 'gemini' })
  } catch (e) {
    console.error('[echolab] /api/chat failed', e)
    return Response.json({ error: 'AI chat failed', code: 'CHAT_FAILED' }, { status: 502 })
  }
}
