import { checkAliasCollision, normalizeAlias } from './aliases';
import type { PersonalData, PersonalDataV2, PersonalPrompt, Prompt } from './types';

export const STORAGE_KEY = 'ai-prompt-finder.personal.v1';
export const STORAGE_KEY_V2 = 'ai-prompt-finder.personal.v2';

export const emptyData = (): PersonalData => ({
  schemaVersion: 1,
  prompts: [],
  favorites: [],
  recent: [],
});

export const emptyDataV2 = (): PersonalDataV2 => ({
  schemaVersion: 2,
  prompts: [],
  favorites: [],
  recent: [],
});

function isValidPersonalPrompt(raw: unknown, allowAlias: boolean): raw is PersonalPrompt {
  if (!raw || typeof raw !== 'object') return false;
  const p = raw as Record<string, unknown>;
  if (
    typeof p.id !== 'string' ||
    !/^user-[a-z0-9-]{1,80}$/i.test(p.id) ||
    typeof p.title !== 'string' ||
    !p.title.trim() ||
    p.title.length > 160 ||
    typeof p.category !== 'string' ||
    typeof p.description !== 'string' ||
    typeof p.template !== 'string' ||
    p.template.length > 50000 ||
    !Array.isArray(p.useCases) ||
    !p.useCases.every((v) => typeof v === 'string') ||
    !Array.isArray(p.keywords) ||
    !p.keywords.every((v) => typeof v === 'string') ||
    typeof p.language !== 'string' ||
    typeof p.updatedAt !== 'number'
  ) {
    return false;
  }
  if (allowAlias) {
    if (p.alias !== undefined && typeof p.alias !== 'string') return false;
    if (p.sourcePromptId !== undefined && typeof p.sourcePromptId !== 'string') return false;
  }
  return true;
}

export function validatePersonalData(value: unknown): PersonalData | null {
  if (!value || typeof value !== 'object') return null;
  const x = value as Record<string, unknown>;
  if (
    x.schemaVersion !== 1 ||
    !Array.isArray(x.prompts) ||
    !Array.isArray(x.favorites) ||
    !Array.isArray(x.recent)
  ) {
    return null;
  }
  const prompts: PersonalPrompt[] = [];
  const ids = new Set<string>();
  for (const raw of x.prompts) {
    if (!isValidPersonalPrompt(raw, false)) return null;
    if (ids.has(raw.id)) return null;
    ids.add(raw.id);
    prompts.push(raw);
  }
  if (!x.favorites.every((v) => typeof v === 'string') || !x.recent.every((v) => typeof v === 'string')) {
    return null;
  }
  return {
    schemaVersion: 1,
    prompts,
    favorites: [...new Set(x.favorites as string[])],
    recent: [...new Set(x.recent as string[])],
  };
}

export function validatePersonalDataV2(value: unknown): PersonalDataV2 | null {
  if (!value || typeof value !== 'object') return null;
  const x = value as Record<string, unknown>;
  if (
    x.schemaVersion !== 2 ||
    !Array.isArray(x.prompts) ||
    !Array.isArray(x.favorites) ||
    !Array.isArray(x.recent)
  ) {
    return null;
  }
  const prompts: PersonalPrompt[] = [];
  const ids = new Set<string>();
  for (const raw of x.prompts) {
    if (!isValidPersonalPrompt(raw, true)) return null;
    if (ids.has(raw.id)) return null;
    ids.add(raw.id);
    prompts.push({
      ...raw,
      alias: raw.alias ? normalizeAlias(raw.alias) || undefined : undefined,
    });
  }
  if (!x.favorites.every((v) => typeof v === 'string') || !x.recent.every((v) => typeof v === 'string')) {
    return null;
  }
  return {
    schemaVersion: 2,
    prompts,
    favorites: [...new Set(x.favorites as string[])],
    recent: [...new Set(x.recent as string[])],
  };
}

export function migrateV1ToV2(v1: PersonalData): PersonalDataV2 {
  return {
    schemaVersion: 2,
    prompts: v1.prompts.map((p) => ({
      ...p,
      useCases: [...p.useCases],
      keywords: [...p.keywords],
    })),
    favorites: [...new Set(v1.favorites)],
    recent: [...new Set(v1.recent)],
  };
}

export function loadData(): PersonalData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyData();
    return validatePersonalData(JSON.parse(raw)) ?? emptyData();
  } catch {
    return emptyData();
  }
}

export function saveData(data: PersonalData): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

export function loadDataV2(storage: Pick<Storage, 'getItem' | 'setItem'> = localStorage): PersonalDataV2 {
  try {
    const rawV2 = storage.getItem(STORAGE_KEY_V2);
    if (rawV2) {
      const parsedV2 = validatePersonalDataV2(JSON.parse(rawV2));
      if (parsedV2) return parsedV2;
    }
    const rawV1 = storage.getItem(STORAGE_KEY);
    if (rawV1) {
      const parsedV1 = validatePersonalData(JSON.parse(rawV1));
      if (parsedV1) {
        const migrated = migrateV1ToV2(parsedV1);
        try {
          storage.setItem(STORAGE_KEY_V2, JSON.stringify(migrated));
        } catch {
          // Non-destructive: even if writing v2 fails, return migrated in memory without touching v1
        }
        return migrated;
      }
    }
    return emptyDataV2();
  } catch {
    return emptyDataV2();
  }
}

export function saveDataV2(
  data: PersonalDataV2,
  storage: Pick<Storage, 'setItem'> = localStorage
): boolean {
  try {
    storage.setItem(STORAGE_KEY_V2, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

export function parseImportData(value: unknown): PersonalDataV2 | null {
  const v2 = validatePersonalDataV2(value);
  if (v2) return v2;
  const v1 = validatePersonalData(value);
  if (v1) return migrateV1ToV2(v1);
  return null;
}

export type ImportMergeResult =
  | { ok: true; data: PersonalDataV2 }
  | { ok: false; reason: 'invalid' | 'alias-collision'; alias?: string; conflictTitle?: string };

export function mergeImportedData(
  current: PersonalDataV2,
  rawValue: unknown,
  builtIns: Prompt[]
): ImportMergeResult {
  const parsed = parseImportData(rawValue);
  if (!parsed) {
    return { ok: false, reason: 'invalid' };
  }

  // Validate alias uniqueness of imported prompts against built-ins and remaining current prompts
  const remainingCurrent = current.prompts.filter(
    (p) => !parsed.prompts.some((q) => q.id === p.id)
  );
  const seenImportedAliases = new Set<string>();

  for (const p of parsed.prompts) {
    if (!p.alias) continue;
    const norm = normalizeAlias(p.alias);
    if (!norm) continue;
    if (seenImportedAliases.has(norm)) {
      return { ok: false, reason: 'alias-collision', alias: `/${norm}`, conflictTitle: p.title };
    }
    seenImportedAliases.add(norm);

    const check = checkAliasCollision(norm, builtIns, remainingCurrent, p.id);
    if (!check.ok) {
      return {
        ok: false,
        reason: 'alias-collision',
        alias: `/${norm}`,
        conflictTitle: check.conflict?.title,
      };
    }
  }

  return {
    ok: true,
    data: {
      schemaVersion: 2,
      prompts: [...parsed.prompts, ...remainingCurrent],
      favorites: [...new Set([...current.favorites, ...parsed.favorites])],
      recent: [...new Set([...parsed.recent, ...current.recent])].slice(0, 20),
    },
  };
}

export function deletePersonalPrompt(data: PersonalDataV2, id: string): PersonalDataV2 {
  return {
    ...data,
    prompts: data.prompts.filter((p) => p.id !== id),
    favorites: data.favorites.filter((x) => x !== id),
    recent: data.recent.filter((x) => x !== id),
  };
}

export function detectPlaceholders(text: string): string[] {
  return [...new Set([...text.matchAll(/\[([^\]\n]{1,80})\]/g)].map((m) => m[0]))];
}
