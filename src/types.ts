export type Collection = 'original' | 'community' | 'image' | 'personal' | 'curated';
export type Domain = 'image' | 'video' | 'work' | 'study' | 'life';
export type FieldType = 'text' | 'textarea' | 'select';

export type PromptFieldOption = {
  value: string;
  label: string;
  enLabel?: string;
};

export type PromptFieldSpec = {
  key: string;
  label: string;
  enLabel: string;
  type: FieldType;
  required?: boolean;
  placeholder?: string;
  enPlaceholder?: string;
  defaultValue?: string;
  enDefaultValue?: string;
  options?: PromptFieldOption[];
  allowCustomOption?: boolean;
};

export type StructuredSpec = {
  domain: Domain;
  fields: PromptFieldSpec[];
  requiresAttachment?: boolean;
  attachmentNote?: string;
  enAttachmentNote?: string;
  render: (values: Record<string, string>, zh: boolean) => string;
};

export type Prompt = {
  id: string;
  collection: Collection;
  title: string;
  category: string;
  description: string;
  template: string;
  useCases: string[];
  keywords: string[];
  aliases: string[];
  language: string;
  exampleQuery?: string;
  source?: string;
  originalNumber?: number;
  imageNumber?: number;
  quickLabel?: string;
  adaptation?: boolean;
  domain?: Domain;
  curated?: boolean;
  shortUse?: string;
  enShortUse?: string;
  structured?: StructuredSpec;
  english?: {
    title: string;
    category: string;
    description: string;
    template: string;
    useCases: string[];
    exampleQuery?: string;
  };
};

export type PersonalPrompt = {
  id: string;
  title: string;
  category: string;
  description: string;
  template: string;
  useCases: string[];
  keywords: string[];
  language: string;
  updatedAt: number;
  alias?: string;
  sourcePromptId?: string;
};

export type PersonalData = {
  schemaVersion: 1;
  prompts: PersonalPrompt[];
  favorites: string[];
  recent: string[];
};

export type PersonalDataV2 = {
  schemaVersion: 2;
  prompts: PersonalPrompt[];
  favorites: string[];
  recent: string[];
};

export type SearchHit = {
  prompt: Prompt;
  score: number;
  reason: string;
  exactCommand: boolean;
};

export type EditorMode = 'template-clean' | 'field-edited' | 'manual-dirty';

export type CardDraftState = {
  mode: EditorMode;
  fields: Record<string, string>;
  manualText: string;
  langSnapshot: 'zh' | 'en';
};
