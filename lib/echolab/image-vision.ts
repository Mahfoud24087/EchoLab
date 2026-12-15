/**
 * Deterministic client-side pixel-vision engine for EchoLab.
 * Runs entirely in the browser (< 20 ms) with zero hallucination:
 *  - Builds a compact ink classification grid for real Touch-to-Hear exploration
 *    (blank background = silent, primary curve = continuous pitch, accent lines/dots = tactile texture).
 *  - Extracts smooth mathematical curves via connected-component analysis so any
 *    uploaded graph photo can be swept directly into spatial stereo audio.
 *  - Produces a structured visual geometry report so text/multimodal AI models
 *    accurately understand curves, axes, focal dots, and colored reference lines.
 */

export const INK_GRID_W = 200
export const INK_GRID_H = 140

/** 0 = blank, 1 = primary dark/bright curve/ink, 2 = red/orange accent, 3 = blue/cyan accent, 4 = axis/green/grid */
export type InkClass = 0 | 1 | 2 | 3 | 4

export interface CurvePoint {
  u: number // 0..1 left to right
  v: number // 0..1 top to bottom
}

export interface AccentFeature {
  kind: 'red-accent' | 'blue-line' | 'blue-accent' | 'axes'
  u: number
  v: number
  desc: string
}

export interface ImageAnalysisResult {
  naturalWidth: number
  naturalHeight: number
  gridW: number
  gridH: number
  isDarkBackground: boolean
  /** Flattened grid (gridW * gridH) of InkClass values for O(1) Touch-to-Hear lookup */
  inkGrid: Uint8Array
  /** Extracted primary curve trajectory sorted left-to-right */
  curveTrace: CurvePoint[]
  hasGraphCurve: boolean
  curveShape: 'u-up' | 'u-down' | 'rising' | 'falling' | 'wave' | 'flat' | 'none'
  accentFeatures: AccentFeature[]
  /** Concise deterministic geometry report sent to /api/study alongside OCR */
  visualReport: string
}

export async function analyzeImagePixels(dataUrl: string): Promise<ImageAnalysisResult> {
  const img = new Image()
  img.src = dataUrl
  await img.decode()

  const naturalWidth = img.naturalWidth || 800
  const naturalHeight = img.naturalHeight || 600
  const gw = INK_GRID_W
  const gh = INK_GRID_H

  const canvas = document.createElement('canvas')
  canvas.width = gw
  canvas.height = gh
  const ctx = canvas.getContext('2d')!
  ctx.drawImage(img, 0, 0, gw, gh)
  const { data } = ctx.getImageData(0, 0, gw, gh)

  // 1. Estimate background brightness from border pixels
  let borderLumSum = 0
  let borderCount = 0
  for (let x = 0; x < gw; x++) {
    for (const y of [0, 1, gh - 2, gh - 1]) {
      const idx = (y * gw + x) * 4
      borderLumSum += 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2]
      borderCount++
    }
  }
  const avgBorderLum = borderLumSum / Math.max(1, borderCount)
  const isDarkBackground = avgBorderLum < 95

  // 2. Classify every cell in the 200x140 grid
  const inkGrid = new Uint8Array(gw * gh)
  const rowBlueCount = new Int32Array(gh)
  const rowGreenCount = new Int32Array(gh)
  const colGreenCount = new Int32Array(gw)
  const rowPrimaryCount = new Int32Array(gh)
  const colPrimaryCount = new Int32Array(gw)

  let redSumX = 0
  let redSumY = 0
  let redCount = 0
  let blueSumX = 0
  let blueSumY = 0
  let blueCount = 0

  for (let y = 0; y < gh; y++) {
    for (let x = 0; x < gw; x++) {
      const p = (y * gw + x) * 4
      const r = data[p]
      const g = data[p + 1]
      const b = data[p + 2]
      const a = data[p + 3]
      if (a < 40) continue

      const lum = 0.299 * r + 0.587 * g + 0.114 * b
      const maxC = Math.max(r, g, b)
      const minC = Math.min(r, g, b)
      const sat = maxC - minC

      const cellIdx = y * gw + x

      if (isDarkBackground) {
        if (lum < 48 && sat < 35) {
          inkGrid[cellIdx] = 0
        } else if (r > g + 40 && r > b + 40 && r > 110) {
          inkGrid[cellIdx] = 2
          redSumX += x
          redSumY += y
          redCount++
        } else if (b > r + 35 && b > 100) {
          inkGrid[cellIdx] = 3
          rowBlueCount[y]++
          blueSumX += x
          blueSumY += y
          blueCount++
        } else if (g > r + 30 && g > b + 25 && g > 90) {
          inkGrid[cellIdx] = 4
          rowGreenCount[y]++
          colGreenCount[x]++
        } else if (lum >= 115) {
          inkGrid[cellIdx] = 1
          rowPrimaryCount[y]++
          colPrimaryCount[x]++
        }
      } else {
        // Light background (paper, textbook, math plot, diagram)
        if (lum > 224 && sat < 28) {
          inkGrid[cellIdx] = 0
        } else if (r > g + 42 && r > b + 42 && sat > 45) {
          inkGrid[cellIdx] = 2
          redSumX += x
          redSumY += y
          redCount++
        } else if (b > r + 32 && b > g + 18 && sat > 38) {
          inkGrid[cellIdx] = 3
          rowBlueCount[y]++
          blueSumX += x
          blueSumY += y
          blueCount++
        } else if (g > r + 18 && g > b + 18 && sat > 24) {
          inkGrid[cellIdx] = 4
          rowGreenCount[y]++
          colGreenCount[x]++
        } else if (lum < 135 && sat < 50) {
          inkGrid[cellIdx] = 1
          rowPrimaryCount[y]++
          colPrimaryCount[x]++
        } else if (lum < 210) {
          // Soft gray grid / shading
          inkGrid[cellIdx] = 4
        }
      }
    }
  }

  // 3. Detect full-span horizontal/vertical axes & blue reference lines
  const accentFeatures: AccentFeature[] = []
  let axisRow = -1
  let axisCol = -1
  let bestGreenRow = 0
  let bestGreenCol = 0
  for (let y = 0; y < gh; y++) {
    if (rowGreenCount[y] > gw * 0.48 && rowGreenCount[y] > bestGreenRow) {
      bestGreenRow = rowGreenCount[y]
      axisRow = y
    }
  }
  for (let x = 0; x < gw; x++) {
    if (colGreenCount[x] > gh * 0.48 && colGreenCount[x] > bestGreenCol) {
      bestGreenCol = colGreenCount[x]
      axisCol = x
    }
  }
  // Fallback: detect dark black straight axes if no green axes found
  const straightBlackRows = new Set<number>()
  const straightBlackCols = new Set<number>()
  for (let y = 0; y < gh; y++) {
    if (rowPrimaryCount[y] > gw * 0.62) straightBlackRows.add(y)
  }
  for (let x = 0; x < gw; x++) {
    if (colPrimaryCount[x] > gh * 0.62) straightBlackCols.add(x)
  }

  if (axisRow >= 0 || axisCol >= 0) {
    const au = axisCol >= 0 ? axisCol / gw : 0.5
    const av = axisRow >= 0 ? axisRow / gh : 0.5
    accentFeatures.push({
      kind: 'axes',
      u: au,
      v: av,
      desc: `Coordinate axes intersecting near (x=${Math.round(au * 100)}%, y=${Math.round(av * 100)}%)`,
    })
  }

  // Detect horizontal blue line (e.g. directrix d)
  let blueLineRow = -1
  let bestBlueRow = 0
  for (let y = 0; y < gh; y++) {
    if (rowBlueCount[y] > gw * 0.5 && rowBlueCount[y] > bestBlueRow) {
      bestBlueRow = rowBlueCount[y]
      blueLineRow = y
    }
  }
  if (blueLineRow >= 0) {
    const bv = blueLineRow / gh
    accentFeatures.push({
      kind: 'blue-line',
      u: axisCol >= 0 ? axisCol / gw : 0.5,
      v: bv,
      desc: `Horizontal blue straight line spanning full width at y=${Math.round(bv * 100)}%`,
    })
  } else if (blueCount > 12) {
    const bu = blueSumX / blueCount / gw
    const bv = blueSumY / blueCount / gh
    accentFeatures.push({
      kind: 'blue-accent',
      u: bu,
      v: bv,
      desc: `Blue accent region centered at (x=${Math.round(bu * 100)}%, y=${Math.round(bv * 100)}%)`,
    })
  }

  // Detect prominent red cluster (e.g. Focus F dot + label)
  if (redCount >= 6) {
    // Cluster red pixels via BFS to find the tightest prominent cluster (ignoring scattered axis ticks)
    const visitedRed = new Uint8Array(gw * gh)
    let bestCluster: { count: number; sx: number; sy: number } | null = null
    for (let y = 0; y < gh; y++) {
      for (let x = 0; x < gw; x++) {
        const start = y * gw + x
        if (inkGrid[start] !== 2 || visitedRed[start]) continue
        const q = [start]
        visitedRed[start] = 1
        let cnt = 0
        let sx = 0
        let sy = 0
        while (q.length) {
          const cur = q.pop()!
          const cx = cur % gw
          const cy = (cur - cx) / gw
          cnt++
          sx += cx
          sy += cy
          for (let dy = -3; dy <= 3; dy++) {
            for (let dx = -3; dx <= 3; dx++) {
              const nx = cx + dx
              const ny = cy + dy
              if (nx < 0 || nx >= gw || ny < 0 || ny >= gh) continue
              const ni = ny * gw + nx
              if (inkGrid[ni] === 2 && !visitedRed[ni]) {
                visitedRed[ni] = 1
                q.push(ni)
              }
            }
          }
        }
        if (!bestCluster || cnt > bestCluster.count) {
          bestCluster = { count: cnt, sx, sy }
        }
      }
    }
    if (bestCluster && bestCluster.count >= 4) {
      const ru = bestCluster.sx / bestCluster.count / gw
      const rv = bestCluster.sy / bestCluster.count / gh
      accentFeatures.push({
        kind: 'red-accent',
        u: ru,
        v: rv,
        desc: `Red highlighted point/label near (x=${Math.round(ru * 100)}%, y=${Math.round(rv * 100)}%)`,
      })
    }
  }

  // 4. Connected-component extraction of the main curve (ignoring straight axes and tiny letters)
  const curveMask = new Uint8Array(gw * gh)
  for (let y = 0; y < gh; y++) {
    if (straightBlackRows.has(y)) continue
    for (let x = 0; x < gw; x++) {
      if (straightBlackCols.has(x)) continue
      if (inkGrid[y * gw + x] === 1) curveMask[y * gw + x] = 1
    }
  }

  const visited = new Uint8Array(gw * gh)
  let bestComp: { pixels: number[]; minX: number; maxX: number; minY: number; maxY: number } | null = null

  for (let y = 0; y < gh; y++) {
    for (let x = 0; x < gw; x++) {
      const idx = y * gw + x
      if (!curveMask[idx] || visited[idx]) continue
      const q = [idx]
      visited[idx] = 1
      const pixels: number[] = []
      let minX = x
      let maxX = x
      let minY = y
      let maxY = y

      while (q.length) {
        const cur = q.pop()!
        const cx = cur % gw
        const cy = (cur - cx) / gw
        pixels.push(cur)
        if (cx < minX) minX = cx
        if (cx > maxX) maxX = cx
        if (cy < minY) minY = cy
        if (cy > maxY) maxY = cy
        // 2-pixel neighborhood bridges 1px gaps caused by green axis intersections!
        for (let dy = -2; dy <= 2; dy++) {
          for (let dx = -2; dx <= 2; dx++) {
            const nx = cx + dx
            const ny = cy + dy
            if (nx < 0 || nx >= gw || ny < 0 || ny >= gh) continue
            const ni = ny * gw + nx
            if (curveMask[ni] && !visited[ni]) {
              visited[ni] = 1
              q.push(ni)
            }
          }
        }
      }

      const spanX = maxX - minX
      const spanY = maxY - minY
      // Prefer thin stroke-like connected components with wide horizontal span (not solid photo fills)
      const area = Math.max(1, (spanX + 1) * (spanY + 1))
      const fillRatio = pixels.length / area
      const isCurveCandidate = spanX >= gw * 0.28 && fillRatio < 0.42 && pixels.length >= 60
      if (isCurveCandidate) {
        if (!bestComp || spanX > bestComp.maxX - bestComp.minX) {
          bestComp = { pixels, minX, maxX, minY, maxY }
        }
      }
    }
  }

  // Build smooth curveTrace from the winning connected curve component
  const curveTrace: CurvePoint[] = []
  let curveShape: ImageAnalysisResult['curveShape'] = 'none'

  if (bestComp) {
    const colSumY = new Float64Array(gw)
    const colCnt = new Int32Array(gw)
    for (const p of bestComp.pixels) {
      const cx = p % gw
      const cy = (p - cx) / gw
      colSumY[cx] += cy
      colCnt[cx]++
    }
    const rawPts: CurvePoint[] = []
    for (let x = bestComp.minX; x <= bestComp.maxX; x++) {
      if (colCnt[x] > 0) {
        rawPts.push({ u: x / (gw - 1), v: colSumY[x] / colCnt[x] / (gh - 1) })
      }
    }
    // 5-point moving average for smooth gliding audio pitch
    for (let i = 0; i < rawPts.length; i++) {
      let sv = 0
      let sc = 0
      for (let k = Math.max(0, i - 2); k <= Math.min(rawPts.length - 1, i + 2); k++) {
        sv += rawPts[k].v
        sc++
      }
      curveTrace.push({ u: rawPts[i].u, v: sv / sc })
    }

    if (curveTrace.length >= 16) {
      const firstV = curveTrace[0].v
      const lastV = curveTrace[curveTrace.length - 1].v
      let minV = Infinity
      let maxV = -Infinity
      let minIdx = 0
      let maxIdx = 0
      curveTrace.forEach((pt, i) => {
        if (pt.v < minV) {
          minV = pt.v
          minIdx = i
        }
        if (pt.v > maxV) {
          maxV = pt.v
          maxIdx = i
        }
      })
      const vSpan = maxV - minV
      // Remember: smaller v = higher on screen (higher y value); larger v = lower on screen (valley)
      if (vSpan < 0.08) {
        curveShape = 'flat'
      } else if (maxIdx > curveTrace.length * 0.15 && maxIdx < curveTrace.length * 0.85 && maxV - firstV > vSpan * 0.35 && maxV - lastV > vSpan * 0.35) {
        curveShape = 'u-up' // parabola opening upward (valley in middle)
      } else if (minIdx > curveTrace.length * 0.15 && minIdx < curveTrace.length * 0.85 && firstV - minV > vSpan * 0.35 && lastV - minV > vSpan * 0.35) {
        curveShape = 'u-down' // arch / parabola opening downward (peak in middle)
      } else if (minIdx > curveTrace.length * 0.12 && minIdx < curveTrace.length * 0.88 && maxIdx > curveTrace.length * 0.12 && maxIdx < curveTrace.length * 0.88) {
        curveShape = 'wave'
      } else if (firstV - lastV > vSpan * 0.45) {
        curveShape = 'rising'
      } else if (lastV - firstV > vSpan * 0.45) {
        curveShape = 'falling'
      } else {
        curveShape = 'wave'
      }
    }
  }

  const hasGraphCurve = curveTrace.length >= 16

  // 5. Build deterministic visual geometry report for /api/study
  const lines: string[] = []
  lines.push(
    `Background: ${isDarkBackground ? 'dark (e.g., code editor, dark diagram, or night artwork)' : 'light (e.g., graph plot, textbook diagram, or white sheet)'}.`,
  )
  if (hasGraphCurve) {
    const start = curveTrace[0]
    const end = curveTrace[curveTrace.length - 1]
    const lowestOnScreen = curveTrace.reduce((a, b) => (b.v > a.v ? b : a), curveTrace[0])
    const highestOnScreen = curveTrace.reduce((a, b) => (b.v < a.v ? b : a), curveTrace[0])
    const shapeNames: Record<ImageAnalysisResult['curveShape'], string> = {
      'u-up': 'U-shaped curve opening upward (parabola with bottom vertex)',
      'u-down': 'inverted U-shaped curve opening downward (arch/bell peak)',
      rising: 'monotonically rising curve from left to right',
      falling: 'monotonically falling curve from left to right',
      wave: 'oscillating wave curve with both peak and valley',
      flat: 'nearly horizontal curve',
      none: 'curve',
    }
    lines.push(
      `Detected main curve: ${shapeNames[curveShape]}, spanning x=${Math.round(start.u * 100)}%..${Math.round(end.u * 100)}%, ` +
        `lowest visual point (valley/vertex) near (x=${Math.round(lowestOnScreen.u * 100)}%, y=${Math.round(lowestOnScreen.v * 100)}%), ` +
        `highest visual point near (x=${Math.round(highestOnScreen.u * 100)}%, y=${Math.round(highestOnScreen.v * 100)}%).`,
    )
  }
  for (const feat of accentFeatures) {
    lines.push(`Detected visual element: ${feat.desc}.`)
  }

  return {
    naturalWidth,
    naturalHeight,
    gridW: gw,
    gridH: gh,
    isDarkBackground,
    inkGrid,
    curveTrace,
    hasGraphCurve,
    curveShape,
    accentFeatures,
    visualReport: lines.join('\n'),
  }
}

/**
 * Queries the ink class in a tiny neighborhood around (u, v) so tracing thin lines feels natural and responsive.
 */
export function sampleInkAt(
  analysis: ImageAnalysisResult,
  u: number,
  v: number,
  radius = 3,
): { ink: InkClass; snapU: number; snapV: number } {
  const { gridW: gw, gridH: gh, inkGrid } = analysis
  const gx = Math.min(gw - 1, Math.max(0, Math.round(u * (gw - 1))))
  const gy = Math.min(gh - 1, Math.max(0, Math.round(v * (gh - 1))))

  // Priority: red accent (2) > primary curve (1) > blue line/accent (3) > axis/grid (4)
  const priority: Record<InkClass, number> = { 0: 0, 4: 1, 3: 2, 1: 3, 2: 4 }
  let bestInk: InkClass = 0
  let bestDistSq = Infinity
  let snapX = gx
  let snapY = gy

  for (let dy = -radius; dy <= radius; dy++) {
    for (let dx = -radius; dx <= radius; dx++) {
      const nx = gx + dx
      const ny = gy + dy
      if (nx < 0 || nx >= gw || ny < 0 || ny >= gh) continue
      const cls = inkGrid[ny * gw + nx] as InkClass
      if (cls === 0) continue
      const dSq = dx * dx + dy * dy
      if (priority[cls] > priority[bestInk] || (priority[cls] === priority[bestInk] && dSq < bestDistSq)) {
        bestInk = cls
        bestDistSq = dSq
        snapX = nx
        snapY = ny
      }
    }
  }

  return {
    ink: bestInk,
    snapU: snapX / (gw - 1),
    snapV: snapY / (gh - 1),
  }
}
