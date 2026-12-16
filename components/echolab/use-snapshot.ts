'use client'

import { useStore } from './store'
import type { Snapshot } from '@/lib/echolab/qa'
import type { Diagram } from '@/lib/echolab/diagrams'

export function useSnapshot(): Snapshot {
  const s = useStore()
  const mappedMode: Snapshot['mode'] =
    s.mode === 'lab' ? (s.labSubMode === 'draw' ? 'diagrams' : s.labSubMode) : s.mode === 'study' ? 'diagrams' : 'quiz'

  const studyAsDiagram: Diagram = {
    id: s.material.id,
    kind:
      s.material.visualKind === 'bst'
        ? 'bst'
        : s.material.visualKind === 'cell'
          ? 'cell'
          : s.material.visualKind === 'brain'
            ? 'brain'
            : s.material.visualKind === 'custom-svg'
              ? 'custom-svg'
              : 'image',
    title: s.material.title,
    subject: s.material.subject,
    summary: s.material.detailedSummary,
    regions: s.material.regions,
    imageUrl: s.material.imageUrl,
    customShapes: s.material.customDiagram?.shapes,
    source: s.material.source,
  }

  return {
    mode: mappedMode,
    lang: s.lang,
    t: s.t,
    verbosity: s.verbosity,
    eq: {
      fExpr: s.equation.fExpr,
      gExpr: s.equation.gExpr,
      xMin: s.equation.xMin,
      xMax: s.equation.xMax,
      fFn: s.fFn,
      gFn: s.gFn,
      sampled: s.sampled,
      landmarks: s.landmarks,
      cursor: s.eqCursor,
    },
    dataset: s.dataset,
    chartIndex: s.chartIndex,
    diagram: s.mode === 'study' ? studyAsDiagram : s.diagram,
    regionId: s.mode === 'study' ? s.studyRegionId : s.regionId,
  }
}
