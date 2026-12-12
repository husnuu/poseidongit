'use client'

/**
 * Yeni sipariş sesi: dosya indirmeden Web Audio ile kısa iki tonlu zil. Tarayıcılar sesi
 * ancak bir dokunuştan sonra açtığı için ekranda "Sesi aç" düğmesi var; tercih saklanır ve
 * sayfa yeniden açılınca ilk dokunuşta ses kendiliğinden etkinleşir.
 */
const PREF_KEY = 'poseidon-qr-ops-sound'
let ctx: AudioContext | null = null

export function soundPreferred(): boolean {
  try {
    return window.localStorage.getItem(PREF_KEY) !== '0'
  } catch {
    return true
  }
}

export function setSoundPreferred(on: boolean) {
  try {
    window.localStorage.setItem(PREF_KEY, on ? '1' : '0')
  } catch {
    /* no-op */
  }
}

export async function unlockSound(): Promise<boolean> {
  try {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AC) return false
    if (!ctx) ctx = new AC()
    if (ctx.state === 'suspended') await ctx.resume()
    return ctx.state === 'running'
  } catch {
    return false
  }
}

export function soundReady(): boolean {
  return ctx?.state === 'running'
}

/** kind: 'new' yeni sipariş (iki ton), 'ready' teslime hazır (üç kısa ton). */
export function playChime(kind: 'new' | 'ready' = 'new') {
  if (!ctx || ctx.state !== 'running') return
  const notes = kind === 'new' ? [880, 1318.5] : [1046.5, 1046.5, 1568]
  const step = kind === 'new' ? 0.18 : 0.13
  const now = ctx.currentTime
  notes.forEach((freq, i) => {
    const osc = ctx!.createOscillator()
    const gain = ctx!.createGain()
    osc.type = 'sine'
    osc.frequency.value = freq
    const t0 = now + i * step
    gain.gain.setValueAtTime(0.0001, t0)
    gain.gain.exponentialRampToValueAtTime(0.35, t0 + 0.015)
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + step * 1.6)
    osc.connect(gain).connect(ctx!.destination)
    osc.start(t0)
    osc.stop(t0 + step * 1.7)
  })
  try {
    navigator.vibrate?.(kind === 'new' ? [120, 60, 120] : [80, 40, 80, 40, 80])
  } catch {
    /* no-op */
  }
}
