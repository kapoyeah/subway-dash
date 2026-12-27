// Tiny synth for game sounds. No audio files are needed.

const MUTE_KEY = 'subway-dash-muted';

export class AudioFX {
  constructor() {
    this.ctx = null;
    this.master = null;
    try {
      this.muted = localStorage.getItem(MUTE_KEY) === '1';
    } catch {
      this.muted = false;
    }
  }

  ensure() {
    try {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.muted ? 0 : 0.24;
        this.master.connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    } catch {
      this.ctx = null;
    }
  }

  tone({ freq, to = freq, dur = 0.12, type = 'sine', vol = 0.5, delay = 0 }) {
    if (!this.ctx || this.muted) return;
    try {
      const t = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(vol, t + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(t);
      osc.stop(t + dur + 0.03);
    } catch {
      // Sound is optional. Never let it break the game.
    }
  }

  click() { this.tone({ freq: 520, to: 760, dur: 0.08, type: 'triangle', vol: 0.45 }); }
  coin() {
    this.tone({ freq: 920, to: 1380, dur: 0.1, type: 'triangle', vol: 0.4 });
    this.tone({ freq: 1380, to: 1840, dur: 0.12, type: 'sine', vol: 0.28, delay: 0.065 });
  }
  jump() { this.tone({ freq: 300, to: 720, dur: 0.18, type: 'triangle', vol: 0.4 }); }
  roll() { this.tone({ freq: 230, to: 110, dur: 0.16, type: 'sawtooth', vol: 0.16 }); }
  move() { this.tone({ freq: 420, to: 540, dur: 0.06, type: 'sine', vol: 0.25 }); }
  crash() {
    this.tone({ freq: 180, to: 45, dur: 0.45, type: 'sawtooth', vol: 0.38 });
    this.tone({ freq: 90, to: 40, dur: 0.35, type: 'square', vol: 0.16, delay: 0.04 });
  }
  power() {
    this.tone({ freq: 520, to: 1040, dur: 0.16, type: 'triangle', vol: 0.4 });
    this.tone({ freq: 780, to: 1560, dur: 0.2, type: 'sine', vol: 0.3, delay: 0.09 });
  }

  setMuted(muted) {
    this.muted = muted;
    try { localStorage.setItem(MUTE_KEY, muted ? '1' : '0'); } catch { /* ignore */ }
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(muted ? 0 : 0.24, this.ctx.currentTime, 0.01);
    }
  }

  toggleMuted() {
    this.setMuted(!this.muted);
    return this.muted;
  }
}
