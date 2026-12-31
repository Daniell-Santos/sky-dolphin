import type { ZoneId } from './types.ts';

export type SfxType =
  | 'launch'
  | 'boost'
  | 'bounce'
  | 'donut'
  | 'pile'
  | 'rush'
  | 'combo'
  | 'zap'
  | 'boom'
  | 'splash'
  | 'geyser'
  | 'zoneUp'
  | 'buy';

const SKY_NOTES = [261.63, 329.63, 392.0, 523.25, 392.0, 329.63];
const SPACE_NOTES = [220.0, 261.63, 329.63, 440.0, 392.0, 329.63];
const RUSH_NOTES = [329.63, 392.0, 523.25, 659.25, 587.33, 523.25];

export class GameAudio {
  private ctx: AudioContext | null = null;
  private musicTimer: ReturnType<typeof setInterval> | null = null;
  private noteIdx = 0;
  private currentZone: ZoneId = 'cidade';
  private isRushing = false;
  public muted = false;
  public musicMuted = false;

  public unlock(): void {
    if (this.muted) return;
    try {
      if (!this.ctx) {
        const AC =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    } catch {
      this.ctx = null;
    }
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    return this.muted;
  }

  public toggleMusic(): boolean {
    this.musicMuted = !this.musicMuted;
    return this.musicMuted;
  }

  public updateMusicState(zoneId: ZoneId, rushing: boolean): void {
    this.currentZone = zoneId;
    this.isRushing = rushing;
    if (this.musicTimer !== null) return;
    try {
      this.musicTimer = setInterval(() => {
        if (this.muted || this.musicMuted || !this.ctx || this.ctx.state !== 'running') return;
        const notes = this.isRushing
          ? RUSH_NOTES
          : this.currentZone === 'espaco' || this.currentZone === 'hiperespaco' || this.currentZone === 'estratosfera'
            ? SPACE_NOTES
            : SKY_NOTES;
        const freq = notes[this.noteIdx % notes.length];
        this.noteIdx += 1;
        this.tone(
          this.ctx,
          this.isRushing ? 'triangle' : 'sine',
          freq,
          freq,
          this.isRushing ? 0.14 : 0.22,
          this.isRushing ? 0.032 : 0.022,
          this.ctx.currentTime,
        );
      }, 240);
    } catch {
      this.musicTimer = null;
    }
  }

  public play(type: SfxType): void {
    if (this.muted) return;
    try {
      this.unlock();
      const ac = this.ctx;
      if (!ac) return;
      const now = ac.currentTime;

      if (type === 'launch') {
        this.tone(ac, 'triangle', 190, 680, 0.24, 0.14, now);
      } else if (type === 'boost') {
        this.tone(ac, 'triangle', 220, 490, 0.12, 0.1, now);
      } else if (type === 'bounce') {
        this.tone(ac, 'sine', 230, 560, 0.15, 0.13, now);
      } else if (type === 'donut') {
        this.tone(ac, 'sine', 640, 990, 0.1, 0.09, now);
      } else if (type === 'pile') {
        [520, 660, 780, 990, 1180].forEach((f, i) => {
          this.tone(ac, 'sine', f, f * 1.12, 0.14, 0.09, now + i * 0.035);
        });
      } else if (type === 'rush') {
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
          this.tone(ac, 'triangle', f, f * 1.05, 0.25, 0.1, now + i * 0.05);
        });
      } else if (type === 'combo') {
        [440, 587.33, 880].forEach((f, i) => {
          this.tone(ac, 'triangle', f, f * 1.08, 0.18, 0.11, now + i * 0.045);
        });
      } else if (type === 'zoneUp') {
        [440, 554.37, 659.25, 880].forEach((f, i) => {
          this.tone(ac, 'sine', f, f, 0.22, 0.09, now + i * 0.06);
        });
      } else if (type === 'zap') {
        this.tone(ac, 'sawtooth', 210, 64, 0.2, 0.11, now);
      } else if (type === 'boom') {
        this.tone(ac, 'sawtooth', 140, 34, 0.3, 0.15, now);
      } else if (type === 'splash') {
        this.tone(ac, 'triangle', 320, 88, 0.26, 0.14, now);
      } else if (type === 'geyser') {
        this.tone(ac, 'triangle', 150, 920, 0.36, 0.16, now);
      } else if (type === 'buy') {
        [587.33, 880].forEach((f, i) => {
          this.tone(ac, 'sine', f, f * 1.02, 0.14, 0.11, now + i * 0.06);
        });
      }
    } catch {
      // Safe no-op on restricted WebViews
    }
  }

  private tone(
    ac: AudioContext,
    type: OscillatorType,
    startFreq: number,
    endFreq: number,
    duration: number,
    peak: number,
    startTime: number,
  ): void {
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, startTime);
    if (endFreq !== startFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), startTime + duration);
    }
    gain.gain.setValueAtTime(peak, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.01);
  }
}
