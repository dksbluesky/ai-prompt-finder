import { detectPlaceholders } from './storage';
import type { CardDraftState, Prompt } from './types';

export function getDraftKey(prompt: Prompt): string {
  return `${prompt.structured ? 'structured' : 'legacy'}:${prompt.id}`;
}

export function buildDefaultFields(prompt: Prompt, zh: boolean): Record<string, string> {
  const fields: Record<string, string> = {};
  if (!prompt.structured) return fields;
  for (const f of prompt.structured.fields) {
    const def = zh ? f.defaultValue : (f.enDefaultValue ?? f.defaultValue);
    fields[f.key] = def ?? '';
  }
  return fields;
}

export function renderPromptText(
  prompt: Prompt,
  fields: Record<string, string>,
  zh: boolean
): string {
  if (prompt.structured) {
    return prompt.structured.render(fields, zh);
  }
  if (!zh && prompt.english?.template) {
    return prompt.english.template;
  }
  return prompt.template;
}

export function createInitialDraft(prompt: Prompt, zh: boolean): CardDraftState {
  const fields = buildDefaultFields(prompt, zh);
  return {
    mode: 'template-clean',
    fields,
    manualText: renderPromptText(prompt, fields, zh),
    langSnapshot: zh ? 'zh' : 'en',
  };
}

export function updateDraftField(
  prompt: Prompt,
  draft: CardDraftState,
  key: string,
  value: string,
  zh: boolean
): CardDraftState {
  const fields = { ...draft.fields, [key]: value };
  if (draft.mode === 'manual-dirty') {
    return {
      ...draft,
      fields,
    };
  }
  return {
    ...draft,
    mode: 'field-edited',
    fields,
    manualText: renderPromptText(prompt, fields, zh),
    langSnapshot: zh ? 'zh' : 'en',
  };
}

export function updateDraftManualText(draft: CardDraftState, text: string): CardDraftState {
  return {
    ...draft,
    mode: 'manual-dirty',
    manualText: text,
  };
}

export function switchDraftLanguage(
  prompt: Prompt,
  draft: CardDraftState,
  zh: boolean
): CardDraftState {
  const nextLang: 'zh' | 'en' = zh ? 'zh' : 'en';
  if (draft.langSnapshot === nextLang) return draft;

  if (draft.mode === 'manual-dirty') {
    return {
      ...draft,
      langSnapshot: nextLang,
    };
  }

  const nextFields = { ...draft.fields };
  if (prompt.structured) {
    for (const f of prompt.structured.fields) {
      const prevDef =
        draft.langSnapshot === 'zh'
          ? (f.defaultValue ?? '')
          : (f.enDefaultValue ?? f.defaultValue ?? '');
      const nextDef = zh
        ? (f.defaultValue ?? '')
        : (f.enDefaultValue ?? f.defaultValue ?? '');
      if ((nextFields[f.key] ?? '') === prevDef) {
        nextFields[f.key] = nextDef;
      }
    }
  }

  return {
    ...draft,
    fields: nextFields,
    manualText: renderPromptText(prompt, nextFields, zh),
    langSnapshot: nextLang,
  };
}

export function reapplyTemplate(
  prompt: Prompt,
  draft: CardDraftState,
  zh: boolean
): CardDraftState {
  const hasEdits = Object.values(draft.fields).some((v) => v.trim().length > 0);
  return {
    ...draft,
    mode: hasEdits ? 'field-edited' : 'template-clean',
    manualText: renderPromptText(prompt, draft.fields, zh),
    langSnapshot: zh ? 'zh' : 'en',
  };
}

export function getMissingRequiredFields(
  prompt: Prompt,
  draft: CardDraftState
): string[] {
  if (!prompt.structured) return [];
  if (draft.mode === 'manual-dirty') {
    return [];
  }
  const missing: string[] = [];
  for (const f of prompt.structured.fields) {
    const val = (draft.fields[f.key] ?? '').trim();
    if (f.required && !val) {
      missing.push(f.key);
    } else if (f.allowCustomOption && val === 'custom') {
      const customKey = `custom${f.key.charAt(0).toUpperCase()}${f.key.slice(1)}`;
      if (!(draft.fields[customKey] ?? '').trim()) {
        missing.push(customKey);
      }
    }
  }
  return missing;
}

export function getUnresolvedStructuredPlaceholders(
  prompt: Prompt,
  draft: CardDraftState
): string[] {
  if (!prompt.structured) return [];
  return detectPlaceholders(draft.manualText);
}
