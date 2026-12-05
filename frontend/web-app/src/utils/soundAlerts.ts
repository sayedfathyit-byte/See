let ctx: AudioContext | null = null

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null
  if (!ctx) {
    try { ctx = new (window.AudioContext || (window as any).webkitAudioContext)() } catch { return null }
  }
  return ctx
}

export function playTone(freq: number, duration = 0.15, type: OscillatorType = 'sine', volume = 0.15) {
  const c = getCtx()
  if (!c) return
  const osc = c.createOscillator()
  const gain = c.createGain()
  osc.type = type
  osc.frequency.value = freq
  gain.gain.setValueAtTime(volume, c.currentTime)
  gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + duration)
  osc.connect(gain)
  gain.connect(c.destination)
  osc.start()
  osc.stop(c.currentTime + duration)
}

export const alerts = {
  mention: () => { playTone(880, 0.12, 'triangle', 0.12); setTimeout(() => playTone(1100, 0.12, 'triangle', 0.12), 130) },
  pm: () => { playTone(660, 0.18, 'sine', 0.12) },
  join: () => { playTone(523, 0.1, 'sine', 0.08) },
  leave: () => { playTone(392, 0.1, 'sine', 0.08) },
  gift: () => { playTone(784, 0.12, 'triangle', 0.1); setTimeout(() => playTone(988, 0.12, 'triangle', 0.1), 120); setTimeout(() => playTone(1318, 0.18, 'triangle', 0.1), 240) },
}
