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
    title: '城市上空客機飛越',
    quickLabel: '/jetflyover',
    category: '圖像生成',
    shortUse: '指定機型與城市天際線，生成低空飛越的寫實航拍視覺。',
    enShortUse: 'Generate a realistic low-altitude flyover of a chosen aircraft over a city.',
    description: '指定機型與城市，生成低空飛越城市上空的寫實攝影提示詞。',
    template: '',
    useCases: ['社群視覺', '航空攝影概念', '城市海報'],
    keywords: ['jet', 'flyover', 'jetflyover', 'aircraft', 'airplane', 'city', '航空', '客機', '飛越', '城市'],
    aliases: ['/jetflyover', '/jet-flyover', 'jet flyover', '客機飛越'],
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
            `請生成一張寫實航空攝影風格的畫面：一架 ${aircraft} 客機低空飛越 ${city} 上空。`,
            '從略高的追焦視角拍攝，機身塗裝、引擎細節與機翼受光真實清晰，下方呈現城市街道與天際線層次，空氣透視自然。',
          ];
          if (aspect) lines.push(`建議構圖比例：${aspect}（若圖片工具需另外設定尺寸，請同步調整）。`);
          if (extra) lines.push(`補充細節與氛圍：${extra}`);
          return lines.join('\n');
        }
        const lines = [
          `Create a realistic aviation photograph of a ${aircraft} flying low over ${city}.`,
          'Shoot from a slightly elevated tracking perspective with crisp fuselage and wing lighting, natural atmospheric depth, and recognizable urban skyline details below.',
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

  // 3. Airplane Window Thinking (Image)
  {
    id: 'curated-airplane-window',
    collection: 'curated',
    curated: true,
    domain: 'image',
    title: '機窗沉思視角',
    quickLabel: '/window-thinking',
    category: '圖像生成',
    shortUse: '第一人稱機艙靠窗望向雲海或城市夜景的靜謐電影畫面。',
    enShortUse: 'First-person airplane window view looking out at clouds or city lights.',
    description: '營造從飛機靠窗座位望向窗外風景的沉思氛圍視覺。',
    template: '',
    useCases: ['心情配圖', '旅行故事', '配樂封面'],
    keywords: ['airplane window', 'thinking', 'clouds', 'flight', '機窗', '雲海', '沉思', '旅行'],
    aliases: ['/window-thinking', 'airplane window thinking', '機窗視角'],
    exampleQuery: '機窗看出去的日落雲海',
    language: 'zh-Hant',
    english: {
      title: 'Airplane Window Thinking',
      category: 'Image Generation',
      description: 'Reflective first-person view from an airplane window overlooking clouds or lights.',
      template: '',
      useCases: ['Mood visual', 'Travel story', 'Playlist cover'],
      exampleQuery: 'Sunset clouds from an airplane window',
    },
    structured: {
      domain: 'image',
      fields: [
        {
          key: 'view',
          label: '窗外風景（選填）',
          enLabel: 'Window view (optional)',
          type: 'text',
          placeholder: '日落金色雲海、黎明海岸線、城市燈火',
          enPlaceholder: 'golden sunset clouds, dawn coastline, city lights',
        },
        {
          key: 'mood',
          label: '情緒與質感（選填）',
          enLabel: 'Mood & film look (optional)',
          type: 'text',
          placeholder: '寧靜沉思、35mm 底片顆粒、微弱機艙倒影',
          enPlaceholder: 'quiet reflection, 35mm film grain, subtle window reflection',
        },
        aspectField('16:9'),
        extraField('選填：桌上放著筆記本或咖啡、機翼入鏡', 'Optional: notebook or coffee on tray table, wing tip visible'),
      ],
      render: (values, zh) => {
        const view = val(values, 'view');
        const mood = val(values, 'mood');
        const aspect = resolveAspect(values);
        const extra = val(values, 'extra');
        if (zh) {
          const lines = [
            `請生成一張第一人稱機艙靠窗視角的寫實照片，從橢圓形機窗望向窗外${view ? `的「${view}」` : '遼闊雲海與天際線'}。`,
            `機艙內部光線柔和略暗，突顯窗外的自然光影與細微玻璃反光${mood ? `，整體呈現${mood}` : '，營造安靜沉思的氛圍'}。`,
          ];
          if (aspect) lines.push(`畫面比例：${aspect}。`);
          if (extra) lines.push(`補充元素：${extra}`);
          return lines.join('\n');
        }
        const lines = [
          `Create a realistic first-person photograph looking out through an airplane cabin window toward ${view || 'a vast sea of clouds and distant horizon'}.`,
          `Keep the cabin interior softly dimmed so natural light and subtle window reflections stand out${mood ? `, with ${mood}` : ', conveying a quiet, reflective mood'}.`,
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

  // 7. Storyboard (Video)
  {
    id: 'curated-storyboard',
    collection: 'curated',
    curated: true,
    domain: 'video',
    title: '影片分鏡腳本',
    quickLabel: '/storyboard',
    category: '影片企劃',
    shortUse: '將拍攝點子拆解為含景別、運鏡、畫面與旁白的分鏡表。',
    enShortUse: 'Turn a video idea into a shot-by-shot storyboard with framing, camera motion, and audio.',
    description: '把影片構想拆成清楚可拍的分鏡表，含鏡頭運動與聲音提示。',
    template: '',
    useCases: ['品牌短片', '廣告前製', 'AI 影片生成準備'],
    keywords: ['storyboard', 'shots', 'video plan', '分鏡', '腳本', '鏡頭'],
    aliases: ['/storyboard', 'storyboard', '分鏡表'],
    exampleQuery: '30 秒咖啡品牌短片 6 鏡分鏡表',
    language: 'zh-Hant',
    english: {
      title: 'Video Storyboard',
      category: 'Video Planning',
      description: 'Break a video concept into a shot-by-shot storyboard with camera moves and audio.',
      template: '',
      useCases: ['Brand spot', 'Pre-production', 'AI video planning'],
      exampleQuery: '6-shot storyboard for a 30s coffee spot',
    },
    structured: {
      domain: 'video',
      fields: [
        {
          key: 'concept',
          label: '影片主題與核心訊息（必填）',
          enLabel: 'Video concept (required)',
          type: 'text',
          required: true,
          placeholder: '30 秒手沖咖啡品牌短片，傳達早晨慢生活',
          enPlaceholder: '30s pour-over coffee spot about calm mornings',
        },
        {
          key: 'shots',
          label: '鏡頭數量',
          enLabel: 'Number of shots',
          type: 'text',
          defaultValue: '6',
          enDefaultValue: '6',
          placeholder: '6',
          enPlaceholder: '6',
        },
        {
          key: 'tone',
          label: '視覺與節奏風格（選填）',
          enLabel: 'Tone & pacing (optional)',
          type: 'text',
          placeholder: '溫暖寫實、節奏從容',
          enPlaceholder: 'warm, unhurried, tactile',
        },
        extraField('選填：目標受眾、禁止出現的元素或結尾 CTA', 'Optional: target audience, elements to avoid, ending CTA'),
      ],
      render: (values, zh) => {
        const concept = val(values, 'concept');
        const shots = val(values, 'shots') || '6';
        const tone = val(values, 'tone');
        const extra = val(values, 'extra');
        if (zh) {
          const lines = [
            `請為以下影片概念規劃一份 ${shots} 鏡的分鏡腳本：「${concept}」。`,
            '請以表格呈現每個鏡頭的：鏡號、預估秒數、景別與運鏡（如特寫、緩慢推進）、畫面內容、旁白或字幕、音效／配樂建議。',
          ];
          if (tone) lines.push(`整體風格與節奏：${tone}。`);
          if (extra) lines.push(`補充條件：${extra}`);
          return lines.join('\n');
        }
        const lines = [
          `Create a ${shots}-shot video storyboard for: "${concept}".`,
          'Present a table with Shot #, Duration, Framing & Camera Move, Visual Action, Voiceover/Text, and Sound/Music cues.',
        ];
        if (tone) lines.push(`Visual tone and pacing: ${tone}.`);
        if (extra) lines.push(`Additional requirements: ${extra}`);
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
    title: '專業速查表產生器',
    quickLabel: '/cheatsheet',
    category: '學習與知識',
    shortUse: '將複雜工具或學科濃縮成一頁式語法、步驟與常見地雷速查表。',
    enShortUse: 'Condense a topic into a practical one-page cheat sheet with pitfalls.',
    description: '整理主題的精簡快速參考表，含核心語法、典型範例與易錯提醒。',
    template: '',
    useCases: ['考前複習', '工作速查', '新工具上手'],
    keywords: ['cheatsheet', 'quick reference', '速查表', '重點表'],
    aliases: ['/cheatsheet', 'quick reference', 'reference guide', '速查', '重點表'],
    exampleQuery: '做一張 SQL 常用查詢速查表',
    language: 'zh-Hant',
    english: {
      title: 'Pro Cheat Sheet',
      category: 'Learning & Knowledge',
      description: 'Build a concise quick-reference cheat sheet with syntax, examples, and pitfalls.',
      template: '',
      useCases: ['Exam review', 'Desk reference', 'Tool onboarding'],
      exampleQuery: 'Create an SQL query cheat sheet',
    },
    structured: {
      domain: 'study',
      fields: [
        {
          key: 'topic',
          label: '主題或工具名稱（必填）',
          enLabel: 'Topic or tool (required)',
          type: 'text',
          required: true,
          placeholder: 'Git 常用指令、SQL JOIN 與聚合查詢',
          enPlaceholder: 'Git daily commands, SQL JOINs & aggregations',
        },
        {
          key: 'audience',
          label: '使用者程度（選填）',
          enLabel: 'Target level (optional)',
          type: 'text',
          placeholder: '具備基礎概念的工程師、考前衝刺學生',
          enPlaceholder: 'intermediate developer, exam prep student',
        },
        extraField('選填：特別想涵蓋的子主題或輸出格式', 'Optional: specific subtopics or layout preference'),
      ],
      render: (values, zh) => {
        const topic = val(values, 'topic');
        const audience = val(values, 'audience');
        const extra = val(values, 'extra');
        if (zh) {
          const lines = [
            `請為「${topic}」製作一份專業快速參考表（Cheat Sheet）${audience ? `，面向「${audience}」` : ''}。`,
            '按高頻使用情境分組，列出核心概念、語法或操作步驟、精簡可複製的典型範例，以及最常踩雷的錯誤與辨析；不確定的規則請明確標示，不要臆測。',
          ];
          if (extra) lines.push(`補充要求：${extra}`);
          return lines.join('\n');
        }
        const lines = [
          `Create a practical Pro Cheat Sheet for "${topic}"${audience ? ` tailored to ${audience}` : ''}.`,
          'Group by common tasks and include core concepts, syntax/steps, minimal copyable examples, and frequent pitfalls. Flag any uncertain or version-dependent rules rather than guessing.',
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
