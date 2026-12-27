import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { checkAliasCollision, formatAlias, normalizeAlias, suggestPersonalAlias } from '../aliases';
import { communityPrompts } from '../data/community';
import { localizeCommunityPrompt } from '../data/community-en';
import {
  applyCuratedUpgrades,
  DOMAIN_LABELS,
  getCuratedCards,
  pickDiscoveryBatch,
} from '../data/curated';
import { englishImageCategories, imageCategories, imagePrompts } from '../data/image';
import { categories, originalPrompts, SOURCE } from '../data/original';
import {
  createInitialDraft,
  getDraftKey,
  getMissingRequiredFields,
  getUnresolvedStructuredPlaceholders,
  reapplyTemplate,
  switchDraftLanguage,
  updateDraftField,
  updateDraftManualText,
} from '../editor';
import { buildSearchIndex, searchIndexed } from '../search';
import {
  deletePersonalPrompt,
  detectPlaceholders,
  loadDataV2WithStatus,
  mergeImportedData,
  saveDataV2,
} from '../storage';
import type {
  CardDraftState,
  Domain,
  PersonalDataV2,
  PersonalPrompt,
  Prompt,
  SearchHit,
} from '../types';

type TabId = 'discover' | 'compose' | 'commands' | 'legacy';
type CommandFilter = 'all' | 'favorites' | 'recent' | 'personal';

const enCats = [
  'Writing & Rewriting',
  'Summary & Organization',
  'Research & Verification',
  'Creativity & Planning',
  'Business & Marketing',
  'Learning & Teaching',
  'Data & Decisions',
  'Programming',
  'Productivity & Quality',
];
const communityCategories = [
  '分析與推理',
  '學習與知識',
  '寫作與溝通',
  '程式開發',
  '效率與規劃',
  '資料與決策支援',
];
const enCommunityCats = [
  'Analysis & Reasoning',
  'Learning & Knowledge',
  'Writing & Communication',
  'Programming & Development',
  'Productivity & Planning',
  'Data & Decision Support',
];

const enReasons: Record<string, string> = {
  完全符合指令: 'Exact command',
  完全符合標題: 'Exact title',
  符合別名: 'Alias match',
  符合關鍵字: 'Keyword match',
  同義詞任務: 'Synonym match',
  同義詞: 'Synonym',
  標題: 'Title',
  別名: 'Alias',
  關鍵字: 'Keyword',
  分類: 'Category',
  描述: 'Description',
  分類相關: 'Related category',
};

const COMPOSE_HINTS = [
  { key: 'role', zh: '角色設定', en: 'Role', zhBlock: '角色：請扮演資深領域專家，協助我完成以下任務。', enBlock: 'Role: Act as a domain expert helping me with the task below.' },
  { key: 'context', zh: '背景脈絡', en: 'Context', zhBlock: '背景：[在此補充專案背景、對象或限制條件]', enBlock: 'Context: [Add project background, audience, or constraints]' },
  { key: 'output', zh: '輸出格式', en: 'Output format', zhBlock: '輸出格式：請條列重點並附上可執行的下一步。', enBlock: 'Output format: Use clear bullet points and actionable next steps.' },
  { key: 'verify', zh: '事實邊界', en: 'Verification', zhBlock: '限制：只依據我提供的資訊回答，不確定的部分請明確標示。', enBlock: 'Constraints: Base your answer only on provided facts and flag any uncertainty.' },
];

const uid = () => `user-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

const localizePrompt = (prompt: Prompt, zh: boolean): Prompt => {
  if (zh || !prompt.english) return prompt;
  const { english, ...base } = prompt;
  return { ...base, ...english, english };
};

export default function App() {
  const [initialLoad] = useState(() => loadDataV2WithStatus());
  const [data, setData] = useState<PersonalDataV2>(() => initialLoad.data);
  const [v2CorruptFallback, setV2CorruptFallback] = useState(
    () =>
      initialLoad.status === 'corrupt-v2-recovered-v1' ||
      initialLoad.status === 'corrupt-v2-empty'
  );
  const [tab, setTab] = useState<TabId>('discover');
  const [lang, setLang] = useState<'zh' | 'en'>('zh');
  const [notice, setNotice] = useState('');

  // 01 Discover state
  const [discoverDomain, setDiscoverDomain] = useState<Domain | 'all'>('all');
  const [discoverBatch, setDiscoverBatch] = useState(0);

  // 02 Compose state (session-persisted)
  const [composeText, setComposeText] = useState('');
  const composeRef = useRef<HTMLTextAreaElement | null>(null);

  // 03 Commands state (preserved when opening/closing editor)
  const [cmdQuery, setCmdQuery] = useState('');
  const [cmdFilter, setCmdFilter] = useState<CommandFilter>('all');

  // 04 Legacy state
  const [legacyQuery, setLegacyQuery] = useState('');
  const [legacyCollection, setLegacyCollection] = useState('all');
  const [legacyCategory, setLegacyCategory] = useState('all');
  const [legacyView, setLegacyView] = useState<'search' | 'favorites' | 'recent' | 'personal'>('search');
  const [mobileFilters, setMobileFilters] = useState(false);

  // Shared editor state + per-card session drafts
  const [selected, setSelected] = useState<Prompt | null>(null);
  const [drafts, setDrafts] = useState<Record<string, CardDraftState>>({});
  const [missingKeys, setMissingKeys] = useState<string[]>([]);
  const fieldRefs = useRef<Record<string, HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement | null>>({});
  const editorTextRef = useRef<HTMLTextAreaElement | null>(null);

  // "另存我的版本" / Personal prompt form modal
  const [saveModal, setSaveModal] = useState<{
    mode: 'snapshot' | 'edit';
    id?: string;
    sourcePromptId?: string;
    useCases: string[];
    language: string;
    title: string;
    alias: string;
    category: string;
    description: string;
    template: string;
    keywordsText: string;
    error: string;
  } | null>(null);

  // Keep the underlying page from scrolling or receiving a displaced click
  // while a dialog is open. Dialogs themselves live outside the page shell.
  const modalOpen = Boolean(selected || saveModal);
  useEffect(() => {
    if (!modalOpen) return;
    document.documentElement.classList.add('v3-modal-open');
    return () => document.documentElement.classList.remove('v3-modal-open');
  }, [modalOpen]);

  const zh = lang === 'zh';

  // Base built-in library (99 original + 47 community + image)
  const legacyBuiltIns = useMemo<Prompt[]>(
    () => [...originalPrompts, ...communityPrompts.map(localizeCommunityPrompt), ...imagePrompts],
    []
  );

  // Upgraded built-ins including 16 structured curated cards
  const upgradedBuiltIns = useMemo<Prompt[]>(
    () => applyCuratedUpgrades(legacyBuiltIns),
    [legacyBuiltIns]
  );

  // Personal prompts mapped to Prompt objects
  const personalAsPrompts = useMemo<Prompt[]>(
    () =>
      data.prompts.map((p) => {
        const aliasDisplay = p.alias ? formatAlias(p.alias) : undefined;
        return {
          ...p,
          collection: 'personal' as const,
          quickLabel: aliasDisplay,
          aliases: aliasDisplay ? [aliasDisplay, normalizeAlias(p.alias!)] : [],
          source: undefined,
        };
      }),
    [data.prompts]
  );

  // 16 structured cards for 01 Discovery & 03 Quick Commands
  const curatedCards = useMemo(() => getCuratedCards(upgradedBuiltIns), [upgradedBuiltIns]);
  const discoveryCards = useMemo(
    () => pickDiscoveryBatch(curatedCards, discoverDomain, discoverBatch),
    [curatedCards, discoverDomain, discoverBatch]
  );

  // 03 Command search pool: same 16 structured cards + personal cards
  const commandPool = useMemo(() => [...curatedCards, ...personalAsPrompts], [curatedCards, personalAsPrompts]);
  const commandIndex = useMemo(() => buildSearchIndex(commandPool), [commandPool]);
  const commandHits = useMemo(() => {
    let idx = commandIndex;
    if (cmdFilter === 'favorites') {
      idx = idx.filter(({ prompt }) => data.favorites.includes(prompt.id));
    } else if (cmdFilter === 'recent') {
      idx = idx.filter(({ prompt }) => data.recent.includes(prompt.id));
    } else if (cmdFilter === 'personal') {
      idx = idx.filter(({ prompt }) => prompt.collection === 'personal');
    }
    const hits = searchIndexed(idx, cmdQuery, 'all', 'all');
    if (cmdFilter === 'recent' && !cmdQuery.trim()) {
      const order = new Map(data.recent.map((id, i) => [id, i]));
      return [...hits].sort((a, b) => (order.get(a.prompt.id) ?? 999) - (order.get(b.prompt.id) ?? 999));
    }
    return hits;
  }, [commandIndex, cmdFilter, cmdQuery, data.favorites, data.recent]);

  // 04 Legacy search pool: complete original 99 + community 47 + image + personal
  const legacyAllPrompts = useMemo(
    () => [...legacyBuiltIns, ...personalAsPrompts],
    [legacyBuiltIns, personalAsPrompts]
  );
  const legacyIndex = useMemo(() => buildSearchIndex(legacyAllPrompts), [legacyAllPrompts]);
  const allCategories = useMemo(
    () => [...new Set([...categories, ...communityCategories, ...imageCategories, ...data.prompts.map((p) => p.category)])],
    [data.prompts]
  );
  const legacyVisible = useMemo(() => {
    let idx = legacyIndex;
    if (legacyView === 'favorites') idx = idx.filter(({ prompt }) => data.favorites.includes(prompt.id));
    if (legacyView === 'recent') idx = idx.filter(({ prompt }) => data.recent.includes(prompt.id));
    if (legacyView === 'personal') idx = idx.filter(({ prompt }) => prompt.collection === 'personal');
    return searchIndexed(idx, legacyQuery, legacyCollection, legacyCategory);
  }, [legacyIndex, legacyView, data.favorites, data.recent, legacyQuery, legacyCollection, legacyCategory]);

  const msg = (s: string) => {
    setNotice(s);
    window.setTimeout(() => setNotice((prev) => (prev === s ? '' : prev)), 3200);
  };

  const persist = (next: PersonalDataV2): boolean => {
    if (saveDataV2(next)) {
      setData(next);
      setV2CorruptFallback(false);
      return true;
    }
    msg(zh ? '儲存空間不足，請先匯出備份' : 'Storage is full. Export a backup first.');
    return false;
  };

  // Sync draft language when lang toggles (never overwrites manual-dirty!)
  useEffect(() => {
    if (!selected) return;
    const key = getDraftKey(selected);
    setDrafts((prev) => {
      const existing = prev[key];
      if (!existing) return prev;
      const updated = switchDraftLanguage(selected, existing, zh);
      if (updated === existing) return prev;
      return { ...prev, [key]: updated };
    });
  }, [zh, selected]);

  const openEditor = (prompt: Prompt) => {
    setMissingKeys([]);
    const key = getDraftKey(prompt);
    setDrafts((prev) => {
      if (prev[key]) {
        return { ...prev, [key]: switchDraftLanguage(prompt, prev[key], zh) };
      }
      return { ...prev, [key]: createInitialDraft(prompt, zh) };
    });
    setSelected(prompt);
    setData((prev) => {
      const recent = [prompt.id, ...prev.recent.filter((x) => x !== prompt.id)].slice(0, 20);
      const next = { ...prev, recent };
      if (!v2CorruptFallback) {
        saveDataV2(next);
      }
      return next;
    });
  };

  const activeDraft: CardDraftState | null = selected
    ? drafts[getDraftKey(selected)] ?? createInitialDraft(selected, zh)
    : null;

  const toggleFavorite = (p: Prompt) => {
    const favorites = data.favorites.includes(p.id)
      ? data.favorites.filter((x) => x !== p.id)
      : [p.id, ...data.favorites];
    if (persist({ ...data, favorites })) {
      msg(zh ? '已更新收藏' : 'Favorites updated');
    }
  };

  const copyTextWithFallback = async (
    text: string,
    targetTextarea: HTMLTextAreaElement | null
  ) => {
    try {
      await navigator.clipboard.writeText(text);
      msg(zh ? '提示詞已複製' : 'Prompt copied');
    } catch {
      if (targetTextarea) {
        targetTextarea.focus();
        targetTextarea.select();
      }
      msg(zh ? '剪貼簿無法使用，已為您選取文字，請按 Ctrl/Cmd+C 手動複製' : 'Clipboard unavailable. Text selected—press Ctrl/Cmd+C to copy.');
    }
  };

  const handleEditorCopy = async () => {
    if (!selected || !activeDraft) return;
    const missing = getMissingRequiredFields(selected, activeDraft);
    if (missing.length > 0) {
      setMissingKeys(missing);
      const firstKey = missing[0];
      fieldRefs.current[firstKey]?.focus();
      msg(zh ? '請先填寫標示為必填的欄位' : 'Please fill in the highlighted required fields first.');
      return;
    }
    const unresolved = getUnresolvedStructuredPlaceholders(selected, activeDraft);
    if (unresolved.length > 0) {
      editorTextRef.current?.focus();
      msg(
        zh
          ? `提示詞仍有未填寫的佔位符：${unresolved.join('、')}，請先完成替換再複製。`
          : `Unresolved placeholders remain: ${unresolved.join(', ')}. Replace them before copying.`
      );
      return;
    }
    if (!activeDraft.manualText.trim()) {
      msg(zh ? '提示詞內容不可為空' : 'Prompt text is empty.');
      return;
    }
    setMissingKeys([]);
    await copyTextWithFallback(activeDraft.manualText, editorTextRef.current);
  };

  const handleReapplyTemplate = () => {
    if (!selected || !activeDraft) return;
    const confirmed = window.confirm(
      zh
        ? '確定要重新套用模板嗎？這將覆蓋您目前手動修改的提示詞文字。'
        : 'Re-apply template? This will replace your manual edits.'
    );
    if (!confirmed) return;
    const key = getDraftKey(selected);
    setDrafts((prev) => ({
      ...prev,
      [key]: reapplyTemplate(selected, activeDraft, zh),
    }));
    setMissingKeys([]);
  };

  const handleResetEditor = () => {
    if (!selected || !activeDraft) return;
    if (activeDraft.mode !== 'template-clean') {
      const confirmed = window.confirm(
        zh
          ? '確定要重設此卡片的欄位與編輯內容嗎？未另存的修改將會遺失。'
          : 'Reset all fields and edits for this card? Unsaved changes will be lost.'
      );
      if (!confirmed) return;
    }
    const key = getDraftKey(selected);
    setDrafts((prev) => ({
      ...prev,
      [key]: createInitialDraft(selected, zh),
    }));
    setMissingKeys([]);
  };

  const openSaveVersionModal = (prompt: Prompt | null, textSnapshot: string) => {
    if (prompt && prompt.structured && activeDraft) {
      const missing = getMissingRequiredFields(prompt, activeDraft);
      if (missing.length > 0) {
        setMissingKeys(missing);
        fieldRefs.current[missing[0]]?.focus();
        msg(zh ? '請先填寫必填欄位再另存版本' : 'Fill in required fields before saving your version.');
        return;
      }
      const unresolved = getUnresolvedStructuredPlaceholders(prompt, activeDraft);
      if (unresolved.length > 0) {
        editorTextRef.current?.focus();
        msg(
          zh
            ? `仍有未替換的佔位符：${unresolved.join('、')}，請先完成再另存。`
            : `Unresolved placeholders remain: ${unresolved.join(', ')}.`
        );
        return;
      }
    }
    const localized = prompt ? localizePrompt(prompt, zh) : null;
    const suggested = suggestPersonalAlias(
      prompt?.quickLabel ?? prompt?.title ?? 'my-prompt',
      upgradedBuiltIns,
      data.prompts
    );
    setSaveModal({
      mode: 'snapshot',
      sourcePromptId: prompt?.id,
      useCases: prompt ? [...prompt.useCases] : [],
      language: prompt?.language ?? (zh ? 'zh-Hant' : 'en'),
      title: localized ? `${localized.title}${zh ? '（我的版本）' : ' (My version)'}` : '',
      alias: suggested,
      category: prompt?.category ?? categories[0],
      description: localized?.description ?? (zh ? '自由創作提示詞' : 'Custom freeform prompt'),
      template: textSnapshot,
      keywordsText: prompt ? prompt.keywords.slice(0, 5).join(', ') : '',
      error: '',
    });
  };

  const openEditPersonalModal = (p: PersonalPrompt) => {
    setSaveModal({
      mode: 'edit',
      id: p.id,
      sourcePromptId: p.sourcePromptId,
      useCases: [...p.useCases],
      language: p.language,
      title: p.title,
      alias: p.alias ? formatAlias(p.alias) : '',
      category: p.category,
      description: p.description,
      template: p.template,
      keywordsText: p.keywords.join(', '),
      error: '',
    });
  };

  const submitSaveModal = () => {
    if (!saveModal) return;
    const title = saveModal.title.trim();
    const template = saveModal.template.trim();
    if (!title || !template) {
      setSaveModal({
        ...saveModal,
        error: zh ? '請填寫名稱與提示詞內容' : 'Title and prompt content are required.',
      });
      return;
    }
    if (title.length > 160) {
      setSaveModal({
        ...saveModal,
        error: zh ? '名稱不可超過 160 字元。' : 'Name must be 160 characters or fewer.',
      });
      return;
    }
    if (template.length > 50000) {
      setSaveModal({
        ...saveModal,
        error: zh ? '提示詞內容不可超過 50,000 字元。' : 'Prompt content must be 50,000 characters or fewer.',
      });
      return;
    }

    const aliasCheck = checkAliasCollision(
      saveModal.alias,
      upgradedBuiltIns,
      data.prompts,
      saveModal.mode === 'edit' ? saveModal.id : undefined
    );
    if (!aliasCheck.ok) {
      const src = aliasCheck.conflict;
      const errMsg =
        aliasCheck.reason === 'invalid'
          ? zh
            ? '別名格式無效，僅可使用文字、數字、底線、空白或連字號（不可含內部斜線或特殊符號）。'
            : 'Invalid alias format. Use letters, numbers, spaces, underscores, or hyphens (no internal slashes or punctuation).'
          : zh
          ? `別名 /${aliasCheck.normalized} 與現有項目衝突（來源：${src?.title ?? src?.collection}），請更換別名或留白。`
          : `Alias /${aliasCheck.normalized} collides with "${src?.title ?? src?.collection}". Choose another or leave blank.`;
      setSaveModal({ ...saveModal, error: errMsg });
      return;
    }

    const keywords = saveModal.keywordsText
      .split(',')
      .map((x) => x.trim())
      .filter(Boolean);

    const item: PersonalPrompt = {
      id: saveModal.mode === 'edit' && saveModal.id ? saveModal.id : uid(),
      title,
      category: saveModal.category || categories[0],
      description: saveModal.description.trim() || (zh ? '個人自訂提示詞' : 'Personal prompt'),
      template,
      useCases: [...saveModal.useCases],
      keywords,
      language: saveModal.language || (zh ? 'zh-Hant' : 'en'),
      updatedAt: Date.now(),
      alias: aliasCheck.normalized || undefined,
      sourcePromptId: saveModal.sourcePromptId,
    };

    const nextPrompts = [item, ...data.prompts.filter((p) => p.id !== item.id)];
    if (persist({ ...data, prompts: nextPrompts })) {
      setSaveModal(null);
      msg(zh ? '已儲存至「我的提示詞」' : 'Saved to My Prompts');
    }
  };

  const handleDeletePersonal = (id: string) => {
    const confirmed = window.confirm(
      zh
        ? '確定要刪除這個個人提示詞嗎？此動作無法復原，收藏與最近使用紀錄也會一併清理。'
        : 'Delete this personal prompt? This cannot be undone and will remove its favorite/recent references.'
    );
    if (!confirmed) return;
    const next = deletePersonalPrompt(data, id);
    if (persist(next)) {
      if (selected?.id === id) setSelected(null);
      msg(zh ? '已刪除個人提示詞' : 'Personal prompt deleted');
    }
  };

  const exportData = () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'ai-prompt-finder-backup-v2.json';
    a.click();
    URL.revokeObjectURL(a.href);
    msg(zh ? '已匯出備份檔 (v2)' : 'Exported v2 backup');
  };

  const importData = async (file?: File) => {
    if (!file) return;
    try {
      const rawJson = JSON.parse(await file.text());
      const res = mergeImportedData(data, rawJson, upgradedBuiltIns);
      if (!res.ok) {
        if (res.reason === 'alias-collision') {
          msg(
            zh
              ? `匯入失敗：別名 ${res.alias} 與「${res.conflictTitle ?? '現有項目'}」衝突，現有資料未變更。`
              : `Import rejected: alias ${res.alias} collides with "${res.conflictTitle ?? 'existing item'}". Data unchanged.`
          );
        } else if (res.reason === 'id-conflict') {
          msg(
            zh
              ? `匯入失敗：個人提示詞「${res.conflictTitle ?? '現有項目'}」ID 相同但內容不同，現有資料未變更。`
              : `Import rejected: conflicting content for existing ID ("${res.conflictTitle ?? 'existing item'}"). Data unchanged.`
          );
        } else {
          msg(zh ? '檔案格式無效，現有資料未變更' : 'Invalid backup file. Existing data was not changed.');
        }
        return;
      }
      if (persist(res.data)) {
        msg(zh ? '備份匯入完成' : 'Backup imported');
      }
    } catch {
      msg(zh ? '無法讀取 JSON，現有資料未變更' : 'Could not read JSON. Existing data was not changed.');
    }
  };

  const insertComposeHint = (block: string) => {
    const el = composeRef.current;
    if (!el) {
      setComposeText((prev) => (prev.trim() ? `${prev.trim()}\n\n${block}` : block));
      return;
    }
    const start = el.selectionStart ?? composeText.length;
    const end = el.selectionEnd ?? composeText.length;
    const before = composeText.slice(0, start);
    const after = composeText.slice(end);
    const prefix = before && !before.endsWith('\n') ? '\n\n' : '';
    const suffix = after && !after.startsWith('\n') ? '\n\n' : '';
    const next = `${before}${prefix}${block}${suffix}${after}`;
    setComposeText(next);
    window.requestAnimationFrame(() => {
      el.focus();
      const pos = before.length + prefix.length + block.length;
      el.setSelectionRange(pos, pos);
    });
  };

  const categoryLabel = (c: string) => {
    if (zh) return c;
    const i = categories.indexOf(c);
    const j = communityCategories.indexOf(c);
    const k = imageCategories.indexOf(c);
    return i >= 0 ? enCats[i] : j >= 0 ? enCommunityCats[j] : k >= 0 ? englishImageCategories[k] : c;
  };

  const legacyCats =
    legacyCollection === 'original'
      ? categories
      : legacyCollection === 'community'
      ? communityCategories
      : legacyCollection === 'image'
      ? imageCategories
      : legacyCollection === 'personal'
      ? [...new Set(data.prompts.map((p) => p.category))]
      : allCategories;

  const selectedLocalized = selected ? localizePrompt(selected, zh) : null;
  const openDestination = (url: string) => {
    const target = window.open(url, '_blank', 'noopener,noreferrer');
    if (!target) msg(zh ? '瀏覽器封鎖了新分頁' : 'The browser blocked the new tab.');
  };

  const navItems: Array<{ id: TabId; code: string; zh: string; en: string; shortZh: string; shortEn: string }> = [
    { id: 'discover', code: '01', zh: '靈感探索', en: 'Discover', shortZh: '探索', shortEn: 'Discover' },
    { id: 'compose', code: '02', zh: '自由創作', en: 'Compose', shortZh: '創作', shortEn: 'Compose' },
    { id: 'commands', code: '03', zh: '快捷指令庫', en: 'Quick Commands', shortZh: '指令庫', shortEn: 'Commands' },
    { id: 'legacy', code: '04', zh: '原提示詞庫', en: 'Legacy Library', shortZh: '原詞庫', shortEn: 'Library' },
  ];

  return (
    <div className="v3-shell" inert={modalOpen}>
      <aside className="v3-sidebar" aria-label={zh ? '主導覽' : 'Main navigation'}>
        <a className="v3-brand" href="./">
          <span className="v3-brand-mark">P</span>
          <div>
            <strong>AI Prompt Finder</strong>
            <small>{zh ? '繁中優先・離線工作台' : 'Offline Prompt Workspace'}</small>
          </div>
        </a>

        <nav className="v3-nav">
          {navItems.map((item) => (
            <button
              key={item.id}
              className={`v3-nav-item ${tab === item.id ? 'active' : ''}`}
              onClick={() => setTab(item.id)}
              aria-current={tab === item.id ? 'page' : undefined}
            >
              <span className="v3-nav-code">{item.code}</span>
              <span>{zh ? item.zh : item.en}</span>
            </button>
          ))}
        </nav>

        <div className="v3-sidebar-foot">
          <div className="v3-status-row">
            <span className="v3-offline-pill">● {zh ? '離線可用' : 'Offline ready'}</span>
            <button className="v3-lang-btn" onClick={() => setLang(zh ? 'en' : 'zh')}>
              {zh ? 'EN' : '繁中'}
            </button>
          </div>
          <p className="v3-local-note">
            {zh
              ? '個人資料僅保存在此瀏覽器（v2），不會跨裝置自動同步。'
              : 'Personal data stays in this browser (v2) with no cross-device sync.'}
          </p>
        </div>
      </aside>

      <div className="v3-content-wrap">
        <header className="v3-mobile-top">
          <a className="v3-brand-inline" href="./">
            <span className="v3-brand-mark small">P</span>
            <strong>AI Prompt Finder</strong>
          </a>
          <div className="v3-mobile-actions">
            <span className="v3-offline-pill">● {zh ? '離線' : 'Local'}</span>
            <button className="v3-lang-btn" onClick={() => setLang(zh ? 'en' : 'zh')}>
              {zh ? 'EN' : '繁中'}
            </button>
          </div>
        </header>

        <main className="v3-main">
          {v2CorruptFallback && (
            <div className="v3-notice-box warning" role="alert" style={{ marginBottom: 16 }}>
              <strong>
                {zh ? '偵測到 v2 本機資料毀損，已安全切換為唯讀備援狀態' : 'Corrupted v2 local data detected; safe fallback active'}
              </strong>
              <p>
                {zh
                  ? '原始 v2 與 v1 儲存內容均已保留未覆蓋。建議先匯出目前資料備份，再進行匯入或儲存。'
                  : 'Original v2 and v1 storage were preserved untouched. Export a backup before saving or importing.'}
              </p>
            </div>
          )}
          {/* 01 靈感探索 */}
          {tab === 'discover' && (
            <section className="v3-section" aria-label={zh ? '靈感探索' : 'Discover'}>
              <div className="v3-page-head">
                <div>
                  <span className="v3-eyebrow">01 · {zh ? '靈感探索' : 'DISCOVER'}</span>
                  <h1>{zh ? '挑選一個靈感，填好關鍵參數就帶走。' : 'Pick a structured card, tailor key fields, and copy.'}</h1>
                  <p>
                    {zh
                      ? '精選 16 張跨領域雙語結構化卡片；沒有搜尋框干擾，點擊卡片即可進入編輯。'
                      : '16 curated bilingual cards across domains. Select any card to customize in the shared editor.'}
                  </p>
                </div>
                <button
                  className="v3-shuffle-btn"
                  onClick={() => setDiscoverBatch((b) => b + 1)}
                >
                  ↻ {zh ? '換一批' : 'Next batch'}
                </button>
              </div>

              <div className="v3-chip-row" role="tablist" aria-label={zh ? '領域篩選' : 'Domain filter'}>
                {(['all', 'image', 'video', 'work', 'study', 'life'] as const).map((d) => (
                  <button
                    key={d}
                    role="tab"
                    aria-selected={discoverDomain === d}
                    className={`v3-chip ${discoverDomain === d ? 'active' : ''}`}
                    onClick={() => {
                      setDiscoverDomain(d);
                      setDiscoverBatch(0);
                    }}
                  >
                    {zh ? DOMAIN_LABELS[d].zh : DOMAIN_LABELS[d].en}
                  </button>
                ))}
              </div>

              <div className="v3-discover-grid">
                {discoveryCards.map((card) => {
                  const p = localizePrompt(card, zh);
                  const fav = data.favorites.includes(card.id);
                  const domainKey = card.domain ?? 'work';
                  return (
                    <article key={card.id} className={`v3-card domain-${domainKey}`}>
                      <div className="v3-card-top">
                        <span className={`v3-domain-badge domain-${domainKey}`}>
                          {zh ? DOMAIN_LABELS[domainKey].zh : DOMAIN_LABELS[domainKey].en}
                        </span>
                        <div className="v3-card-top-right">
                          {card.quickLabel && <code className="v3-alias-tag">{card.quickLabel}</code>}
                          <button
                            className={`v3-fav-btn ${fav ? 'saved' : ''}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleFavorite(card);
                            }}
                            aria-label={zh ? '收藏原卡' : 'Favorite card'}
                          >
                            {fav ? '★' : '☆'}
                          </button>
                        </div>
                      </div>
                      <button className="v3-card-body" onClick={() => openEditor(card)}>
                        <h3>{p.title}</h3>
                        <p>{p.description}</p>
                        <div className="v3-card-foot">
                          <span>
                            {card.structured?.fields.length
                              ? zh
                                ? `${card.structured.fields.length} 個參數`
                                : `${card.structured.fields.length} fields`
                              : zh
                              ? '免填參數・直接套用'
                              : 'Ready to use'}
                          </span>
                          <span className="v3-card-go">{zh ? '開啟編輯 →' : 'Open →'}</span>
                        </div>
                      </button>
                    </article>
                  );
                })}
              </div>
            </section>
          )}

          {/* 02 自由創作 */}
          {tab === 'compose' && (
            <section className="v3-section" aria-label={zh ? '自由創作' : 'Compose'}>
              <div className="v3-page-head">
                <div>
                  <span className="v3-eyebrow">02 · {zh ? '自由創作' : 'FREE COMPOSE'}</span>
                  <h1>{zh ? '從空白開始，自由撰寫你的專屬提示詞。' : 'Start from a clean slate and write freely.'}</h1>
                  <p>
                    {zh
                      ? '不設分類限制；可點擊下方結構提示快速插入，完成後複製或存成個人快捷指令。'
                      : 'No required categories. Insert optional hints below, copy, or save as a personal shortcut.'}
                  </p>
                </div>
              </div>

              <div className="v3-info-banner">
                {zh
                  ? '提醒：此處為本機純文字編輯區，不會自動呼叫 AI 生成內容；完成後請複製並貼到 ChatGPT、Claude 或其他 AI 工具中使用。'
                  : 'Note: This is a local text workspace and does not call any AI API automatically. Copy and paste your prompt into your AI chat.'}
              </div>

              <div className="v3-hint-bar">
                <span>{zh ? '選填插入提示：' : 'Optional hints:'}</span>
                {COMPOSE_HINTS.map((h) => (
                  <button
                    key={h.key}
                    type="button"
                    className="v3-hint-btn"
                    onClick={() => insertComposeHint(zh ? h.zhBlock : h.enBlock)}
                  >
                    ＋ {zh ? h.zh : h.en}
                  </button>
                ))}
              </div>

              <textarea
                ref={composeRef}
                className="v3-compose-textarea"
                value={composeText}
                onChange={(e) => setComposeText(e.target.value)}
                placeholder={
                  zh
                    ? '在此輸入你想寫給 AI 的完整指令…（留白也可以直接使用上方提示詞模組插入段落）'
                    : 'Write your prompt here… (or click an optional hint above to insert a block)'
                }
                aria-label={zh ? '自由創作提示詞內容' : 'Freeform prompt content'}
              />

              <div className="v3-compose-actions">
                <span className="v3-char-count">
                  {composeText.length} {zh ? '字元' : 'chars'}
                </span>
                <div className="v3-action-group">
                  {composeText.trim() && (
                    <button
                      type="button"
                      className="v3-btn-ghost"
                      onClick={() => {
                        if (window.confirm(zh ? '確定清空目前撰寫的內容嗎？' : 'Clear current text?')) {
                          setComposeText('');
                        }
                      }}
                    >
                      {zh ? '清空' : 'Clear'}
                    </button>
                  )}
                  <button
                    type="button"
                    className="v3-btn-secondary"
                    onClick={() => {
                      if (!composeText.trim()) {
                        msg(zh ? '請先輸入提示詞內容再另存' : 'Write a prompt before saving.');
                        return;
                      }
                      openSaveVersionModal(null, composeText);
                    }}
                  >
                    {zh ? '存成個人快捷指令' : 'Save as personal shortcut'}
                  </button>
                  <button
                    type="button"
                    className="v3-btn-primary"
                    onClick={() => {
                      if (!composeText.trim()) {
                        msg(zh ? '目前內容為空，無法複製' : 'Nothing to copy.');
                        return;
                      }
                      copyTextWithFallback(composeText, composeRef.current);
                    }}
                  >
                    {zh ? '複製提示詞' : 'Copy prompt'}
                  </button>
                </div>
              </div>
            </section>
          )}

          {/* 03 快捷指令庫 */}
          {tab === 'commands' && (
            <section className="v3-section" aria-label={zh ? '快捷指令庫' : 'Quick Commands'}>
              <div className="v3-page-head">
                <div>
                  <span className="v3-eyebrow">03 · {zh ? '快捷指令庫' : 'QUICK COMMANDS'}</span>
                  <h1>{zh ? '用關鍵字、意圖或 /別名 快速查找指令。' : 'Search structured cards and personal shortcuts by intent or /alias.'}</h1>
                  <p>
                    {zh
                      ? '與 01 靈感探索共用同一套結構化卡片，並整合你儲存的個人快捷指令。'
                      : 'Searches the same structured cards plus your saved personal shortcuts.'}
                  </p>
                </div>
              </div>

              <div className="v3-search-bar">
                <span aria-hidden="true">⌕</span>
                <input
                  value={cmdQuery}
                  onChange={(e) => setCmdQuery(e.target.value)}
                  placeholder={
                    zh
                      ? '搜尋任務、中英文關鍵字、標籤或 /別名（例：/jet-flyover、除錯、去模糊）'
                      : 'Search by task, keyword, tag, or /alias (e.g., /jet-flyover, deblur)'
                  }
                  aria-label={zh ? '搜尋快捷指令' : 'Search quick commands'}
                />
                {cmdQuery && (
                  <button type="button" onClick={() => setCmdQuery('')} aria-label="Clear">
                    ×
                  </button>
                )}
              </div>

              <div className="v3-filter-bar">
                <div className="v3-chip-row">
                  {(
                    [
                      ['all', zh ? '全部' : 'All'],
                      ['favorites', zh ? '收藏' : 'Favorites'],
                      ['recent', zh ? '最近' : 'Recent'],
                      ['personal', zh ? `我的 (${data.prompts.length})` : `Mine (${data.prompts.length})`],
                    ] as const
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      className={`v3-chip ${cmdFilter === key ? 'active' : ''}`}
                      onClick={() => setCmdFilter(key)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <span className="v3-count">
                  {commandHits.length} {zh ? '筆結果' : 'results'}
                </span>
              </div>

              {cmdFilter === 'personal' && (
                <div className="v3-backup-strip">
                  <span>
                    {zh
                      ? '個人資料僅存於此瀏覽器（v2）。建議定期匯出 JSON 備份：'
                      : 'Personal data is local to this browser (v2). Export a JSON backup anytime:'}
                  </span>
                  <div className="v3-backup-actions">
                    <button type="button" onClick={exportData}>
                      {zh ? '匯出備份' : 'Export backup'}
                    </button>
                    <label className="v3-import-label">
                      {zh ? '匯入備份' : 'Import'}
                      <input
                        type="file"
                        accept="application/json,.json"
                        onChange={(e) => {
                          importData(e.target.files?.[0]);
                          e.target.value = '';
                        }}
                      />
                    </label>
                  </div>
                </div>
              )}

              {commandHits.length === 0 ? (
                <div className="v3-empty">
                  <h3>{zh ? '找不到符合的指令' : 'No matching commands'}</h3>
                  <p>{zh ? '試試更短的關鍵字，或切換上方篩選條件。' : 'Try a shorter query or switch filters.'}</p>
                </div>
              ) : (
                <div className="v3-list-grid">
                  {commandHits.map((hit) => {
                    const p = localizePrompt(hit.prompt, zh);
                    const fav = data.favorites.includes(hit.prompt.id);
                    const isPersonal = hit.prompt.collection === 'personal';
                    const reasonText = hit.reason
                      .split('、')
                      .map((r) => (zh ? r : enReasons[r] || r))
                      .join(', ');
                    return (
                      <article key={hit.prompt.id} className="v3-list-card">
                        <div className="v3-card-top">
                          <div className="v3-card-badges">
                            {hit.prompt.domain && (
                              <span className={`v3-domain-badge domain-${hit.prompt.domain}`}>
                                {zh ? DOMAIN_LABELS[hit.prompt.domain].zh : DOMAIN_LABELS[hit.prompt.domain].en}
                              </span>
                            )}
                            {isPersonal && (
                              <span className="v3-personal-badge">{zh ? '我的版本' : 'Mine'}</span>
                            )}
                            {hit.prompt.quickLabel && <code className="v3-alias-tag">{hit.prompt.quickLabel}</code>}
                          </div>
                          <div className="v3-card-top-right">
                            {isPersonal && (
                              <>
                                <button
                                  type="button"
                                  className="v3-mini-btn"
                                  onClick={() => {
                                    const orig = data.prompts.find((x) => x.id === hit.prompt.id);
                                    if (orig) openEditPersonalModal(orig);
                                  }}
                                >
                                  {zh ? '編輯' : 'Edit'}
                                </button>
                                <button
                                  type="button"
                                  className="v3-mini-btn danger"
                                  onClick={() => handleDeletePersonal(hit.prompt.id)}
                                >
                                  {zh ? '刪除' : 'Delete'}
                                </button>
                              </>
                            )}
                            <button
                              type="button"
                              className={`v3-fav-btn ${fav ? 'saved' : ''}`}
                              onClick={() => toggleFavorite(hit.prompt)}
                              aria-label={zh ? '收藏' : 'Favorite'}
                            >
                              {fav ? '★' : '☆'}
                            </button>
                          </div>
                        </div>
                        <button className="v3-card-body" onClick={() => openEditor(hit.prompt)}>
                          <h3>{p.title}</h3>
                          <p>{p.description}</p>
                          <div className="v3-card-foot">
                            <span>{p.category}</span>
                            {cmdQuery.trim() && reasonText && (
                              <span className="v3-reason">
                                {hit.exactCommand ? '✦ ' : ''}
                                {reasonText}
                              </span>
                            )}
                          </div>
                        </button>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {/* 04 原提示詞庫 */}
          {tab === 'legacy' && (
            <section className="v3-section" aria-label={zh ? '原提示詞庫' : 'Legacy Library'}>
              <div className="v3-page-head">
                <div>
                  <span className="v3-eyebrow">04 · {zh ? '原提示詞庫（完整保留）' : 'LEGACY LIBRARY (PRESERVED)'}</span>
                  <h1>{zh ? '原創 99、社群指令與 AI 圖像詞庫' : 'Original 99, Community Commands & Image Prompts'}</h1>
                  <p>
                    {zh
                      ? `完整保留原始 ${originalPrompts.length} 筆、社群 ${communityPrompts.length} 筆與圖像 ${imagePrompts.length} 筆資料、ID、收藏與匯出匯入。`
                      : `Preserves all ${originalPrompts.length} Original, ${communityPrompts.length} Community, and ${imagePrompts.length} Image prompts, IDs, and backup tools.`}
                  </p>
                </div>
              </div>

              <div className="v3-backup-strip">
                <span>
                  {zh
                    ? '本機備份管理（相容 v1 舊備份與 v2 新備份匯入）：'
                    : 'Local backup (supports v1 & v2 JSON import):'}
                </span>
                <div className="v3-backup-actions">
                  <button type="button" onClick={exportData}>
                    {zh ? '匯出備份' : 'Export backup'}
                  </button>
                  <label className="v3-import-label">
                    {zh ? '匯入' : 'Import'}
                    <input
                      type="file"
                      accept="application/json,.json"
                      onChange={(e) => {
                        importData(e.target.files?.[0]);
                        e.target.value = '';
                      }}
                    />
                  </label>
                </div>
              </div>

              <div className="v3-search-bar">
                <span aria-hidden="true">⌕</span>
                <input
                  value={legacyQuery}
                  onChange={(e) => setLegacyQuery(e.target.value)}
                  placeholder={zh ? '搜尋原庫：試試「幫我除錯」、「比較」或 /blueprint' : 'Search legacy catalog: e.g. /blueprint, debug'}
                  aria-label={zh ? '搜尋原提示詞庫' : 'Search legacy library'}
                />
                {legacyQuery && (
                  <button type="button" onClick={() => setLegacyQuery('')} aria-label="Clear">
                    ×
                  </button>
                )}
                <button
                  type="button"
                  className="v3-mobile-filter-toggle"
                  onClick={() => setMobileFilters((v) => !v)}
                >
                  {zh ? '篩選' : 'Filters'}
                </button>
              </div>

              <div className={`v3-legacy-filters ${mobileFilters ? 'expanded' : ''}`}>
                <div className="v3-chip-row">
                  {(
                    [
                      ['search', zh ? '全部' : 'All'],
                      ['favorites', zh ? '我的收藏' : 'Favorites'],
                      ['recent', zh ? '最近使用' : 'Recent'],
                      ['personal', zh ? '我的提示詞' : 'My prompts'],
                    ] as const
                  ).map(([v, label]) => (
                    <button
                      key={v}
                      className={`v3-chip ${legacyView === v ? 'active' : ''}`}
                      onClick={() => setLegacyView(v)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <div className="v3-select-row">
                  <select
                    value={legacyCollection}
                    onChange={(e) => {
                      setLegacyCollection(e.target.value);
                      setLegacyCategory('all');
                    }}
                    aria-label={zh ? '資料集' : 'Collection'}
                  >
                    <option value="all">{zh ? '所有資料集' : 'All collections'}</option>
                    <option value="original">{zh ? '原創 99（獨立改編）' : 'Original 99 (adapted)'}</option>
                    <option value="community">{zh ? '社群指令 (47)' : 'Community commands'}</option>
                    <option value="image">{zh ? 'AI 圖像提示詞' : 'AI Image Prompts'}</option>
                    <option value="personal">{zh ? '我的提示詞' : 'My prompts'}</option>
                  </select>
                  <select
                    value={legacyCategory}
                    onChange={(e) => setLegacyCategory(e.target.value)}
                    aria-label={zh ? '分類' : 'Category'}
                  >
                    <option value="all">{zh ? '所有分類' : 'All categories'}</option>
                    {legacyCats.map((c) => (
                      <option key={c} value={c}>
                        {categoryLabel(c)}
                      </option>
                    ))}
                  </select>
                  <span className="v3-count">
                    {legacyVisible.length} {zh ? '個結果' : 'results'}
                  </span>
                </div>
              </div>

              {legacyVisible.length === 0 ? (
                <div className="v3-empty">
                  <h3>{zh ? '還沒有符合的提示詞' : 'No matching prompts'}</h3>
                  <p>{zh ? '試試更短的關鍵字，或清除分類篩選。' : 'Try a shorter search or clear filters.'}</p>
                </div>
              ) : (
                <div className="v3-list-grid">
                  {legacyVisible.map((hit: SearchHit) => {
                    const p = localizePrompt(hit.prompt, zh);
                    const fav = data.favorites.includes(hit.prompt.id);
                    const reasonText = hit.reason
                      .split('、')
                      .map((r) => (zh ? r : enReasons[r] || r))
                      .join(', ');
                    return (
                      <article key={hit.prompt.id} className="v3-list-card">
                        <div className="v3-card-top">
                          <span className="v3-collection-chip">
                            {p.collection === 'original'
                              ? zh
                                ? '原創改編'
                                : 'Adapted'
                              : p.collection === 'community'
                              ? zh
                                ? '社群指令'
                                : 'Community'
                              : p.collection === 'image'
                              ? zh
                                ? '圖像提示'
                                : 'Image'
                              : zh
                              ? '我的'
                              : 'Mine'}
                          </span>
                          <button
                            type="button"
                            className={`v3-fav-btn ${fav ? 'saved' : ''}`}
                            onClick={() => toggleFavorite(hit.prompt)}
                            aria-label={zh ? '收藏' : 'Favorite'}
                          >
                            {fav ? '★' : '☆'}
                          </button>
                        </div>
                        <button className="v3-card-body" onClick={() => openEditor(hit.prompt)}>
                          <div className="v3-title-row">
                            <h3>{p.title}</h3>
                            {(p.originalNumber || p.imageNumber) && (
                              <small>#{p.originalNumber || p.imageNumber}</small>
                            )}
                          </div>
                          <p>{p.description}</p>
                          <div className="v3-card-foot">
                            <span>{p.category}</span>
                            {hit.reason && (
                              <span className="v3-reason">
                                {hit.exactCommand ? '✦ ' : ''}
                                {reasonText}
                              </span>
                            )}
                          </div>
                        </button>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          )}
        </main>
      </div>

      {/* Mobile bottom tab bar */}
      <nav className="v3-bottom-tabs" aria-label={zh ? '行動版導覽' : 'Mobile navigation'}>
        {navItems.map((item) => (
          <button
            key={item.id}
            className={`v3-bottom-tab ${tab === item.id ? 'active' : ''}`}
            onClick={() => setTab(item.id)}
          >
            <span className="v3-bottom-code">{item.code}</span>
            <span>{zh ? item.shortZh : item.shortEn}</span>
          </button>
        ))}
      </nav>

      {/* Shared two-panel Editor Modal */}
      {selected && selectedLocalized && activeDraft && createPortal(
        <div
          className="v3-overlay"
          inert={Boolean(saveModal)}
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelected(null);
          }}
        >
          <section className="v3-editor-modal" role="dialog" aria-modal="true" aria-label={selectedLocalized.title}>
            <header className="v3-editor-head">
              <div>
                <div className="v3-editor-badges">
                  {selected.domain && (
                    <span className={`v3-domain-badge domain-${selected.domain}`}>
                      {zh ? DOMAIN_LABELS[selected.domain].zh : DOMAIN_LABELS[selected.domain].en}
                    </span>
                  )}
                  {selected.quickLabel && <code className="v3-alias-tag">{selected.quickLabel}</code>}
                </div>
                <h2>{selectedLocalized.title}</h2>
                <p>
                  {selectedLocalized.category} · {selectedLocalized.description}
                </p>
              </div>
              <div className="v3-editor-head-actions">
                <button
                  type="button"
                  className={`v3-fav-pill ${data.favorites.includes(selected.id) ? 'saved' : ''}`}
                  onClick={() => toggleFavorite(selected)}
                >
                  {data.favorites.includes(selected.id)
                    ? zh
                      ? '★ 已收藏原卡'
                      : '★ Favorited'
                    : zh
                    ? '☆ 收藏原卡'
                    : '☆ Favorite'}
                </button>
                <button
                  type="button"
                  className="v3-close-btn"
                  onClick={() => setSelected(null)}
                  aria-label={zh ? '關閉編輯器' : 'Close editor'}
                >
                  ×
                </button>
              </div>
            </header>

            <div className="v3-editor-body">
              {/* Left panel: Parameters & Info */}
              <div className="v3-editor-left">
                {selected.structured?.requiresAttachment && (
                  <div className="v3-notice-box warning">
                    <strong>{zh ? '需自行在 AI 對話附上檔案' : 'Attach file in AI chat'}</strong>
                    <p>
                      {zh
                        ? selected.structured.attachmentNote
                        : selected.structured.enAttachmentNote}
                    </p>
                  </div>
                )}

                {selected.collection === 'original' && (
                  <div className="v3-notice-box">
                    {zh
                      ? '保留原創 99 編號與快速標籤，模板為獨立撰寫之改編版。'
                      : 'Preserves Original 99 identity with an independently adapted template.'}{' '}
                    <a href={SOURCE} target="_blank" rel="noreferrer">
                      {zh ? '來源文章 ↗' : 'Source ↗'}
                    </a>
                  </div>
                )}

                {selected.structured ? (
                  selected.structured.fields.length === 0 ? (
                    <div className="v3-no-fields-box">
                      {zh
                        ? '此指令無須填寫額外參數，可直接複製右側完整提示詞並附上照片使用。'
                        : 'No extra parameters required. Copy the prompt on the right and attach your photo in the AI chat.'}
                    </div>
                  ) : (
                    <div className="v3-fields-list">
                      {selected.structured.fields.map((field) => {
                        const isMissing = missingKeys.includes(field.key);
                        const val = activeDraft.fields[field.key] ?? '';
                        const customKey = `custom${field.key.charAt(0).toUpperCase()}${field.key.slice(1)}`;
                        const isCustomMissing = missingKeys.includes(customKey);

                        return (
                          <div key={field.key} className={`v3-field ${isMissing ? 'error' : ''}`}>
                            <label htmlFor={`field-${field.key}`}>
                              {zh ? field.label : field.enLabel}
                            </label>
                            {field.type === 'select' && field.options ? (
                              <>
                                <select
                                  id={`field-${field.key}`}
                                  ref={(el) => {
                                    fieldRefs.current[field.key] = el;
                                  }}
                                  value={val}
                                  onChange={(e) => {
                                    setMissingKeys((k) => k.filter((x) => x !== field.key));
                                    setDrafts((prev) => ({
                                      ...prev,
                                      [getDraftKey(selected)]: updateDraftField(
                                        selected,
                                        activeDraft,
                                        field.key,
                                        e.target.value,
                                        zh
                                      ),
                                    }));
                                  }}
                                >
                                  {field.options.map((opt) => (
                                    <option key={opt.value} value={opt.value}>
                                      {zh ? opt.label : opt.enLabel ?? opt.label}
                                    </option>
                                  ))}
                                </select>
                                {field.allowCustomOption && val === 'custom' && (
                                  <input
                                    type="text"
                                    className={isCustomMissing ? 'error-input' : ''}
                                    ref={(el) => {
                                      fieldRefs.current[customKey] = el;
                                    }}
                                    value={activeDraft.fields[customKey] ?? ''}
                                    placeholder={zh ? '請輸入自訂值（例：4:5）' : 'Enter custom value (e.g. 4:5)'}
                                    onChange={(e) => {
                                      setMissingKeys((k) => k.filter((x) => x !== customKey));
                                      setDrafts((prev) => ({
                                        ...prev,
                                        [getDraftKey(selected)]: updateDraftField(
                                          selected,
                                          activeDraft,
                                          customKey,
                                          e.target.value,
                                          zh
                                        ),
                                      }));
                                    }}
                                  />
                                )}
                              </>
                            ) : field.type === 'textarea' ? (
                              <textarea
                                id={`field-${field.key}`}
                                ref={(el) => {
                                  fieldRefs.current[field.key] = el;
                                }}
                                value={val}
                                placeholder={zh ? field.placeholder : field.enPlaceholder ?? field.placeholder}
                                onChange={(e) => {
                                  setMissingKeys((k) => k.filter((x) => x !== field.key));
                                  setDrafts((prev) => ({
                                    ...prev,
                                    [getDraftKey(selected)]: updateDraftField(
                                      selected,
                                      activeDraft,
                                      field.key,
                                      e.target.value,
                                      zh
                                    ),
                                  }));
                                }}
                              />
                            ) : (
                              <input
                                id={`field-${field.key}`}
                                type="text"
                                ref={(el) => {
                                  fieldRefs.current[field.key] = el;
                                }}
                                value={val}
                                placeholder={zh ? field.placeholder : field.enPlaceholder ?? field.placeholder}
                                onChange={(e) => {
                                  setMissingKeys((k) => k.filter((x) => x !== field.key));
                                  setDrafts((prev) => ({
                                    ...prev,
                                    [getDraftKey(selected)]: updateDraftField(
                                      selected,
                                      activeDraft,
                                      field.key,
                                      e.target.value,
                                      zh
                                    ),
                                  }));
                                }}
                              />
                            )}
                            {isMissing && (
                              <span className="v3-field-err">
                                {zh ? '此欄位為必填，請先輸入內容。' : 'This field is required.'}
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )
                ) : (
                  <div className="v3-legacy-meta">
                    {selectedLocalized.useCases.length > 0 && (
                      <div>
                        <small>{zh ? '適用情境' : 'USE CASES'}</small>
                        <p>{selectedLocalized.useCases.join(' · ')}</p>
                      </div>
                    )}
                    {detectPlaceholders(activeDraft.manualText).length > 0 && (
                      <div>
                        <small>{zh ? '可替換欄位' : 'PLACEHOLDERS'}</small>
                        <div className="v3-placeholder-chips">
                          {detectPlaceholders(activeDraft.manualText).map((ph) => (
                            <code key={ph}>{ph}</code>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Right panel: Full editable prompt */}
              <div className="v3-editor-right">
                <div className="v3-prompt-bar">
                  <div className="v3-mode-info">
                    <strong>{zh ? '完整提示詞（可直接編輯）' : 'Full Prompt (Editable)'}</strong>
                    <span className={`v3-mode-pill mode-${activeDraft.mode}`}>
                      {activeDraft.mode === 'manual-dirty'
                        ? zh
                          ? '手動編輯中（不會被欄位或切換語言覆蓋）'
                          : 'Manual edit (locked from field/language overwrites)'
                        : activeDraft.mode === 'field-edited'
                        ? zh
                          ? '已依參數即時產生'
                          : 'Synced with fields'
                        : zh
                        ? '預設模板'
                        : 'Template'}
                    </span>
                  </div>
                  <div className="v3-prompt-bar-btns">
                    {activeDraft.mode === 'manual-dirty' && (
                      <button type="button" className="v3-mini-btn accent" onClick={handleReapplyTemplate}>
                        {zh ? '重新套用模板' : 'Re-apply template'}
                      </button>
                    )}
                    <button type="button" className="v3-mini-btn" onClick={handleResetEditor}>
                      {zh ? '重設' : 'Reset'}
                    </button>
                  </div>
                </div>

                <textarea
                  ref={editorTextRef}
                  className="v3-editor-textarea"
                  value={activeDraft.manualText}
                  onChange={(e) =>
                    setDrafts((prev) => ({
                      ...prev,
                      [getDraftKey(selected)]: updateDraftManualText(activeDraft, e.target.value),
                    }))
                  }
                  aria-label={zh ? '完整提示詞內容' : 'Full prompt text'}
                />

                <div className="v3-editor-meta-line">
                  <span>
                    {activeDraft.manualText.length} {zh ? '字元' : 'chars'}
                  </span>
                  <span>
                    {zh
                      ? '本工作階段暫存草稿；如需永久保存請點「另存我的版本」。'
                      : 'Session draft only; use "Save my version" to keep permanently.'}
                  </span>
                </div>
              </div>
            </div>

            <footer className="v3-editor-foot">
              <div className="v3-foot-left">
                <button
                  type="button"
                  className="v3-btn-secondary"
                  onClick={() => openSaveVersionModal(selected, activeDraft.manualText)}
                >
                  {zh ? '另存我的版本' : 'Save my version'}
                </button>
                {selected.collection === 'personal' && (
                  <>
                    <button
                      type="button"
                      className="v3-btn-ghost"
                      onClick={() => {
                        const orig = data.prompts.find((x) => x.id === selected.id);
                        if (orig) openEditPersonalModal(orig);
                      }}
                    >
                      {zh ? '編輯資訊/別名' : 'Edit info/alias'}
                    </button>
                    <button
                      type="button"
                      className="v3-btn-ghost danger"
                      onClick={() => handleDeletePersonal(selected.id)}
                    >
                      {zh ? '刪除' : 'Delete'}
                    </button>
                  </>
                )}
              </div>
              <div className="v3-foot-right">
                <button type="button" className="v3-btn-ghost" onClick={() => openDestination('https://chatgpt.com/')}>
                  {zh ? '開啟 ChatGPT ↗' : 'ChatGPT ↗'}
                </button>
                <button type="button" className="v3-btn-primary" onClick={handleEditorCopy}>
                  {zh ? '複製提示詞' : 'Copy prompt'}
                </button>
              </div>
            </footer>
          </section>
        </div>,
        document.body
      )}

      {/* Save My Version / Edit Personal Prompt Modal */}
      {saveModal && createPortal(
        <div className="v3-overlay center v3-save-overlay">
          <section className="v3-modal-card" role="dialog" aria-modal="true">
            <header className="v3-modal-head">
              <div>
                <span className="v3-eyebrow">{zh ? '個人快捷指令' : 'MY SHORTCUT'}</span>
                <h2>
                  {saveModal.mode === 'edit'
                    ? zh
                      ? '編輯我的提示詞'
                      : 'Edit my prompt'
                    : zh
                    ? '另存我的版本'
                    : 'Save my version'}
                </h2>
              </div>
              <button type="button" className="v3-close-btn" onClick={() => setSaveModal(null)} aria-label={zh ? '關閉儲存視窗' : 'Close save dialog'}>
                ×
              </button>
            </header>

            <div className="v3-modal-form">
              <label>
                {zh ? '名稱（必填）' : 'Name (required)'}
                <input
                  value={saveModal.title}
                  onChange={(e) => setSaveModal({ ...saveModal, title: e.target.value, error: '' })}
                  placeholder={zh ? '例：台南航班視覺版' : 'e.g. Tainan Flight Visual'}
                />
              </label>

              <label>
                {zh ? '個人別名（選填，例如 /my-flyover）' : 'Personal alias (optional, e.g. /my-flyover)'}
                <input
                  value={saveModal.alias}
                  onChange={(e) => setSaveModal({ ...saveModal, alias: e.target.value, error: '' })}
                  placeholder={zh ? '留白亦可；自動正規化為小寫與連字號' : 'Optional; normalized to lowercase hyphenated'}
                />
                {saveModal.alias.trim() && (
                  <small className="v3-alias-preview">
                    {zh ? '正規化結果：' : 'Normalized: '}
                    <code>{formatAlias(saveModal.alias) || '—'}</code>
                  </small>
                )}
              </label>

              <label>
                {zh ? '分類' : 'Category'}
                <select
                  value={saveModal.category}
                  onChange={(e) => setSaveModal({ ...saveModal, category: e.target.value })}
                >
                  {allCategories.map((c) => (
                    <option key={c} value={c}>
                      {categoryLabel(c)}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                {zh ? '提示詞快照內容（必填）' : 'Prompt snapshot (required)'}
                <textarea
                  className="v3-modal-textarea"
                  value={saveModal.template}
                  onChange={(e) => setSaveModal({ ...saveModal, template: e.target.value, error: '' })}
                />
              </label>

              <label>
                {zh ? '關鍵字（逗號分隔，選填）' : 'Keywords (comma-separated, optional)'}
                <input
                  value={saveModal.keywordsText}
                  onChange={(e) => setSaveModal({ ...saveModal, keywordsText: e.target.value })}
                />
              </label>

              {saveModal.error && <div className="v3-modal-error">{saveModal.error}</div>}
            </div>

            <footer className="v3-modal-foot">
              <button type="button" className="v3-btn-ghost" onClick={() => setSaveModal(null)}>
                {zh ? '取消' : 'Cancel'}
              </button>
              <button type="button" className="v3-btn-primary" onClick={submitSaveModal}>
                {zh ? '儲存' : 'Save'}
              </button>
            </footer>
          </section>
        </div>,
        document.body
      )}

      {notice && createPortal(
        <div className="v3-toast" role="status">
          {notice}
        </div>,
        document.body
      )}
      <ServiceWorker />
    </div>
  );
}

function ServiceWorker() {
  useEffect(() => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
  }, []);
  return null;
}
