/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private mediaDest: MediaStreamAudioDestinationNode | null = null;
  private keepAliveOsc: OscillatorNode | null = null;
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

    if (this.ctx && !this.masterGain) {
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 1.0;

      const compressor = this.ctx.createDynamicsCompressor();
      compressor.threshold.setValueAtTime(-14, this.ctx.currentTime);
      compressor.knee.setValueAtTime(18, this.ctx.currentTime);
      compressor.ratio.setValueAtTime(6, this.ctx.currentTime);
      compressor.attack.setValueAtTime(0.005, this.ctx.currentTime);
      compressor.release.setValueAtTime(0.2, this.ctx.currentTime);

      this.masterGain.connect(compressor);
      compressor.connect(this.ctx.destination);

      if (typeof this.ctx.createMediaStreamDestination === 'function') {
        try {
          this.mediaDest = this.ctx.createMediaStreamDestination();
          compressor.connect(this.mediaDest);

          // Continuous ultra-low silent carrier keeps the MediaStream audio track active
          // from frame 0 so MediaRecorder muxers never drop the audio track.
          const silentGain = this.ctx.createGain();
          silentGain.gain.value = 0.00005;
          const osc = this.ctx.createOscillator();
          osc.frequency.value = 40;
          osc.connect(silentGain);
          silentGain.connect(this.mediaDest);
          osc.start();
          this.keepAliveOsc = osc;
        } catch {
          this.mediaDest = null;
        }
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

  public async prepareRecordingAudioStream(): Promise<MediaStream | null> {
    const ctx = this.ensureContext();
    if (!ctx) return null;
    if (ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch {
        // Ignore resume errors
      }
    }
    return this.mediaDest ? this.mediaDest.stream : null;
  }

  public getAudioStream(): MediaStream | null {
    const ctx = this.ensureContext();
    if (!ctx || !this.mediaDest) return null;
    return this.mediaDest.stream;
  }

  private scheduleToneOnContext(
    ctx: BaseAudioContext,
    dest: AudioNode,
    startTime: number,
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    gainVal = 0.09,
    trackForParade = false
  ) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);

    gain.gain.setValueAtTime(0.001, startTime);
    gain.gain.exponentialRampToValueAtTime(gainVal, startTime + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(gain);
    gain.connect(dest);

    if (trackForParade && ctx === this.ctx) {
      this.activeParadeNodes.add(osc);
      osc.onended = () => {
        this.activeParadeNodes.delete(osc);
      };
    }

    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    delay = 0,
    gainVal = 0.09,
    trackForParade = false
  ) {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    this.scheduleToneOnContext(
      ctx,
      this.masterGain,
      ctx.currentTime + delay,
      freq,
      duration,
      type,
      gainVal,
      trackForParade
    );
  }

  public playCrowdCheer() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, idx) => {
      this.playTone(f, 0.25, 'sine', idx * 0.045, 0.055, true);
    });
  }

  public playIntroChime() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, idx) => {
      this.playTone(f, 0.45, 'triangle', idx * 0.12, 0.1, true);
    });
  }

  public playOutroChord() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, idx) => {
      this.playTone(f, 1.4, 'triangle', idx * 0.08, 0.085, true);
    });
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

  private getParadePhraseNotes(index: number): {
    notes: [number, number, number][];
    bellBeats: number[];
  } {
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

    const bellBeats = [0, 0.44, 0.88, 1.32, 1.76, 2.2, 2.64, 3.08, 3.52, 3.96, 4.4, 4.84, 5.28, 5.72];
    return {
      notes: index % 2 === 0 ? jingleBells : wishMerry,
      bellBeats,
    };
  }

  private playParadePhrase(index: number) {
    if (!this.enabled) return;

    const { notes, bellBeats } = this.getParadePhraseNotes(index);
    notes.forEach(([freq, delay, bass]) => {
      this.playTone(freq, 0.28, 'triangle', delay, 0.095, true);
      this.playTone(freq * 2, 0.15, 'sine', delay, 0.032, true);
      if (bass > 0) {
        this.playTone(bass, 0.4, 'sine', delay, 0.062, true);
      }
    });

    bellBeats.forEach((delay, idx) => {
      const bellFreq = idx % 2 === 0 ? 1567.98 : 2093.0;
      this.playTone(bellFreq, 0.085, 'sine', delay, 0.022, true);
    });
  }

  public async renderParadeAudioBuffer(
    paradeDurationSec: number,
    totalDurationSec: number
  ): Promise<AudioBuffer | null> {
    if (!this.enabled || typeof OfflineAudioContext === 'undefined') return null;
    try {
      const sampleRate = 48000;
      const frameCount = Math.max(1, Math.ceil(totalDurationSec * sampleRate));
      const offline = new OfflineAudioContext(2, frameCount, sampleRate);

      const master = offline.createGain();
      master.gain.value = 1.0;

      const compressor = offline.createDynamicsCompressor();
      compressor.threshold.setValueAtTime(-14, 0);
      compressor.knee.setValueAtTime(18, 0);
      compressor.ratio.setValueAtTime(6, 0);
      compressor.attack.setValueAtTime(0.005, 0);
      compressor.release.setValueAtTime(0.2, 0);

      master.connect(compressor);
      compressor.connect(offline.destination);

      // Intro shimmer chime at 0s
      const introNotes = [523.25, 659.25, 783.99, 1046.5];
      introNotes.forEach((f, idx) => {
        this.scheduleToneOnContext(offline, master, 0.02 + idx * 0.12, f, 0.45, 'triangle', 0.1);
      });

      // Looping parade phrases up to paradeDurationSec
      let barStart = 0;
      let phraseIdx = 0;
      while (barStart < paradeDurationSec - 0.15) {
        const { notes, bellBeats } = this.getParadePhraseNotes(phraseIdx++);
        notes.forEach(([freq, delay, bass]) => {
          const t = barStart + delay;
          if (t < paradeDurationSec) {
            this.scheduleToneOnContext(offline, master, t, freq, 0.28, 'triangle', 0.095);
            this.scheduleToneOnContext(offline, master, t, freq * 2, 0.15, 'sine', 0.032);
            if (bass > 0) {
              this.scheduleToneOnContext(offline, master, t, bass, 0.4, 'sine', 0.062);
            }
          }
        });
        bellBeats.forEach((delay, idx) => {
          const t = barStart + delay;
          if (t < paradeDurationSec) {
            const bellFreq = idx % 2 === 0 ? 1567.98 : 2093.0;
            this.scheduleToneOnContext(offline, master, t, bellFreq, 0.085, 'sine', 0.022);
          }
        });
        barStart += 6.4;
      }

      // Warm finale chord at outro start
      if (totalDurationSec > paradeDurationSec + 0.1) {
        const outroNotes = [523.25, 659.25, 783.99, 1046.5];
        outroNotes.forEach((f, idx) => {
          this.scheduleToneOnContext(
            offline,
            master,
            paradeDurationSec + idx * 0.08,
            f,
            1.4,
            'triangle',
            0.085
          );
        });
      }

      return await offline.startRendering();
    } catch {
      return null;
    }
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
