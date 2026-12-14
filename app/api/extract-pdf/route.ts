import { extractText, getDocumentProxy } from 'unpdf'

export const runtime = 'nodejs'
export const maxDuration = 45

export async function POST(req: Request) {
  try {
    const formData = await req.formData()
    const file = formData.get('file')
    if (!(file instanceof File)) {
      return Response.json({ error: 'No PDF file uploaded' }, { status: 400 })
    }
    if (file.size > 10 * 1024 * 1024) {
      return Response.json({ error: 'PDF too large (max 10 MB)' }, { status: 413 })
    }

    const buffer = new Uint8Array(await file.arrayBuffer())
    const pdf = await getDocumentProxy(buffer)
    const { totalPages, text } = await extractText(pdf, { mergePages: true })
    const clean = (text ?? '').replace(/\s+/g, ' ').trim()

    if (!clean) {
      return Response.json(
        { error: 'This PDF appears to be scanned images without selectable text. Please upload a screenshot/photo of the page instead.', code: 'SCANNED_PDF' },
        { status: 422 },
      )
    }

    return Response.json({
      filename: file.name,
      totalPages,
      text: clean.slice(0, 12000),
    })
  } catch (e) {
    console.error('[echolab] /api/extract-pdf failed', e)
    return Response.json({ error: 'Failed to read PDF file' }, { status: 500 })
  }
}
