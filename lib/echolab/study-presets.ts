import type { Lang, Localized } from './i18n'
import { CELL_DIAGRAM, BST_DIAGRAM, type DiagramRegion } from './diagrams'
import type { ImageAnalysisResult } from './image-vision'

export type StudyCategory = 'medicine' | 'cs' | 'arts' | 'languages' | 'science' | 'general'
export type VisualKind = 'heart' | 'brain' | 'cell' | 'bst' | 'starry-night' | 'custom-svg' | 'language' | 'image' | 'text'
export type LessonType = 'math' | 'diagram' | 'code' | 'language' | 'general'

export interface MathGraphBlueprint {
  fExpr: string
  gExpr?: string
  xMin: number
  xMax: number
  fLabel?: Localized
  gLabel?: Localized
}

export interface CustomSvgShape {
  type: 'path' | 'ellipse' | 'circle' | 'rect' | 'line' | 'polygon'
  regionId?: string
  d?: string
  cx?: number
  cy?: number
  r?: number
  rx?: number
  ry?: number
  x?: number
  y?: number
  width?: number
  height?: number
  x1?: number
  y1?: number
  x2?: number
  y2?: number
  points?: string
  fill?: string
  stroke?: string
  strokeWidth?: number
  dash?: string
}

export interface CustomDiagramBlueprint {
  preset?: 'brain' | 'heart' | 'cell' | 'none'
  subtitle?: Localized
  shapes?: CustomSvgShape[]
}

export interface CodeStep {
  lineStart: number
  lineEnd: number
  title: Localized
  explanation: Localized
}

export interface CodeLabBlueprint {
  language: string
  title: Localized
  code: string
  sampleOutput?: string
  steps: CodeStep[]
}

export interface LanguageLineItem {
  original: string
  meaning: Localized
  note?: Localized
}

export interface LanguageLabBlueprint {
  authorOrSource?: Localized
  lines: LanguageLineItem[]
}

export interface StudyTerm {
  term: Localized
  definition: Localized
}

export interface StudyQuizItem {
  prompt: Localized
  options: Localized[]
  correctIndex: number
  explanation: Localized
}

export interface StudyMaterial {
  id: string
  category: StudyCategory
  lessonType?: LessonType
  title: Localized
  subject: Localized
  simpleSummary: Localized
  detailedSummary: Localized
  readingPassage?: Localized
  keyTerms: StudyTerm[]
  visualKind: VisualKind
  imageUrl?: string
  imageAnalysis?: ImageAnalysisResult
  mathGraph?: MathGraphBlueprint
  customDiagram?: CustomDiagramBlueprint
  codeLab?: CodeLabBlueprint
  languageLab?: LanguageLabBlueprint
  regions: DiagramRegion[]
  quiz: StudyQuizItem[]
  source?: Localized
}

export const HEART_REGIONS: DiagramRegion[] = [
  {
    id: 'ra',
    name: { en: 'Right Atrium', ar: 'الأذين الأيمن' },
    desc: {
      en: 'Receives oxygen-poor blood returning from the body and pushes it down to the right ventricle.',
      ar: 'يستقبل الدم قليل الأكسجين العائد من الجسم ويدفعه نحو البطين الأيمن.',
    },
    x: 34,
    y: 35,
    related: ['rv'],
  },
  {
    id: 'rv',
    name: { en: 'Right Ventricle', ar: 'البطين الأيمن' },
    desc: {
      en: 'Pumps oxygen-poor blood out through the pulmonary artery toward the lungs to pick up oxygen.',
      ar: 'يضخ الدم قليل الأكسجين عبر الشريان الرئوي إلى الرئتين للتزود بالأكسجين.',
    },
    x: 36,
    y: 70,
    related: ['ra', 'pa'],
  },
  {
    id: 'pa',
    name: { en: 'Pulmonary Artery', ar: 'الشريان الرئوي' },
    desc: {
      en: 'Carries blood from the right ventricle to the lungs for gas exchange.',
      ar: 'ينقل الدم من البطين الأيمن إلى الرئتين لتبادل الغازات.',
    },
    x: 42,
    y: 16,
    related: ['rv', 'lv'],
  },
  {
    id: 'lv',
    name: { en: 'Left Ventricle', ar: 'البطين الأيسر' },
    desc: {
      en: 'The strongest muscular chamber; pumps oxygen-rich blood into the aorta to feed the whole body.',
      ar: 'أقوى حجرة عضلية في القلب؛ تضخ الدم الغني بالأكسجين إلى الشريان الأبهر لتغذية الجسم كله.',
    },
    x: 68,
    y: 68,
    related: ['aorta', 'ra'],
  },
  {
    id: 'aorta',
    name: { en: 'Aorta', ar: 'الشريان الأبهر (الأورطي)' },
    desc: {
      en: 'The largest artery in the body, arching out from the left ventricle to distribute oxygenated blood.',
      ar: 'أكبر شريان في الجسم، ينطلق من البطين الأيسر ليوزع الدم المؤكسج إلى جميع الأعضاء.',
    },
    x: 72,
    y: 15,
    related: ['lv'],
  },
]

export const STARRY_REGIONS: DiagramRegion[] = [
  {
    id: 'cypress',
    name: { en: 'Cypress Tree (Left Foreground)', ar: 'شجرة السرو (المقدمة اليسرى)' },
    desc: {
      en: 'Tall, flame-like dark cypress tree rising on the left, anchoring the foreground and bridging earth to sky.',
      ar: 'شجرة سرو داكنة شامخة كاللهب على اليسار، ترسّخ المقدمة وتربط الأرض بالسماء.',
    },
    x: 18,
    y: 52,
    related: ['sky'],
  },
  {
    id: 'sky',
    name: { en: 'Swirling Night Sky (Center)', ar: 'السماء الدوارة (الوسط)' },
    desc: {
      en: 'Dynamic cobalt-blue brushstrokes forming turbulent spirals across the upper canvas, conveying movement and emotion.',
      ar: 'ضربات فرشاة زرقاء نابضة بالحركة تشكّل دوامات حلزونية في أعلى اللوحة تعبّر عن العاطفة والطاقة.',
    },
    x: 48,
    y: 28,
    related: ['moon', 'cypress'],
  },
  {
    id: 'moon',
    name: { en: 'Crescent Moon (Upper Right)', ar: 'الهلال المتوهج (أعلى اليمين)' },
    desc: {
      en: 'A bright warm-amber crescent moon surrounded by concentric golden halos in the upper right sky.',
      ar: 'هلال دافئ متوهج باللون الكهرماني محاط بهالات ذهبية متداخلة في أعلى يمين اللوحة.',
    },
    x: 83,
    y: 22,
    related: ['sky', 'village'],
  },
  {
    id: 'village',
    name: { en: 'Quiet Village & Spire (Lower Right)', ar: 'القرية الهادئة والبرج (أسفل اليمين)' },
    desc: {
      en: 'Small nestled houses and a church spire resting peacefully below rolling hills under the dramatic sky.',
      ar: 'منازل صغيرة متجاورة وبرج مرتفع تستقر بهدوء أسفل التلال تحت السماء الصاخبة.',
    },
    x: 68,
    y: 80,
    related: ['moon'],
  },
]

export const STUDY_PRESETS: StudyMaterial[] = [
  {
    id: 'blind-echolocation',
    category: 'medicine',
    title: { en: 'Seeing With Sound: Spatial Audio & Anatomy', ar: 'الرؤية بالصوت: الصوت المكاني والتشريح' },
    subject: { en: 'Blind & Low-Vision Track', ar: 'مسار المكفوفين وضعاف البصر' },
    simpleSummary: {
      en: 'Blind and low-vision learners explore complex diagrams—like the human heart—using 3D stereo sound, spoken landmarks, and tactile SVG sheets instead of sight.',
      ar: 'يستكشف الطلاب المكفوفون وضعاف البصر الرسوم المعقدة — مثل القلب البشري — عبر الصوت المكاني ثلاثي الأبعاد والوصف الناطق والملفات اللمسية بدلاً من البصر.',
    },
    detailedSummary: {
      en: 'EchoLab maps horizontal position (X) to stereo panning from left to right ear and vertical elevation (Y) to musical pitch (220–880 Hz). Combined with Blindfold Mode (C) and embosser-ready Tactile SVG exports, any visual diagram becomes an interactive auditory map.',
      ar: 'يحوّل EchoLab الموقع الأفقي (X) إلى توزيع ستيريو بين الأذن اليسرى واليمنى، والارتفاع (Y) إلى درجة نغمة موسيقية (220–880 هرتز). ومع وضع الإعصابة (C) وتصدير Tactile SVG، يتحول أي رسم بصري إلى خريطة صوتية ولمسية تفاعلية.',
    },
    readingPassage: {
      en: 'Try tapping any heart chamber below or pressing Blindfold (C): blood enters the right atrium (left ear), travels to the lungs, and pumps from the left ventricle (right ear) through the aorta.',
      ar: 'جرّب لمس أي حجرة في القلب أدناه أو تفعيل وضع الإعصابة (C): يدخل الدم إلى الأذين الأيمن (الأذن اليسرى)، ثم للرئتين، ويُضخ من البطين الأيسر (الأذن اليمنى) عبر الشريان الأبهر.',
    },
    keyTerms: [
      { term: { en: 'Stereo Panning', ar: 'التوزيع الصوتي المكاني' }, definition: { en: 'Places sounds between left and right ears to convey horizontal spatial layout.', ar: 'يوزّع الصوت بين الأذن اليسرى واليمنى لتمثيل الاتجاه الأفقي في الفضاء.' } },
      { term: { en: 'Tactile SVG', ar: 'ملف لمسي SVG' }, definition: { en: 'High-contrast printable outline designed for swell paper and Braille embossers.', ar: 'مخطط عالي التباين قابل للطباعة على ورق الانتفاخ وطابعات برايل.' } },
      { term: { en: 'Blindfold Mode (C)', ar: 'وضع الإعصابة (C)' }, definition: { en: 'Hides visuals so learners and judges experience audio-and-keyboard navigation.', ar: 'يخفي الشاشة لتجربة التعلّم بالصوت ولوحة المفاتيح فقط.' } },
    ],
    visualKind: 'heart',
    regions: HEART_REGIONS,
    quiz: [
      {
        prompt: { en: 'How does EchoLab represent left-to-right position for blind learners?', ar: 'كيف يمثّل EchoLab الاتجاه من اليسار إلى اليمين للمكفوفين؟' },
        options: [
          { en: 'Stereo panning between left and right ears', ar: 'بالتوزيع الصوتي الستيريو بين الأذن اليسرى واليمنى' },
          { en: 'Changing screen brightness only', ar: 'بتغيير سطوع الشاشة فقط' },
          { en: 'Disabling keyboard shortcuts', ar: 'بتعطيل اختصارات لوحة المفاتيح' },
          { en: 'Hiding all audio controls', ar: 'بإخفاء أدوات الصوت' },
        ],
        correctIndex: 0,
        explanation: { en: 'Horizontal X coordinates map directly to left-to-right stereo panning.', ar: 'ترتبط الإحداثيات الأفقية مباشرة بالتوزيع الصوتي بين اليسار واليمين.' },
      },
      {
        prompt: { en: 'Which chamber pumps oxygen-rich blood into the aorta?', ar: 'أي حجرة تضخ الدم المؤكسج إلى الشريان الأبهر؟' },
        options: [
          { en: 'Left Ventricle', ar: 'البطين الأيسر' },
          { en: 'Right Atrium', ar: 'الأذين الأيمن' },
          { en: 'Right Ventricle', ar: 'البطين الأيمن' },
          { en: 'Pulmonary Artery', ar: 'الشريان الرئوي' },
        ],
        correctIndex: 0,
        explanation: { en: 'The thick-walled left ventricle drives systemic circulation through the aorta.', ar: 'البطين الأيسر ذو الجدار السميك يضخ الدم إلى الجسم عبر الشريان الأبهر.' },
      },
    ],
  },
  {
    id: 'dyslexia-reading',
    category: 'languages',
    title: { en: 'Calm Reading: Dyslexia & Focus Lab', ar: 'القراءة الهادئة: مختبر عُسر القراءة والتركيز' },
    subject: { en: 'Dyslexia & Reading Track', ar: 'مسار عُسر القراءة وصعوبات التعلّم' },
    simpleSummary: {
      en: 'Dense textbooks often cause visual crowding for dyslexic students. EchoLab widens letter and line spacing, adds a horizontal Reading Ruler, and pairs every lesson with natural voice.',
      ar: 'تسبب النصوص المزدحمة إجهاداً بصرياً لطلاب عُسر القراءة. يوسّع EchoLab تباعد الحروف والسطور، ويضيف مسطرة القراءة الأفقية، ويقرأ الدرس بصوت طبيعي.',
    },
    detailedSummary: {
      en: 'Research-backed WCAG 2.2 AAA reading accommodations—including increased line height, Easy Read simplification, and line-by-line Reading Ruler isolation—reduce cognitive load while EchoCast spatial dialogue reinforces comprehension through dual-channel audio.',
      ar: 'تقلل تهيئات القراءة المتوافقة مع WCAG 2.2 AAA — مثل زيادة ارتفاع السطر والتلخيص المبسّط ومسطرة القراءة — من الحمل المعرفي، بينما يعزز بودكاست EchoCast الفهم عبر الصوت المزدوج.',
    },
    readingPassage: {
      en: 'Open Accessibility Settings to toggle Dyslexia-friendly spacing and the Reading Ruler, or press Play Spatial Podcast above to hear Host and Expert discuss this lesson.',
      ar: 'افتح إعدادات الوصول لتفعيل تباعد عُسر القراءة ومسطرة القراءة، أو اضغط على بودكاست EchoCast للاستماع لحوار صوتي مبسّط يشرح الفكرة.',
    },
    keyTerms: [
      { term: { en: 'Reading Ruler', ar: 'مسطرة القراءة' }, definition: { en: 'A horizontal focus band that dims surrounding lines so eyes never skip a line.', ar: 'شريط تركيز أفقي يعتّم السطور المحيطة لمنع تشتت العين أثناء القراءة.' } },
      { term: { en: 'Easy Read Mode', ar: 'الشرح المبسّط' }, definition: { en: 'Breaks complex academic paragraphs into short, plain sentences.', ar: 'يحوّل الفقرات الأكاديمية المعقدة إلى جمل قصيرة وواضحة.' } },
    ],
    visualKind: 'language',
    regions: [],
    quiz: [
      {
        prompt: { en: 'How does the Reading Ruler help students with dyslexia?', ar: 'كيف تساعد مسطرة القراءة طلاب عُسر القراءة؟' },
        options: [
          { en: 'Highlights one reading band and dims surrounding lines to prevent line-skipping', ar: 'تُبرز سطراً واحداً وتعتّم المحيط لمنع القفز بين السطور' },
          { en: 'Deletes half of the words from the page', ar: 'تحذف نصف كلمات الصفحة' },
          { en: 'Flashes bright neon colors rapidly', ar: 'تومض بألوان ساطعة بسرعة' },
          { en: 'Locks the page so it cannot scroll', ar: 'تقفل الصفحة وتمنع التمرير' },
        ],
        correctIndex: 0,
        explanation: { en: 'A horizontal focus band reduces visual crowding and keeps tracking steady.', ar: 'شريط التركيز الأفقي يقلل التزاحم البصري ويحافظ على تتبّع السطر.' },
      },
    ],
  },
  {
    id: 'motor-voice-control',
    category: 'cs',
    title: { en: 'Voice & Switch-Access Learning', ar: 'التعلّم بالصوت والمسح التلقائي' },
    subject: { en: 'Motor-Impaired & Multilingual Track', ar: 'مسار الإعاقة الحركية واللغات' },
    simpleSummary: {
      en: 'Students with motor disabilities can navigate EchoLab with Voice Commander (V on Chrome/Edge), keyboard shortcuts, or single-key Switch-Access Auto-Scan (Space) in Arabic and English.',
      ar: 'يمكن للطلاب ذوي الإعاقة الحركية التنقّل في EchoLab عبر الأوامر الصوتية (V على Chrome/Edge) أو اختصارات لوحة المفاتيح أو المسح التلقائي بمفتاح واحد (Space).',
    },
    detailedSummary: {
      en: 'EchoLab combines continuous bilingual speech recognition (Voice Commander) with sequential Switch-Access scanning so learners with limited mobility can navigate tabs, scroll, ask the AI tutor, trigger EchoCast, and answer quizzes hands-free.',
      ar: 'يجمع EchoLab بين التعرّف الصوتي المستمر ثنائي اللغة والمسح التلقائي المتسلسل لتمكين ذوي الإعاقة الحركية من التنقّل والتمرير وسؤال المعلّم الذكي وتشغيل البودكاست وحل الاختبارات دون لمس.',
    },
    readingPassage: {
      en: 'Try turning on Voice Nav (V) and saying "Open Quiz", "Scroll down", or "Podcast"—or enable Switch-Access Auto-Scan in Accessibility Settings and press Space to select any highlighted button.',
      ar: 'جرّب تفعيل التحكم بالصوت (V) وقل: «افتح الاختبار» أو «انزل للأسفل» أو «بودكاست» — أو فعّل المسح التلقائي من إعدادات الوصول واضغط Space للاختيار.',
    },
    keyTerms: [
      { term: { en: 'Voice Commander (V)', ar: 'التحكم الصوتي (V)' }, definition: { en: 'Hands-free Arabic and English voice navigation across the entire studio.', ar: 'تنقّل صوتي كامل باللغتين العربية والإنجليزية دون استخدام اليدين.' } },
      { term: { en: 'Switch-Access Auto-Scan', ar: 'المسح التلقائي بمفتاح واحد' }, definition: { en: 'Sequentially highlights controls so a single Spacebar press activates them.', ar: 'يمرّ التركيز تلقائياً على الأزرار لتختارها بضغطة مسافة واحدة.' } },
    ],
    visualKind: 'text',
    regions: [],
    quiz: [
      {
        prompt: { en: 'Which two features allow motor-impaired students to use EchoLab without a mouse?', ar: 'ما الميزتان اللتان تتيحان لذي الإعاقة الحركية استخدام EchoLab دون فأرة؟' },
        options: [
          { en: 'Voice Commander (V) and Switch-Access Auto-Scan', ar: 'التحكم الصوتي (V) والمسح التلقائي بمفتاح واحد' },
          { en: 'Drag-and-drop only', ar: 'السحب والإفلات فقط' },
          { en: 'Double-clicking tiny icons', ar: 'النقر المزدوج على أيقونات صغيرة' },
          { en: 'Disabling keyboard input', ar: 'تعطيل لوحة المفاتيح' },
        ],
        correctIndex: 0,
        explanation: { en: 'Both Voice Commander and single-key Switch-Access Auto-Scan provide full hands-free control.', ar: 'يوفر كل من التحكم الصوتي والمسح التلقائي تحكماً كاملاً دون لمس.' },
      },
    ],
  },
  {
    id: 'medicine-heart',
    category: 'medicine',
    title: { en: 'Human Heart & Circulation', ar: 'القلب والدورة الدموية' },
    subject: { en: 'Medicine & Anatomy', ar: 'الطب والتشريح' },
    simpleSummary: {
      en: 'Your heart is a double pump. The right side sends used blood to the lungs to grab fresh oxygen. The left side pumps that oxygen-rich blood out to your whole body.',
      ar: 'القلب مضخة مزدوجة. الجانب الأيمن يرسل الدم المستهلك إلى الرئتين ليأخذ الأكسجين، والجانب الأيسر يضخ الدم الغني بالأكسجين إلى كامل الجسم.',
    },
    detailedSummary: {
      en: 'Deoxygenated systemic venous blood enters the right atrium, passes the tricuspid valve into the right ventricle, and travels via the pulmonary artery to alveolar capillaries. Oxygenated blood returns to the left atrium, enters the thick-walled left ventricle, and ejects through the aorta under high systemic pressure.',
      ar: 'يدخل الدم الوريدي غير المؤكسج إلى الأذين الأيمن ثم عبر الصمام ثلاثي الشرفات إلى البطين الأيمن، ومنه عبر الشريان الرئوي إلى الشعيرات السنخية في الرئتين. يعود الدم المؤكسج للأذين الأيسر ثم البطين الأيسر ذي الجدار العضلي السميك ليُضخ عبر الشريان الأبهر إلى الدورة الجهازية.',
    },
    readingPassage: {
      en: 'Notice why the left ventricle has a much thicker muscular wall than the right ventricle: the right side only pumps a short distance to the lungs, while the left side must push blood from your head down to your toes.',
      ar: 'لاحظ لماذا يمتلك البطين الأيسر جداراً عضلياً أسمك بكثير من البطين الأيمن: فالجانب الأيمن يضخ لمسافة قصيرة نحو الرئتين فقط، بينما يدفع الجانب الأيسر الدم من الرأس حتى أصابع القدمين.',
    },
    keyTerms: [
      {
        term: { en: 'Atrium', ar: 'الأُذين' },
        definition: { en: 'Upper receiving chamber of the heart.', ar: 'الحجرة العلوية التي تستقبل الدم العائد إلى القلب.' },
      },
      {
        term: { en: 'Ventricle', ar: 'البُطين' },
        definition: { en: 'Lower muscular pumping chamber of the heart.', ar: 'الحجرة السفلية العضلية التي تضخ الدم خارج القلب.' },
      },
      {
        term: { en: 'Pulmonary Circulation', ar: 'الدورة الرئوية' },
        definition: { en: 'Loop carrying blood between heart and lungs for oxygen.', ar: 'المسار الذي ينقل الدم بين القلب والرئتين للتزود بالأكسجين.' },
      },
      {
        term: { en: 'Aorta', ar: 'الشريان الأبهر' },
        definition: { en: 'Main artery delivering oxygenated blood to the body.', ar: 'الشريان الرئيسي الذي يوزع الدم المؤكسج على الجسم.' },
      },
    ],
    visualKind: 'heart',
    regions: HEART_REGIONS,
    quiz: [
      {
        prompt: { en: 'Which heart chamber has the thickest muscular wall to pump blood to the whole body?', ar: 'أي حجرة في القلب تملك أسمك جدار عضلي لضخ الدم إلى الجسم كله؟' },
        options: [
          { en: 'Right Atrium', ar: 'الأذين الأيمن' },
          { en: 'Left Ventricle', ar: 'البطين الأيسر' },
          { en: 'Right Ventricle', ar: 'البطين الأيمن' },
          { en: 'Pulmonary Artery', ar: 'الشريان الرئوي' },
        ],
        correctIndex: 1,
        explanation: {
          en: 'The left ventricle pumps oxygenated blood through the aorta across the entire systemic circulation.',
          ar: 'البطين الأيسر يضخ الدم المؤكسج عبر الأبهر إلى كامل الدورة الدموية للجسم.',
        },
      },
      {
        prompt: { en: 'Where does the right ventricle send blood?', ar: 'إلى أين يرسل البطين الأيمن الدم؟' },
        options: [
          { en: 'Directly to the brain', ar: 'إلى الدماغ مباشرة' },
          { en: 'To the lungs via the pulmonary artery', ar: 'إلى الرئتين عبر الشريان الرئوي' },
          { en: 'Into the aorta', ar: 'إلى الشريان الأبهر' },
          { en: 'Back into the right atrium', ar: 'عودةً إلى الأذين الأيمن' },
        ],
        correctIndex: 1,
        explanation: {
          en: 'The right ventricle pumps oxygen-poor blood through the pulmonary artery to the lungs.',
          ar: 'يضخ البطين الأيمن الدم قليل الأكسجين عبر الشريان الرئوي إلى الرئتين.',
        },
      },
    ],
  },
  {
    id: 'cs-bst',
    category: 'cs',
    title: { en: 'Binary Search Trees & Fast Lookup', ar: 'أشجار البحث الثنائية وسرعة البحث' },
    subject: { en: 'Computer Science', ar: 'علوم الحاسوب' },
    simpleSummary: {
      en: 'A Binary Search Tree keeps data sorted like a guessing game. At every step, smaller numbers go left and larger numbers go right — cutting the search space in half each time.',
      ar: 'ترتب شجرة البحث الثنائية الأرقام مثل لعبة التخمين: في كل خطوة تتجه الأرقام الأصغر يساراً والأكبر يميناً، مما يقلص مساحة البحث إلى النصف في كل مرة.',
    },
    detailedSummary: {
      en: 'In a Binary Search Tree (BST), each node stores a key greater than all keys in its left subtree and less than all keys in its right subtree. Searching, inserting, or deleting takes O(log n) average time when balanced, whereas an in-order traversal visits all keys in ascending sorted order.',
      ar: 'في شجرة البحث الثنائية (BST) يحمل كل عنصر مفتاحاً أكبر من جميع عناصر فرعه الأيسر وأصغر من جميع عناصر فرعه الأيمن. يستغرق البحث والإدخال O(log n) في المتوسط عندما تكون متوازنة، ويعيد المرور الوسطي (In-order) العناصر مرتبة تصاعدياً.',
    },
    keyTerms: [
      {
        term: { en: 'Root Node', ar: 'عقدة الجذر' },
        definition: { en: 'The top starting node of the tree (value 50 here).', ar: 'العقدة العليا التي تبدأ منها الشجرة (القيمة 50 هنا).' },
      },
      {
        term: { en: 'O(log n) Complexity', ar: 'تعقيد O(log n)' },
        definition: { en: 'Doubling the data adds only one extra comparison step.', ar: 'مضاعفة حجم البيانات لا تضيف إلا خطوة مقارنة واحدة فقط.' },
      },
      {
        term: { en: 'In-order Traversal', ar: 'المرور الوسطي' },
        definition: { en: 'Visiting Left → Node → Right produces sorted output.', ar: 'زيارة اليسار ثم العقدة ثم اليمين تعطي قيماً مرتبة.' },
      },
      {
        term: { en: 'Leaf Node', ar: 'العقدة الورقية' },
        definition: { en: 'A bottom node with zero children.', ar: 'عقدة طرفية في أسفل الشجرة لا تملك أبناء.' },
      },
    ],
    visualKind: 'bst',
    regions: BST_DIAGRAM.regions,
    quiz: [
      {
        prompt: { en: 'Starting at Root 50, which direction do you move to find 65?', ar: 'بدءاً من الجذر 50، في أي اتجاه تتجه للبحث عن 65؟' },
        options: [
          { en: 'Left (30)', ar: 'يساراً (30)' },
          { en: 'Right (70)', ar: 'يميناً (70)' },
          { en: 'Stop immediately', ar: 'التوقف فوراً' },
          { en: 'Scan every leaf randomly', ar: 'فحص كل الأوراق عشوائياً' },
        ],
        correctIndex: 1,
        explanation: {
          en: 'Because 65 > 50, you move to the right child (70), then left toward 60 and right to 65.',
          ar: 'لأن 65 أكبر من 50، تنتقل إلى الابن الأيمن (70) ثم يساراً نحو 60 ثم يميناً إلى 65.',
        },
      },
    ],
  },
  {
    id: 'arts-starry',
    category: 'arts',
    title: { en: 'The Starry Night — Van Gogh', ar: 'ليلة مرصعة بالنجوم — فان جوخ' },
    subject: { en: 'Arts & Visual Culture', ar: 'الفنون والتاريخ البصري' },
    simpleSummary: {
      en: 'Painted in 1889, Van Gogh uses swirling blue lines and bright yellow stars to make a night sky feel alive with energy, balanced by a tall dark tree on the left and a calm village below.',
      ar: 'رسمها فان جوخ عام 1889، مستخدماً خطوطاً زرقاء دوارة ونجوماً صفراء متوهجة لتبدو السماء حية بالطاقة، وتوازنها شجرة داكنة على اليسار وقرية هادئة في الأسفل.',
    },
    detailedSummary: {
      en: 'Vincent van Gogh’s Post-Impressionist masterpiece contrasts kinetic impasto swirls of ultramarine and cobalt blue against the vertical silhouette of a foreground cypress tree. Warm cadmium-yellow luminescence in the crescent moon and Venus creates complementary color tension, guiding the viewer’s eye from left to right.',
      ar: 'تجمع تحفة فان جوخ من ما بعد الانطباعية بين ضربات الإمباستو الدوارة بالأزرق الداكن والكوبالت وبين الخط العمودي الصارم لشجرة السرو في المقدمة. يخلق التوهج الكهرماني الدافئ للهلال وكوكب الزهرة تبايناً لونياً مكمّلاً يقود العين من اليسار إلى اليمين.',
    },
    readingPassage: {
      en: 'Explore the 4 zones below with touch or arrow keys: hear the grounded dark cypress on your left ear, swirling winds across the center, and the glowing golden crescent high on your right.',
      ar: 'استكشف المناطق الأربع باللمس أو الأسهم: اسمع شجرة السرو الراسخة في أذنك اليسرى، ودوامات السماء في الوسط، والهلال الذهبي المتوهج في الأعلى يميناً.',
    },
    keyTerms: [
      {
        term: { en: 'Impasto', ar: 'الإمباستو (الطلاء السميك)' },
        definition: { en: 'Thickly layered paint that leaves visible textured brushstrokes.', ar: 'وضع الطلاء بطبقات سميكة تُظهر ملمس ضربات الفرشاة.' },
      },
      {
        term: { en: 'Complementary Contrast', ar: 'التباين اللوني المكمّل' },
        definition: { en: 'Pairing opposite colors like blue and amber-yellow for vivid glow.', ar: 'الجمع بين ألوان متقابلة كالأزرق والأصفر لإبراز التوهج.' },
      },
      {
        term: { en: 'Foreground Anchor', ar: 'عنصر الارتكاز الأمامي' },
        definition: { en: 'The dark cypress tree framing depth between viewer and horizon.', ar: 'شجرة السرو الداكنة التي تصنع عمقاً بين المشاهد والأفق.' },
      },
    ],
    visualKind: 'starry-night',
    regions: STARRY_REGIONS,
    quiz: [
      {
        prompt: { en: 'Which foreground element balances the swirling sky on the left side of the painting?', ar: 'أي عنصر في المقدمة يوازن دوامات السماء على الجانب الأيسر من اللوحة؟' },
        options: [
          { en: 'A tall dark cypress tree', ar: 'شجرة سرو طويلة داكنة' },
          { en: 'A bright red bridge', ar: 'جسر أحمر ساطع' },
          { en: 'A sailboat on calm water', ar: 'قارب شراعي في ماء هادئ' },
          { en: 'A stone castle', ar: 'قلعة حجرية' },
        ],
        correctIndex: 0,
        explanation: {
          en: 'The flame-shaped dark cypress rises on the left foreground, anchoring the composition.',
          ar: 'ترتفع شجرة السرو الداكنة الشبيهة باللهب في المقدمة اليسرى لتثبيت توازن اللوحة.',
        },
      },
    ],
  },
  {
    id: 'lang-reading',
    category: 'languages',
    title: { en: 'Bilingual Reading & Language Lab', ar: 'مختبر اللغات والقراءة الميسّرة' },
    subject: { en: 'Languages & Literature', ar: 'اللغات والأدب' },
    simpleSummary: {
      en: 'Read and listen to a clear bilingual passage in natural Arabic and English voice. Tap any key vocabulary card below to hear pronunciation and meaning — great for language learners and dyslexic readers.',
      ar: 'اقرأ واستمع إلى نص ثنائي اللغة بصوت عربي وإنجليزي بشري واضح. اضغط على أي بطاقة مفردات بالأسفل لسماع نطقها ومعناها — مثالي لمتعلمي اللغات وذوي عسر القراءة.',
    },
    detailedSummary: {
      en: 'Effective academic reading relies on connecting active vocabulary in context with clear prosody. Notice how cognitive load drops when complex clauses are paired with immediate auditory reinforcement and plain-language equivalents.',
      ar: 'تعتمد القراءة الأكاديمية الفعّالة على ربط المفردات في سياقها بالاستماع السليم للنطق والإيقاع. يقل الجهد الذهني بشكل ملحوظ عند تقسيم الجمل الطويلة وربطها بالصوت والمرادفات المبسطة.',
    },
    readingPassage: {
      en: 'Curiosity turns passive memorizing into lasting understanding. When learners hear how words flow naturally, connect concepts across languages, and ask questions freely, complex ideas become approachable for every mind.',
      ar: 'الفضول المعرفي يحوّل الحفظ الآلي إلى فهمٍ راسخ. عندما يستمع المتعلّم إلى انسياب الكلمات بنطقٍ طبيعي، ويربط المفاهيم بين اللغات، ويسأل بحرّية، تصبح الأفكار المعقّدة ميسّرة لكل عقل.',
    },
    keyTerms: [
      {
        term: { en: 'Curiosity', ar: 'الفضول المعرفي' },
        definition: { en: 'A strong desire to learn, ask why, and explore new ideas.', ar: 'الرغبة الصادقة في الاستكشاف وطرح الأسئلة وفهم الأسباب.' },
      },
      {
        term: { en: 'Prosody', ar: 'إيقاع النطق والتنغيم' },
        definition: { en: 'The natural rhythm, stress, and intonation of spoken language.', ar: 'النبرة الطبيعية والإيقاع والتنغيم أثناء التحدث والقراءة.' },
      },
      {
        term: { en: 'Cognitive Load', ar: 'الحِمل الذهني' },
        definition: { en: 'The mental effort required to process new information.', ar: 'الجهد العقلي المطلوب لمعالجة المعلومات الجديدة واستيعابها.' },
      },
      {
        term: { en: 'Approachable', ar: 'ميسّر وسهل التناول' },
        definition: { en: 'Easy to understand and welcoming rather than intimidating.', ar: 'واضح وقريب للفهم ولا يسبب رهبة للمتعلم.' },
      },
    ],
    visualKind: 'language',
    regions: [],
    quiz: [
      {
        prompt: { en: 'What does "prosody" refer to in language learning?', ar: 'إلى ماذا يشير مصطلح "إيقاع النطق والتنغيم (Prosody)" في تعلم اللغات؟' },
        options: [
          { en: 'Font color on a page', ar: 'لون الخط في الصفحة' },
          { en: 'Natural rhythm, stress, and intonation of speech', ar: 'الإيقاع الطبيعي والنبرة والتنغيم في الكلام' },
          { en: 'Counting syllables silently', ar: 'عدّ المقاطع بصمت فقط' },
          { en: 'Memorizing dictionaries alphabetically', ar: 'حفظ القواميس أبجدياً' },
        ],
        correctIndex: 1,
        explanation: {
          en: 'Prosody covers the rhythm, stress, and melody that make spoken sentences clear and meaningful.',
          ar: 'يشمل التنغيم الإيقاع والنبرة الطبيعية التي تجعل الجمل المسموعة واضحة المعنى.',
        },
      },
    ],
  },
  {
    id: 'bio-cell',
    category: 'science',
    title: CELL_DIAGRAM.title,
    subject: CELL_DIAGRAM.subject,
    simpleSummary: {
      en: 'An animal cell works like a tiny city: the nucleus holds the instructions (DNA), ribosomes build proteins, the Golgi packages them, and mitochondria make energy.',
      ar: 'تعمل الخلية الحيوانية كمدينة صغيرة: النواة تحفظ التعليمات (DNA)، والريبوسومات تصنع البروتين، وجهاز جولجي يغلّفه، والميتوكوندريا تولّد الطاقة.',
    },
    detailedSummary: CELL_DIAGRAM.summary,
    keyTerms: [
      {
        term: { en: 'Nucleus', ar: 'النواة' },
        definition: { en: 'Contains DNA and coordinates gene expression.', ar: 'تحتوي على الحمض النووي وتوجّه عمل الخلية.' },
      },
      {
        term: { en: 'Mitochondria', ar: 'الميتوكوندريا' },
        definition: { en: 'Produces ATP cellular energy from glucose and oxygen.', ar: 'تنتج طاقة الخلية ATP عبر التنفس الخلوي.' },
      },
      {
        term: { en: 'Golgi Apparatus', ar: 'جهاز جولجي' },
        definition: { en: 'Modifies, sorts, and packages proteins for transport.', ar: 'يعدّل البروتينات ويفرزها ويغلّفها للنقل.' },
      },
    ],
    visualKind: 'cell',
    regions: CELL_DIAGRAM.regions,
    quiz: [
      {
        prompt: { en: 'Which organelle converts nutrients into ATP energy?', ar: 'أي عضيّة تحوّل المغذيات إلى طاقة ATP؟' },
        options: [
          { en: 'Mitochondria', ar: 'الميتوكوندريا' },
          { en: 'Cell Membrane', ar: 'غشاء الخلية' },
          { en: 'Ribosomes', ar: 'الريبوسومات' },
          { en: 'Nucleus', ar: 'النواة' },
        ],
        correctIndex: 0,
        explanation: {
          en: 'Mitochondria generate ATP energy through cellular respiration.',
          ar: 'تولّد الميتوكوندريا طاقة ATP عبر التنفس الخلوي.',
        },
      },
    ],
  },
]

export function buildLocalStudyFallback(inputText: string, lang: Lang): StudyMaterial {
  const clean = inputText.trim().replace(/\s+/g, ' ')
  const sentences = clean.split(/(?<=[.!؟])\s+/).filter(Boolean)
  const firstSentence = sentences[0] ?? clean.slice(0, 120)
  const simpleText = sentences.slice(0, 2).join(' ') || clean.slice(0, 220)
  const words = [...new Set(clean.split(/[^\p{L}\p{N}-]+/u).filter((w) => w.length >= 6))].slice(0, 4)

  return {
    id: `custom-text-${Date.now()}`,
    category: 'general',
    title: {
      en: firstSentence.slice(0, 56) + (firstSentence.length > 56 ? '…' : ''),
      ar: firstSentence.slice(0, 56) + (firstSentence.length > 56 ? '…' : ''),
    },
    subject: { en: 'Your Study Notes (Offline Reader)', ar: 'ملاحظاتك الدراسية (قارئ محلي)' },
    simpleSummary: { en: simpleText, ar: simpleText },
    detailedSummary: { en: clean.slice(0, 1200), ar: clean.slice(0, 1200) },
    readingPassage: { en: clean.slice(0, 1200), ar: clean.slice(0, 1200) },
    keyTerms: words.map((w) => ({
      term: { en: w, ar: w },
      definition: {
        en: lang === 'en' ? 'Extracted key term from your notes. Add a Gemini API key for full AI definitions.' : 'مصطلح مستخرج من نصك.',
        ar: 'مصطلح مستخرج من نصك. أضف مفتاح Gemini المجاني للحصول على تعريف وشرح ذكي كامل.',
      },
    })),
    visualKind: 'text',
    regions: [],
    quiz: [],
    source: { en: 'Offline local reader', ar: 'القارئ المحلي (دون إنترنت)' },
  }
}
