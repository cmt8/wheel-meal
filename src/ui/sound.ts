// Every sound is made in the browser from plain tones. There are no audio files.

import type { ThemeFamily } from '../core/types'

let ctx: AudioContext | null = null
let lastTick = 0

/** Call from a tap, so the browser lets sound play. */
export function unlockSound(): void {
  try {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AC) return
    ctx ??= new AC()
    if (ctx.state === 'suspended') void ctx.resume()
  } catch {
    ctx = null
  }
}

function tone(type: OscillatorType, from: number, to: number, gain: number, attack: number, decay: number, delay = 0): void {
  if (!ctx) return
  const t0 = ctx.currentTime + delay
  const osc = ctx.createOscillator()
  const amp = ctx.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(from, t0)
  if (to !== from) osc.frequency.exponentialRampToValueAtTime(to, t0 + decay)
  amp.gain.setValueAtTime(0.0001, t0)
  amp.gain.exponentialRampToValueAtTime(gain, t0 + attack)
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + attack + decay)
  osc.connect(amp).connect(ctx.destination)
  osc.start(t0)
  osc.stop(t0 + attack + decay + 0.05)
}

export function playTick(theme: ThemeFamily): void {
  const now = performance.now()
  if (now - lastTick < 45) return
  lastTick = now
  if (theme === 'zen') tone('sine', 420, 300, 0.05, 0.002, 0.05)
  else tone('triangle', 1400, 1900, 0.1, 0.002, 0.04)
}

export function playWin(theme: ThemeFamily): void {
  if (theme === 'zen') {
    tone('sine', 396, 396, 0.2, 0.02, 3.2)
    tone('sine', 396 * 2.76, 396 * 2.76, 0.05, 0.02, 1.6)
    return
  }
  const steps = [0, 4, 7, 12, 16]
  steps.forEach((s, i) => tone('sine', 1046.5 * 2 ** (s / 12), 1046.5 * 2 ** (s / 12), 0.14, 0.004, 0.3, i * 0.075))
}
