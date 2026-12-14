import type { Localized } from './i18n'

export type QuizKind = 'curve' | 'bars' | 'spatial' | 'spoken'

export interface QuizQuestion {
  id: string
  category: Localized
  kind: QuizKind
  prompt: Localized
  hint: Localized
  explanation: Localized
  options: { key: 'A' | 'B' | 'C' | 'D'; label: Localized }[]
  correctIndex: number
  /** Series of 0..1 normalized values played left-to-right for 'curve' or 'bars'. */
  series?: number[]
  /** Optional second curve series (e.g., Supply & Demand). */
  seriesB?: number[]
  /** Stereo pan (-1..1) and normalized pitch (0..1) events for 'spatial' questions. */
  spatialCues?: { pan: number; norm: number; label: Localized }[]
  /** Optional image URL for uploaded study material quizzes. */
  imageUrl?: string
}

const sampleExpr = (fn: (x: number) => number, xMin: number, xMax: number, n = 48) => {
  const raw = Array.from({ length: n }, (_, i) => fn(xMin + (i / (n - 1)) * (xMax - xMin)))
  const lo = Math.min(...raw)
  const hi = Math.max(...raw)
  const span = hi - lo || 1
  return raw.map((v) => (v - lo) / span)
}

export const QUIZ_QUESTIONS: QuizQuestion[] = [
  {
    id: 'parabola-shape',
    category: { en: 'Calculus', ar: 'التفاضل' },
    kind: 'curve',
    prompt: {
      en: 'Listen to the spatial sweep. Which curve shape did you just hear?',
      ar: 'استمع إلى المسح الصوتي المكاني. أي شكل منحنى سمعته للتو؟',
    },
    hint: {
      en: 'Notice the pitch starts high in the left ear, drops to a low valley in the center, and rises back up in the right ear.',
      ar: 'لاحظ أن النغمة تبدأ مرتفعة في الأذن اليسرى، وتهبط إلى قاع في المنتصف، ثم ترتفع مجدداً في الأذن اليمنى.',
    },
    explanation: {
      en: 'That is an upward-opening parabola: pitch drops symmetrically toward the vertex at center and rises on both sides.',
      ar: 'هذا قطع مكافئ مفتوح للأعلى: تنخفض النغمة بشكل متماثل نحو الرأس في المنتصف ثم ترتفع على الجانبين.',
    },
    options: [
      { key: 'A', label: { en: 'Upward parabola (U-shape)', ar: 'قطع مكافئ مفتوح للأعلى (حرف U)' } },
      { key: 'B', label: { en: 'Steep downward straight line', ar: 'خط مستقيم هابط بحدة' } },
      { key: 'C', label: { en: 'Flat constant value', ar: 'قيمة ثابتة مستوية' } },
      { key: 'D', label: { en: 'Repeating sine wave', ar: 'موجة جيبية متكررة' } },
    ],
    correctIndex: 0,
    series: sampleExpr((x) => 0.25 * x * x - 2, -6, 6),
  },
  {
    id: 'damped-wave',
    category: { en: 'Physics', ar: 'الفيزياء' },
    kind: 'curve',
    prompt: {
      en: 'What physical wave behavior does this audio sweep represent?',
      ar: 'أي سلوك موجي فيزيائي يمثّله هذا المسح الصوتي؟',
    },
    hint: {
      en: 'Listen to how the pitch swings up and down repeatedly, with the swings growing widest near the center.',
      ar: 'استمع كيف تتأرجح النغمة صعوداً وهبوطاً بشكل متكرر، وتكون السعة أكبر قرب المنتصف.',
    },
    explanation: {
      en: 'This is a damped harmonic oscillation: rapid pitch cycles whose amplitude peaks near x = 0 and decays toward the edges.',
      ar: 'هذا اهتزاز توافقي مخمّد: دورات سريعة في النغمة تبلغ ذروتها قرب الصفر وتضعف نحو الأطراف.',
    },
    options: [
      { key: 'A', label: { en: 'Steady linear growth', ar: 'نمو خطي ثابت' } },
      { key: 'B', label: { en: 'Oscillating harmonic wave', ar: 'موجة توافقية متذبذبة' } },
      { key: 'C', label: { en: 'Step function with one jump', ar: 'دالة درجية بقفزة واحدة' } },
      { key: 'D', label: { en: 'Downward exponential decay only', ar: 'اضمحلال أسي هابط فقط' } },
    ],
    correctIndex: 1,
    series: sampleExpr((x) => 3 * Math.exp(-0.15 * Math.abs(x)) * Math.sin(2.2 * x), -8, 8, 60),
  },
  {
    id: 'peak-side',
    category: { en: 'Calculus', ar: 'التفاضل' },
    kind: 'curve',
    prompt: {
      en: 'Where in stereo space does the curve reach its highest peak?',
      ar: 'أين في الفراغ السمعي يصل المنحنى إلى أعلى قمة له؟',
    },
    hint: {
      en: 'Wait for the highest pitch and chime — is it stronger in your left ear, center, or right ear?',
      ar: 'راقب أعلى نغمة ورنين — هل تُسمع بوضوح في الأذن اليسرى أم المنتصف أم اليمنى؟',
    },
    explanation: {
      en: 'The inverted parabola peaks on the right side (right ear, positive stereo pan), then falls slightly at the far edge.',
      ar: 'يبلغ القطع المكافئ المقلوب قمته في الجانب الأيمن (الأذن اليمنى)، ثم يهبط قليلاً عند الطرف.',
    },
    options: [
      { key: 'A', label: { en: 'Far left (left ear)', ar: 'أقصى اليسار (الأذن اليسرى)' } },
      { key: 'B', label: { en: 'Dead center', ar: 'في المنتصف تماماً' } },
      { key: 'C', label: { en: 'Right side (right ear)', ar: 'الجانب الأيمن (الأذن اليمنى)' } },
      { key: 'D', label: { en: 'Two equal peaks on both edges', ar: 'قمتان متساويتان على الطرفين' } },
    ],
    correctIndex: 2,
    series: sampleExpr((x) => -0.35 * (x - 3) * (x - 3) + 6, -6, 6),
  },
  {
    id: 'linear-decline',
    category: { en: 'Economics', ar: 'الاقتصاد' },
    kind: 'curve',
    prompt: {
      en: 'This curve models price vs. quantity demanded. What trend do you hear?',
      ar: 'يمثل هذا المنحنى علاقة السعر بالكمية المطلوبة. ما الاتجاه الذي تسمعه؟',
    },
    hint: {
      en: 'Compare the starting pitch in the left ear to the ending pitch in the right ear.',
      ar: 'قارن النغمة عند البداية في الأذن اليسرى بالنغمة عند النهاية في الأذن اليمنى.',
    },
    explanation: {
      en: 'Demand slopes steadily downward: pitch falls smoothly and continuously from left to right.',
      ar: 'منحنى الطلب يتجه للأسفل بثبات: تهبط النغمة بسلاسة واستمرار من اليسار إلى اليمين.',
    },
    options: [
      { key: 'A', label: { en: 'Steady downward linear slope', ar: 'ميل خطي هابط بثبات' } },
      { key: 'B', label: { en: 'Steady upward linear slope', ar: 'ميل خطي صاعد بثبات' } },
      { key: 'C', label: { en: 'Sharp V-shaped valley', ar: 'قاع حاد على شكل حرف V' } },
      { key: 'D', label: { en: 'High-frequency oscillation', ar: 'تذبذب عالي التردد' } },
    ],
    correctIndex: 0,
    series: sampleExpr((x) => -0.7 * x + 5, -5, 5),
  },
  {
    id: 'bar-highest',
    category: { en: 'Data & Stats', ar: 'البيانات والإحصاء' },
    kind: 'bars',
    prompt: {
      en: 'Four renewable energy bars play from left to right. Which bar has the highest value?',
      ar: 'تُعزف أربعة أعمدة للطاقة المتجددة من اليسار لليمين. أي عمود يملك أعلى قيمة؟',
    },
    hint: {
      en: 'Count the four plucked notes from 1 to 4 and listen for the brightest, highest pitch.',
      ar: 'عدّ النغمات الأربع من 1 إلى 4 وانتبه لأعلى نغمة وأكثرها حدة.',
    },
    explanation: {
      en: 'Bar 3 plays the highest frequency (peaking at 92%), making the third bar the largest category.',
      ar: 'العمود الثالث يعزف أعلى تردد (بنسبة 92%)، مما يجعله الفئة الأكبر.',
    },
    options: [
      { key: 'A', label: { en: '1st bar (far left)', ar: 'العمود الأول (أقصى اليسار)' } },
      { key: 'B', label: { en: '2nd bar (center-left)', ar: 'العمود الثاني (يسار الوسط)' } },
      { key: 'C', label: { en: '3rd bar (center-right)', ar: 'العمود الثالث (يمين الوسط)' } },
      { key: 'D', label: { en: '4th bar (far right)', ar: 'العمود الرابع (أقصى اليمين)' } },
    ],
    correctIndex: 2,
    series: [0.3, 0.55, 0.96, 0.42],
  },
  {
    id: 'climate-trend',
    category: { en: 'Climate Data', ar: 'بيانات المناخ' },
    kind: 'curve',
    prompt: {
      en: 'You hear a 40-year global temperature dataset. How does it behave over time?',
      ar: 'تستمع إلى بيانات الحرارة العالمية خلال 40 عاماً. كيف تتغير مع الزمن؟',
    },
    hint: {
      en: 'Focus on the overall pitch difference between the early left ear notes and the final right ear notes.',
      ar: 'ركّز على الفرق العام في طبقة الصوت بين البداية في اليسار والنهاية في اليمين.',
    },
    explanation: {
      en: 'Despite small year-to-year dips, the pitch climbs substantially from left to right — a clear upward warming trend.',
      ar: 'رغم التذبذبات السنوية البسيطة، تصعد النغمة بشكل واضح من اليسار إلى اليمين — مما يدل على اتجاه احترار تصاعدي.',
    },
    options: [
      { key: 'A', label: { en: 'Overall upward warming trend', ar: 'اتجاه تصاعدي عام (احترار)' } },
      { key: 'B', label: { en: 'Overall downward cooling trend', ar: 'اتجاه تنازلي عام (تبريد)' } },
      { key: 'C', label: { en: 'Symmetric bell curve returning to zero', ar: 'منحنى جرسي يعود للصفر' } },
      { key: 'D', label: { en: 'Perfectly flat horizontal line', ar: 'خط أفقي مستوٍ تماماً' } },
    ],
    correctIndex: 0,
    series: [
      0.12, 0.16, 0.08, 0.21, 0.19, 0.24, 0.22, 0.29, 0.35, 0.31,
      0.38, 0.42, 0.36, 0.48, 0.53, 0.5, 0.59, 0.64, 0.61, 0.72,
      0.78, 0.75, 0.86, 0.95,
    ],
  },
  {
    id: 'bst-spatial',
    category: { en: 'Computer Science', ar: 'علوم الحاسوب' },
    kind: 'spatial',
    prompt: {
      en: 'Three Binary Search Tree nodes play: Root (center), then two deeper children. Which child holds a LARGER value than the root?',
      ar: 'تُعزف ثلاث عقد في شجرة بحث ثنائية: الجذر في الوسط، ثم ابنان أعمق. أي ابن يحمل قيمة أكبر من الجذر؟',
    },
    hint: {
      en: 'In EchoLab’s BST, pitch drops with tree depth, while stereo pan tells you left vs. right child.',
      ar: 'في شجرة البحث الثنائية داخل EchoLab، تنخفض النغمة مع العمق، بينما يحدد الصوت المكاني الابن الأيسر مقابل الأيمن.',
    },
    explanation: {
      en: 'In a Binary Search Tree, values larger than the root always branch to the right (heard in the right ear at lower depth pitch).',
      ar: 'في شجرة البحث الثنائية، تتجه القيم الأكبر من الجذر دائماً إلى اليمين (تُسمع في الأذن اليمنى بنغمة أعمق).',
    },
    options: [
      { key: 'A', label: { en: 'Left-ear deeper node', ar: 'العقدة الأعمق في الأذن اليسرى' } },
      { key: 'B', label: { en: 'Right-ear deeper node', ar: 'العقدة الأعمق في الأذن اليمنى' } },
      { key: 'C', label: { en: 'Highest-pitched center node', ar: 'العقدة الأعلى نغمة في المنتصف' } },
      { key: 'D', label: { en: 'Both children are equal to root', ar: 'كلا الابنين يساويان الجذر' } },
    ],
    correctIndex: 1,
    spatialCues: [
      { pan: 0, norm: 0.9, label: { en: 'Root (50)', ar: 'الجذر (50)' } },
      { pan: -0.75, norm: 0.45, label: { en: 'Left child (30)', ar: 'الابن الأيسر (30)' } },
      { pan: 0.75, norm: 0.45, label: { en: 'Right child (70)', ar: 'الابن الأيمن (70)' } },
    ],
  },
  {
    id: 'supply-demand',
    category: { en: 'Economics', ar: 'الاقتصاد' },
    kind: 'curve',
    prompt: {
      en: 'Two curves play together (Supply rising, Demand falling). Where do they reach equilibrium?',
      ar: 'يُعزف منحنيان معاً (العرض صاعد، والطلب هابط). أين يتحقق التوازن بينهما؟',
    },
    hint: {
      en: 'Listen for the crossing chime where both pitches meet in the same stereo region.',
      ar: 'استمع إلى رنين التقاطع حيث تلتقي النغمتان في نفس الموضع المكاني.',
    },
    explanation: {
      en: 'Because Supply rises from left to right and Demand falls from left to right, their intersection sits near the center.',
      ar: 'بما أن العرض يصعد والطلب يهبط من اليسار إلى اليمين، فإن نقطة تقاطعهما وتوازنهما تقع قرب المنتصف.',
    },
    options: [
      { key: 'A', label: { en: 'Near the far left edge', ar: 'قرب الطرف الأيسر البعيد' } },
      { key: 'B', label: { en: 'Near the center (equilibrium)', ar: 'قرب المنتصف (نقطة التوازن)' } },
      { key: 'C', label: { en: 'They never intersect', ar: 'لا يتقاطعان أبداً' } },
      { key: 'D', label: { en: 'Only at the far right edge', ar: 'عند الطرف الأيمن فقط' } },
    ],
    correctIndex: 1,
    series: sampleExpr((x) => 0.8 * x + 2, -2, 8, 40),
    seriesB: sampleExpr((x) => -0.7 * x + 7.5, -2, 8, 40),
  },
  {
    id: 'medicine-heart-chambers',
    category: { en: 'Medicine', ar: 'الطب' },
    kind: 'spatial',
    prompt: {
      en: 'Listen to the heart blood flow from right chambers (left ear) to the left ventricle (right ear). Which chamber pumps blood to the whole body?',
      ar: 'استمع إلى تدفق الدم في القلب من الحجرات اليمنى (الأذن اليسرى) إلى البطين الأيسر (الأذن اليمنى). أي حجرة تضخ الدم للجسم كله؟',
    },
    hint: {
      en: 'Notice the strongest, highest-pitched pulse on the right-ear side representing systemic pressure.',
      ar: 'لاحظ النبضة الأقوى والأعلى نغمة في الأذن اليمنى والتي تمثل الضغط الجهازي.',
    },
    explanation: {
      en: 'The Left Ventricle generates the highest systemic pressure to send oxygenated blood through the aorta to the entire body.',
      ar: 'يولّد البطين الأيسر أعلى ضغط لضخ الدم الغني بالأكسجين عبر الشريان الأبهر إلى كافة أنحاء الجسم.',
    },
    options: [
      { key: 'A', label: { en: 'Right Atrium', ar: 'الأذين الأيمن' } },
      { key: 'B', label: { en: 'Right Ventricle', ar: 'البطين الأيمن' } },
      { key: 'C', label: { en: 'Left Ventricle', ar: 'البطين الأيسر' } },
      { key: 'D', label: { en: 'Pulmonary Vein', ar: 'الوريد الرئوي' } },
    ],
    correctIndex: 2,
    spatialCues: [
      { pan: -0.65, norm: 0.45, label: { en: 'Right Atrium', ar: 'الأذين الأيمن' } },
      { pan: -0.4, norm: 0.55, label: { en: 'Right Ventricle', ar: 'البطين الأيمن' } },
      { pan: 0.65, norm: 0.95, label: { en: 'Left Ventricle', ar: 'البطين الأيسر' } },
    ],
  },
  {
    id: 'arts-starry-composition',
    category: { en: 'Arts', ar: 'الفنون' },
    kind: 'spatial',
    prompt: {
      en: 'Listen to the spatial audio tour of Van Gogh’s "The Starry Night" (left foreground → center sky → upper right). Where is the glowing crescent moon?',
      ar: 'استمع للجولة المكانية للوحة "ليلة مرصعة بالنجوم" (اليسار → الوسط → أعلى اليمين). أين يقع الهلال المتوهج؟',
    },
    hint: {
      en: 'The bright high-pitched chime rings in the upper-right stereo field.',
      ar: 'ترن النغمة العالية المضيئة في الجهة اليمنى العليا.',
    },
    explanation: {
      en: 'Van Gogh placed the glowing amber crescent moon in the upper-right sky to balance the tall cypress tree on the left.',
      ar: 'وضع فان جوخ الهلال الذهبي المتوهج في أعلى يمين السماء ليوازن شجرة السرو الطويلة على اليسار.',
    },
    options: [
      { key: 'A', label: { en: 'Bottom left corner', ar: 'الزاوية السفلى اليسرى' } },
      { key: 'B', label: { en: 'Upper right sky', ar: 'أعلى يمين السماء' } },
      { key: 'C', label: { en: 'Hidden behind the village', ar: 'مختفٍ خلف القرية' } },
      { key: 'D', label: { en: 'Dead bottom center', ar: 'أسفل المنتصف تماماً' } },
    ],
    correctIndex: 1,
    spatialCues: [
      { pan: -0.75, norm: 0.4, label: { en: 'Cypress (Left)', ar: 'السرو (يسار)' } },
      { pan: 0, norm: 0.72, label: { en: 'Swirling Sky (Center)', ar: 'السماء (وسط)' } },
      { pan: 0.8, norm: 0.96, label: { en: 'Crescent Moon (Upper Right)', ar: 'الهلال (أعلى يمين)' } },
    ],
  },
]
