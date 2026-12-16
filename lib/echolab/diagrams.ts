import type { Localized } from './i18n'
import type { CustomSvgShape } from './study-presets'

export interface DiagramRegion {
  id: string
  name: Localized
  desc: Localized
  /** Spatial grid position, 0–100 on both axes (y = 0 is top). */
  x: number
  y: number
  related: string[]
  tree?: { value: number; depth: number; parent?: string; left?: string; right?: string }
}

export interface Diagram {
  id: string
  kind: 'cell' | 'bst' | 'brain' | 'custom-svg' | 'image'
  title: Localized
  subject: Localized
  summary: Localized
  regions: DiagramRegion[]
  imageUrl?: string
  customShapes?: CustomSvgShape[]
  /** Normalized 0–1 series extracted from an uploaded graph image. */
  series?: number[]
  source?: Localized
}

export const CELL_DIAGRAM: Diagram = {
  id: 'cell',
  kind: 'cell',
  title: { en: 'Animal Cell Structure', ar: 'تركيب الخلية الحيوانية' },
  subject: { en: 'Biology', ar: 'الأحياء' },
  summary: {
    en: 'An animal cell enclosed by a membrane. The nucleus sits at the center; ribosomes and the endoplasmic reticulum to the left; the Golgi apparatus upper right; mitochondria lower right.',
    ar: 'خلية حيوانية يحيط بها غشاء. تقع النواة في المركز، والريبوسومات والشبكة الإندوبلازمية إلى اليسار، وجهاز جولجي أعلى اليمين، والميتوكوندريا أسفل اليمين.',
  },
  regions: [
    {
      id: 'membrane',
      name: { en: 'Cell Membrane', ar: 'غشاء الخلية' },
      desc: {
        en: 'A flexible phospholipid bilayer forming the outer boundary. It controls what enters and leaves the cell.',
        ar: 'طبقة فوسفوليبيدية مزدوجة مرنة تشكّل الحد الخارجي، وتتحكم فيما يدخل الخلية ويخرج منها.',
      },
      x: 50,
      y: 6,
      related: ['golgi'],
    },
    {
      id: 'ribosome',
      name: { en: 'Ribosomes', ar: 'الريبوسومات' },
      desc: {
        en: 'Tiny particles that read messenger RNA and assemble proteins. Many attach to the endoplasmic reticulum.',
        ar: 'جسيمات صغيرة تقرأ الحمض النووي الريبي المرسال وتبني البروتينات، ويرتبط كثير منها بالشبكة الإندوبلازمية.',
      },
      x: 26,
      y: 30,
      related: ['er', 'nucleus'],
    },
    {
      id: 'er',
      name: { en: 'Endoplasmic Reticulum', ar: 'الشبكة الإندوبلازمية' },
      desc: {
        en: 'A folded membrane network that processes proteins made by ribosomes and ships them toward the Golgi apparatus.',
        ar: 'شبكة أغشية مطوية تعالج البروتينات التي تصنعها الريبوسومات وترسلها نحو جهاز جولجي.',
      },
      x: 26,
      y: 66,
      related: ['ribosome', 'golgi', 'nucleus'],
    },
    {
      id: 'nucleus',
      name: { en: 'Nucleus', ar: 'النواة' },
      desc: {
        en: 'The control center holding DNA. It directs protein production by sending RNA instructions to ribosomes.',
        ar: 'مركز التحكم الذي يحتوي على الحمض النووي، ويوجّه إنتاج البروتين بإرسال تعليمات الحمض الريبي إلى الريبوسومات.',
      },
      x: 50,
      y: 50,
      related: ['ribosome', 'er'],
    },
    {
      id: 'golgi',
      name: { en: 'Golgi Apparatus', ar: 'جهاز جولجي' },
      desc: {
        en: 'Stacked membrane sacs that modify, sort and package proteins into vesicles for delivery to the membrane.',
        ar: 'أكياس غشائية متراصة تعدّل البروتينات وتفرزها وتغلّفها في حويصلات لتوصيلها إلى الغشاء.',
      },
      x: 74,
      y: 28,
      related: ['er', 'membrane'],
    },
    {
      id: 'mitochondria',
      name: { en: 'Mitochondria', ar: 'الميتوكوندريا' },
      desc: {
        en: 'The powerhouse of the cell. Converts glucose and oxygen into ATP energy through cellular respiration.',
        ar: 'مصنع الطاقة في الخلية، تحوّل الجلوكوز والأكسجين إلى طاقة ATP عبر التنفس الخلوي.',
      },
      x: 76,
      y: 68,
      related: ['nucleus'],
    },
  ],
}

function buildBst(values: number[]): DiagramRegion[] {
  type Node = { v: number; l?: Node; r?: Node; depth: number; parent?: Node }
  let root: Node | undefined
  for (const v of values) {
    if (!root) {
      root = { v, depth: 0 }
      continue
    }
    let cur = root
    while (true) {
      if (v < cur.v) {
        if (!cur.l) {
          cur.l = { v, depth: cur.depth + 1, parent: cur }
          break
        }
        cur = cur.l
      } else {
        if (!cur.r) {
          cur.r = { v, depth: cur.depth + 1, parent: cur }
          break
        }
        cur = cur.r
      }
    }
  }
  const ordered: Node[] = []
  const walk = (n?: Node) => {
    if (!n) return
    walk(n.l)
    ordered.push(n)
    walk(n.r)
  }
  walk(root)
  const maxDepth = Math.max(...ordered.map((n) => n.depth))
  const id = (n?: Node) => (n ? `n${n.v}` : undefined)
  return ordered.map((n, i) => {
    const sideEn = !n.parent ? 'the root' : n.parent.l === n ? `left child of ${n.parent.v}` : `right child of ${n.parent.v}`
    const sideAr = !n.parent ? 'الجذر' : n.parent.l === n ? `الابن الأيسر لـ ${n.parent.v}` : `الابن الأيمن لـ ${n.parent.v}`
    const kids = [n.l?.v, n.r?.v].filter((v) => v !== undefined)
    return {
      id: `n${n.v}`,
      name: { en: `Node ${n.v}`, ar: `العقدة ${n.v}` },
      desc: {
        en: `Value ${n.v}, ${sideEn}, at depth ${n.depth}. ${
          kids.length ? `Children: ${kids.join(' and ')}.` : 'A leaf with no children.'
        } Everything in its left subtree is smaller; everything on the right is larger.`,
        ar: `القيمة ${n.v}، ${sideAr}، على العمق ${n.depth}. ${
          kids.length ? `الأبناء: ${kids.join(' و ')}.` : 'ورقة بلا أبناء.'
        } كل ما في الشجرة الفرعية اليسرى أصغر، وكل ما في اليمنى أكبر.`,
      },
      x: 8 + (84 * i) / Math.max(1, ordered.length - 1),
      y: 12 + (76 * n.depth) / Math.max(1, maxDepth),
      related: [id(n.parent), id(n.l), id(n.r)].filter(Boolean) as string[],
      tree: { value: n.v, depth: n.depth, parent: id(n.parent), left: id(n.l), right: id(n.r) },
    }
  })
}

export const BST_DIAGRAM: Diagram = {
  id: 'bst',
  kind: 'bst',
  title: { en: 'Binary Search Tree', ar: 'شجرة البحث الثنائية' },
  subject: { en: 'Computer Science', ar: 'علوم الحاسوب' },
  summary: {
    en: 'A binary search tree with root 50. Smaller values branch left and larger values branch right. Pitch drops as you go deeper; left children sound in your left ear.',
    ar: 'شجرة بحث ثنائية جذرها 50. القيم الأصغر تتفرع يسارًا والأكبر يمينًا. تنخفض النغمة كلما تعمّقت، والأبناء اليسار يُسمعون في الأذن اليسرى.',
  },
  regions: buildBst([50, 30, 70, 20, 40, 60, 80, 35, 45, 65, 90]),
}

export const DIAGRAM_PRESETS = [CELL_DIAGRAM, BST_DIAGRAM]
