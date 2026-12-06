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
  '/assets/face-1-CtXzS27Y.png',
  '/assets/face-2-B-Tj_lI1.png',
  '/assets/face-3-XmPR0ITf.png',
  '/assets/face-4-DeOf0BCC.png',
  '/assets/face-6-DbtNfhcd.png',
  '/assets/face-7-DL1re9yq.png',
  '/assets/face-8-DH2ZMA_4.png',
  '/assets/face-9-CNIXH7jd.png',
  '/assets/face-10-DJQQZ3JY.png',
  '/assets/face-11-DATBBK_w.png',
  '/assets/face-12-ChfwEYnA.png',
  '/assets/face-13-BsWFXs61.png',
  '/assets/face-14-D1Bh2Lp5.png',
  '/assets/face-15-BWzwCYkR.png',
  '/assets/face-16-BDblbUAg.png',
  '/assets/face-17-L_kIAJsy.png',
  '/assets/face-18-yrbWJpux.png',
  '/assets/face-19-Cs3ZfiFX.png',
  '/assets/face-20-CTfgb9Rx.png',
  '/assets/face-21-AWiR5rTe.png',
  '/assets/face-22-P0YclRDF.png',
  '/assets/face-23-xhIaZiJ6.png',
  '/assets/face-24-BenEsGnF.png',
  '/assets/face-25-ChupGp9X.png',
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
