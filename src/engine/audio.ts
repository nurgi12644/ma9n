class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private lastStepTime = 0;

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public playTone(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType = 'triangle',
    gainVal = 0.14
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  public playNoiseBurst(duration: number, filterFreq: number, gainVal = 0.1): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / sampleCount);
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = 1.2;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(gainVal, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    source.start();
  }

  public playMineHit(hardness = 1): void {
    const base = 180 + Math.min(240, hardness * 60) + Math.random() * 40;
    this.playTone(base, base * 0.55, 0.07, 'square', 0.08);
    this.playNoiseBurst(0.06, 900, 0.06);
  }

  public playBlockBreak(): void {
    this.playTone(260, 95, 0.14, 'triangle', 0.14);
    this.playNoiseBurst(0.12, 650, 0.11);
  }

  public playBlockPlace(): void {
    this.playTone(210, 320, 0.08, 'triangle', 0.12);
  }

  public playSwing(): void {
    this.playNoiseBurst(0.11, 1400, 0.07);
    this.playTone(320, 140, 0.1, 'sine', 0.06);
  }

  public playBlaster(): void {
    this.playTone(880, 210, 0.18, 'sawtooth', 0.11);
  }

  public playHitEnemy(heavy = false): void {
    if (heavy) {
      this.playTone(170, 55, 0.22, 'sawtooth', 0.18);
      this.playNoiseBurst(0.14, 480, 0.14);
    } else {
      this.playTone(290, 110, 0.12, 'square', 0.12);
      this.playNoiseBurst(0.08, 950, 0.09);
    }
  }

  public playPlayerHurt(): void {
    this.playTone(160, 65, 0.24, 'sawtooth', 0.18);
  }

  public playJump(): void {
    this.playTone(190, 380, 0.12, 'sine', 0.08);
  }

  public playStep(): void {
    const now = performance.now();
    if (now - this.lastStepTime < 310) return;
    this.lastStepTime = now;
    this.playNoiseBurst(0.045, 520 + Math.random() * 140, 0.035);
  }

  public playCoin(): void {
    this.playTone(880, 1320, 0.09, 'sine', 0.1);
    setTimeout(() => this.playTone(1320, 1760, 0.12, 'sine', 0.1), 65);
  }

  public playCraft(): void {
    this.playTone(440, 660, 0.1, 'triangle', 0.11);
    setTimeout(() => this.playTone(660, 880, 0.14, 'triangle', 0.11), 80);
  }

  public playPortal(): void {
    this.playTone(220, 660, 0.38, 'sine', 0.14);
    setTimeout(() => this.playTone(330, 880, 0.35, 'triangle', 0.1), 100);
  }

  public playBossRoar(): void {
    this.playTone(115, 48, 0.55, 'sawtooth', 0.2);
    this.playNoiseBurst(0.45, 320, 0.14);
  }

  public playVictory(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      setTimeout(() => this.playTone(n, n * 1.02, 0.22, 'triangle', 0.12), idx * 105);
    });
  }
}

export const soundEngine = new SoundEngine();
