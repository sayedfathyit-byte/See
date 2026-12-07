export type AppearanceSettings = {
  theme: 'light' | 'dark';
  roomBackground: string;
};

export const APPEARANCE_SETTINGS_KEY = 'seechat:appearanceSettings';
export const DEFAULT_APPEARANCE_SETTINGS: AppearanceSettings = { theme: 'light', roomBackground: '' };

export function loadAppearanceSettings(): AppearanceSettings {
  try {
    const saved = JSON.parse(localStorage.getItem(APPEARANCE_SETTINGS_KEY) || '{}');
    return {
      theme: saved.theme === 'dark' ? 'dark' : 'light',
      roomBackground: typeof saved.roomBackground === 'string' && saved.roomBackground.startsWith('data:image/')
        ? saved.roomBackground
        : '',
    };
  } catch {
    return DEFAULT_APPEARANCE_SETTINGS;
  }
}

export function applyAppearanceSettings(settings: AppearanceSettings) {
  if (typeof document === 'undefined') return;
  document.documentElement.classList.toggle('dark', settings.theme === 'dark');
  document.documentElement.style.colorScheme = settings.theme;
}

export function saveAppearanceSettings(settings: AppearanceSettings) {
  try {
    localStorage.setItem(APPEARANCE_SETTINGS_KEY, JSON.stringify(settings));
    applyAppearanceSettings(settings);
    window.dispatchEvent(new Event('seechat:appearance-updated'));
    return true;
  } catch {
    return false;
  }
}

export async function compressRoomBackground(file: File) {
  if (!file.type.startsWith('image/')) throw new Error('اختار ملف صورة صالحاً');
  const source = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = source;
    await image.decode();
    const scale = Math.min(1, 1440 / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext('2d');
    if (!context) throw new Error('تعذر تجهيز الصورة');
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((result) => result ? resolve(result) : reject(new Error('تعذر ضغط الصورة')), 'image/jpeg', 0.72);
    });
    if (blob.size > 900_000) throw new Error('الصورة كبيرة جداً بعد الضغط؛ اختار صورة أصغر');
    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('تعذر قراءة الصورة'));
      reader.onerror = () => reject(new Error('تعذر قراءة الصورة'));
      reader.readAsDataURL(blob);
    });
  } finally {
    URL.revokeObjectURL(source);
  }
}
