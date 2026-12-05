export type Lang = 'ar' | 'en'

const dict: Record<string, { ar: string; en: string }> = {
  'settings.title': { ar: 'الإعدادات', en: 'Settings' },
  'settings.save': { ar: 'حفظ', en: 'Save' },
  'settings.cancel': { ar: 'إلغاء', en: 'Cancel' },
  'rooms.title': { ar: 'الغرف', en: 'Rooms' },
  'chat.send': { ar: 'إرسال', en: 'Send' },
  'chat.typeMessage': { ar: 'اكتب رسالة...', en: 'Type a message...' },
}

export function t(key: string, lang: Lang = 'ar'): string {
  return dict[key]?.[lang] ?? key
}

export function applyLanguage(lang: Lang) {
  try {
    document.documentElement.lang = lang
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'
    localStorage.setItem('seechat:lang', lang)
  } catch {}
}

export function loadLanguage(): Lang {
  try {
    const v = localStorage.getItem('seechat:lang')
    return v === 'en' ? 'en' : 'ar'
  } catch { return 'ar' }
}
