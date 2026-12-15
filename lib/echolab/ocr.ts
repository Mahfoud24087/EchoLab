export interface OcrBlock {
  text: string
  x: number
  y: number
}

export interface OcrResult {
  text: string
  blocks: OcrBlock[]
}

/**
 * Boosts contrast & converts parchment/colored backgrounds to crisp grayscale
 * so Tesseract reads Arabic calligraphy and French/English textbook photos accurately.
 */
async function preprocessForOcr(dataUrl: string): Promise<{ ocrUrl: string; cw: number; ch: number }> {
  const img = new Image()
  img.src = dataUrl
  await img.decode()
  const w = img.naturalWidth || 1000
  const h = img.naturalHeight || 700

  // Upscale small images slightly (up to 1600px) for sharper math symbols & Arabic glyphs
  const scale = Math.min(2.5, Math.max(1, 1400 / Math.max(w, h)))
  const cw = Math.round(w * scale)
  const ch = Math.round(h * scale)

  const canvas = document.createElement('canvas')
  canvas.width = cw
  canvas.height = ch
  const ctx = canvas.getContext('2d')
  if (!ctx) return { ocrUrl: dataUrl, cw: w, ch: h }

  ctx.drawImage(img, 0, 0, cw, ch)
  const imgData = ctx.getImageData(0, 0, cw, ch)
  const d = imgData.data

  // Compute average luminance to adaptively stretch contrast
  let sum = 0
  for (let i = 0; i < d.length; i += 4) {
    sum += 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]
  }
  const avg = sum / (d.length / 4)

  for (let i = 0; i < d.length; i += 4) {
    const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]
    const boosted = Math.min(255, Math.max(0, (lum - avg) * 1.75 + 145))
    d[i] = boosted
    d[i + 1] = boosted
    d[i + 2] = boosted
  }
  ctx.putImageData(imgData, 0, 0)
  return { ocrUrl: canvas.toDataURL('image/png'), cw, ch }
}

export async function extractImageOcr(dataUrl: string): Promise<OcrResult> {
  const { createWorker } = await import('tesseract.js')
  const { ocrUrl, cw, ch } = await preprocessForOcr(dataUrl)

  const worker = await createWorker(['ara', 'eng', 'fra'])
  try {
    await worker.setParameters({
      preserve_interword_spaces: '1',
    })
    const res = await worker.recognize(ocrUrl, {}, { blocks: true })
    const rawText = (res.data.text ?? '').replace(/\n{3,}/g, '\n\n').trim()
    const blocks: OcrBlock[] = []
    for (const b of res.data.blocks ?? []) {
      const txt = (b.text ?? '').replace(/\s+/g, ' ').trim()
      if (txt.length < 1) continue
      const cx = ((b.bbox.x0 + b.bbox.x1) / 2 / cw) * 100
      const cy = ((b.bbox.y0 + b.bbox.y1) / 2 / ch) * 100
      blocks.push({
        text: txt.slice(0, 140),
        x: Math.min(96, Math.max(4, Math.round(cx))),
        y: Math.min(96, Math.max(4, Math.round(cy))),
      })
    }
    return { text: rawText, blocks: blocks.slice(0, 14) }
  } finally {
    await worker.terminate()
  }
}
