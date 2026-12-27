// Golden Needle - Procedural Web Audio Synthesizer
window.GoldenNeedle = window.GoldenNeedle || {};

(function (GN) {
  'use strict';

  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.enabled = true;
    }

    init() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) {
          this.ctx = new AudioCtx();
        }
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    }

    setEnabled(val) {
      this.enabled = !!val;
    }

    // Metallic clink when clicking a regular or decoy needle
    // warmth: 0 (cold/far) to 1 (hot/very close)
    playNeedleTap(warmth = 0, isDecoy = false) {
      if (!this.enabled) return;
      this.init();
      if (!this.ctx) return;

      const now = this.ctx.currentTime;
      const baseFreq = isDecoy
        ? 520 + warmth * 260
        : 920 + warmth * 680;

      // Primary metallic partial
      const osc1 = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc1.type = 'sine';
      osc2.type = 'triangle';
      osc1.frequency.setValueAtTime(baseFreq, now);
      osc2.frequency.setValueAtTime(baseFreq * (isDecoy ? 2.13 : 2.76), now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.11, now + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + (isDecoy ? 0.24 : 0.16));

      osc1.connect(gain);
      osc2.connect(gain);
      gain.connect(this.ctx.destination);

      osc1.start(now);
      osc2.start(now);
      osc1.stop(now + 0.28);
      osc2.stop(now + 0.28);
    }

    // Sonar pulse hint sound
    playSonar() {
      if (!this.enabled) return;
      this.init();
      if (!this.ctx) return;

      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const oscHarm = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(587.33, now); // D5
      osc.frequency.exponentialRampToValueAtTime(880, now + 0.35);

      oscHarm.type = 'sine';
      oscHarm.frequency.setValueAtTime(1174.66, now);
      oscHarm.frequency.exponentialRampToValueAtTime(1760, now + 0.35);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.1, now + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.1);

      osc.connect(gain);
      oscHarm.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start(now);
      oscHarm.start(now);
      osc.stop(now + 1.15);
      oscHarm.stop(now + 1.15);
    }

    // Soft UI interaction click
    playUIClick() {
      if (!this.enabled) return;
      this.init();
      if (!this.ctx) return;

      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(640, now);
      osc.frequency.exponentialRampToValueAtTime(420, now + 0.045);

      gain.gain.setValueAtTime(0.05, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.05);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.06);
    }

    // Triumphant shimmering golden discovery chord
    playGoldenFound() {
      if (!this.enabled) return;
      this.init();
      if (!this.ctx) return;

      const now = this.ctx.currentTime;
      // Golden major 9th arpeggio: C5, E5, G5, B5, D6, G6
      const notes = [523.25, 659.25, 783.99, 987.77, 1174.66, 1567.98];

      notes.forEach((freq, idx) => {
        const start = now + idx * 0.065;
        const osc = this.ctx.createOscillator();
        const overtone = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = 'sine';
        overtone.type = 'triangle';
        osc.frequency.setValueAtTime(freq, start);
        overtone.frequency.setValueAtTime(freq * 2.0, start);

        const gOver = this.ctx.createGain();
        gOver.gain.setValueAtTime(0.22, start);

        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.linearRampToValueAtTime(0.11, start + 0.025);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 1.65);

        osc.connect(gain);
        overtone.connect(gOver);
        gOver.connect(gain);
        gain.connect(this.ctx.destination);

        osc.start(start);
        overtone.start(start);
        osc.stop(start + 1.75);
        overtone.stop(start + 1.75);
      });
    }
  }

  GN.Audio = new SoundEngine();
})(window.GoldenNeedle);
