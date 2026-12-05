import { useState, useMemo } from 'react';
import emojiAssetMap from '../data/emojiAssetMap.json';
import { LottieEmoji, hasLottieAnim } from './LottieEmoji';

export interface EmojiCategory {
  id: 'recent' | 'smileys' | 'people' | 'love' | 'objects';
  label: string;
  icon: string;
  emojis: string[];
}

const RAW_CATEGORIES: Omit<EmojiCategory, 'label'>[] = [
  {
    id: 'smileys',
    icon: '😀',
    emojis: '🙂.😀.😁.😬.😂.😆.🤣.🤭.😉.😚.😵‍💫.😱.😲.😜.😝.🤑.😭.🙁.🥲.😕.🤓.😎.🤔.🤐.🤥.🤫.🤗.😊.😍.😘.😤.🤯.😡.😇.😰.🤮.🤧.🤕.🤒.😪.😴.🤨.🤤.🤩.🤠.😈.🧐.🤪'.split('.'),
  },
  {
    id: 'people',
    icon: '👋',
    emojis: '😺.😸.😹.🐱.🙀.😼.😽.😻.😾.😿.🙊.🙉.🙈.🦉.🐶.🐧.🐤.🐢.🐸.🕷️.🦊.🦋.👌.👋.🖐️.🤲.👏.💪.👊.✋.✌️.🤝.🙌.✊.🍰.🍟.🥪.🥛.🧀.🍕.🍔.🌶️.💵.🎻.⏳.🎱.🎭.🤡'.split('.'),
  },
  {
    id: 'love',
    icon: '❤️',
    emojis: '❤️.💔.💕.💞.💝.💖.💘.💓.💗.💋.💌.💟.💑.🌷.🥀.🌹.💐.🧡.💎.💍.🎁.🎂.🎄.🎆.🎇.🎈.🎉.🍷.💅.🍹.🍩.🍦.🍻.👼.🕯️.🍬.👜.👒.👗.💄.💃.👸.💁‍♀️.🙆‍♂️.👶.🤦‍♀️.👩‍❤️‍👨.🤦'.split('.'),
  },
  {
    id: 'objects',
    icon: '💡',
    emojis: '🎲.🎼.🚬.🚭.💣.💥.🔪.🗡️.🕋.🕌.🥊.🔫.👻.👺.😷.🤬.💤.💨.💩.💡.💰.💲.🗝️.🔔.🛎️.🏅.🥇.🥈.🥉.🏆.💫.🚀.👮‍♀️.🔦.👮‍♂️.🤢.👓.🥁.🔥.👞.🔨.🚦.⚡.☄️.🍳.☕.🍿.⚽'.split('.'),
  },
];

const CATEGORY_LABELS: Record<string, string> = {
  recent: 'الأخيرة',
  smileys: 'الوجوه',
  people: 'الأيدي والحيوانات',
  love: 'الحب والمناسبات',
  objects: 'أشياء',
};

export const ALL_ORIGINAL_EMOJIS: string[] = RAW_CATEGORIES.flatMap((c) => c.emojis);

function toHexCodepoints(emoji: string): string {
  const parts: string[] = [];
  for (let i = 0; i < emoji.length; ) {
    const cp = emoji.codePointAt(i) ?? 0;
    parts.push(cp.toString(16));
    i += cp > 65535 ? 2 : 1;
  }
  return parts.join('_');
}

const ASSET_MAP = emojiAssetMap as Record<string, string>;

export function getEmojiImage(emoji: string): string | undefined {
  const hex = toHexCodepoints(emoji);
  if (ASSET_MAP[hex]) return ASSET_MAP[hex];
  const hexNoFe = toHexCodepoints(emoji.replace(/\uFE0F/g, ''));
  return ASSET_MAP[hexNoFe];
}

const EMOJI_LOOKUP = new Map<string, { img?: string; hexKey: string }>();
for (const e of ALL_ORIGINAL_EMOJIS) {
  const img = getEmojiImage(e);
  const hexKey = toHexCodepoints(e.replace(/\uFE0F/g, ''));
  if (img || hasLottieAnim(hexKey)) {
    const entry = { img, hexKey };
    EMOJI_LOOKUP.set(e, entry);
    EMOJI_LOOKUP.set(e.replace(/\uFE0F/g, ''), entry);
  }
}

const SORTED_KEYS = [...EMOJI_LOOKUP.keys()]
  .filter((k) => k.length > 0)
  .sort((a, b) => b.length - a.length)
  .map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));

const EMOJI_REGEX = new RegExp(`:(\\d{1,3})\\.|${SORTED_KEYS.join('|')}`, 'gu');
const RECENT_STORAGE_KEY = 'seechat:recentEmojis';

function loadRecentEmojis(): string[] {
  try {
    const raw = localStorage.getItem(RECENT_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string' && EMOJI_LOOKUP.has(x)) : [];
  } catch {
    return [];
  }
}

function saveRecentEmoji(emoji: string) {
  const current = loadRecentEmojis().filter((e) => e !== emoji);
  const next = [emoji, ...current].slice(0, 24);
  try {
    localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(next));
  } catch {}
  return next;
}

export function EmojiPicker({ onSelect, onClose }: { onSelect: (code: string) => void; onClose: () => void }) {
  const [recent, setRecent] = useState<string[]>(loadRecentEmojis);
  const [tab, setTab] = useState<'recent' | 'smileys' | 'people' | 'love' | 'objects'>(() =>
    recent.length > 0 ? 'recent' : 'smileys',
  );

  const activeList = useMemo(() => {
    if (tab === 'recent') return recent;
    return RAW_CATEGORIES.find((c) => c.id === tab)?.emojis ?? [];
  }, [tab, recent]);

  return (
    <div className="absolute bottom-[48px] right-0 z-50 w-[348px] bg-[#e5e7e6] dark:bg-[#0b1929] border border-[#a0a0a4] dark:border-slate-700 rounded shadow-xl overflow-hidden select-none">
      <div className="h-[28px] bg-[#d2d6d5] dark:bg-slate-800 border-b border-[#a0a0a4] dark:border-slate-700 flex items-center justify-between px-2 text-xs font-bold text-slate-800 dark:text-slate-200">
        <span>الإيموشنات ({ALL_ORIGINAL_EMOJIS.length})</span>
        <button type="button" onClick={onClose} className="text-slate-500 hover:text-rose-600 font-bold px-1">
          ✕
        </button>
      </div>
      <div className="flex border-b border-[#c2c3c5] dark:border-slate-700 bg-[#e1e1e1] dark:bg-slate-900/50 p-1 gap-1 text-[11px]">
        <button
          type="button"
          onClick={() => setTab('recent')}
          className={`px-2 py-1 rounded ${tab === 'recent' ? 'bg-[#2596be] text-white' : 'text-slate-700 dark:text-slate-300'}`}
        >
          🕒
        </button>
        {RAW_CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => setTab(cat.id)}
            className={`flex-1 py-1 px-1 rounded text-[10px] font-semibold truncate ${
              tab === cat.id ? 'bg-[#2596be] text-white' : 'text-slate-700 dark:text-slate-300'
            }`}
          >
            {CATEGORY_LABELS[cat.id]}
          </button>
        ))}
      </div>
      <div className="p-2 grid grid-cols-8 gap-1 max-h-[240px] overflow-y-auto bg-white dark:bg-[#0b1929]">
        {tab === 'recent' && activeList.length === 0 ? (
          <div className="col-span-8 py-10 text-center text-xs text-slate-400">لا توجد وجوه مستخدمة بعد</div>
        ) : (
          activeList.map((emoji, i) => {
            const img = getEmojiImage(emoji);
            const hexKey = toHexCodepoints(emoji.replace(/\uFE0F/g, ''));
            return (
              <button
                key={`${tab}-${i}`}
                type="button"
                onClick={() => {
                  setRecent(saveRecentEmoji(emoji));
                  onSelect(emoji);
                }}
                className="h-9 flex items-center justify-center rounded hover:bg-black/10 dark:hover:bg-white/10"
              >
                {hasLottieAnim(hexKey) ? (
                  <LottieEmoji hex={hexKey} size={28} fallbackImg={img} alt={emoji} />
                ) : img ? (
                  <img src={img} alt={emoji} draggable={false} className="w-7 h-7 object-contain pointer-events-none" />
                ) : (
                  <span className="text-xl leading-none">{emoji}</span>
                )}
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}

export function renderMessageContent(text: string) {
  if (!text) return null;
  type Token = { kind: 'text'; text: string } | { kind: 'emoji'; imgSrc?: string; hexKey: string; label: string };
  const tokens: Token[] = [];
  let lastIndex = 0;
  EMOJI_REGEX.lastIndex = 0;

  let match: RegExpExecArray | null;
  while ((match = EMOJI_REGEX.exec(text)) !== null) {
    const full = match[0];
    const numStr = match[1];
    const start = match.index;
    let end = start + full.length;
    let found: { img?: string; hexKey: string } | undefined;
    let label = full;

    if (numStr !== undefined) {
      const targetEmoji = ALL_ORIGINAL_EMOJIS[Number(numStr) - 1];
      if (targetEmoji) {
        found = EMOJI_LOOKUP.get(targetEmoji);
        label = targetEmoji;
      }
    } else {
      if (text[end] === '\uFE0F') end += 1;
      found = EMOJI_LOOKUP.get(full);
      label = text.slice(start, end);
    }

    if (found) {
      if (start > lastIndex) tokens.push({ kind: 'text', text: text.slice(lastIndex, start) });
      tokens.push({ kind: 'emoji', imgSrc: found.img, hexKey: found.hexKey, label });
      lastIndex = end;
      EMOJI_REGEX.lastIndex = end;
    }
  }
  if (lastIndex < text.length) tokens.push({ kind: 'text', text: text.slice(lastIndex) });

  const hasText = tokens.some((t) => t.kind === 'text' && t.text.trim().length > 0);
  const emojiTokens = tokens.filter((t): t is Extract<Token, { kind: 'emoji' }> => t.kind === 'emoji');

  const renderSticker = (t: Extract<Token, { kind: 'emoji' }>, key: string, size: string | number, extraClass = '') => {
    if (hasLottieAnim(t.hexKey)) {
      return <LottieEmoji key={key} hex={t.hexKey} size={size} fallbackImg={t.imgSrc} alt={t.label} className={extraClass} />;
    }
    return (
      <img
        key={key}
        src={t.imgSrc}
        alt={t.label}
        draggable={false}
        style={{ width: size, height: size }}
        className={`inline-block align-text-bottom object-contain ${extraClass}`}
      />
    );
  };

  if (!hasText && emojiTokens.length === 1) return renderSticker(emojiTokens[0], 'em-single', 80);
  if (!hasText && emojiTokens.length > 1) {
    return <span className="inline-flex flex-wrap gap-0.5 items-center">{emojiTokens.map((t, i) => renderSticker(t, `em-${i}`, 28))}</span>;
  }
  return <>{tokens.map((t, i) => (t.kind === 'text' ? t.text : renderSticker(t, `em-${i}`, '1.25em', 'mx-0.5')))}</>;
}
