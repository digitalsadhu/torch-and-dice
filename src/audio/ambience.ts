/**
 * Pure Web Audio API Procedural 8-Bit Ambient Soundscape Engine.
 * Gentle atmospheric audio bed (zero external files) synced to scene, weather & location:
 * - Rain / Blizzard: filtered soft noise patter / low mountain wind swell
 * - Underground Dungeons: sparse echoing cavern water-drip pings
 * - Inside Town Buildings / Taverns: warm hearth-fire crackle ticks
 * - Specularum Harbor / Sea of Dread / Coast: gentle surf wash & distant sea-gull notes
 * Respects the SFX mute toggle and starts cleanly after first user interaction.
 */
import type { CampaignState, WeatherId } from '../engine/types';
import { getHexTerrain } from '../engine/campaignPack';
import { sfx } from './sfx';

export type AmbienceScene = 'quiet' | 'rain' | 'blizzard' | 'cavern' | 'hearth' | 'sea';

class AmbientSoundscape {
  private ctx: AudioContext | null = null;
  private scene: AmbienceScene = 'quiet';
  private timer: number | null = null;
  private unlocked = false;

  constructor() {
    if (typeof window !== 'undefined') {
      const unlock = () => {
        this.unlocked = true;
        this.ensureLoop();
      };
      window.addEventListener('pointerdown', unlock, { once: true });
      window.addEventListener('keydown', unlock, { once: true });
    }
  }

  private getCtx(): AudioContext | null {
    if (!this.unlocked || sfx.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public syncToGameState(state: CampaignState): void {
    const loc = state.world.currentLocation;
    const weather: WeatherId = state.world.weather ?? 'clear';

    let next: AmbienceScene = 'quiet';
    if (loc.kind === 'dungeon') {
      const d = state.world.dungeons[loc.dungeonId];
      const f = d?.floors[loc.depth];
      if (f?.openSky) {
        next = weather === 'rain' ? 'rain' : weather === 'blizzard' ? 'blizzard' : 'quiet';
      } else {
        next = 'cavern';
      }
    } else if (loc.kind === 'town') {
      if (loc.buildingId) {
        next = 'hearth';
      } else if (weather === 'rain') {
        next = 'rain';
      } else if (weather === 'blizzard') {
        next = 'blizzard';
      } else if (loc.townId === 'specularum') {
        next = 'sea';
      } else {
        next = 'quiet';
      }
    } else if (loc.kind === 'overworld') {
      const terrain = getHexTerrain(loc.q, loc.r);
      if (weather === 'rain') next = 'rain';
      else if (weather === 'blizzard' || terrain === 'mountain') next = 'blizzard';
      else if (terrain === 'coast' || terrain === 'deep_sea' || terrain === 'river') next = 'sea';
      else next = 'quiet';
    }

    this.scene = next;
    this.ensureLoop();
  }

  private ensureLoop(): void {
    if (typeof window === 'undefined') return;
    if (this.timer !== null) return;
    this.timer = window.setInterval(() => this.tick(), 2400);
  }

  private tick(): void {
    if (sfx.muted || sfx.volume <= 0 || this.scene === 'quiet') return;
    const ctx = this.getCtx();
    if (!ctx) return;

    if (this.scene === 'cavern') {
      if (Math.random() < 0.55) this.playCavernDrip(ctx);
    } else if (this.scene === 'hearth') {
      if (Math.random() < 0.7) this.playHearthCrackle(ctx);
    } else if (this.scene === 'rain') {
      this.playNoiseSwell(ctx, 1800, 0.018, 1.4);
    } else if (this.scene === 'blizzard') {
      this.playNoiseSwell(ctx, 420, 0.022, 1.8);
    } else if (this.scene === 'sea') {
      this.playNoiseSwell(ctx, 640, 0.018, 1.9);
      if (Math.random() < 0.22) this.playGullNote(ctx);
    }
  }

  private playCavernDrip(ctx: AudioContext): void {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    const base = 680 + Math.random() * 520;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 1.45, now + 0.08);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(Math.max(0.0001, 0.024 * sfx.volume), now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  private playHearthCrackle(ctx: AudioContext): void {
    const bursts = 1 + Math.floor(Math.random() * 2);
    for (let i = 0; i < bursts; i++) {
      const now = ctx.currentTime + i * (0.18 + Math.random() * 0.35);
      const bufferSize = Math.floor(ctx.sampleRate * 0.025);
      const buf = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let j = 0; j < bufferSize; j++) {
        data[j] = (Math.random() * 2 - 1) * Math.exp(-j / (bufferSize * 0.3));
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 1400 + Math.random() * 1200;
      const gain = ctx.createGain();
      gain.gain.value = Math.max(0.0001, 0.022 * sfx.volume);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start(now);
    }
  }

  private playNoiseSwell(ctx: AudioContext, freq: number, vol: number, dur: number): void {
    const now = ctx.currentTime;
    const bufferSize = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let j = 0; j < bufferSize; j++) {
      data[j] = Math.random() * 2 - 1;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = freq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(Math.max(0.0001, vol * sfx.volume), now + dur * 0.4);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
  }

  private playGullNote(ctx: AudioContext): void {
    const now = ctx.currentTime + 0.2;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1180, now);
    osc.frequency.exponentialRampToValueAtTime(840, now + 0.24);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(Math.max(0.0001, 0.015 * sfx.volume), now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.26);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.28);
  }
}

export const ambience = new AmbientSoundscape();
