/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

class SoundEngine {
  private ctx: AudioContext | null = null;
  private paradeTimer: number | null = null;
  private activeParadeNodes: Set<OscillatorNode> = new Set();
  private phraseIndex = 0;
  public enabled = true;

  private ensureContext(): AudioContext | null {
    if (!this.enabled || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock() {
    this.ensureContext();
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    delay = 0,
    gainVal = 0.08,
    trackForParade = false
  ) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(gainVal, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    if (trackForParade) {
      this.activeParadeNodes.add(osc);
      osc.onended = () => {
        this.activeParadeNodes.delete(osc);
      };
    }

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playPlace() {
    this.playTone(523.25, 0.14, 'triangle', 0, 0.08);
    this.playTone(659.25, 0.18, 'sine', 0.05, 0.07);
  }

  public playUpgrade() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, i) => {
      this.playTone(f, 0.24, 'triangle', i * 0.07, 0.08);
    });
  }

  public playRemove() {
    this.playTone(280, 0.12, 'sine', 0, 0.06);
    this.playTone(210, 0.15, 'sine', 0.05, 0.05);
  }

  private playParadePhrase(index: number) {
    if (!this.enabled) return;

    // Alternating festive phrases: Jingle Bells + We Wish You a Merry Christmas
    const jingleBells: [number, number, number][] = [
      [659.25, 0.0, 261.63],
      [659.25, 0.22, 0],
      [659.25, 0.44, 261.63],
      [659.25, 0.88, 329.63],
      [659.25, 1.1, 0],
      [659.25, 1.32, 261.63],
      [659.25, 1.76, 392.0],
      [783.99, 1.98, 0],
      [523.25, 2.2, 261.63],
      [587.33, 2.42, 293.66],
      [659.25, 2.64, 261.63],
      [698.46, 3.2, 349.23],
      [698.46, 3.42, 0],
      [698.46, 3.64, 349.23],
      [698.46, 3.86, 0],
      [698.46, 4.08, 261.63],
      [659.25, 4.3, 0],
      [659.25, 4.52, 261.63],
      [783.99, 4.96, 392.0],
      [783.99, 5.18, 0],
      [698.46, 5.4, 349.23],
      [587.33, 5.62, 293.66],
      [523.25, 5.84, 261.63],
    ];

    const wishMerry: [number, number, number][] = [
      [392.0, 0.0, 196.0],
      [523.25, 0.26, 261.63],
      [523.25, 0.52, 0],
      [587.33, 0.68, 0],
      [523.25, 0.84, 0],
      [493.88, 1.0, 0],
      [440.0, 1.16, 220.0],
      [440.0, 1.42, 0],
      [440.0, 1.68, 220.0],
      [587.33, 1.94, 293.66],
      [587.33, 2.2, 0],
      [659.25, 2.36, 0],
      [587.33, 2.52, 0],
      [523.25, 2.68, 0],
      [493.88, 2.84, 246.94],
      [392.0, 3.1, 196.0],
      [392.0, 3.36, 0],
      [659.25, 3.62, 329.63],
      [659.25, 3.88, 0],
      [698.46, 4.04, 0],
      [659.25, 4.2, 0],
      [587.33, 4.36, 0],
      [523.25, 4.52, 261.63],
      [440.0, 4.78, 220.0],
      [392.0, 5.04, 196.0],
      [440.0, 5.3, 220.0],
      [587.33, 5.56, 293.66],
      [493.88, 5.74, 246.94],
      [523.25, 5.92, 261.63],
    ];

    const notes = index % 2 === 0 ? jingleBells : wishMerry;
    notes.forEach(([freq, delay, bass]) => {
      this.playTone(freq, 0.26, 'triangle', delay, 0.068, true);
      this.playTone(freq * 2, 0.14, 'sine', delay, 0.022, true);
      if (bass > 0) {
        this.playTone(bass, 0.38, 'sine', delay, 0.042, true);
      }
    });
  }

  public startParadeMusic() {
    this.stopParadeMusic();
    if (!this.enabled) return;

    this.phraseIndex = 0;
    this.playParadePhrase(this.phraseIndex++);
    this.paradeTimer = window.setInterval(() => {
      this.playParadePhrase(this.phraseIndex++);
    }, 6400);
  }

  public stopParadeMusic() {
    if (this.paradeTimer !== null) {
      clearInterval(this.paradeTimer);
      this.paradeTimer = null;
    }
    this.activeParadeNodes.forEach((osc) => {
      try {
        osc.stop();
      } catch {
        // Ignore already stopped oscillators
      }
    });
    this.activeParadeNodes.clear();
  }

  public playMissionComplete() {
    const notes = [587.33, 739.99, 880, 1174.66];
    notes.forEach((f, i) => {
      this.playTone(f, 0.28, 'sine', i * 0.08, 0.09);
    });
  }
}

export const soundEngine = new SoundEngine();
