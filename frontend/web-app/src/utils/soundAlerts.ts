const SOUND_URLS = {
  join: '/assets/room-sounds/lgana/add.wav',
  leave: '/assets/room-sounds/lgana/leave.wav',
  mention: '/assets/room-sounds/lgana/mention.wav',
  pm: '/assets/room-sounds/lgana/IM.wav',
  gift: '/assets/room-sounds/lgana/bump.wav',
  room: '/assets/room-sounds/lgana/door.wav',
  error: '/assets/room-sounds/lgana/error.wav',
  talk: '/assets/room-sounds/lgana/talk.wav',
} as const;

type SoundName = keyof typeof SOUND_URLS;
const activeSounds = new Set<HTMLAudioElement>();

export function playSound(name: SoundName, volume = 0.82) {
  if (typeof window === 'undefined') return;
  const audio = new Audio(SOUND_URLS[name]);
  audio.preload = 'auto';
  audio.volume = Math.max(0, Math.min(1, volume));
  activeSounds.add(audio);
  const cleanup = () => activeSounds.delete(audio);
  audio.addEventListener('ended', cleanup, { once: true });
  audio.addEventListener('error', cleanup, { once: true });
  void audio.play().catch((error) => {
    cleanup();
    console.debug(`[SEEChat] Sound ${name} could not play`, error);
  });
}

export const alerts = {
  mention: () => playSound('mention'),
  pm: () => playSound('pm'),
  join: () => playSound('join', 0.62),
  leave: () => playSound('leave', 0.62),
  gift: () => playSound('gift'),
  room: () => playSound('room'),
  error: () => playSound('error'),
  talk: () => playSound('talk'),
};
