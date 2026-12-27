import type { Collection, PersonalPrompt, Prompt } from './types';

export type AliasSource = {
  id: string;
  title: string;
  collection: Collection;
  raw: string;
};

export type AliasCheckResult =
  | { ok: true; normalized: string }
  | { ok: false; reason: 'invalid' | 'collision'; normalized: string; conflict?: AliasSource };

const ALLOWED_ALIAS_BODY_RE = /^[\p{L}\p{N}_\-\s]+$/u;

export function normalizeAlias(raw: string): string {
  return raw
    .trim()
    .normalize('NFKC')
    .replace(/^\/+/, '')
    .toLowerCase()
    .replace(/[_\s]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function validateAliasInput(raw: string): { ok: true; normalized: string } | { ok: false } {
  const trimmed = raw.trim().normalize('NFKC');
  if (!trimmed) {
    return { ok: true, normalized: '' };
  }
  const body = trimmed.replace(/^\/+/, '');
  if (!body || !ALLOWED_ALIAS_BODY_RE.test(body)) {
    return { ok: false };
  }
  const normalized = body
    .toLowerCase()
    .replace(/[_\s]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (!normalized || normalized.length > 64) {
    return { ok: false };
  }
  return { ok: true, normalized };
}

export function formatAlias(rawOrNormalized: string): string {
  const n = normalizeAlias(rawOrNormalized);
  return n ? `/${n}` : '';
}

export function collectBuiltInAliasIndex(builtIns: Prompt[]): Map<string, AliasSource[]> {
  const map = new Map<string, AliasSource[]>();
  const add = (raw: string, prompt: Prompt) => {
    const res = validateAliasInput(raw);
    if (!res.ok || !res.normalized) return;
    const n = res.normalized;
    const list = map.get(n) ?? [];
    if (!list.some((item) => item.id === prompt.id && item.raw === raw)) {
      list.push({ id: prompt.id, title: prompt.title, collection: prompt.collection, raw });
    }
    map.set(n, list);
  };

  for (const p of builtIns) {
    if (p.title.startsWith('/')) add(p.title, p);
    if (p.quickLabel) add(p.quickLabel, p);
    for (const a of p.aliases) {
      if (a.startsWith('/') || /^[a-z0-9][a-z0-9_\s-]*$/i.test(a.trim())) {
        add(a, p);
      }
    }
  }
  return map;
}

export function checkAliasCollision(
  candidateRaw: string,
  builtIns: Prompt[],
  personal: PersonalPrompt[],
  ignorePersonalId?: string
): AliasCheckResult {
  if (!candidateRaw.trim()) {
    return { ok: true, normalized: '' };
  }
  const validated = validateAliasInput(candidateRaw);
  if (!validated.ok || !validated.normalized) {
    return { ok: false, reason: 'invalid', normalized: '' };
  }
  const normalized = validated.normalized;

  const builtInMap = collectBuiltInAliasIndex(builtIns);
  const builtInHits = builtInMap.get(normalized);
  if (builtInHits && builtInHits.length > 0) {
    return {
      ok: false,
      reason: 'collision',
      normalized,
      conflict: builtInHits[0],
    };
  }

  for (const p of personal) {
    if (ignorePersonalId && p.id === ignorePersonalId) continue;
    if (!p.alias) continue;
    if (normalizeAlias(p.alias) === normalized) {
      return {
        ok: false,
        reason: 'collision',
        normalized,
        conflict: {
          id: p.id,
          title: p.title,
          collection: 'personal',
          raw: formatAlias(p.alias),
        },
      };
    }
  }

  return { ok: true, normalized };
}

export function suggestPersonalAlias(
  baseRaw: string,
  builtIns: Prompt[],
  personal: PersonalPrompt[]
): string {
  const base = normalizeAlias(baseRaw) || 'custom-prompt';
  const candidates = [`my-${base}`, `${base}-v2`, `${base}-custom`];
  for (const c of candidates) {
    if (checkAliasCollision(c, builtIns, personal).ok) {
      return `/${c}`;
    }
  }
  for (let i = 2; i <= 20; i += 1) {
    const c = `my-${base}-${i}`;
    if (checkAliasCollision(c, builtIns, personal).ok) {
      return `/${c}`;
    }
  }
  return '';
}
