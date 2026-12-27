import { describe, it, expect } from 'vitest';
import {
  checkAliasCollision,
  collectBuiltInAliasIndex,
  normalizeAlias,
} from './aliases';
import { communityPrompts } from './data/community';
import {
  applyCuratedUpgrades,
  curatedSeeds,
  getCuratedCards,
  pickDiscoveryBatch,
} from './data/curated';
import { imagePrompts } from './data/image';
import { originalPrompts } from './data/original';
import {
  createInitialDraft,
  getMissingRequiredFields,
  reapplyTemplate,
  renderPromptText,
  switchDraftLanguage,
  updateDraftField,
  updateDraftManualText,
} from './editor';
import {
  deletePersonalPrompt,
  detectPlaceholders,
  loadDataV2,
  mergeImportedData,
  saveDataV2,
  STORAGE_KEY,
  STORAGE_KEY_V2,
} from './storage';
import type { PersonalData, PersonalDataV2, PersonalPrompt, Prompt } from './types';

function createMemoryStorage(initial: Record<string, string> = {}) {
  const store = new Map<string, string>(Object.entries(initial));
  return {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      store.set(k, v);
    },
    dump: () => Object.fromEntries(store.entries()),
  };
}

const baseBuiltIns: Prompt[] = [...originalPrompts, ...communityPrompts, ...imagePrompts];
const upgradedBuiltIns = applyCuratedUpgrades(baseBuiltIns);
const curatedCards = getCuratedCards(upgradedBuiltIns);

describe('16 curated bilingual cards & discovery', () => {
  it('seeds 16 curated cards with bilingual fields and multi-domain diversity', () => {
    expect(curatedSeeds).toHaveLength(16);
    expect(curatedCards).toHaveLength(16);
    const batch = pickDiscoveryBatch(curatedCards, 'all', 0);
    expect(batch).toHaveLength(6);
    expect(new Set(batch.map((c) => c.domain)).size).toBeGreaterThanOrEqual(4);
  });

  it('configures Jet Flyover with required blank aircraft/city, 16:9 default, and clean rendering', () => {
    const jet = curatedCards.find((c) => c.id === 'curated-jet-flyover')!;
    expect(jet).toBeTruthy();
    const draft = createInitialDraft(jet, true);
    expect(draft.fields.aircraft).toBe('');
    expect(draft.fields.city).toBe('');
    expect(draft.fields.aspect).toBe('16:9');
    expect(getMissingRequiredFields(jet, draft)).toEqual(['aircraft', 'city']);

    let updated = updateDraftField(jet, draft, 'aircraft', 'A350-900', true);
    updated = updateDraftField(jet, updated, 'city', 'Tainan City', true);
    expect(getMissingRequiredFields(jet, updated)).toEqual([]);
    expect(updated.manualText).toContain('A350-900');
    expect(updated.manualText).toContain('Tainan City');
    expect(updated.manualText).toContain('16:9');
    expect(updated.manualText).not.toContain('補充細節與氛圍');
    expect(detectPlaceholders(updated.manualText)).toEqual([]);
  });

  it('keeps Deblur with zero fields and attachment notice', () => {
    const deblur = curatedCards.find((c) => c.id === 'image-deblur')!;
    expect(deblur).toBeTruthy();
    expect(deblur.structured?.fields).toEqual([]);
    expect(deblur.structured?.requiresAttachment).toBe(true);
    const draft = createInitialDraft(deblur, true);
    expect(getMissingRequiredFields(deblur, draft)).toEqual([]);
    expect(detectPlaceholders(draft.manualText)).toEqual([]);
  });
});

describe('editor state machine (template-clean / field-edited / manual-dirty)', () => {
  it('never overwrites manual edits on field change or language switch until explicit reapply', () => {
    const jet = curatedCards.find((c) => c.id === 'curated-jet-flyover')!;
    let draft = createInitialDraft(jet, true);
    expect(draft.mode).toBe('template-clean');

    draft = updateDraftField(jet, draft, 'aircraft', 'A350-900', true);
    expect(draft.mode).toBe('field-edited');

    draft = updateDraftManualText(draft, 'My custom locked prompt text');
    expect(draft.mode).toBe('manual-dirty');

    // Field change must NOT overwrite manualText
    draft = updateDraftField(jet, draft, 'city', 'Taipei', true);
    expect(draft.manualText).toBe('My custom locked prompt text');
    expect(draft.fields.city).toBe('Taipei');

    // Language switch must NOT overwrite manualText
    draft = switchDraftLanguage(jet, draft, false);
    expect(draft.manualText).toBe('My custom locked prompt text');
    expect(draft.langSnapshot).toBe('en');

    // Explicit reapplyTemplate replaces manualText with derived English template
    draft = reapplyTemplate(jet, draft, false);
    expect(draft.mode).toBe('field-edited');
    expect(draft.manualText).toContain('A350-900');
    expect(draft.manualText).toContain('Taipei');
    expect(renderPromptText(jet, draft.fields, false)).toBe(draft.manualText);
  });
});

describe('alias normalization and collision detection', () => {
  it('normalizes leading slashes, NFKC, case, underscores, and spaces', () => {
    expect(normalizeAlias('  /Jet_Flyover  ')).toBe('jet-flyover');
    expect(normalizeAlias('／／ＭＹ＿＿Ａｌｉａｓ  test ')).toBe('my-alias-test');
    expect(normalizeAlias('')).toBe('');
  });

  it('preserves legacy built-in conflicts without renaming and rejects personal collisions', () => {
    const builtInIndex = collectBuiltInAliasIndex(upgradedBuiltIns);
    // /compare exists in both original and community legacy data
    expect((builtInIndex.get('compare') ?? []).length).toBeGreaterThanOrEqual(2);

    const personal: PersonalPrompt[] = [
      {
        id: 'user-1',
        title: 'My Custom',
        category: '寫作與改寫',
        description: '',
        template: 'Hello',
        useCases: [],
        keywords: [],
        language: 'zh-Hant',
        updatedAt: 1,
        alias: 'my-custom',
      },
      {
        id: 'user-legacy-no-alias',
        title: 'Legacy No Alias',
        category: '寫作與改寫',
        description: '',
        template: 'Legacy',
        useCases: [],
        keywords: [],
        language: 'zh-Hant',
        updatedAt: 1,
      },
    ];

    // Collides with built-in /jet-flyover even with underscores/caps
    const builtInHit = checkAliasCollision('  /JET_FLYOVER ', upgradedBuiltIns, personal);
    expect(builtInHit.ok).toBe(false);
    if (!builtInHit.ok) {
      expect(builtInHit.reason).toBe('collision');
      expect(builtInHit.conflict?.id).toBe('curated-jet-flyover');
    }

    // Collides with existing personal alias
    const personalHit = checkAliasCollision('/MY CUSTOM', upgradedBuiltIns, personal);
    expect(personalHit.ok).toBe(false);

    // Same personal ID editing its own alias is allowed
    const selfOk = checkAliasCollision('/my-custom', upgradedBuiltIns, personal, 'user-1');
    expect(selfOk.ok).toBe(true);

    // Empty alias is valid
    const emptyOk = checkAliasCollision('', upgradedBuiltIns, personal);
    expect(emptyOk).toEqual({ ok: true, normalized: '' });
  });
});

describe('v1 -> v2 storage migration, import/export, and delete cleanup', () => {
  it('migrates v1 to v2 non-destructively while keeping v1 key untouched', () => {
    const v1: PersonalData = {
      schemaVersion: 1,
      prompts: [
        {
          id: 'user-abc',
          title: 'Old Prompt',
          category: '寫作與改寫',
          description: 'desc',
          template: 'body',
          useCases: [],
          keywords: ['old'],
          language: 'zh-Hant',
          updatedAt: 1000,
        },
      ],
      favorites: ['original-01', 'user-abc'],
      recent: ['user-abc', 'community-eli5'],
    };
    const v1Raw = JSON.stringify(v1);
    const storage = createMemoryStorage({ [STORAGE_KEY]: v1Raw });

    const loaded = loadDataV2(storage);
    expect(loaded.schemaVersion).toBe(2);
    expect(loaded.prompts).toHaveLength(1);
    expect(loaded.prompts[0].id).toBe('user-abc');
    expect(loaded.favorites).toEqual(['original-01', 'user-abc']);
    expect(loaded.recent).toEqual(['user-abc', 'community-eli5']);

    // v1 key remains completely untouched; v2 key is populated
    expect(storage.getItem(STORAGE_KEY)).toBe(v1Raw);
    expect(storage.getItem(STORAGE_KEY_V2)).toBeTruthy();

    // Saving v2 does not touch v1
    saveDataV2({ ...loaded, favorites: ['original-01'] }, storage);
    expect(storage.getItem(STORAGE_KEY)).toBe(v1Raw);
  });

  it('imports v1 and v2 backups and rejects invalid or colliding imports without overwriting', () => {
    const current: PersonalDataV2 = {
      schemaVersion: 2,
      prompts: [
        {
          id: 'user-keep',
          title: 'Keep Me',
          category: '寫作與改寫',
          description: '',
          template: 'keep',
          useCases: [],
          keywords: [],
          language: 'zh-Hant',
          updatedAt: 1,
          alias: 'keep-me',
        },
      ],
      favorites: ['user-keep'],
      recent: ['user-keep'],
    };

    // Invalid schema rejected
    const invalidRes = mergeImportedData(current, { schemaVersion: 99, prompts: [] }, upgradedBuiltIns);
    expect(invalidRes.ok).toBe(false);

    // Colliding alias rejected without losing current
    const collidingRes = mergeImportedData(
      current,
      {
        schemaVersion: 2,
        prompts: [
          {
            id: 'user-bad',
            title: 'Bad Alias',
            category: '寫作與改寫',
            description: '',
            template: 'x',
            useCases: [],
            keywords: [],
            language: 'zh-Hant',
            updatedAt: 2,
            alias: 'deblur',
          },
        ],
        favorites: [],
        recent: [],
      },
      upgradedBuiltIns
    );
    expect(collidingRes.ok).toBe(false);

    // Valid v1 backup imports into v2 cleanly
    const v1Backup: PersonalData = {
      schemaVersion: 1,
      prompts: [
        {
          id: 'user-v1',
          title: 'Imported V1',
          category: '寫作與改寫',
          description: '',
          template: 'imported',
          useCases: [],
          keywords: [],
          language: 'zh-Hant',
          updatedAt: 3,
        },
      ],
      favorites: ['community-eli5'],
      recent: ['community-eli5'],
    };
    const okRes = mergeImportedData(current, v1Backup, upgradedBuiltIns);
    expect(okRes.ok).toBe(true);
    if (okRes.ok) {
      expect(okRes.data.schemaVersion).toBe(2);
      expect(okRes.data.prompts.map((p) => p.id)).toEqual(['user-v1', 'user-keep']);
      expect(okRes.data.favorites).toContain('user-keep');
      expect(okRes.data.favorites).toContain('community-eli5');
    }
  });

  it('cleans favorites and recent references when deleting a personal prompt', () => {
    const data: PersonalDataV2 = {
      schemaVersion: 2,
      prompts: [
        {
          id: 'user-del',
          title: 'To Delete',
          category: '寫作與改寫',
          description: '',
          template: 'bye',
          useCases: [],
          keywords: [],
          language: 'zh-Hant',
          updatedAt: 1,
        },
      ],
      favorites: ['user-del', 'original-01'],
      recent: ['community-eli5', 'user-del'],
    };
    const cleaned = deletePersonalPrompt(data, 'user-del');
    expect(cleaned.prompts).toEqual([]);
    expect(cleaned.favorites).toEqual(['original-01']);
    expect(cleaned.recent).toEqual(['community-eli5']);
  });
});
