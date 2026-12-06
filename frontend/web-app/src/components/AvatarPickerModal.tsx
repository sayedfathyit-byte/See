export const AVATAR_ASSETS = [
  '/assets/skull-Ch96DsdA.png',
  '/assets/rose-CkYUqXPq.png',
  '/assets/crown-chat-CTLkE5NK.png',
  '/assets/coffee-Bb80BlUo.png',
  '/assets/cat-C4dYTdCr.png',
  '/assets/rabbit-DatlsLR-.png',
  '/assets/heart-lhPA73oF.png',
  '/assets/star-favourite-C-GDXBkW.png',
  '/assets/music-Du8GnoDh.png',
  '/assets/coffee-2-CJwa133V.png',
  '/assets/rabbit-2-AAyJHtdc.png',
  '/assets/wounded-heart-EkJqgOWM.png',
  '/assets/star-226TBMtt.png',
];

export const PROFILE_BADGE_ICONS: Record<string, { icon: string; label: string }> = {
  ROYAL: { icon: '/assets/crown-chat-CTLkE5NK.png', label: 'ملف ملكي' },
  GOLD: { icon: '/assets/star-favourite-C-GDXBkW.png', label: 'ملف ذهبي' },
  SILVER: { icon: '/assets/star-226TBMtt.png', label: 'ملف فضي' },
};

export function renderAvatar(index: number, sizeClass = 'size-6') {
  const src = AVATAR_ASSETS[Math.abs(index) % AVATAR_ASSETS.length] || AVATAR_ASSETS[0];
  return (
    <img
      src={src}
      alt=""
      className={`${sizeClass} object-contain select-none pointer-events-none`}
    />
  );
}
