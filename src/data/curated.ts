import type { Domain, Prompt, StructuredSpec } from '../types';

export const DOMAIN_LABELS: Record<Domain | 'all', { zh: string; en: string }> = {
  all: { zh: '全部', en: 'All' },
  image: { zh: '圖像', en: 'Image' },
  video: { zh: '影片', en: 'Video' },
  work: { zh: '工作', en: 'Work' },
  study: { zh: '學習', en: 'Study' },
  life: { zh: '生活', en: 'Life' },
};

const aspectField = (defaultAspect = '16:9') => ({
  key: 'aspect',
  label: '畫面比例',
  enLabel: 'Aspect ratio',
  type: 'select' as const,
  defaultValue: defaultAspect,
  enDefaultValue: defaultAspect,
  allowCustomOption: true,
  options: [
    { value: '16:9', label: '16:9（橫向寬螢幕）', enLabel: '16:9 (Landscape)' },
    { value: '9:16', label: '9:16（直向短影音）', enLabel: '9:16 (Vertical)' },
    { value: '1:1', label: '1:1（正方形）', enLabel: '1:1 (Square)' },
    { value: 'custom', label: '自訂比例', enLabel: 'Custom' },
  ],
});

const extraField = (zhPlaceholder: string, enPlaceholder: string) => ({
  key: 'extra',
  label: '額外補充（選填）',
  enLabel: 'Extra details (optional)',
  type: 'textarea' as const,
  placeholder: zhPlaceholder,
  enPlaceholder,
});

const val = (values: Record<string, string>, key: string) => (values[key] ?? '').trim();

function resolveAspect(values: Record<string, string>): string {
  const aspect = val(values, 'aspect');
  if (aspect === 'custom') {
    return val(values, 'customAspect');
  }
  return aspect;
}

export type CuratedSeed = Omit<Prompt, 'structured'> & {
  reusesId?: string;
  structured: StructuredSpec;
};

export const curatedSeeds: CuratedSeed[] = [
  // 1. Jet Flyover (Image)
  {
    id: 'curated-jet-flyover',
    collection: 'curated',
    curated: true,
    domain: 'image',
    title: '飛機飛越城市上空',
    quickLabel: '/jetflyover',
    category: '圖像生成',
    shortUse: '指定機型與城市天際線，生成低空飛越的寫實航拍視覺。',
    enShortUse: 'Generate a realistic low-altitude flyover of a chosen aircraft over a city.',
    description: '指定機型與城市，生成低空飛越城市上空的寫實攝影提示詞。',
    template: '',
    useCases: ['社群視覺', '航空攝影概念', '城市海報'],
    keywords: ['jet', 'flyover', 'jetflyover', 'aircraft', 'airplane', 'city', '航空', '飛機', '客機', '戰機', '飛越', '城市'],
    aliases: ['/jetflyover', '/jet-flyover', 'jet flyover', '客機飛越', '飛機飛越', '戰機飛越'],
    exampleQuery: 'A350-900 飛越台南市上空',
    language: 'zh-Hant',
    english: {
      title: 'Jet Flyover',
      category: 'Image Generation',
      description: 'Generate a realistic low-altitude flyover of a specific aircraft and city.',
      template: '',
      useCases: ['Social visual', 'Aviation concept', 'City poster'],
      exampleQuery: 'A350-900 flying over Tainan City',
    },
    structured: {
      domain: 'image',
      fields: [
        {
          key: 'aircraft',
          label: '機型（必填）',
          enLabel: 'Aircraft (required)',
          type: 'text',
          required: true,
          placeholder: 'A350-900',
          enPlaceholder: 'A350-900',
        },
        {
          key: 'city',
          label: '城市或地標（必填）',
          enLabel: 'City or landmark (required)',
          type: 'text',
          required: true,
          placeholder: 'Tainan City',
          enPlaceholder: 'Tainan City',
        },
        aspectField('16:9'),
        extraField('選填：黃金時刻光線、低雲層、微動態模糊', 'Optional: golden hour light, low clouds, subtle motion blur'),
      ],
      render: (values, zh) => {
        const aircraft = val(values, 'aircraft');
        const city = val(values, 'city');
        const aspect = resolveAspect(values);
        const extra = val(values, 'extra');
        if (zh) {
          const lines = [
            `請生成一張寫實航空攝影風格的畫面：一架 ${aircraft} 低空飛越 ${city} 上空。`,
            '從略高的追焦視角拍攝，機身塗裝、引擎細節與機翼受光真實清晰，下方呈現城市街道與天際線層次，空氣透視自然。依機型實際尺寸、地標尺度、合理拍攝距離和透視呈現飛機與建築的相對大小；避免飛機過度放大或地標比例失真，仍保持完整機身入鏡與輪廓細節清晰。',
          ];
          if (aspect) lines.push(`建議構圖比例：${aspect}（若圖片工具需另外設定尺寸，請同步調整）。`);
          if (extra) lines.push(`補充細節與氛圍：${extra}`);
          return lines.join('\n');
        }
        const lines = [
          `Create a realistic aviation photograph of a ${aircraft} flying low over ${city}.`,
          'Shoot from a slightly elevated tracking perspective with crisp fuselage and wing lighting, natural atmospheric depth, and recognizable urban skyline details below. Preserve believable relative scale between the aircraft and buildings using the actual aircraft dimensions, landmark size, realistic camera distance and perspective. Avoid an oversized aircraft or distorted landmarks while keeping the entire aircraft in frame and its details crisp.',
        ];
        if (aspect) lines.push(`Target aspect ratio: ${aspect} (also set dimensions in the image tool if supported).`);
        if (extra) lines.push(`Additional style and details: ${extra}`);
        return lines.join('\n');
      },
    },
  },

  // 2. Deblur (Image) — reuses image-deblur, NO fields, attachment instruction
  {
    id: 'image-deblur',
    reusesId: 'image-deblur',
    collection: 'image',
    curated: true,
    domain: 'image',
    title: '照片去模糊修復',
    quickLabel: '/deblur',
    category: '影像修復',
    shortUse: '減輕上傳照片的手震與失焦，保留真實五官與文字不亂補。',
    enShortUse: 'Reduce shake or focus blur in an uploaded photo without inventing fake details.',
    description: '減輕上傳原始照片的模糊，保留真實可辨識的細節。',
    template:
      '請編輯我上傳的原始照片，盡可能減輕手震或失焦造成的模糊，讓可辨識的細節更清楚。保留人物身分、原有物件、構圖、顏色與文字；不要憑空補造看不清楚的臉部特徵、字句或物件。若有細節無法可靠還原，請維持自然並告訴我哪些部分仍不清楚。',
    useCases: ['影像修復', '模糊照片改善'],
    keywords: ['deblur', 'unblur', 'sharpen', 'photo restoration', '去模糊', '清晰化', '照片修復'],
    aliases: ['/deblur'],
    exampleQuery: '讓這張上傳的模糊照片更清楚',
    language: 'zh-Hant',
    english: {
      title: 'Photo Deblur',
      category: 'Image Repair',
      description: 'Reduce blur in an uploaded original photo while preserving real details.',
      template:
        'Edit the original photo I uploaded. Reduce camera shake or focus blur where possible and make recoverable details clearer. Preserve the people, existing objects, composition, colors, and text. Do not invent facial features, words, or objects that cannot be seen. If details cannot be recovered reliably, keep them natural and tell me which areas remain unclear.',
      useCases: ['Image Repair', 'Improve a blurry photo'],
      exampleQuery: 'Make this uploaded blurry photo clearer',
    },
    structured: {
      domain: 'image',
      fields: [],
      requiresAttachment: true,
      attachmentNote: '此指令需搭配原始照片使用：請複製提示詞後，直接在 AI 對話視窗上傳圖片（本應用不會上傳或保存您的檔案）。',
      enAttachmentNote: 'Requires your photo: copy this prompt and upload the image directly in your AI chat (this app does not upload files).',
      render: (_values, zh) =>
        zh
          ? '請編輯我上傳的原始照片，盡可能減輕手震或失焦造成的模糊，讓可辨識的細節更清楚。保留人物身分、原有物件、構圖、顏色與文字；不要憑空補造看不清楚的臉部特徵、字句或物件。若有細節無法可靠還原，請維持自然並告訴我哪些部分仍不清楚。'
          : 'Edit the original photo I uploaded. Reduce camera shake or focus blur where possible and make recoverable details clearer. Preserve the people, existing objects, composition, colors, and text. Do not invent facial features, words, or objects that cannot be seen. If details cannot be recovered reliably, keep them natural and tell me which areas remain unclear.',
    },
  },

  // 3. Airplane Window Thinking (Image) — uploaded reference person seated by airplane window
  {
    id: 'curated-airplane-window',
    collection: 'curated',
    curated: true,
    domain: 'image',
    title: '機窗旁沉思人像',
    quickLabel: '/airplanewindowthinking',
    category: '圖像生成',
    shortUse: '將上傳的參考人物自然置於飛機靠窗座位，望向窗外沉思並保留五官身分。',
    enShortUse: 'Place the uploaded person seated by an airplane window looking thoughtfully outside.',
    description: '依上傳參考照片保留人物五官與身分，呈現坐在飛機靠窗座位望向窗外沉思的寫實畫面。',
    template: '',
    useCases: ['個人形象寫真', '旅行故事', '社群配圖'],
    keywords: ['airplanewindowthinking', 'airplane window', 'thinking', 'portrait', 'flight', '機窗', '沉思', '人像', '旅行'],
    aliases: ['/airplanewindowthinking', '/window-thinking', 'airplane window thinking', '機窗沉思'],
    exampleQuery: '坐在飛機靠窗座位望向日落雲海的沉思照片',
    language: 'zh-Hant',
    english: {
      title: 'Airplane Window Thinking',
      category: 'Image Generation',
      description: 'Place the uploaded reference person seated by an airplane window, looking contemplatively outside while preserving facial identity.',
      template: '',
      useCases: ['Personal portrait', 'Travel story', 'Social visual'],
      exampleQuery: 'Reference person seated by airplane window at sunset',
    },
    structured: {
      domain: 'image',
      requiresAttachment: true,
      attachmentNote: '請於複製後在 AI 對話中上傳人物參考照片（本應用不會上傳或保存您的檔案）。',
      enAttachmentNote: 'Upload your reference person photo directly in your AI chat after copying (this app uploads nothing).',
      fields: [
        {
          key: 'clothing',
          label: '服裝造型（選填）',
          enLabel: 'Clothing (optional)',
          type: 'text',
          placeholder: '米色針織毛衣、簡約深色大衣',
          enPlaceholder: 'cream knit sweater, tailored dark coat',
        },
        {
          key: 'background',
          label: '窗外風景（選填）',
          enLabel: 'Outside scenery (optional)',
          type: 'text',
          placeholder: '日落金色雲海、高空雲層與海岸線',
          enPlaceholder: 'golden sunset clouds, high-altitude cloud layer',
        },
        aspectField('16:9'),
        extraField('選填：自然側臉光影、底片質感、桌上咖啡', 'Optional: soft window side-light, 35mm film grain, coffee on tray'),
      ],
      render: (values, zh) => {
        const clothing = val(values, 'clothing');
        const background = val(values, 'background');
        const aspect = resolveAspect(values);
        const extra = val(values, 'extra');
        if (zh) {
          const lines = [
            '請根據我上傳的參考照片生成一張寫實照片：讓照片中的人物清楚入鏡，坐在飛機靠窗座位上，側身或微側臉平靜地望向機窗外沉思（非第一人稱視角）。',
            `請嚴格保留上傳人物的臉部特徵、五官比例與個人身分辨識度${clothing ? `，服裝可搭配「${clothing}」` : ''}。`,
            `機艙環境自然寫實，窗外呈現「${background || '高空雲海與柔和天際光線'}」，窗光柔和映照人物臉龐與衣料質感。`,
          ];
          if (aspect) lines.push(`畫面比例：${aspect}。`);
          if (extra) lines.push(`補充細節：${extra}`);
          return lines.join('\n');
        }
        const lines = [
          'Create a realistic photograph using my uploaded reference photo: show the person visibly in frame, seated by an airplane window and looking contemplatively outside (not a first-person POV).',
          `Strictly preserve the person’s facial features, proportions, and identity${clothing ? `, dressed in ${clothing}` : ''}.`,
          `Render a believable aircraft cabin interior with ${background || 'high-altitude clouds and soft horizon light'} visible outside the window, casting natural side light across their face.`,
        ];
        if (aspect) lines.push(`Aspect ratio: ${aspect}.`);
        if (extra) lines.push(`Additional details: ${extra}`);
        return lines.join('\n');
      },
    },
  },

  // 4. Cinematic Portrait (Image)
  {
    id: 'curated-cinematic-portrait',
    collection: 'curated',
    curated: true,
    domain: 'image',
    title: '電影感人像攝影',
    quickLabel: '/portrait',
    category: '圖像生成',
    shortUse: '指定人物主體與光線氛圍，產出自然淺景深的電影人像。',
    enShortUse: 'Create a natural cinematic portrait with controlled lighting and depth of field.',
    description: '生成具有電影光影層次、自然膚質與淺景深的人像攝影。',
    template: '',
    useCases: ['角色形象', '專訪配圖', '時尚人像'],
    keywords: ['cinematic portrait', 'portrait', 'lighting', 'bokeh', '電影感人像', '人像攝影'],
    aliases: ['/portrait', 'cinematic portrait', '電影感人像'],
    exampleQuery: '咖啡廳窗邊的電影感人像',
    language: 'zh-Hant',
    english: {
      title: 'Cinematic Portrait',
      category: 'Image Generation',
      description: 'Generate a cinematic portrait with layered lighting, natural skin texture, and shallow depth.',
      template: '',
      useCases: ['Character look', 'Editorial portrait', 'Profile visual'],
      exampleQuery: 'Cinematic portrait by a cafe window',
    },
    structured: {
      domain: 'image',
      fields: [
        {
          key: 'subject',
          label: '人物與場景描述（必填）',
          enLabel: 'Subject & setting (required)',
          type: 'text',
          required: true,
          placeholder: '穿亞麻襯衫的建築師站在雨後街角',
          enPlaceholder: 'an architect in a linen shirt on a rain-slicked street',
        },
        {
          key: 'lighting',
          label: '光線方向（選填）',
          enLabel: 'Lighting (optional)',
          type: 'text',
          placeholder: '黃金時刻側逆光、窗邊柔和自然光',
          enPlaceholder: 'golden hour rim light, soft window light',
        },
        aspectField('16:9'),
        extraField('選填：85mm 鏡頭感、細緻底片顆粒、避免過度磨皮', 'Optional: 85mm lens look, subtle film grain, natural skin texture'),
      ],
      render: (values, zh) => {
        const subject = val(values, 'subject');
        const lighting = val(values, 'lighting');
        const aspect = resolveAspect(values);
        const extra = val(values, 'extra');
        if (zh) {
          const lines = [
            `請生成一張電影感寫實人像攝影，主體為「${subject}」。`,
            `採用自然淺景深與柔和散景，保留真實皮膚質感與服裝材質細節${lighting ? `，光線設定為${lighting}` : '，光影層次立體自然'}。`,
          ];
          if (aspect) lines.push(`構圖比例：${aspect}。`);
          if (extra) lines.push(`補充要求：${extra}`);
          return lines.join('\n');
        }
        const lines = [
          `Create a cinematic, photorealistic portrait of ${subject}.`,
          `Use shallow depth of field with soft background bokeh, natural skin texture, and believable fabric detail${lighting ? `, lit with ${lighting}` : ', with expressive, layered lighting'}.`,
        ];
        if (aspect) lines.push(`Aspect ratio: ${aspect}.`);
        if (extra) lines.push(`Additional notes: ${extra}`);
        return lines.join('\n');
      },
    },
  },

  // 5. Background Replacement (Image) — attachment instruction
  {
    id: 'curated-bg-replace',
    collection: 'curated',
    curated: true,
    domain: 'image',
    title: '主體保留換背景',
    quickLabel: '/bg-replace',
    category: '影像編輯',
    shortUse: '保留上傳照片中的人物或產品主體，自然替換為指定新背景。',
    enShortUse: 'Keep the uploaded subject intact and place it into a realistic new background.',
    description: '將上傳圖片中的主體自然融入新環境，並對齊光影與透視。',
    template: '',
    useCases: ['商品去背合成', '人像換場景', '海報製作'],
    keywords: ['background replacement', 'replace background', '換背景', '去背合成'],
    aliases: ['/bg-replace', 'background replacement', '換背景'],
    exampleQuery: '把商品放到極簡木質桌面',
    language: 'zh-Hant',
    english: {
      title: 'Background Replacement',
      category: 'Image Editing',
      description: 'Keep the uploaded subject intact while replacing the background and matching light.',
      template: '',
      useCases: ['Product staging', 'Portrait relocation', 'Poster mockup'],
      exampleQuery: 'Place this product on a minimalist wooden table',
    },
    structured: {
      domain: 'image',
      requiresAttachment: true,
      attachmentNote: '請在複製提示詞後，於 AI 對話中上傳要更換背景的原始圖片（本應用不會上傳檔案）。',
      enAttachmentNote: 'Upload your source image directly in the AI chat after copying this prompt (this app uploads nothing).',
      fields: [
        {
          key: 'newBg',
          label: '目標新背景（必填）',
          enLabel: 'New background (required)',
          type: 'text',
          required: true,
          placeholder: '陽光灑落的極簡木質桌面、東京雨夜街景',
          enPlaceholder: 'sunlit minimalist wooden desk, rainy Tokyo night street',
        },
        {
          key: 'lightingMatch',
          label: '光影與保留要求（選填）',
          enLabel: 'Lighting & preservation (optional)',
          type: 'text',
          placeholder: '保留主體邊緣髮絲與原本文字，補上自然接觸陰影',
          enPlaceholder: 'preserve hair edges and labels, add natural contact shadow',
        },
        extraField('選填：景深程度、色溫一致性', 'Optional: depth of field, color temperature match'),
      ],
      render: (values, zh) => {
        const newBg = val(values, 'newBg');
        const lightingMatch = val(values, 'lightingMatch');
        const extra = val(values, 'extra');
        if (zh) {
          const lines = [
            `請編輯我上傳的圖片：完整保留原本的主體（包含外觀、比例、五官或產品文字），僅將背景替換為「${newBg}」。`,
            `請確保主體邊緣自然無鋸齒，並依照新環境調整接觸陰影、地面反射與環境光色溫${lightingMatch ? `；特別注意：${lightingMatch}` : ''}。`,
          ];
          if (extra) lines.push(`補充指示：${extra}`);
          return lines.join('\n');
        }
        const lines = [
          `Edit my uploaded image: preserve the main subject completely (appearance, proportions, face, or product text) and replace only the background with ${newBg}.`,
          `Ensure clean edges and match contact shadows, surface reflections, and ambient color temperature to the new scene${lightingMatch ? `. Note: ${lightingMatch}` : ''}.`,
        ];
        if (extra) lines.push(`Additional instructions: ${extra}`);
        return lines.join('\n');
      },
    },
  },

  // 6. Festive Card (Image)
  {
    id: 'curated-festive-card',
    collection: 'curated',
    curated: true,
    domain: 'image',
    title: '節慶賀卡設計',
    quickLabel: '/festive-card',
    category: '圖像生成',
    shortUse: '依節慶場合與對象，設計可印製或傳送的質感賀卡視覺。',
    enShortUse: 'Design a printable or shareable greeting card visual for any occasion.',
    description: '結合節慶主題、視覺風格與祝福語排版，產生賀卡設計提示詞。',
    template: '',
    useCases: ['節日祝賀', '客戶感謝卡', '生日邀請'],
    keywords: ['festive card', 'greeting card', 'holiday', '賀卡', '節慶卡片'],
    aliases: ['/festive-card', 'festive card', '節慶賀卡'],
    exampleQuery: '設計一張溫暖水彩風格的新年賀卡',
    language: 'zh-Hant',
    english: {
      title: 'Festive Card',
      category: 'Image Generation',
      description: 'Generate a greeting card design tailored to the occasion, style, and message.',
      template: '',
      useCases: ['Holiday greetings', 'Client thank-you card', 'Birthday invite'],
      exampleQuery: 'Warm watercolor Lunar New Year greeting card',
    },
    structured: {
      domain: 'image',
      fields: [
        {
          key: 'occasion',
          label: '節慶或場合（必填）',
          enLabel: 'Occasion (required)',
          type: 'text',
          required: true,
          placeholder: '農曆新年、聖誕節、生日祝福',
          enPlaceholder: 'Lunar New Year, Christmas, Birthday',
        },
        {
          key: 'style',
          label: '視覺風格（選填）',
          enLabel: 'Visual style (optional)',
          type: 'text',
          placeholder: '溫暖水彩插畫、極簡燙金卡面',
          enPlaceholder: 'warm watercolor illustration, minimalist gold foil',
        },
        {
          key: 'message',
          label: '卡片文字（選填）',
          enLabel: 'Card text (optional)',
          type: 'text',
          placeholder: 'Happy New Year / 新年快樂',
          enPlaceholder: 'Happy New Year',
        },
        extraField('選填：配色、留白區域或對象說明', 'Optional: color palette, whitespace for signature, recipient'),
      ],
      render: (values, zh) => {
        const occasion = val(values, 'occasion');
        const style = val(values, 'style');
        const message = val(values, 'message');
        const extra = val(values, 'extra');
        if (zh) {
          const lines = [
            `請設計一張「${occasion}」主題的精緻賀卡畫面${style ? `，採用${style}風格` : '，整體溫暖雅致、構圖留白平衡'}。`,
            message
              ? `畫面上請清楚且美觀地排版文字：「${message}」，避免錯字或雜亂裝飾。`
              : '請保留適度乾淨的留白區域，方便後續自行加上祝福文字。',
          ];
          if (extra) lines.push(`補充細節：${extra}`);
          return lines.join('\n');
        }
        const lines = [
          `Design a refined greeting card visual for ${occasion}${style ? ` in a ${style} style` : ' with a warm, balanced composition'}.`,
          message
            ? `Include clean, legible typography reading "${message}" without cluttered artifacts.`
            : 'Leave clean negative space for adding a personal message later.',
        ];
        if (extra) lines.push(`Additional details: ${extra}`);
        return lines.join('\n');
      },
    },
  },

  // 7. Storyboard (Video) — visual storyboard by default, text shot list optional
  {
    id: 'curated-storyboard',
    collection: 'curated',
    curated: true,
    domain: 'video',
    title: '影片圖像分鏡／文字腳本',
    quickLabel: '/storyboard',
    category: '影片企劃',
    shortUse: '將影片構想變成圖像分鏡，或選擇文字分鏡表。',
    enShortUse: 'Turn a video concept into a visual storyboard or a written shot list.',
    description: '預設輸出有連續情節的多格圖像分鏡，也可切換文字分鏡腳本；可搭配參考照片。',
    template: '',
    useCases: ['AI 影片生成準備', '品牌短片', '廣告前製'],
    keywords: ['storyboard', 'visual storyboard', 'shots', 'video plan', '圖像分鏡', '分鏡', '腳本', '鏡頭'],
    aliases: ['/storyboard', 'storyboard', '分鏡表', '圖像分鏡'],
    exampleQuery: '高爾夫生日影片，8 格圖像分鏡',
    language: 'zh-Hant',
    english: {
      title: 'Visual / Written Storyboard',
      category: 'Video Planning',
      description: 'Create a sequential visual storyboard by default or switch to a written shot-by-shot table.',
      template: '',
      useCases: ['AI video planning', 'Brand spot', 'Pre-production'],
      exampleQuery: '8-panel storyboard for a golf birthday video',
    },
    structured: {
      domain: 'video',
      fields: [
        {
          key: 'output',
          label: '輸出類型',
          enLabel: 'Output type',
          type: 'select',
          defaultValue: 'image',
          enDefaultValue: 'image',
          options: [
            { value: 'image', label: '圖像分鏡', enLabel: 'Visual storyboard' },
            { value: 'text', label: '文字分鏡表', enLabel: 'Written shot list' },
          ],
        },
        {
          key: 'concept',
          label: '影片主題與情節（必填）',
          enLabel: 'Video concept & story (required)',
          type: 'textarea',
          required: true,
          placeholder: '例如：高爾夫第十八洞推桿進洞，歡呼並出現生日煙火',
          enPlaceholder: 'E.g. 18th-hole putt sinks, cheering and birthday fireworks',
        },
        {
          key: 'shots',
          label: '分鏡格數／鏡頭數',
          enLabel: 'Number of panels / shots',
          type: 'text',
          defaultValue: '6',
          enDefaultValue: '6',
          placeholder: '4、6、8',
          enPlaceholder: '4, 6, 8',
        },
        aspectField('16:9'),
        {
          key: 'duration',
          label: '預計影片長度（選填）',
          enLabel: 'Target video duration (optional)',
          type: 'text',
          placeholder: '12 秒',
          enPlaceholder: '12 seconds',
        },
        {
          key: 'tone',
          label: '視覺與節奏風格（選填）',
          enLabel: 'Tone & pacing (optional)',
          type: 'text',
          placeholder: '寫實電影感、歡樂自然',
          enPlaceholder: 'cinematic realism, joyful and natural',
        },
        extraField('選填：參考照片請在 AI 對話中附上；可補充人物、音效或結尾要求', 'Optional: attach reference photos in the AI chat; add character, sound, or ending requirements'),
      ],
      render: (values, zh) => {
        const concept = val(values, 'concept');
        const shots = val(values, 'shots') || '6';
        const aspect = resolveAspect(values);
        const duration = val(values, 'duration');
        const tone = val(values, 'tone');
        const extra = val(values, 'extra');
        const visual = val(values, 'output') !== 'text';
        if (zh) {
          const lines = visual ? [
            '請根據以下影片構想，直接生成一張包含 ' + shots + ' 格、按故事順序編號的圖像分鏡（Storyboard），不是只輸出文字表格：「' + concept + '」。',
            '從開場到結尾以連續的關鍵畫面呈現，每格情節有明確進展，按閱讀方向排列，格線整齊，不多格、不少格、不重複。每格應有清楚的景別與動作，兼顧後續圖轉影片的構圖安全範圍。',
            '如有上傳參考照片，請保留人物的臉部特徵、身分及自然比例；全組分鏡的人物、服裝、重要道具、場景與光線保持合理連續，除非情節明確要求變更。參考照片請在 AI 對話中附上，本工具不會上傳檔案。',
            '依影片內容安排不同景別與視角，避免過多文字遮擋畫面；必要時只用簡短鏡號或提示，讓圖像成為主體。',
          ] : [
            '請為以下影片概念規劃一份 ' + shots + ' 鏡的文字分鏡腳本：「' + concept + '」。',
            '請以表格呈現每個鏡頭的：鏡號、預估秒數、景別與運鏡（如特寫、緩慢推進）、畫面內容、旁白或字幕、音效／配樂建議。',
            '如有參考照片，請依照片中的人物與場景設定保持連續性；必要時在 AI 對話中附上照片。',
          ];
          if (aspect) lines.push((visual ? '整張圖像分鏡畫幅比例：' : '目標影片畫幅比例：') + aspect + '。');
          if (duration) lines.push('預計整部影片長度：' + duration + '；依故事節奏規劃各鏡頭時間。');
          if (tone) lines.push('整體風格與節奏：' + tone + '。');
          if (extra) lines.push('補充條件：' + extra);
          return lines.join('\n');
        }
        const lines = visual ? [
          'Directly generate one visual storyboard image with exactly ' + shots + ' numbered panels in chronological story order, not merely a written table, for: "' + concept + '".',
          'Use a clean ordered grid of sequential keyframes from opening to ending, with distinct action and framing in every panel. Do not omit, duplicate, or add panels; keep safe composition margins for later image-to-video editing.',
          'If reference photos are supplied, preserve facial identity and natural proportions. Keep characters, wardrobe, key props, locations, and lighting consistent unless the story requires a change. Attach reference photos directly in the AI chat; this tool does not upload files.',
          'Use varied camera framing where appropriate, minimize text overlays, and make the visual action the main focus.',
        ] : [
          'Create a ' + shots + '-shot written video storyboard for: "' + concept + '".',
          'Present a table with Shot #, Duration, Framing & Camera Move, Visual Action, Voiceover/Text, and Sound/Music cues.',
          'If reference photos are provided, preserve continuity of their character and setting; attach them in the AI chat if needed.',
        ];
        if (aspect) lines.push((visual ? 'Overall storyboard canvas aspect ratio: ' : 'Target video aspect ratio: ') + aspect + '.');
        if (duration) lines.push('Target total video duration: ' + duration + '; plan each shot around the story pacing.');
        if (tone) lines.push('Visual tone and pacing: ' + tone + '.');
        if (extra) lines.push('Additional requirements: ' + extra);
        return lines.join('\n');
      },
    },
  },

  // 8. Photo-to-Motion (Video) — attachment instruction
  {
    id: 'curated-photo-to-motion',
    collection: 'curated',
    curated: true,
    domain: 'video',
    title: '靜態照片轉動態影片',
    quickLabel: '/photo-to-motion',
    category: '影片生成',
    shortUse: '為上傳的靜態照片設計自然微動與運鏡，避免主體變形。',
    enShortUse: 'Animate an uploaded still photo with subtle, natural camera and subject motion.',
    description: '將靜態照片轉為自然流暢的短影片動態指示，強調穩定不變形。',
    template: '',
    useCases: ['圖生影片', '動態海報', '社群短片'],
    keywords: ['photo to motion', 'image to video', 'animate photo', '圖生影片', '照片動起來'],
    aliases: ['/photo-to-motion', 'photo to motion', '圖生影片'],
    exampleQuery: '讓風景照的雲與水面微微流動，鏡頭緩慢推進',
    language: 'zh-Hant',
    english: {
      title: 'Photo-to-Motion',
      category: 'Video Generation',
      description: 'Add natural motion and camera movement to an uploaded still photo without distortion.',
      template: '',
      useCases: ['Image-to-video', 'Motion poster', 'Social clip'],
      exampleQuery: 'Slow push-in with gentle clouds and water ripples',
    },
    structured: {
      domain: 'video',
      requiresAttachment: true,
      attachmentNote: '請於複製後在 AI 影片工具對話中上傳您的靜態照片（本應用不會上傳檔案）。',
      enAttachmentNote: 'Upload your still photo directly in your AI video tool chat after copying (this app uploads nothing).',
      fields: [
        {
          key: 'motion',
          label: '希望產生的動態與運鏡（必填）',
          enLabel: 'Desired motion & camera move (required)',
          type: 'text',
          required: true,
          placeholder: '鏡頭極緩慢推進，髮絲與樹葉隨微風輕擺',
          enPlaceholder: 'slow dolly-in, gentle breeze in hair and leaves',
        },
        {
          key: 'duration',
          label: '影片長度',
          enLabel: 'Clip duration',
          type: 'select',
          defaultValue: '5s',
          enDefaultValue: '5s',
          allowCustomOption: true,
          options: [
            { value: '5s', label: '5 秒', enLabel: '5 seconds' },
            { value: '8s', label: '8 秒', enLabel: '8 seconds' },
            { value: '10s', label: '10 秒', enLabel: '10 seconds' },
            { value: 'custom', label: '自訂秒數', enLabel: 'Custom' },
          ],
        },
        extraField('選填：需要保持完全靜止的物件或光影變化', 'Optional: elements to keep locked, lighting shift'),
      ],
      render: (values, zh) => {
        const motion = val(values, 'motion');
        const duration = val(values, 'duration') === 'custom' ? val(values, 'customDuration') : val(values, 'duration');
        const extra = val(values, 'extra');
        if (zh) {
          const lines = [
            `請根據我上傳的靜態照片生成一段自然流暢的短影片：${motion}。`,
            '保持原本人物五官、物件結構與光影色彩一致，動作幅度克制自然，避免畫面閃爍或主體扭曲變形。',
          ];
          if (duration) lines.push(`目標片段長度：約 ${duration}。`);
          if (extra) lines.push(`補充控制：${extra}`);
          return lines.join('\n');
        }
        const lines = [
          `Animate my uploaded still photo into a smooth, natural video clip: ${motion}.`,
          'Preserve subject identity, proportions, and original lighting; keep motion restrained and fluid without warping or flickering.',
        ];
        if (duration) lines.push(`Target duration: ~${duration}.`);
        if (extra) lines.push(`Additional motion constraints: ${extra}`);
        return lines.join('\n');
      },
    },
  },

  // 9. Short Video Editing Plan (Video) — reuses original-37 (/shortvideo)
  {
    id: 'original-37',
    reusesId: 'original-37',
    collection: 'original',
    curated: true,
    domain: 'video',
    title: '短影音剪輯與節奏計畫',
    quickLabel: '/shortvideo',
    category: '創意與內容企劃',
    shortUse: '規劃前 3 秒鉤子、分段節奏、字幕重點與剪輯轉場建議。',
    enShortUse: 'Plan a short video hook, pacing, captions, and editing cuts.',
    description: '為 Reels / Shorts / TikTok 規劃具吸引力的開場鉤子與剪輯節奏。',
    template: '',
    useCases: ['Reels / Shorts', '知識型短片', '活動精華剪輯'],
    keywords: ['shortvideo', 'editing plan', 'reels', 'shorts', '短影音', '剪輯計畫'],
    aliases: ['/shortvideo', 'short video editing plan', '短影音剪輯'],
    exampleQuery: '45 秒 AI 效率技巧短影音剪輯計畫',
    language: 'zh-Hant',
    english: {
      title: 'Short Video Editing Plan',
      category: 'Creativity & Content Planning',
      description: 'Structure a short-form video with a strong 3-second hook, pacing, and edit cues.',
      template: '',
      useCases: ['Reels / Shorts', 'Educational clip', 'Event recap'],
      exampleQuery: '45s AI productivity tip editing plan',
    },
    structured: {
      domain: 'video',
      fields: [
        {
          key: 'topic',
          label: '影片主題與現有素材（必填）',
          enLabel: 'Topic & available footage (required)',
          type: 'text',
          required: true,
          placeholder: '三分鐘學會用提示詞整理會議紀錄（有螢幕錄影與口播）',
          enPlaceholder: 'How to summarize meetings with prompts (screen recording + talking head)',
        },
        {
          key: 'platform',
          label: '發佈平台',
          enLabel: 'Platform',
          type: 'select',
          defaultValue: 'Reels / Shorts',
          enDefaultValue: 'Reels / Shorts',
          allowCustomOption: true,
          options: [
            { value: 'Reels / Shorts', label: 'Instagram Reels / YouTube Shorts' },
            { value: 'TikTok', label: 'TikTok' },
            { value: 'YouTube', label: 'YouTube 橫式短片', enLabel: 'YouTube' },
            { value: 'custom', label: '自訂平台', enLabel: 'Custom' },
          ],
        },
        {
          key: 'length',
          label: '目標片長',
          enLabel: 'Target length',
          type: 'text',
          defaultValue: '45 秒',
          enDefaultValue: '45 seconds',
          placeholder: '45 秒',
          enPlaceholder: '45 seconds',
        },
        extraField('選填：受眾特徵、不想使用的特效或結尾行動呼籲', 'Optional: target audience, styles to avoid, CTA'),
      ],
      render: (values, zh) => {
        const topic = val(values, 'topic');
        const platform = val(values, 'platform') === 'custom' ? val(values, 'customPlatform') : val(values, 'platform');
        const length = val(values, 'length');
        const extra = val(values, 'extra');
        if (zh) {
          const lines = [
            `請為主題「${topic}」設計一份${length ? `約 ${length}` : ''}${platform ? `、發佈於 ${platform}` : ''}的短影音剪輯與節奏計畫。`,
            '請包含：1) 前 3 秒吸睛開場鉤子（畫面＋字幕＋口播）、2) 分段節奏與 B-roll / 畫面切換點、3) 關鍵字幕強調詞、4) 音樂節拍與轉場建議、5) 收尾互動引導。',
          ];
          if (extra) lines.push(`補充需求：${extra}`);
          return lines.join('\n');
        }
        const lines = [
          `Create a short-video editing plan for "${topic}"${length ? ` (~${length})` : ''}${platform ? ` tailored for ${platform}` : ''}.`,
          'Include: 1) A 3-second opening hook (visual + caption + spoken line), 2) Beat-by-beat pacing and B-roll/cutaways, 3) On-screen caption highlights, 4) Audio/transition cues, and 5) Closing CTA.',
        ];
        if (extra) lines.push(`Additional notes: ${extra}`);
        return lines.join('\n');
      },
    },
  },

  // 10. Pro Cheat Sheet (Study) — reuses community-cheatsheet
  {
    id: 'community-cheatsheet',
    reusesId: 'community-cheatsheet',
    collection: 'community',
    curated: true,
    domain: 'study',
    title: '圖解學習單／重點卡 (Pro Cheat Sheet)',
    quickLabel: '/procheatsheet',
    category: '學習與知識',
    shortUse: '將上傳的逐字稿、圖片或主題轉成手機好讀的圖解式學習重點卡。',
    enShortUse: 'Turn an uploaded transcript, image, or topic into an illustrated mobile-friendly learning sheet.',
    description: '依上傳逐字稿、圖片或指定主題，製作結構清楚、不漏掉來源重點的圖解／閃卡風學習單。',
    template: '',
    useCases: ['逐字稿重點圖解', '語言學習筆記', '手機速讀複習'],
    keywords: ['procheatsheet', 'cheatsheet', 'infographic', 'flashcard', '圖解學習單', '重點卡', '速查表'],
    aliases: ['/procheatsheet', '/cheatsheet', 'quick reference', 'reference guide', '速查', '重點表'],
    exampleQuery: '把這份英文逐字稿做成手機好讀的圖解學習單',
    language: 'zh-Hant',
    english: {
      title: 'Pro Cheat Sheet',
      category: 'Learning & Knowledge',
      description: 'Create an illustrated infographic/flashcard-style learning sheet from your uploaded transcript, image, or topic without omitting source content.',
      template: '',
      useCases: ['Transcript study sheet', 'Language learning', 'Mobile revision'],
      exampleQuery: 'Turn this uploaded transcript into an illustrated cheat sheet',
    },
    structured: {
      domain: 'study',
      requiresAttachment: true,
      attachmentNote: '可於複製後直接在 AI 對話上傳逐字稿、文件或圖片（本應用不會上傳檔案）；若只填寫下方主題亦可直接使用。',
      enAttachmentNote: 'You can upload a transcript, document, or image directly in your AI chat after copying (this app uploads nothing), or supply a topic below.',
      fields: [
        {
          key: 'subject',
          label: '主題或補充說明（選填，若已上傳檔案可留白）',
          enLabel: 'Subject or topic (optional if source attached)',
          type: 'text',
          placeholder: '多益高頻商業片語、上傳圖片的文法重點',
          enPlaceholder: 'Business English idioms, uploaded lesson notes',
        },
        {
          key: 'language',
          label: '語言呈現（選填）',
          enLabel: 'Language layout (optional)',
          type: 'text',
          placeholder: '語言學習時以英文為主、繁體中文輔助',
          enPlaceholder: 'English primary with Traditional Chinese secondary for language learning',
        },
        {
          key: 'size',
          label: '版面與尺寸（選填）',
          enLabel: 'Sheet size & split (optional)',
          type: 'text',
          placeholder: '手機直式好讀；單張塞不下才拆頁',
          enPlaceholder: 'Mobile-friendly vertical sheet; split only if needed for readability',
        },
        extraField('選填：想特別強調的對話氣泡、圖示風格或記憶重點', 'Optional: dialogue bubbles, illustration cues, key focus'),
      ],
      render: (values, zh) => {
        const subject = val(values, 'subject');
        const language = val(values, 'language');
        const size = val(values, 'size');
        const extra = val(values, 'extra');
        if (zh) {
          const lines = [
            `請根據我上傳的逐字稿／圖片${subject ? `（或主題：「${subject}」）` : ''}，製作一份圖解／閃卡風格的學習重點單（Pro Cheat Sheet）。`,
            '核心原則：完整涵蓋來源中的所有重點與細節，不可隨意省略，也不可憑空編造來源未提到的內容（若有缺漏請明示）。',
            `排版與視覺：分為清楚有條理的區塊，搭配相關小插圖與對話氣泡（適用時）幫助記憶；字體大小須適合手機閱讀。${language ? `語言設定：${language}。` : '若為語言學習內容，請以英文為主、繁體中文為輔。'}`,
            size
              ? `版面尺寸：${size}；不限制固定配色，以清晰易讀為優先。`
              : '版面原則：在保持清楚好讀的前提下優先整合成一張；若內容過多會影響閱讀，才拆分為多張以完整保留所有內容。不限制固定配色。',
          ];
          if (extra) lines.push(`補充要求：${extra}`);
          return lines.join('\n');
        }
        const lines = [
          `Create an illustrated infographic / flashcard-style learning sheet (Pro Cheat Sheet) from my uploaded transcript or image${subject ? ` (or topic: "${subject}")` : ''}.`,
          'Core rule: cover all source content without omitting key points, and do not invent missing content—flag any gaps clearly.',
          `Layout & visual style: organize into clear sections with relevant illustrations and dialogue bubbles where useful, using readable mobile-friendly typography. ${language ? `Language preference: ${language}.` : 'If this is for language learning, use English as primary and Traditional Chinese as secondary.'}`,
          size
            ? `Size & paging: ${size}. Do not force a fixed color palette; prioritize clarity.`
            : 'Paging: fit onto one sheet if it remains comfortably readable; split only if necessary to cover all content cleanly. Do not restrict to a fixed color palette.',
        ];
        if (extra) lines.push(`Additional notes: ${extra}`);
        return lines.join('\n');
      },
    },
  },

  // 11. Business English (Work)
  {
    id: 'curated-business-english',
    collection: 'curated',
    curated: true,
    domain: 'work',
    title: '商務英文溝通與潤飾',
    quickLabel: '/biz-english',
    category: '寫作與溝通',
    shortUse: '依情境與對象寫出自然得體的英文商務信件或訊息，附語氣說明。',
    enShortUse: 'Draft or polish natural, culturally appropriate business English emails and messages.',
    description: '針對跨國溝通情境，產出得體且清楚的商務英文版本與關鍵用詞說明。',
    template: '',
    useCases: ['客戶書信', '會議改期', '跨國團隊協作'],
    keywords: ['business english', 'email', 'polite', '商務英文', '英文信件', '職場溝通'],
    aliases: ['/biz-english', 'business english', '商務英文'],
    exampleQuery: '禮貌通知國外客戶交期延後三天',
    language: 'zh-Hant',
    english: {
      title: 'Business English',
      category: 'Writing & Communication',
      description: 'Draft clear, polite business English messages with tone options and key phrases.',
      template: '',
      useCases: ['Client email', 'Rescheduling', 'Cross-team updates'],
      exampleQuery: 'Politely inform a client about a 3-day delay',
    },
    structured: {
      domain: 'work',
      fields: [
        {
          key: 'situation',
          label: '溝通情境與目的（必填）',
          enLabel: 'Situation & goal (required)',
          type: 'text',
          required: true,
          placeholder: '通知國外客戶交期延後三天，並提出補償方案',
          enPlaceholder: 'Inform a client of a 3-day delay and offer a mitigation plan',
        },
        {
          key: 'tone',
          label: '語氣設定',
          enLabel: 'Tone',
          type: 'text',
          defaultValue: '專業、誠懇且不卑不亢',
          enDefaultValue: 'Professional, warm, and concise',
          placeholder: '專業且禮貌',
          enPlaceholder: 'Professional and polite',
        },
        {
          key: 'draftText',
          label: '中文要點或英文草稿（選填）',
          enLabel: 'Key points or rough draft (optional)',
          type: 'textarea',
          placeholder: '貼上想表達的中文要點或既有的英文草稿',
          enPlaceholder: 'Paste your bullet points or rough English draft',
        },
        extraField('選填：收件人關係、字數限制', 'Optional: relationship to recipient, length limit'),
      ],
      render: (values, zh) => {
        const situation = val(values, 'situation');
        const tone = val(values, 'tone');
        const draftText = val(values, 'draftText');
        const extra = val(values, 'extra');
        if (zh) {
          const lines = [
            `請協助我撰寫或潤飾商務英文內容，情境為：「${situation}」。`,
            `語氣請保持：${tone || '專業且禮貌'}。請提供：1) 可直接寄出的主旨與完整英文版本、2) 關鍵句型的語氣說明與替代說法。不要承諾未提供的條件。`,
          ];
          if (draftText) lines.push(`參考要點／草稿：\n${draftText}`);
          if (extra) lines.push(`補充說明：${extra}`);
          return lines.join('\n');
        }
        const lines = [
          `Help me write or polish a business English message for this situation: "${situation}".`,
          `Use a ${tone || 'professional and polite'} tone. Provide: 1) A ready-to-send subject line and email/message, and 2) Brief notes on key phrasing choices. Do not invent commitments not stated.`,
        ];
        if (draftText) lines.push(`Points or rough draft:\n${draftText}`);
        if (extra) lines.push(`Additional context: ${extra}`);
        return lines.join('\n');
      },
    },
  },

  // 12. ELI5 (Study) — reuses community-eli5
  {
    id: 'community-eli5',
    reusesId: 'community-eli5',
    collection: 'community',
    curated: true,
    domain: 'study',
    title: '白話看懂複雜概念 (ELI5)',
    quickLabel: '/eli5',
    category: '學習與知識',
    shortUse: '用生活比喻與白話解釋艱深概念，同時保留重要準確性。',
    enShortUse: 'Explain complex topics in plain language with everyday analogies without losing accuracy.',
    description: '用沒有專業背景的人也能聽懂的方式解釋複雜概念，並說明比喻的邊界。',
    template: '',
    useCases: ['入門理解', '向非技術夥伴說明', '快速掃盲'],
    keywords: ['eli5', 'simple explanation', '白話', '簡單說明', '比喻'],
    aliases: ['/eli5', 'simple explanation', '簡單說明', '白話', '新手'],
    exampleQuery: '用白話解釋什麼是向量資料庫',
    language: 'zh-Hant',
    english: {
      title: 'Explain Like I’m 5 (ELI5)',
      category: 'Learning & Knowledge',
      description: 'Explain a complex concept simply using everyday analogies while preserving accuracy.',
      template: '',
      useCases: ['Quick onboarding', 'Non-technical briefing', 'Concept check'],
      exampleQuery: 'Explain vector databases simply',
    },
    structured: {
      domain: 'study',
      fields: [
        {
          key: 'concept',
          label: '想理解的概念（必填）',
          enLabel: 'Concept to explain (required)',
          type: 'text',
          required: true,
          placeholder: '公債殖利率倒掛、HTTPS 加密原理',
          enPlaceholder: 'Inverted yield curve, how HTTPS encryption works',
        },
        {
          key: 'context',
          label: '聽眾背景或偏好比喻（選填）',
          enLabel: 'Audience or analogy hint (optional)',
          type: 'text',
          placeholder: '給高中生聽、用日常生活寄信做比喻',
          enPlaceholder: 'for a high schooler, use a postal mail analogy',
        },
        extraField('選填：特別想弄懂的疑問', 'Optional: specific question you want answered'),
      ],
      render: (values, zh) => {
        const concept = val(values, 'concept');
        const context = val(values, 'context');
        const extra = val(values, 'extra');
        if (zh) {
          const lines = [
            `請用沒有相關專業背景的人也能聽懂的方式，解釋「${concept}」${context ? `（對象／比喻方向：${context}）` : ''}。`,
            '請先給一句核心白話總結，再用生活化的例子逐步說明；首次出現專有名詞時順便解釋，並指出這個比喻不適用的限制。',
          ];
          if (extra) lines.push(`額外問題：${extra}`);
          return lines.join('\n');
        }
        const lines = [
          `Explain "${concept}" so someone with no technical background can understand it${context ? ` (audience/analogy: ${context})` : ''}.`,
          'Start with a one-sentence plain summary, walk through an everyday analogy, define any jargon on first use, and note where the analogy breaks down.',
        ];
        if (extra) lines.push(`Specific question: ${extra}`);
        return lines.join('\n');
      },
    },
  },

  // 13. Compare / Decide (Work) — reuses community-compare
  {
    id: 'community-compare',
    reusesId: 'community-compare',
    collection: 'community',
    curated: true,
    domain: 'work',
    title: '方案比較與決策評估',
    quickLabel: '/compare',
    category: '分析與推理',
    shortUse: '依明確標準表格化比較兩個選項的優劣、取捨與決策條件。',
    enShortUse: 'Compare two options in a structured table with tradeoffs and conditional advice.',
    description: '依明確標準比較選項並揭示取捨與風險，提出有條件的建議。',
    template: '',
    useCases: ['產品選型', '合作方案評估', '人生或職涯選擇'],
    keywords: ['compare', 'decide', 'comparison', 'tradeoff', '比較', '決策'],
    aliases: ['/compare', 'contrast', 'comparison', '差異', '選擇'],
    exampleQuery: '比較自建系統與採用 SaaS',
    language: 'zh-Hant',
    english: {
      title: 'Compare & Decide',
      category: 'Analysis & Reasoning',
      description: 'Compare two options across explicit criteria to surface tradeoffs and conditional advice.',
      template: '',
      useCases: ['Tool selection', 'Vendor comparison', 'Decision making'],
      exampleQuery: 'Compare building in-house vs buying SaaS',
    },
    structured: {
      domain: 'work',
      fields: [
        {
          key: 'optionA',
          label: '選項 A（必填）',
          enLabel: 'Option A (required)',
          type: 'text',
          required: true,
          placeholder: '自建內部系統',
          enPlaceholder: 'Build internal tool in-house',
        },
        {
          key: 'optionB',
          label: '選項 B（必填）',
          enLabel: 'Option B (required)',
          type: 'text',
          required: true,
          placeholder: '購買現成 SaaS 服務',
          enPlaceholder: 'Buy an off-the-shelf SaaS',
        },
        {
          key: 'criteria',
          label: '最在意的比較標準（選填）',
          enLabel: 'Key criteria (optional)',
          type: 'text',
          placeholder: '三年總成本、資安合規、團隊維護負擔',
          enPlaceholder: '3-year TCO, security compliance, maintenance effort',
        },
        extraField('選填：目前團隊限制或不可妥協條件', 'Optional: constraints or non-negotiables'),
      ],
      render: (values, zh) => {
        const optionA = val(values, 'optionA');
        const optionB = val(values, 'optionB');
        const criteria = val(values, 'criteria');
        const extra = val(values, 'extra');
        if (zh) {
          const lines = [
            `請比較「${optionA}」與「${optionB}」${criteria ? `，重點評估標準為：${criteria}` : ''}。`,
            '先確認決策目標，再以表格逐項整理差異、主要取捨與未知資訊（缺少資料處請標示待確認，不要自行猜測），最後提出有條件的選擇建議。',
          ];
          if (extra) lines.push(`背景與限制：${extra}`);
          return lines.join('\n');
        }
        const lines = [
          `Compare "${optionA}" vs "${optionB}"${criteria ? ` across these criteria: ${criteria}` : ''}.`,
          'Clarify the decision goal, present a comparison table highlighting differences, tradeoffs, and unknowns (do not guess missing data), and finish with a conditional recommendation.',
        ];
        if (extra) lines.push(`Context & constraints: ${extra}`);
        return lines.join('\n');
      },
    },
  },

  // 14. Fact Verification (Work) — reuses original-25 (/claimcheck)
  {
    id: 'original-25',
    reusesId: 'original-25',
    collection: 'original',
    curated: true,
    domain: 'work',
    title: '事實主張查核表',
    quickLabel: '/claimcheck',
    category: '研究與查證',
    shortUse: '拆出文章中的數據與事實主張，標明需要哪些證據與查核狀態。',
    enShortUse: 'Extract verifiable claims from text and list needed evidence and verification status.',
    description: '從貼上的內容抽取可查證的事實主張，區分已支持與待查證項目。',
    template: '',
    useCases: ['報告審閱', '新聞查核', '簡報數據驗證'],
    keywords: ['claimcheck', 'fact verification', 'verify', '事實查核', '數據驗證'],
    aliases: ['/claimcheck', 'fact verification', '事實查核'],
    exampleQuery: '幫我檢查這段報告裡的數據主張',
    language: 'zh-Hant',
    english: {
      title: 'Fact Verification',
      category: 'Research & Verification',
      description: 'Extract verifiable factual claims and map required evidence and status.',
      template: '',
      useCases: ['Report review', 'News check', 'Slide deck audit'],
      exampleQuery: 'Check the factual claims in this report excerpt',
    },
    structured: {
      domain: 'work',
      fields: [
        {
          key: 'claim',
          label: '要查核的文字或主張（必填）',
          enLabel: 'Text or claims to verify (required)',
          type: 'textarea',
          required: true,
          placeholder: '貼上需要查證的新聞段落、簡報數據或研究摘要',
          enPlaceholder: 'Paste article excerpt, stats, or report claims to verify',
        },
        extraField('選填：特別關注的指標或來源類型', 'Optional: specific metrics or source types to prioritize'),
      ],
      render: (values, zh) => {
        const claim = val(values, 'claim');
        const extra = val(values, 'extra');
        if (zh) {
          const lines = [
            '請從以下內容抽取所有可查證的事實主張，整理成「主張、需要的證據、現有來源、查核狀態」表格。',
            '保留原文依據；沒有來源支持時標示「待查證」，不要自行補造數據或網址。',
            `\n待查核內容：\n${claim}`,
          ];
          if (extra) lines.push(`\n補充重點：${extra}`);
          return lines.join('\n');
        }
        const lines = [
          'Extract all verifiable factual claims from the text below into a table: Claim | Evidence Needed | Provided Source | Verification Status.',
          'Keep references to the original wording. Mark unsupported claims as unverified; do not invent sources or numbers.',
          `\nMaterial to verify:\n${claim}`,
        ];
        if (extra) lines.push(`\nFocus areas: ${extra}`);
        return lines.join('\n');
      },
    },
  },

  // 15. Trip Planner (Life)
  {
    id: 'curated-trip-planner',
    collection: 'curated',
    curated: true,
    domain: 'life',
    title: '順路旅遊行程規劃',
    quickLabel: '/trip-plan',
    category: '生活規劃',
    shortUse: '依天數、交通與節奏偏好，安排不繞路的每日行程與備案。',
    enShortUse: 'Plan a realistic day-by-day itinerary with logical routing and rainy-day backups.',
    description: '根據目的地、天數與旅遊節奏，規劃順路且保留彈性的行程表。',
    template: '',
    useCases: ['週末輕旅行', '自由行排程', '親子出遊'],
    keywords: ['trip planner', 'travel', 'itinerary', '旅遊規劃', '行程表'],
    aliases: ['/trip-plan', 'trip planner', '旅遊規劃'],
    exampleQuery: '台南三天兩夜美食與古蹟順路行程',
    language: 'zh-Hant',
    english: {
      title: 'Trip Planner',
      category: 'Life Planning',
      description: 'Build a realistic day-by-day itinerary with smooth routing and backup options.',
      template: '',
      useCases: ['Weekend trip', 'Solo travel', 'Family outing'],
      exampleQuery: '3-day Tainan food and heritage itinerary',
    },
    structured: {
      domain: 'life',
      fields: [
        {
          key: 'destination',
          label: '目的地（必填）',
          enLabel: 'Destination (required)',
          type: 'text',
          required: true,
          placeholder: '台南市區、京都與宇治',
          enPlaceholder: 'Tainan, Kyoto & Uji',
        },
        {
          key: 'days',
          label: '天數',
          enLabel: 'Duration',
          type: 'text',
          defaultValue: '3 天 2 夜',
          enDefaultValue: '3 days / 2 nights',
          placeholder: '3 天 2 夜',
          enPlaceholder: '3 days',
        },
        {
          key: 'style',
          label: '旅伴與偏好（選填）',
          enLabel: 'Travel style & companions (optional)',
          type: 'text',
          placeholder: '步行與大眾運輸、偏愛在地小吃與咖啡廳、步調輕鬆',
          enPlaceholder: 'public transit, local food & cafes, relaxed pace',
        },
        extraField('選填：必去清單、住宿區域或飲食忌口', 'Optional: must-sees, hotel area, dietary notes'),
      ],
      render: (values, zh) => {
        const destination = val(values, 'destination');
        const days = val(values, 'days') || (zh ? '3 天 2 夜' : '3 days');
        const style = val(values, 'style');
        const extra = val(values, 'extra');
        if (zh) {
          const lines = [
            `請幫我規劃「${destination}」${days} 的旅遊行程${style ? `，旅遊風格與條件為：${style}` : ''}。`,
            '請按早／午／晚安排順路動線、預估移動時間，不要把每日塞得過滿；並附上雨天備案，以及需要自行確認公休日或訂位的提醒。',
          ];
          if (extra) lines.push(`補充需求：${extra}`);
          return lines.join('\n');
        }
        const lines = [
          `Plan a ${days} trip to ${destination}${style ? ` with these preferences: ${style}` : ''}.`,
          'Organize each day into morning, afternoon, and evening with logical routing and realistic transit times (avoid overpacking). Include rainy-day backups and remind me which opening hours or bookings to verify.',
        ];
        if (extra) lines.push(`Additional notes: ${extra}`);
        return lines.join('\n');
      },
    },
  },

  // 16. Free Analysis (Life) — reuses community-deepdive
  {
    id: 'community-deepdive',
    reusesId: 'community-deepdive',
    collection: 'community',
    curated: true,
    domain: 'life',
    title: '深度自由解析',
    quickLabel: '/deepdive',
    category: '分析與推理',
    shortUse: '針對任何想搞懂的主題，拆解事實、推論、爭議點與下一步。',
    enShortUse: 'Analyze any open-ended topic by separating facts, inferences, debates, and next steps.',
    description: '深入分析任何主題並標示已知事實、合理推論、限制與未知問題。',
    template: '',
    useCases: ['生活決策思考', '新趨勢研究', '深度閱讀輔助'],
    keywords: ['deepdive', 'free analysis', 'analysis', '深度分析', '解析'],
    aliases: ['/deepdive', 'detailed analysis', '深入', '探討', '研究'],
    exampleQuery: '深入分析在家工作對生活品質的影響',
    language: 'zh-Hant',
    english: {
      title: 'Free Analysis (Deep Dive)',
      category: 'Analysis & Reasoning',
      description: 'Deeply analyze any topic while separating confirmed facts, inferences, and unknowns.',
      template: '',
      useCases: ['Life decisions', 'Trend research', 'Reading companion'],
      exampleQuery: 'Deep analysis of remote work on quality of life',
    },
    structured: {
      domain: 'life',
      fields: [
        {
          key: 'topic',
          label: '想深入解析的主題或問題（必填）',
          enLabel: 'Topic or question (required)',
          type: 'textarea',
          required: true,
          placeholder: '買房 vs 租屋在未來五年的生活彈性比較',
          enPlaceholder: 'Buying vs renting a home over the next 5 years',
        },
        {
          key: 'angle',
          label: '特別想看的切角（選填）',
          enLabel: 'Preferred focus (optional)',
          type: 'text',
          placeholder: '現金流影響、心理壓力、常見盲點',
          enPlaceholder: 'cashflow impact, hidden blind spots, next steps',
        },
        extraField('選填：你的目前背景或輸出長度偏好', 'Optional: your context or desired length'),
      ],
      render: (values, zh) => {
        const topic = val(values, 'topic');
        const angle = val(values, 'angle');
        const extra = val(values, 'extra');
        if (zh) {
          const lines = [
            `請對以下主題進行深度且客觀的分析：「${topic}」${angle ? `，重點關注：${angle}` : ''}。`,
            '請先界定核心問題，再分層說明運作機制、不同立場與證據；清楚區分「已知事實」、「合理推論」與「未知／待查證項目」，最後給出可行的下一步思考方向。',
          ];
          if (extra) lines.push(`補充背景：${extra}`);
          return lines.join('\n');
        }
        const lines = [
          `Provide a structured, objective deep-dive analysis on: "${topic}"${angle ? ` (focusing on: ${angle})` : ''}.`,
          'Define the core questions, break down key mechanisms and perspectives, clearly separate confirmed facts from reasonable inferences and unknowns, and conclude with practical next steps.',
        ];
        if (extra) lines.push(`Additional context: ${extra}`);
        return lines.join('\n');
      },
    },
  },
];

export const curatedSeedById = new Map<string, CuratedSeed>(
  curatedSeeds.map((seed) => [seed.reusesId ?? seed.id, seed])
);

export function applyCuratedUpgrades(basePrompts: Prompt[]): Prompt[] {
  const upgraded = basePrompts.map((p) => {
    const seed = curatedSeedById.get(p.id);
    if (!seed) return p;
    return {
      ...p,
      curated: true,
      domain: seed.domain,
      shortUse: seed.shortUse,
      enShortUse: seed.enShortUse,
      structured: seed.structured,
      // Keep original title/aliases/id/collection intact, while allowing curated title display if desired
      keywords: [...new Set([...p.keywords, ...seed.keywords])],
      aliases: [...new Set([...p.aliases, ...seed.aliases])],
    };
  });

  const netNew: Prompt[] = curatedSeeds
    .filter((s) => !s.reusesId)
    .map(({ reusesId: _r, ...rest }) => rest);

  return [...netNew, ...upgraded];
}

export function getCuratedCards(allBuiltIns: Prompt[]): Prompt[] {
  const byId = new Map(allBuiltIns.map((p) => [p.id, p]));
  const result: Prompt[] = [];
  for (const seed of curatedSeeds) {
    const targetId = seed.reusesId ?? seed.id;
    const found = byId.get(targetId);
    if (!found) continue;
    result.push({
      ...found,
      // For 01 Discovery & 03 Quick Commands, show the curated bilingual title/description
      title: seed.title,
      quickLabel: seed.quickLabel ?? found.quickLabel,
      description: seed.shortUse ?? seed.description,
      english: seed.english
        ? {
            ...seed.english,
            description: seed.enShortUse ?? seed.english.description,
          }
        : found.english,
    });
  }
  return result;
}

/**
 * Pick 6 diverse cards across domains for 01 靈感探索.
 * Rotates deterministically based on `batchIndex` when user clicks 換一批.
 */
export function pickDiscoveryBatch(
  cards: Prompt[],
  domain: Domain | 'all',
  batchIndex: number
): Prompt[] {
  const pool = domain === 'all' ? cards : cards.filter((c) => c.domain === domain);
  if (pool.length <= 6) return pool;

  if (domain !== 'all') {
    const start = (batchIndex * 6) % pool.length;
    return Array.from({ length: 6 }, (_, i) => pool[(start + i) % pool.length]);
  }

  // Interleave across domains so every batch of 6 is multi-domain diverse
  const domains: Domain[] = ['image', 'video', 'work', 'study', 'life'];
  const buckets = domains.map((d) => pool.filter((c) => c.domain === d));
  const interleaved: Prompt[] = [];
  const maxLen = Math.max(...buckets.map((b) => b.length));
  for (let round = 0; round < maxLen; round += 1) {
    for (const bucket of buckets) {
      if (bucket[round]) interleaved.push(bucket[round]);
    }
  }
  const start = (batchIndex * 6) % interleaved.length;
  return Array.from({ length: 6 }, (_, i) => interleaved[(start + i) % interleaved.length]);
}
