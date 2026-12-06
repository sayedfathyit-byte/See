export const COMPOSER_SETTINGS_KEY = 'seechat:composerSettings';

export const DEFAULT_COMPOSER_SETTINGS = {
  textColor: '#000000',
  fontSize: 14,
  isBold: false,
  isItalic: false,
  isUnderline: false,
};

export type ComposerSettings = typeof DEFAULT_COMPOSER_SETTINGS;

export function loadComposerSettings(): ComposerSettings {
  try {
    const saved = JSON.parse(localStorage.getItem(COMPOSER_SETTINGS_KEY) || '{}');
    const allowedSizes = [12, 14, 16, 18, 20, 22];
    return {
      textColor: typeof saved.textColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(saved.textColor)
        ? saved.textColor
        : DEFAULT_COMPOSER_SETTINGS.textColor,
      fontSize: allowedSizes.includes(saved.fontSize) ? saved.fontSize : DEFAULT_COMPOSER_SETTINGS.fontSize,
      isBold: typeof saved.isBold === 'boolean' ? saved.isBold : DEFAULT_COMPOSER_SETTINGS.isBold,
      isItalic: typeof saved.isItalic === 'boolean' ? saved.isItalic : DEFAULT_COMPOSER_SETTINGS.isItalic,
      isUnderline: typeof saved.isUnderline === 'boolean' ? saved.isUnderline : DEFAULT_COMPOSER_SETTINGS.isUnderline,
    };
  } catch {
    return DEFAULT_COMPOSER_SETTINGS;
  }
}

export function saveComposerSettings(settings: ComposerSettings) {
  try {
    localStorage.setItem(COMPOSER_SETTINGS_KEY, JSON.stringify(settings));
  } catch {}
}
