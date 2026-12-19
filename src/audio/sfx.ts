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
  | 'boss_death'
  | 'boss_subdue'
  | 'shield_break'
  | 'charge'
  | 'taunt'
  | 'alarm'
  | 'fireball'
  | 'lightning'
  | 'haste'
  | 'lockpick'
  | 'levelup'
  | 'quest';

const MUTE_KEY = 'torch_and_dice_sfx_muted';
const VOL_KEY = 'torch_and_dice_sfx_volume';

class SoundEngine {
  private ctx: AudioContext | null = null;
  public muted = false;
  public volume = 0.7;

  constructor() {
    try {
      this.muted = localStorage.getItem(MUTE_KEY) === '1';
      const savedVol = localStorage.getItem(VOL_KEY);
      if (savedVol !== null) {
        const parsed = Number(savedVol);
        if (Number.isFinite(parsed)) this.volume = Math.max(0, Math.min(1, parsed));
      }
    } catch {
      this.muted = false;
    }
  }

  public setVolume(v: number): number {
    const clamped = Math.max(0, Math.min(1, Math.round(v * 100) / 100));
    this.volume = clamped;
    try {
      localStorage.setItem(VOL_KEY, String(clamped));
    } catch {
      // ignore
    }
    if (clamped <= 0 && !this.muted) {
      this.muted = true;
      try {
        localStorage.setItem(MUTE_KEY, '1');
      } catch {
        // ignore
      }
    } else if (clamped > 0 && this.muted) {
      this.muted = false;
      try {
        localStorage.setItem(MUTE_KEY, '0');
      } catch {
        // ignore
      }
    }
    return this.volume;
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
    const scaledPeak = Math.max(0.0001, gainPeak * this.volume);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(scaledPeak, now + 0.008);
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
    gain.gain.setValueAtTime(Math.max(0.0001, gainPeak * this.volume), now);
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
      case 'boss_death':
        // Stage 1: Heavy initial shatter + low crunch
        this.noise(0.24, 0.17, 1100, 0);
        this.tone(220, 52, 0.24, 'sawtooth', 0.11, 0);
        // Stage 2: Staggered secondary explosions
        this.noise(0.2, 0.15, 1450, 0.22);
        this.tone(185, 48, 0.2, 'square', 0.09, 0.22);
        this.noise(0.24, 0.16, 1700, 0.44);
        this.tone(165, 42, 0.24, 'sawtooth', 0.1, 0.44);
        // Stage 3: Climax cataclysm boom + triumphant 8-bit victory fanfare!
        this.noise(0.36, 0.18, 920, 0.68);
        this.tone(110, 34, 0.38, 'triangle', 0.13, 0.68);
        this.tone(523, 523, 0.09, 'square', 0.08, 0.78);
        this.tone(659, 659, 0.09, 'square', 0.08, 0.87);
        this.tone(784, 784, 0.11, 'square', 0.085, 0.96);
        this.tone(1046, 1046, 0.34, 'square', 0.095, 1.07);
        this.tone(523, 523, 0.34, 'triangle', 0.08, 1.07);
        break;
      case 'boss_subdue':
        // Crisp binding chime + heroic victory chord
        this.tone(620, 440, 0.09, 'square', 0.08, 0);
        this.tone(880, 660, 0.09, 'triangle', 0.08, 0.07);
        this.tone(523, 523, 0.09, 'square', 0.075, 0.18);
        this.tone(659, 659, 0.09, 'square', 0.075, 0.27);
        this.tone(784, 1046, 0.28, 'square', 0.085, 0.36);
        break;
      case 'shield_break':
        // Heavy timber/iron crack + ringing metallic shatter!
        this.noise(0.16, 0.16, 2400, 0);
        this.tone(360, 95, 0.14, 'sawtooth', 0.11, 0);
        this.tone(920, 480, 0.14, 'square', 0.075, 0.04);
        this.noise(0.14, 0.11, 1600, 0.09);
        break;
      case 'charge':
        // Thunderous rush + war-horn burst
        this.noise(0.14, 0.09, 700, 0);
        this.tone(220, 440, 0.13, 'sawtooth', 0.08, 0);
        this.tone(440, 660, 0.12, 'square', 0.075, 0.09);
        break;
      case 'taunt':
        // Bold brassy 8-bit challenge horn
        this.tone(293, 293, 0.09, 'sawtooth', 0.09, 0);
        this.tone(440, 440, 0.11, 'square', 0.09, 0.08);
        this.tone(587, 587, 0.18, 'square', 0.09, 0.18);
        break;
      case 'alarm':
        // Urgent 2-blast enemy war-horn calling reinforcements!
        this.tone(330, 392, 0.15, 'sawtooth', 0.1, 0);
        this.tone(392, 330, 0.12, 'square', 0.08, 0.14);
        this.tone(440, 523, 0.24, 'sawtooth', 0.11, 0.28);
        break;
      case 'fireball':
        // Whooshing launch + roaring 3x3 detonation boom!
        this.tone(480, 140, 0.14, 'sawtooth', 0.08, 0);
        this.noise(0.42, 0.18, 980, 0.08);
        this.tone(150, 38, 0.38, 'sawtooth', 0.13, 0.08);
        this.noise(0.28, 0.12, 1600, 0.22);
        break;
      case 'lightning':
        // Crackling high-voltage bolt + thunder snap!
        this.noise(0.14, 0.16, 3600, 0);
        this.tone(1480, 420, 0.11, 'square', 0.1, 0);
        this.tone(1120, 260, 0.14, 'sawtooth', 0.09, 0.06);
        this.noise(0.26, 0.15, 780, 0.12);
        this.tone(110, 40, 0.26, 'triangle', 0.11, 0.12);
        break;
      case 'haste':
        // Rapid rising 8-bit turbo arpeggio!
        this.tone(440, 440, 0.06, 'square', 0.075, 0);
        this.tone(554, 554, 0.06, 'square', 0.075, 0.055);
        this.tone(659, 659, 0.06, 'square', 0.075, 0.11);
        this.tone(880, 880, 0.07, 'square', 0.08, 0.165);
        this.tone(1108, 1318, 0.16, 'triangle', 0.085, 0.23);
        break;
      case 'lockpick':
        // Crisp metallic lock tumblers clicking + bolt release snap!
        this.tone(1680, 1240, 0.035, 'square', 0.065, 0);
        this.tone(1920, 1460, 0.035, 'square', 0.07, 0.065);
        this.tone(2460, 2080, 0.05, 'triangle', 0.085, 0.13);
        this.noise(0.045, 0.06, 3200, 0.13);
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
