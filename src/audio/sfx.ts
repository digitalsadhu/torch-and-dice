/**
 * Pure Web Audio API 8-bit Chiptune SFX Synthesizer.
 * Zero external audio files — authentic NES/GBC square, triangle & noise bursts.
 */

export type SfxId =
  | 'step'
  | 'door'
  | 'spike'
  | 'chest'
  | 'hit'
  | 'crit'
  | 'miss'
  | 'magic'
  | 'sleep'
  | 'fire'
  | 'turn'
  | 'heal'
  | 'trap'
  | 'death'
  | 'levelup'
  | 'quest';

const MUTE_KEY = 'torch_and_dice_sfx_muted';

class SoundEngine {
  private ctx: AudioContext | null = null;
  public muted = false;

  constructor() {
    try {
      this.muted = localStorage.getItem(MUTE_KEY) === '1';
    } catch {
      this.muted = false;
    }
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    try {
      localStorage.setItem(MUTE_KEY, this.muted ? '1' : '0');
    } catch {
      // ignore
    }
    return this.muted;
  }

  private getCtx(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private tone(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType = 'square',
    gainPeak = 0.08,
    delay = 0
  ): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.015);
  }

  private noise(duration: number, gainPeak = 0.09, cutoff = 1200, delay = 0): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const bufferSize = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoff, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(gainPeak, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + duration + 0.01);
  }

  public play(id: SfxId): void {
    if (this.muted) return;
    switch (id) {
      case 'step':
        this.noise(0.035, 0.028, 420);
        break;
      case 'door':
        this.tone(130, 82, 0.11, 'triangle', 0.09);
        this.noise(0.08, 0.04, 650, 0.02);
        break;
      case 'spike':
        this.tone(820, 420, 0.09, 'square', 0.08);
        this.tone(1240, 620, 0.08, 'square', 0.06, 0.07);
        break;
      case 'chest':
        this.tone(523, 523, 0.08, 'square', 0.07, 0);
        this.tone(659, 659, 0.08, 'square', 0.07, 0.07);
        this.tone(784, 784, 0.1, 'square', 0.07, 0.14);
        this.tone(1046, 1046, 0.18, 'square', 0.08, 0.22);
        break;
      case 'hit':
        this.noise(0.09, 0.11, 1400);
        this.tone(240, 75, 0.09, 'sawtooth', 0.08);
        break;
      case 'crit':
        this.noise(0.12, 0.14, 2200);
        this.tone(420, 120, 0.12, 'sawtooth', 0.1);
        this.tone(880, 440, 0.14, 'square', 0.08, 0.05);
        break;
      case 'miss':
        this.tone(320, 160, 0.07, 'triangle', 0.05);
        break;
      case 'magic':
        this.tone(440, 880, 0.11, 'square', 0.06, 0);
        this.tone(660, 1320, 0.14, 'triangle', 0.07, 0.07);
        break;
      case 'sleep':
        this.tone(660, 520, 0.12, 'triangle', 0.07, 0);
        this.tone(520, 390, 0.14, 'triangle', 0.07, 0.1);
        this.tone(390, 280, 0.22, 'triangle', 0.06, 0.22);
        break;
      case 'fire':
        this.noise(0.28, 0.15, 900);
        this.tone(180, 55, 0.24, 'sawtooth', 0.09);
        break;
      case 'turn':
        this.tone(392, 392, 0.16, 'triangle', 0.08, 0);
        this.tone(494, 494, 0.16, 'triangle', 0.08, 0.06);
        this.tone(587, 784, 0.26, 'square', 0.07, 0.12);
        break;
      case 'heal':
        this.tone(440, 554, 0.1, 'triangle', 0.07, 0);
        this.tone(554, 659, 0.1, 'triangle', 0.07, 0.08);
        this.tone(659, 880, 0.18, 'triangle', 0.08, 0.16);
        break;
      case 'trap':
        this.tone(190, 60, 0.16, 'sawtooth', 0.12);
        this.noise(0.15, 0.12, 1800, 0.02);
        break;
      case 'death':
        this.tone(293, 277, 0.16, 'sawtooth', 0.09, 0);
        this.tone(246, 220, 0.18, 'sawtooth', 0.09, 0.16);
        this.tone(185, 110, 0.34, 'sawtooth', 0.1, 0.34);
        break;
      case 'levelup':
        this.tone(523, 523, 0.09, 'square', 0.08, 0);
        this.tone(659, 659, 0.09, 'square', 0.08, 0.09);
        this.tone(784, 784, 0.09, 'square', 0.08, 0.18);
        this.tone(1046, 1046, 0.28, 'square', 0.09, 0.27);
        break;
      case 'quest':
        this.tone(440, 440, 0.08, 'square', 0.07, 0);
        this.tone(587, 587, 0.08, 'square', 0.07, 0.08);
        this.tone(880, 880, 0.2, 'square', 0.08, 0.16);
        break;
    }
  }
}

export const sfx = new SoundEngine();
