import flagMapData from './flagMap.json';

const FLAG_MAP = flagMapData as Record<string, string>;

export function getFlagUrl(code?: string | null): string | undefined {
  if (!code) return undefined;
  const normalized = code.trim().toLowerCase();
  if (FLAG_MAP[normalized]) return FLAG_MAP[normalized];
  if (normalized === 'uk' && FLAG_MAP['gb']) return FLAG_MAP['gb'];
  return undefined;
}
