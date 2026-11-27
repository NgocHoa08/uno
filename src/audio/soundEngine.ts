class SoundEngine {
  private ctx: AudioContext | null = null;
  public enabled = true;

  private getContext(): AudioContext | null {
    if (!this.enabled || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    gainVal = 0.14,
    delay = 0,
    slideToFreq?: number
  ) {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideToFreq) {
      osc.frequency.exponentialRampToValueAtTime(slideToFreq, now + duration);
    }
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(gainVal, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  click() {
    this.playTone(620, 0.055, 'triangle', 0.08, 0, 740);
  }

  cardPlay() {
    this.playTone(340, 0.08, 'triangle', 0.14, 0, 580);
  }

  cardDraw() {
    this.playTone(460, 0.09, 'sine', 0.1, 0, 260);
  }

  skip() {
    this.playTone(320, 0.12, 'sawtooth', 0.1, 0, 210);
    this.playTone(210, 0.14, 'sawtooth', 0.1, 0.1, 150);
  }

  reverse() {
    this.playTone(380, 0.14, 'triangle', 0.13, 0, 660);
    this.playTone(660, 0.14, 'triangle', 0.13, 0.1, 380);
  }

  penaltyHit() {
    this.playTone(220, 0.15, 'square', 0.11, 0, 140);
    this.playTone(170, 0.22, 'sawtooth', 0.12, 0.08, 110);
  }

  discardAll() {
    [440, 554, 659, 880].forEach((freq, i) => {
      this.playTone(freq, 0.11, 'triangle', 0.12, i * 0.045);
    });
  }

  unoShout() {
    this.playTone(587.33, 0.14, 'triangle', 0.16, 0);
    this.playTone(880, 0.25, 'triangle', 0.18, 0.11);
  }

  catchAlarm() {
    this.playTone(760, 0.1, 'square', 0.11, 0);
    this.playTone(540, 0.16, 'square', 0.12, 0.09);
  }

  tick() {
    this.playTone(900, 0.04, 'sine', 0.06);
  }

  win() {
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      this.playTone(freq, 0.22, 'triangle', 0.15, i * 0.09);
    });
  }

  lose() {
    [392, 349.23, 311.13, 261.63].forEach((freq, i) => {
      this.playTone(freq, 0.24, 'sawtooth', 0.08, i * 0.12);
    });
  }
}

export const soundEngine = new SoundEngine();
