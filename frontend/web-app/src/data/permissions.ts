export const PERMISSION_OPTIONS = [
  { key: 'MUTE', label: 'كتم الأعضاء' },
  { key: 'KICK', label: 'طرد الأعضاء' },
  { key: 'BAN', label: 'حظر الأعضاء (بالـ IP والجهاز)' },
  { key: 'MIC_CONTROL', label: 'إعطاء وسحب المايك' },
  { key: 'MIC_CLEAR', label: 'مسح جميع المايكات' },
  { key: 'LOCK_ROOM', label: 'قفل وفتح الغرفة' },
  { key: 'CLEAR_CHAT', label: 'مسح الدردشة' },
  { key: 'DELETE_MESSAGE', label: 'حذف الرسائل' },
  { key: 'BROADCAST', label: 'إرسال إذاعة عامة' },
  { key: 'VOTE_CONTROL', label: 'بدء وإلغاء التصويت' },
  { key: 'GRANT_RANK', label: 'تغيير ومنح الرتب' },
  { key: 'MANAGE_ROOM', label: 'فتح لوحة إدارة الغرفة' },
] as const;

export const DEFAULT_RANK_PERMISSIONS: Record<string, string[]> = {
  OWNER: PERMISSION_OPTIONS.map((p) => p.key),
  MASTER_ROOT: PERMISSION_OPTIONS.map((p) => p.key),
  ROOT: PERMISSION_OPTIONS.map((p) => p.key),
  SUPER_ADMIN: ['MUTE', 'KICK', 'BAN', 'MIC_CONTROL', 'MIC_CLEAR', 'LOCK_ROOM', 'CLEAR_CHAT', 'DELETE_MESSAGE', 'BROADCAST', 'VOTE_CONTROL'],
  ADMIN: ['MUTE', 'KICK', 'MIC_CONTROL', 'DELETE_MESSAGE'],
  MEMBER: [],
  GUEST: [],
};
