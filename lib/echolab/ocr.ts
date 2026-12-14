export interface OcrBlock {
  text: string
  x: number
  y: number
}

export interface OcrResult {
  text: string
  blocks: OcrBlock[]
}

export async function extractImageOcr(dataUrl: string): Promise<OcrResult> {
  const { createWorker } = await import('tesseract.js')
  const img = new Image()
  img.src = dataUrl
  await img.decode()
  const w = img.naturalWidth || 1000
  const h = img.naturalHeight || 700

  const worker = await createWorker(['ara', 'eng'])
  try {
    const res = await worker.recognize(dataUrl, {}, { blocks: true })
    const rawText = (res.data.text ?? '').trim()
    const blocks: OcrBlock[] = []
    for (const b of res.data.blocks ?? []) {
      const txt = (b.text ?? '').replace(/\s+/g, ' ').trim()
      if (txt.length < 3) continue
      const cx = ((b.bbox.x0 + b.bbox.x1) / 2 / w) * 100
      const cy = ((b.bbox.y0 + b.bbox.y1) / 2 / h) * 100
      blocks.push({
        text: txt.slice(0, 140),
        x: Math.min(92, Math.max(8, Math.round(cx))),
        y: Math.min(92, Math.max(8, Math.round(cy))),
      })
    }
    return { text: rawText, blocks: blocks.slice(0, 10) }
  } finally {
    await worker.terminate()
  }
}
