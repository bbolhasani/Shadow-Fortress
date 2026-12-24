export class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;

  constructor(initialMuted = false) {
    this.muted = initialMuted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(m: boolean): void {
    this.muted = m;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    return this.muted;
  }

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      try {
        this.ctx = new AudioCtx();
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private pitchJitter(base: number, range = 0.08): number {
    return base * (1 + (Math.random() * 2 - 1) * range);
  }

  private tone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delay = 0
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(30, freqStart), now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), now + duration);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + Math.min(0.015, duration * 0.2));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private noise(duration: number, filterFreq: number, volume: number): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const len = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filterFreq, ctx.currentTime);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start();
  }

  public unlock(): void {
    this.ensureContext();
  }

  public playSwing(heavy = false): void {
    this.noise(heavy ? 0.14 : 0.09, heavy ? 700 : 1200, heavy ? 0.14 : 0.1);
    this.tone(
      this.pitchJitter(heavy ? 240 : 420),
      this.pitchJitter(heavy ? 85 : 150),
      heavy ? 0.14 : 0.08,
      'triangle',
      heavy ? 0.12 : 0.08
    );
  }

  public playCast(): void {
    this.tone(this.pitchJitter(520), this.pitchJitter(260), 0.11, 'sine', 0.1);
    this.tone(this.pitchJitter(780), this.pitchJitter(440), 0.07, 'triangle', 0.06);
  }

  public playHit(isCrit = false): void {
    this.tone(
      this.pitchJitter(isCrit ? 220 : 165),
      55,
      isCrit ? 0.14 : 0.08,
      'square',
      isCrit ? 0.12 : 0.08
    );
    if (isCrit) {
      this.tone(this.pitchJitter(680), 420, 0.1, 'triangle', 0.09);
    }
  }

  public playEnemyKo(): void {
    this.tone(this.pitchJitter(190), 48, 0.18, 'sawtooth', 0.11);
    this.noise(0.11, 900, 0.09);
  }

  public playBarrelBreak(): void {
    this.noise(0.16, 650, 0.15);
    this.tone(this.pitchJitter(130), 60, 0.12, 'triangle', 0.1);
  }

  public playPlayerHurt(): void {
    this.tone(210, 62, 0.24, 'sawtooth', 0.16);
    this.noise(0.14, 520, 0.12);
  }

  public playDash(): void {
    this.noise(0.12, 1600, 0.09);
    this.tone(this.pitchJitter(290), 480, 0.09, 'sine', 0.06);
  }

  public playCoin(): void {
    this.tone(this.pitchJitter(880, 0.05), 1180, 0.07, 'sine', 0.075);
    this.tone(this.pitchJitter(1320, 0.05), 1560, 0.08, 'sine', 0.06, 0.045);
  }

  public playPotion(): void {
    this.tone(360, 640, 0.11, 'sine', 0.09);
    this.tone(540, 880, 0.14, 'triangle', 0.08, 0.07);
  }

  public playChestOpen(): void {
    const notes = [523, 659, 784, 1046];
    notes.forEach((n, i) => {
      this.tone(n, n * 1.02, 0.14, 'triangle', 0.085, i * 0.055);
    });
  }

  public playMimicSnap(): void {
    this.tone(180, 65, 0.22, 'sawtooth', 0.16);
    this.tone(420, 120, 0.18, 'square', 0.12, 0.05);
  }

  public playTelegraph(): void {
    this.tone(this.pitchJitter(280, 0.06), this.pitchJitter(460, 0.06), 0.16, 'triangle', 0.045);
  }

  public playDoorUnlock(): void {
    this.tone(120, 65, 0.35, 'sawtooth', 0.1);
    this.tone(440, 660, 0.24, 'triangle', 0.09, 0.14);
    this.tone(660, 880, 0.32, 'triangle', 0.09, 0.28);
  }

  public playExplosion(): void {
    this.noise(0.28, 420, 0.22);
    this.tone(140, 36, 0.32, 'sawtooth', 0.18);
  }

  public playSkill(): void {
    this.tone(360, 820, 0.16, 'triangle', 0.12);
    this.tone(540, 1080, 0.2, 'sine', 0.09, 0.05);
  }

  public playWheelTick(): void {
    this.tone(720, 520, 0.035, 'square', 0.04);
  }

  public playVictory(): void {
    const notes = [523, 659, 784, 1046, 1318];
    notes.forEach((n, i) => {
      this.tone(n, n, 0.24, 'triangle', 0.1, i * 0.09);
    });
  }

  public playDefeat(): void {
    const notes = [330, 294, 247, 196];
    notes.forEach((n, i) => {
      this.tone(n, n * 0.94, 0.28, 'sawtooth', 0.09, i * 0.11);
    });
  }
}
