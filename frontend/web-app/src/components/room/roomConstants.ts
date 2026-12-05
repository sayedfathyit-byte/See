import { API_BASE } from '../../api/client';

const API_ORIGIN = API_BASE.replace(/\/api\/v1\/?$/, '');

export function resolveMediaUrl(url?: string) {
  if (!url) return '';
  if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('data:') || url.startsWith('blob:')) return url;
  return `${API_ORIGIN}${url.startsWith('/') ? url : `/${url}`}`;
}

export const RANK_INFO: Record<string, { label: string; color: string; hex: string; power: number }> = {
  OWNER: { label: 'مالك الغرفة', color: 'text-[#ca0404] dark:text-red-400', hex: '#ca0404', power: 100 },
  MASTER_ROOT: { label: 'ماستر', color: 'text-[#ca0404] dark:text-red-400', hex: '#ca0404', power: 90 },
  ROOT: { label: 'روت', color: 'text-[#ca0404] dark:text-red-400', hex: '#ca0404', power: 80 },
  SUPER_ADMIN: { label: 'سوبر أدمن', color: 'text-[#279002] dark:text-green-400', hex: '#279002', power: 60 },
  ADMIN: { label: 'أدمن', color: 'text-[#1b0ebe] dark:text-blue-400', hex: '#1b0ebe', power: 40 },
  MEMBER: { label: 'ممبر', color: 'text-[#92499e] dark:text-violet-400', hex: '#92499e', power: 20 },
  GUEST: { label: 'زائر', color: 'text-[#475569] dark:text-slate-400', hex: '#475569', power: 0 },
};
